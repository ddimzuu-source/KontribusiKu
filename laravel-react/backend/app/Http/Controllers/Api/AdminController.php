<?php

namespace App\Http\Controllers\Api;

use App\Models\Project;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminController extends ApiController
{
    public function users(): JsonResponse
    {
        return response()->json(['data' => User::orderBy('name')->get()->map->toApi()->values()]);
    }

    public function updateUser(Request $request, User $user): JsonResponse
    {
        $data = $request->validate([
            'role' => 'sometimes|in:admin,user',
            'is_active' => 'sometimes|boolean',
        ]);

        if ($user->id === $request->user()->id && (
            (array_key_exists('is_active', $data) && !$data['is_active']) ||
            (array_key_exists('role', $data) && $data['role'] !== 'admin')
        )) {
            return response()->json(['message' => 'Tidak boleh menonaktifkan atau menurunkan akun admin sendiri.'], 409);
        }

        $user->update($data);
        if (array_key_exists('is_active', $data) && !$data['is_active']) {
            $user->tokens()->delete();
        }
        return response()->json(['data' => $user->toApi()]);
    }

    public function projects(Request $request): JsonResponse
    {
        $projects = Project::with('members')
            ->withCount(['tasks', 'tasks as done_count' => fn ($q) => $q->where('status', 'done')])
            ->orderByDesc('id')->get()
            ->map(fn (Project $p) => $p->toApi(null));
        return response()->json(['data' => $projects->values()]);
    }
}
