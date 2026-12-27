<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Notifications\AppNotification;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\Relation;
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

    /**
     * Daftar dengan pagination opsional.
     * Tanpa ?page= respons tetap daftar penuh (frontend tidak perlu berubah).
     * Dengan ?page= (dan ?per_page=, default 20, maks 100) respons berisi data + meta.
     *
     * @param  Builder|Relation|iterable  $source  query (dipaginasi di database) atau koleksi (dipaginasi di memori)
     */
    protected function listPayload(Request $request, $source, callable $map): array
    {
        $isQuery = $source instanceof Builder || $source instanceof Relation;

        if (!$request->has('page')) {
            $items = $isQuery ? $source->get() : $source;
            return ['data' => collect($items)->map($map)->values()];
        }

        $perPage = min(max((int) $request->query('per_page', 20), 1), 100);
        $page = max((int) $request->query('page', 1), 1);

        if ($isQuery) {
            $paginator = $source->paginate($perPage, ['*'], 'page', $page);
            $items = collect($paginator->items());
            $total = $paginator->total();
            $lastPage = $paginator->lastPage();
        } else {
            $all = collect($source)->values();
            $total = $all->count();
            $items = $all->forPage($page, $perPage);
            $lastPage = max((int) ceil($total / $perPage), 1);
        }

        return [
            'data' => $items->map($map)->values(),
            'meta' => ['current_page' => $page, 'per_page' => $perPage, 'total' => $total, 'last_page' => $lastPage],
        ];
    }
}
