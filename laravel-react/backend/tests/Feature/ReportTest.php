<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ReportTest extends TestCase
{
    use RefreshDatabase;

    public function test_points_on_time_approved_with_one_revision_equals_13(): void
    {
        $leader = User::factory()->create(['is_active' => true]);
        $member = User::factory()->create(['is_active' => true]);
        $p = Project::create(['title' => 'Laporan', 'status' => 'active', 'created_by' => $leader->id]);
        $p->members()->attach($leader->id, ['role' => 'leader']);
        $p->members()->attach($member->id, ['role' => 'member']);

        $today = Carbon::today();
        $task = $p->tasks()->create([
            'title' => 'Tugas', 'deadline' => $today->copy()->addDays(5), 'status' => 'done',
            'completed_at' => $today, 'created_by' => $leader->id,
        ]);
        $task->assignees()->sync([$member->id]);

        // Satu pengumpulan ditolak (revisi), lalu disetujui: 10 + 5 (tepat waktu) - 2 (revisi) = 13
        Submission::create(['task_id' => $task->id, 'user_id' => $member->id, 'version' => 1, 'type' => 'link',
            'link_url' => 'https://example.com/1', 'status' => 'revision']);
        Submission::create(['task_id' => $task->id, 'user_id' => $member->id, 'version' => 2, 'type' => 'link',
            'link_url' => 'https://example.com/2', 'status' => 'approved']);

        Sanctum::actingAs($leader);
        $res = $this->getJson("/api/projects/{$p->id}/report")->assertOk();
        $row = collect($res->json('members'))->firstWhere('user.id', $member->id);
        $this->assertSame(13, $row['points']);
        $this->assertSame(1, $row['done']);
        $this->assertSame(1, $row['revisions']);
        $this->assertCount(1, $res->json('review_summary'));
    }

    public function test_member_sees_only_own_row_and_tasks(): void
    {
        $leader = User::factory()->create(['is_active' => true]);
        $a = User::factory()->create(['is_active' => true]);
        $b = User::factory()->create(['is_active' => true]);
        $p = Project::create(['title' => 'Laporan', 'status' => 'active', 'created_by' => $leader->id]);
        $p->members()->attach($leader->id, ['role' => 'leader']);
        $p->members()->attach([$a->id, $b->id], ['role' => 'member']);
        $ta = $p->tasks()->create(['title' => 'A', 'status' => 'todo', 'created_by' => $leader->id]);
        $ta->assignees()->sync([$a->id]);
        $tb = $p->tasks()->create(['title' => 'B', 'status' => 'todo', 'created_by' => $leader->id]);
        $tb->assignees()->sync([$b->id]);

        Sanctum::actingAs($a);
        $res = $this->getJson("/api/projects/{$p->id}/report")->assertOk();
        $this->assertSame('self', $res->json('scope'));
        $this->assertCount(1, $res->json('members'));
        $this->assertSame($a->id, $res->json('members.0.user.id'));
        $this->assertSame(['A'], array_column($res->json('review_summary'), 'title'));
    }

    public function test_revision_penalty_only_affects_submitter_on_shared_task(): void
    {
        $leader = User::factory()->create(['is_active' => true]);
        $a = User::factory()->create(['is_active' => true]);
        $b = User::factory()->create(['is_active' => true]);
        $p = Project::create(['title' => 'Shared', 'status' => 'active', 'created_by' => $leader->id]);
        $p->members()->attach($leader->id, ['role' => 'leader']);
        $p->members()->attach([$a->id, $b->id], ['role' => 'member']);

        $today = Carbon::today();
        $task = $p->tasks()->create([
            'title' => 'Tugas Bersama', 'deadline' => $today->copy()->addDays(5), 'status' => 'done',
            'completed_at' => $today, 'created_by' => $leader->id,
        ]);
        $task->assignees()->sync([$a->id, $b->id]);

        Submission::create(['task_id' => $task->id, 'user_id' => $a->id, 'version' => 1, 'type' => 'link',
            'link_url' => 'https://example.com/1', 'status' => 'revision']);
        Submission::create(['task_id' => $task->id, 'user_id' => $b->id, 'version' => 2, 'type' => 'link',
            'link_url' => 'https://example.com/2', 'status' => 'approved']);

        Sanctum::actingAs($leader);
        $res = $this->getJson("/api/projects/{$p->id}/report")->assertOk();
        $rowA = collect($res->json('members'))->firstWhere('user.id', $a->id);
        $rowB = collect($res->json('members'))->firstWhere('user.id', $b->id);

        $this->assertSame(1, $rowA['revisions']);
        $this->assertSame(13, $rowA['points']);
        $this->assertSame(0, $rowB['revisions']);
        $this->assertSame(15, $rowB['points']);
    }
}
