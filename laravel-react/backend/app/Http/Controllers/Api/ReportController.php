<?php

namespace App\Http\Controllers\Api;

use App\Models\ActivityLog;
use App\Models\Project;
use App\Services\ReportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReportController extends ApiController
{
    public function show(Request $request, Project $project, ReportService $service): JsonResponse
    {
        $role = $this->requireMember($request, $project);
        return response()->json($service->build($project, $request->user()->id, $role === 'leader'));
    }

    public function activity(Request $request, Project $project): JsonResponse
    {
        $this->requireMember($request, $project);
        $items = ActivityLog::with('user')->where('project_id', $project->id)->latest('id')->limit(50)->get();
        return response()->json(['data' => $items->map->toApi()->values()]);
    }
}
