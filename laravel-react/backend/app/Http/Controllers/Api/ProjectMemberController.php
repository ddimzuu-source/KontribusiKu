<?php

namespace App\Http\Controllers\Api;

use App\Models\Project;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ProjectMemberController extends ApiController
{
    public function search(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));
        if (mb_strlen($q) < 2) {
            return response()->json(['data' => []]);
        }
        $like = '%' . str_replace(['%', '_'], ['\%', '\_'], $q) . '%';
        $users = User::where('is_active', true)
            ->where(fn ($w) => $w->where('name', 'like', $like)->orWhere('email', 'like', $like))
            ->orderBy('name')->limit(10)->get();
        return response()->json(['data' => $users->map->toApi()->values()]);
    }

    public function store(Request $request, Project $project): JsonResponse
    {
        $this->requireLeader($request, $project);
        $this->requireActive($project);
        $data = $request->validate([
            'user_id' => 'required|integer|exists:users,id',
            'role' => 'sometimes|in:member',
        ]);

        if ($this->isMember($project, $data['user_id'])) {
            return response()->json(['message' => 'User sudah menjadi anggota proyek.'], 409);
        }

        $project->members()->attach($data['user_id'], ['role' => 'member']);
        $new = User::find($data['user_id']);
        $this->log($project, $request->user(), 'member.added', $new->name);
        $this->notify([$new->id], 'Kamu ditambahkan ke proyek', $project->title, "/proyek/{$project->id}", $request->user()->id);

        $project->load('members');
        return response()->json(['data' => $project->toApi('leader')], 201);
    }

    public function update(Request $request, Project $project, User $user): JsonResponse
    {
        $this->requireLeader($request, $project);
        $this->requireActive($project);
        $data = $request->validate(['role' => 'required|in:leader,member']);

        abort_unless($this->isMember($project, $user->id), 404, 'Anggota tidak ditemukan.');

        if ($data['role'] === 'leader' && $user->id !== $request->user()->id) {
            // Pindahkan kepemimpinan: leader lama jadi member (satu leader per proyek).
            DB::transaction(function () use ($project, $user, $request) {
                DB::table('project_members')->where('project_id', $project->id)->where('role', 'leader')->update(['role' => 'member']);
                DB::table('project_members')->where('project_id', $project->id)->where('user_id', $user->id)->update(['role' => 'leader']);
                $this->log($project, $request->user(), 'leader.transferred', $user->name);
            });
            $this->notify([$user->id], 'Kamu menjadi leader proyek', $project->title, "/proyek/{$project->id}", $request->user()->id);
        } elseif ($data['role'] === 'member' && $user->id === $request->user()->id) {
            return response()->json(['message' => 'Leader tidak bisa menurunkan diri sendiri. Pindahkan kepemimpinan ke anggota lain.'], 409);
        }

        $project->load('members');
        $myRole = $this->roleIn($project, $request->user());
        return response()->json(['data' => $project->toApi($myRole)]);
    }

    public function destroy(Request $request, Project $project, User $user)
    {
        $this->requireLeader($request, $project);
        $this->requireActive($project);

        abort_unless($this->isMember($project, $user->id), 404, 'Anggota tidak ditemukan.');
        if ($this->roleIn($project, $user) === 'leader') {
            return response()->json(['message' => 'Leader tidak bisa dikeluarkan.'], 409);
        }

        DB::transaction(function () use ($project, $user, $request) {
            DB::table('task_assignees')->where('user_id', $user->id)
                ->whereIn('task_id', $project->tasks()->select('id'))->delete();
            $project->members()->detach($user->id);
            $this->log($project, $request->user(), 'member.removed', $user->name);
        });

        return response()->noContent();
    }
}
