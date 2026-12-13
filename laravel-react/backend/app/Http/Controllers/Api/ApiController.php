<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Notifications\AppNotification;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

abstract class ApiController extends Controller
{
    protected function roleIn(Project $project, User $user): ?string
    {
        return DB::table('project_members')
            ->where('project_id', $project->id)->where('user_id', $user->id)->value('role');
    }

    /** Bukan anggota => 404 agar keberadaan proyek tidak bocor. */
    protected function requireMember(Request $request, Project $project): string
    {
        $role = $this->roleIn($project, $request->user());
        abort_if($role === null, 404, 'Proyek tidak ditemukan.');
        return $role;
    }

    protected function requireLeader(Request $request, Project $project): void
    {
        $role = $this->requireMember($request, $project);
        abort_if($role !== 'leader', 403, 'Hanya leader proyek yang boleh melakukan ini.');
    }

    protected function requireActive(Project $project): void
    {
        abort_if($project->status === 'archived', 409, 'Proyek sudah diarsipkan.');
    }

    protected function projectOfTask(Task $task): Project
    {
        return $task->project;
    }

    protected function isMember(Project $project, int $userId): bool
    {
        return DB::table('project_members')->where('project_id', $project->id)->where('user_id', $userId)->exists();
    }

    protected function log(Project $project, ?User $user, string $action, ?string $detail = null): void
    {
        ActivityLog::create([
            'project_id' => $project->id,
            'user_id' => $user?->id,
            'action' => $action,
            'detail' => $detail,
        ]);
    }

    /** Kirim notifikasi database ke banyak user (kecuali $exceptId). */
    protected function notify(iterable $userIds, string $title, string $body = '', ?string $link = null, ?int $exceptId = null): void
    {
        $ids = collect($userIds)->unique()->reject(fn ($id) => $id === $exceptId)->values();
        if ($ids->isEmpty()) {
            return;
        }
        User::whereIn('id', $ids)->get()->each->notify(new AppNotification($title, $body, $link));
    }

    protected function memberIds(Project $project): array
    {
        return DB::table('project_members')->where('project_id', $project->id)->pluck('user_id')->all();
    }
}
