<?php

namespace App\Services;

use App\Models\Project;
use App\Models\Task;
use Illuminate\Support\Carbon;

class ReportService
{
    /**
     * @param bool $leaderView true: semua anggota & tugas. false: hanya milik $viewerId.
     */
    public function build(Project $project, int $viewerId, bool $leaderView): array
    {
        $rules = config('kontribusiku.points');
        $project->load('members');

        $tasks = $project->tasks()->with(['assignees', 'submissions.review'])->get();
        $members = $project->members;
        if (!$leaderView) {
            $members = $members->where('id', $viewerId);
            $tasks = $tasks->filter(fn (Task $t) => $t->assignees->contains('id', $viewerId));
        }

        $rows = $members->map(function ($m) use ($tasks, $rules, $project) {
            $mine = $tasks->filter(fn (Task $t) => $t->assignees->contains('id', $m->id));
            $done = $mine->where('status', 'done');
            $subs = $mine->flatMap->submissions->where('user_id', $m->id);
            $revisions = $mine->flatMap->submissions->where('status', 'revision')->count();

            $points = 0;
            foreach ($done as $t) {
                $points += $rules['approved'];
                if ($t->deadline && $t->completed_at && $t->completed_at->copy()->startOfDay()->lte($t->deadline->copy()->startOfDay())) {
                    $points += $rules['on_time_bonus'];
                }
            }
            $points = max(0, $points - $revisions * $rules['revision_penalty']);

            return [
                'user' => ['id' => $m->id, 'name' => $m->name],
                'assigned' => $mine->count(),
                'done' => $done->count(),
                'overdue' => $mine->filter(fn (Task $t) => $t->isLate())->count(),
                'submissions' => $subs->count(),
                'revisions' => $revisions,
                'completion_rate' => $mine->count() ? (int) round($done->count() / $mine->count() * 100) : 0,
                'points' => $points,
            ];
        })->values();

        // Pre review: ringkasan review per tugas.
        $summary = $tasks->map(function (Task $t) {
            $subs = $t->submissions->sortBy('version');
            $reviewed = $subs->filter(fn ($s) => $s->review);
            return [
                'task_id' => $t->id,
                'title' => $t->title,
                'status' => $t->status,
                'assignees' => $t->assignees->pluck('name')->values(),
                'submissions' => $subs->count(),
                'revisions' => $subs->where('status', 'revision')->count(),
                'approved' => $subs->where('status', 'approved')->count(),
                'pending' => $subs->where('status', 'pending')->count(),
                'last_note' => optional($reviewed->last()?->review)->note,
            ];
        })->values();

        return [
            'project' => ['id' => $project->id, 'title' => $project->title],
            'scope' => $leaderView ? 'all' : 'self',
            'members' => $rows,
            'review_summary' => $summary,
            'point_rules' => $rules,
            'disclaimer' => config('kontribusiku.disclaimer'),
        ];
    }
}
