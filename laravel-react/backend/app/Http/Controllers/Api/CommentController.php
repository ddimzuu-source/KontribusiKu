<?php

namespace App\Http\Controllers\Api;

use App\Models\Comment;
use App\Models\Project;
use App\Models\Task;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CommentController extends ApiController
{
    public function indexTask(Request $request, Task $task): JsonResponse
    {
        $role = $this->requireMember($request, $task->project);
        return $this->list($request, $task->comments(), $role);
    }

    /** Komentar tugas: semua anggota proyek boleh menulis. */
    public function storeTask(Request $request, Task $task): JsonResponse
    {
        $project = $task->project;
        $role = $this->requireMember($request, $project);
        $this->requireActive($project);
        $comment = $this->create($request, $task);

        $targets = $task->assignees()->pluck('users.id')->merge(
            \DB::table('project_members')->where('project_id', $project->id)->where('role', 'leader')->pluck('user_id')
        );
        $this->notify($targets, 'Komentar baru di tugas', $task->title, "/tugas/{$task->id}", $request->user()->id);
        $this->log($project, $request->user(), 'comment.created', 'Tugas: ' . $task->title);

        return response()->json(['data' => $comment->toApi(true)], 201);
    }

    public function indexProject(Request $request, Project $project): JsonResponse
    {
        $role = $this->requireMember($request, $project);
        return $this->list($request, $project->comments(), $role);
    }

    /** Komentar proyek: hanya leader yang menulis, semua anggota membaca. */
    public function storeProject(Request $request, Project $project): JsonResponse
    {
        $this->requireLeader($request, $project);
        $this->requireActive($project);
        $comment = $this->create($request, $project);
        $this->notify($this->memberIds($project), 'Pengumuman baru dari leader', $project->title, "/proyek/{$project->id}", $request->user()->id);
        $this->log($project, $request->user(), 'comment.created', 'Pengumuman proyek');
        return response()->json(['data' => $comment->toApi(true)], 201);
    }

    public function destroy(Request $request, Comment $comment)
    {
        $project = $comment->commentable instanceof Task ? $comment->commentable->project : $comment->commentable;
        $role = $this->requireMember($request, $project);
        abort_unless($comment->user_id === $request->user()->id || $role === 'leader', 403, 'Tidak berhak menghapus komentar ini.');
        $comment->delete();
        return response()->noContent();
    }

    private function list(Request $request, $relation, string $role): JsonResponse
    {
        $uid = $request->user()->id;
        $source = $relation->with('user')->orderBy('id');
        return response()->json($this->listPayload(
            $request,
            $source,
            fn (Comment $c) => $c->toApi($c->user_id === $uid || $role === 'leader'),
        ));
    }

    private function create(Request $request, $commentable): Comment
    {
        $data = $request->validate(['body' => 'required|string|max:2000']);
        $comment = $commentable->comments()->create(['user_id' => $request->user()->id, 'body' => $data['body']]);
        return $comment->load('user');
    }
}
