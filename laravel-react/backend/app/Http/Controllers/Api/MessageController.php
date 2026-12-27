<?php

namespace App\Http\Controllers\Api;

use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MessageController extends ApiController
{
    /** Polling: ?after_id=N mengembalikan pesan baru saja, urut naik. */
    public function index(Request $request, Project $project): JsonResponse
    {
        $this->requireMember($request, $project);
        $after = (int) $request->query('after_id', 0);
        $limit = max(1, min(100, (int) $request->query('limit', 50)));

        $q = $project->messages()->with('user');
        if ($after > 0) {
            $messages = $q->where('id', '>', $after)->orderBy('id')->limit($limit)->get();
        } else {
            // Muat awal: ambil N pesan terakhir, tampilkan urut naik.
            $messages = $q->orderByDesc('id')->limit($limit)->get()->reverse()->values();
        }
        return response()->json(['data' => $messages->map->toApi()->values()]);
    }

    public function store(Request $request, Project $project): JsonResponse
    {
        $this->requireMember($request, $project);
        $this->requireActive($project);
        $data = $request->validate(['body' => 'required|string|max:1000']);
        $message = $project->messages()->create(['user_id' => $request->user()->id, 'body' => trim($data['body'])])->load('user');
        return response()->json(['data' => $message->toApi()], 201);
    }
}
