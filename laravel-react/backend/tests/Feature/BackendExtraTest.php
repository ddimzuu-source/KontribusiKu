<?php

namespace Tests\Feature;

use App\Models\Comment;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BackendExtraTest extends TestCase
{
    use RefreshDatabase;

    private function user(): User
    {
        return User::factory()->create(['is_active' => true]);
    }

    private function project(User $leader, array $members = []): Project
    {
        $p = Project::create(['title' => 'Uji Tambahan', 'status' => 'active', 'created_by' => $leader->id]);
        $p->members()->attach($leader->id, ['role' => 'leader']);
        foreach ($members as $m) {
            $p->members()->attach($m->id, ['role' => 'member']);
        }
        return $p;
    }

    public function test_archived_project_rejects_new_task(): void
    {
        $leader = $this->user();
        $p = $this->project($leader);

        Sanctum::actingAs($leader);
        $this->postJson("/api/projects/{$p->id}/archive")->assertOk();
        $this->postJson("/api/projects/{$p->id}/tasks", ['title' => 'Baru'])->assertStatus(409);
    }

    public function test_leader_transfer_demotes_old_leader(): void
    {
        $leader = $this->user();
        $member = $this->user();
        $p = $this->project($leader, [$member]);

        Sanctum::actingAs($leader);
        $this->patchJson("/api/projects/{$p->id}/members/{$member->id}", ['role' => 'leader'])->assertOk();

        $roles = DB::table('project_members')->where('project_id', $p->id)->pluck('role', 'user_id');
        $this->assertSame('leader', $roles[$member->id]);
        $this->assertSame('member', $roles[$leader->id]);
        $this->assertSame(1, $roles->filter(fn ($r) => $r === 'leader')->count());
    }

    public function test_leader_cannot_be_removed(): void
    {
        $leader = $this->user();
        $p = $this->project($leader);

        Sanctum::actingAs($leader);
        $this->deleteJson("/api/projects/{$p->id}/members/{$leader->id}")->assertStatus(409);
    }

    public function test_removing_member_unassigns_their_tasks(): void
    {
        $leader = $this->user();
        $member = $this->user();
        $p = $this->project($leader, [$member]);
        $task = $p->tasks()->create(['title' => 'T', 'status' => 'todo', 'created_by' => $leader->id]);
        $task->assignees()->sync([$member->id]);

        Sanctum::actingAs($leader);
        $this->deleteJson("/api/projects/{$p->id}/members/{$member->id}")->assertNoContent();

        $this->assertDatabaseMissing('task_assignees', ['task_id' => $task->id, 'user_id' => $member->id]);
        $this->assertDatabaseMissing('project_members', ['project_id' => $p->id, 'user_id' => $member->id]);
    }

    public function test_member_gets_notification_and_can_mark_all_read(): void
    {
        $leader = $this->user();
        $member = $this->user();
        $p = $this->project($leader);

        Sanctum::actingAs($leader);
        $this->postJson("/api/projects/{$p->id}/members", ['user_id' => $member->id])->assertStatus(201);

        Sanctum::actingAs($member);
        $this->getJson('/api/notifications')->assertOk()->assertJsonPath('unread', 1);
        $this->postJson('/api/notifications/read-all')->assertNoContent();
        $this->getJson('/api/notifications')->assertOk()->assertJsonPath('unread', 0);
    }

    public function test_comment_delete_allowed_for_author_and_leader_only(): void
    {
        $leader = $this->user();
        $a = $this->user();
        $b = $this->user();
        $p = $this->project($leader, [$a, $b]);
        $task = $p->tasks()->create(['title' => 'T', 'status' => 'todo', 'created_by' => $leader->id]);
        $task->assignees()->sync([$a->id]);

        Sanctum::actingAs($a);
        $id = $this->postJson("/api/tasks/{$task->id}/comments", ['body' => 'Halo'])->assertStatus(201)->json('data.id');

        Sanctum::actingAs($b);
        $this->deleteJson("/api/comments/{$id}")->assertStatus(403);

        Sanctum::actingAs($leader);
        $this->deleteJson("/api/comments/{$id}")->assertNoContent();
        $this->assertDatabaseMissing('comments', ['id' => $id]);
    }

    public function test_task_list_is_sorted_with_done_last(): void
    {
        $leader = $this->user();
        $p = $this->project($leader);
        $done = $p->tasks()->create(['title' => 'Selesai', 'deadline' => now()->subDays(9)->toDateString(), 'status' => 'done', 'created_by' => $leader->id]);
        $open = $p->tasks()->create(['title' => 'Terbuka', 'deadline' => now()->addDays(30)->toDateString(), 'status' => 'todo', 'created_by' => $leader->id]);

        Sanctum::actingAs($leader);
        $ids = array_column($this->getJson("/api/projects/{$p->id}/tasks")->assertOk()->json('data'), 'id');
        $this->assertSame([$open->id, $done->id], $ids);
    }
}
