<?php

namespace App\Http\Controllers\Api;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends ApiController
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $source = $user->notifications()->latest();
        // Tanpa ?page=, tetap batasi 50 terbaru seperti sebelumnya.
        if (!$request->has('page')) {
            $source = $source->limit(50);
        }

        $payload = $this->listPayload($request, $source, fn ($n) => [
            'id' => $n->id,
            'title' => $n->data['title'] ?? '',
            'body' => $n->data['body'] ?? '',
            'link' => $n->data['link'] ?? null,
            'read_at' => $n->read_at?->toIso8601String(),
            'created_at' => $n->created_at?->toIso8601String(),
        ]);
        return response()->json($payload + ['unread' => $user->unreadNotifications()->count()]);
    }

    public function readAll(Request $request)
    {
        $request->user()->unreadNotifications->markAsRead();
        return response()->noContent();
    }

    public function read(Request $request, string $id)
    {
        $n = $request->user()->notifications()->where('id', $id)->first();
        abort_if(!$n, 404, 'Notifikasi tidak ditemukan.');
        $n->markAsRead();
        return response()->noContent();
    }
}
