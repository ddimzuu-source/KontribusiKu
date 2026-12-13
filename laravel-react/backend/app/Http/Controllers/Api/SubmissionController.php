<?php

namespace App\Http\Controllers\Api;

use App\Models\Submission;
use App\Models\Task;
use App\Models\TaskReview;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class SubmissionController extends ApiController
{
    public function store(Request $request, Task $task): JsonResponse
    {
        $project = $task->project;
        $this->requireMember($request, $project);
        $this->requireActive($project);

        $isAssignee = $task->assignees()->where('users.id', $request->user()->id)->exists();
        abort_unless($isAssignee, 403, 'Hanya penerima tugas yang boleh mengumpulkan.');

        $mimes = config('kontribusiku.upload.mimes');
        $max = config('kontribusiku.upload.max_kb');
        $data = $request->validate([
            'type' => 'required|in:file,link',
            'link_url' => 'required_if:type,link|nullable|url|max:500',
            'file' => "required_if:type,file|nullable|file|mimes:$mimes|max:$max",
            'note' => 'nullable|string|max:1000',
        ]);

        $submission = DB::transaction(function () use ($task, $request, $data) {
            $locked = Task::whereKey($task->id)->lockForUpdate()->first();
            if ($locked->status === 'done') {
                abort(409, 'Tugas sudah selesai.');
            }
            if ($locked->status === 'submitted') {
                abort(409, 'Pengumpulan sebelumnya masih menunggu review.');
            }

            $path = null;
            $name = null;
            if ($data['type'] === 'file') {
                $file = $request->file('file');
                $name = $file->getClientOriginalName();
                $path = $file->store('submissions');
            }

            $version = (int) Submission::where('task_id', $task->id)->max('version') + 1;
            $sub = Submission::create([
                'task_id' => $task->id,
                'user_id' => $request->user()->id,
                'version' => $version,
                'type' => $data['type'],
                'link_url' => $data['type'] === 'link' ? $data['link_url'] : null,
                'file_path' => $path,
                'file_name' => $name,
                'note' => $data['note'] ?? null,
                'status' => 'pending',
            ]);
            $locked->update(['status' => 'submitted']);
            return $sub;
        });

        $this->log($project, $request->user(), 'submission.created', "{$task->title} v{$submission->version}");
        $leaders = DB::table('project_members')->where('project_id', $project->id)->where('role', 'leader')->pluck('user_id');
        $this->notify($leaders, 'Pengumpulan baru perlu direview', $task->title, "/tugas/{$task->id}", $request->user()->id);

        $submission->load(['user', 'review.reviewer']);
        return response()->json(['data' => $submission->toApi()], 201);
    }

    public function download(Request $request, Submission $submission)
    {
        $this->requireMember($request, $submission->task->project);
        abort_if($submission->type !== 'file' || !$submission->file_path, 404, 'Bukan file.');
        abort_unless(Storage::exists($submission->file_path), 404, 'File tidak ditemukan.');
        return Storage::download($submission->file_path, $submission->file_name);
    }

    public function review(Request $request, Submission $submission): JsonResponse
    {
        $task = $submission->task;
        $project = $task->project;
        $this->requireLeader($request, $project);
        $this->requireActive($project);

        if ($submission->user_id === $request->user()->id) {
            return response()->json(['message' => 'Leader tidak boleh mereview pengumpulannya sendiri.'], 403);
        }

        $data = $request->validate([
            'decision' => 'required|in:approved,revision',
            'note' => 'required_if:decision,revision|nullable|string|max:1000',
        ]);

        DB::transaction(function () use ($submission, $task, $request, $data) {
            $fresh = Submission::whereKey($submission->id)->lockForUpdate()->first();
            if ($fresh->status !== 'pending') {
                abort(409, 'Pengumpulan ini sudah direview.');
            }
            TaskReview::create([
                'submission_id' => $fresh->id,
                'reviewer_id' => $request->user()->id,
                'decision' => $data['decision'],
                'note' => $data['note'] ?? null,
            ]);
            $fresh->update(['status' => $data['decision']]);
            $task->update($data['decision'] === 'approved'
                ? ['status' => 'done', 'completed_at' => now()]
                : ['status' => 'revision', 'completed_at' => null]);
        });

        $this->log($project, $request->user(), 'submission.reviewed', "{$task->title}: {$data['decision']}");
        $this->notify(
            [$submission->user_id],
            $data['decision'] === 'approved' ? 'Tugas disetujui' : 'Tugas perlu revisi',
            $task->title . ($data['note'] ?? '' ? ' — ' . $data['note'] : ''),
            "/tugas/{$task->id}",
            $request->user()->id
        );

        $submission->refresh()->load(['user', 'review.reviewer']);
        return response()->json(['data' => $submission->toApi()]);
    }
}
