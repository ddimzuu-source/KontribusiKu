<?php

namespace App\Http\Controllers\Api;

use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ProjectController extends ApiController
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = Project::with('members')
            ->withCount(['tasks', 'tasks as done_count' => fn ($q) => $q->where('status', 'done')])
            ->orderByDesc('id');

        if (!$user->isAdmin()) {
            $query->whereHas('members', fn ($q) => $q->where('users.id', $user->id));
        }

        $projects = $query->get()->map(fn (Project $p) => $p->toApi($this->roleIn($p, $user)));
        return response()->json(['data' => $projects]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'title' => 'required|string|max:150',
            'description' => 'nullable|string|max:2000',
            'deadline' => 'nullable|date',
        ]);

        $project = DB::transaction(function () use ($data, $request) {
            $project = Project::create($data + ['status' => 'active', 'created_by' => $request->user()->id]);
            $project->members()->attach($request->user()->id, ['role' => 'leader']);
            $this->log($project, $request->user(), 'project.created', $project->title);
            return $project;
        });

        $project->load('members');
        return response()->json(['data' => $project->toApi('leader')], 201);
    }

    public function show(Request $request, Project $project): JsonResponse
    {
        $role = $this->requireMember($request, $project);
        $project->load('members')->loadCount(['tasks', 'tasks as done_count' => fn ($q) => $q->where('status', 'done')]);
        return response()->json(['data' => $project->toApi($role)]);
    }

    public function update(Request $request, Project $project): JsonResponse
    {
        $this->requireLeader($request, $project);
        $this->requireActive($project);
        $data = $request->validate([
            'title' => 'sometimes|required|string|max:150',
            'description' => 'nullable|string|max:2000',
            'deadline' => 'nullable|date',
        ]);
        $project->update($data);
        $this->log($project, $request->user(), 'project.updated', $project->title);
        $project->load('members');
        return response()->json(['data' => $project->toApi('leader')]);
    }

    public function archive(Request $request, Project $project): JsonResponse
    {
        return $this->setStatus($request, $project, 'archived');
    }

    public function unarchive(Request $request, Project $project): JsonResponse
    {
        return $this->setStatus($request, $project, 'active');
    }

    private function setStatus(Request $request, Project $project, string $status): JsonResponse
    {
        $this->requireLeader($request, $project);
        $project->update(['status' => $status]);
        $this->log($project, $request->user(), 'project.' . $status, $project->title);
        $project->load('members');
        return response()->json(['data' => $project->toApi('leader')]);
    }

    public function destroy(Request $request, Project $project)
    {
        $this->requireLeader($request, $project);
        // Hapus permanen hanya boleh setelah proyek diarsipkan lebih dulu, supaya tidak terhapus tidak sengaja.
        abort_unless($project->status === 'archived', 409, 'Arsipkan proyek dulu sebelum menghapus.');
        $project->delete();
        return response()->noContent();
    }
}
