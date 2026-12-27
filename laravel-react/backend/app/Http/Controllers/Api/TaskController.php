<?php

namespace App\Http\Controllers\Api;

use App\Models\Project;
use App\Models\Task;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TaskController extends ApiController
{
    private function withRels($query)
    {
        return $query->with(['assignees', 'project'])->withCount('comments');
    }

    /** Tugas satu proyek. */
    public function index(Request $request, Project $project): JsonResponse
    {
        $this->requireMember($request, $project);
        $tasks = Task::sortAutoPin($this->withRels($project->tasks())->get());
        return response()->json($this->listPayload($request, $tasks, fn (Task $t) => $t->toApi()));
    }

    /** Tugas lintas proyek yang diikuti user (halaman Tugas). */
    public function mine(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = $this->withRels(Task::query())
            ->whereIn('project_id', DB::table('project_members')->where('user_id', $user->id)->select('project_id'));

        if ($request->boolean('mine')) {
            $query->whereHas('assignees', fn ($q) => $q->where('users.id', $user->id));
        }
        if ($request->filled('status')) {
            $query->where('status', $request->query('status'));
        }

        $tasks = Task::sortAutoPin($query->get());
        return response()->json($this->listPayload($request, $tasks, fn (Task $t) => $t->toApi()));
    }

    public function store(Request $request, Project $project): JsonResponse
    {
        $this->requireLeader($request, $project);
        $this->requireActive($project);
        $data = $this->validated($request, $project);

        $task = DB::transaction(function () use ($data, $project, $request) {
            $task = $project->tasks()->create([
                'title' => $data['title'],
                'description' => $data['description'] ?? null,
                'deadline' => $data['deadline'] ?? null,
                'status' => 'todo',
                'created_by' => $request->user()->id,
            ]);
            $task->assignees()->sync($data['assignee_ids'] ?? []);
            $this->log($project, $request->user(), 'task.created', $task->title);
            return $task;
        });

        $this->notify($data['assignee_ids'] ?? [], 'Kamu mendapat tugas baru', $task->title, "/tugas/{$task->id}", $request->user()->id);

        $task->load(['assignees', 'project'])->loadCount('comments');
        return response()->json(['data' => $task->toApi()], 201);
    }

    public function show(Request $request, Task $task): JsonResponse
    {
        $this->requireMember($request, $task->project);
        $task->load(['assignees', 'project', 'submissions.user', 'submissions.review.reviewer'])->loadCount('comments');
        $subs = $task->submissions->sortByDesc('version')->values();

        return response()->json(['data' => $task->toApi() + [
            'submissions' => $subs->map->toApi()->values(),
        ]]);
    }

    public function update(Request $request, Task $task): JsonResponse
    {
        $project = $task->project;
        $this->requireLeader($request, $project);
        $this->requireActive($project);
        $data = $this->validated($request, $project, true);

        $before = $task->assignees()->pluck('users.id')->all();
        DB::transaction(function () use ($task, $data) {
            $task->update(collect($data)->only(['title', 'description', 'deadline'])->all());
            if (array_key_exists('assignee_ids', $data)) {
                $task->assignees()->sync($data['assignee_ids']);
            }
        });

        if (array_key_exists('assignee_ids', $data)) {
            $added = array_diff($data['assignee_ids'], $before);
            $this->notify($added, 'Kamu mendapat tugas baru', $task->title, "/tugas/{$task->id}", $request->user()->id);
        }
        $this->log($project, $request->user(), 'task.updated', $task->title);

        $task->load(['assignees', 'project'])->loadCount('comments');
        return response()->json(['data' => $task->toApi()]);
    }

    public function destroy(Request $request, Task $task)
    {
        $project = $task->project;
        $this->requireLeader($request, $project);
        $this->requireActive($project);
        $this->log($project, $request->user(), 'task.deleted', $task->title);
        $task->delete();
        return response()->noContent();
    }

    /** Anggota/leader hanya boleh todo <-> in_progress. submitted/revision/done lewat submission & review. */
    public function status(Request $request, Task $task): JsonResponse
    {
        $project = $task->project;
        $role = $this->requireMember($request, $project);
        $this->requireActive($project);
        $data = $request->validate(['status' => 'required|in:todo,in_progress']);

        $isAssignee = $task->assignees()->where('users.id', $request->user()->id)->exists();
        abort_unless($isAssignee || $role === 'leader', 403, 'Hanya penerima tugas atau leader yang boleh mengubah status.');

        if (in_array($task->status, ['submitted', 'done'], true)) {
            return response()->json(['message' => 'Status tidak bisa diubah saat tugas menunggu review atau sudah selesai.'], 409);
        }

        $task->update(['status' => $data['status']]);
        $this->log($project, $request->user(), 'task.status', "{$task->title} → {$data['status']}");

        $task->load(['assignees', 'project'])->loadCount('comments');
        return response()->json(['data' => $task->toApi()]);
    }

    private function validated(Request $request, Project $project, bool $partial = false): array
    {
        $req = $partial ? 'sometimes|required' : 'required';
        $data = $request->validate([
            'title' => "$req|string|max:150",
            'description' => 'nullable|string|max:3000',
            'deadline' => 'nullable|date',
            'assignee_ids' => 'sometimes|array',
            'assignee_ids.*' => 'integer',
        ]);

        // Penerima tugas harus anggota proyek (pembagian anggota ada di level proyek).
        if (!empty($data['assignee_ids'])) {
            $valid = DB::table('project_members')->where('project_id', $project->id)
                ->whereIn('user_id', $data['assignee_ids'])->pluck('user_id')->all();
            if (count(array_unique($data['assignee_ids'])) !== count($valid)) {
                abort(422, 'Penerima tugas harus anggota proyek.');
            }
            $data['assignee_ids'] = array_values(array_unique($data['assignee_ids']));
        }
        return $data;
    }
}
