<?php

namespace App\Http\Controllers\Api;

use App\Models\ActivityLog;
use App\Models\Task;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends ApiController
{
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        $projectIds = DB::table('project_members')->where('user_id', $user->id)->pluck('project_id');

        $tasks = Task::with(['assignees', 'project'])->withCount('comments')
            ->whereIn('project_id', $projectIds)
            ->whereHas('assignees', fn ($q) => $q->where('users.id', $user->id))
            ->get();
        $sorted = Task::sortAutoPin($tasks);
        $open = $sorted->where('status', '!=', 'done');

        $isLeaderIn = DB::table('project_members')->where('user_id', $user->id)->where('role', 'leader')->pluck('project_id');
        $toReview = Task::whereIn('project_id', $isLeaderIn)->where('status', 'submitted')->count();

        $activity = ActivityLog::with('user')->whereIn('project_id', $projectIds)->latest('id')->limit(8)->get();

        return response()->json([
            'stats' => [
                'projects' => $projectIds->count(),
                'tasks_open' => $open->count(),
                'tasks_overdue' => $open->filter(fn (Task $t) => $t->isLate())->count(),
                'tasks_review' => $toReview,
                'unread_notifications' => $user->unreadNotifications()->count(),
            ],
            'pinned_tasks' => $open->filter(fn (Task $t) => $t->pin()[0])->take(5)->map->toApi()->values(),
            'recent_activity' => $activity->map->toApi()->values(),
        ]);
    }
}
