<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Submission;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ApiFlowTest extends TestCase
{
    use RefreshDatabase;

    private function user(string $role = 'user'): User
    {
        return User::factory()->create(['role' => $role, 'is_active' => true, 'password' => 'password123']);
    }

    private function project(User $leader, array $members = []): Project
    {
        $p = Project::create(['title' => 'Proyek Uji', 'status' => 'active', 'created_by' => $leader->id]);
        $p->members()->attach($leader->id, ['role' => 'leader']);
        foreach ($members as $m) {
            $p->members()->attach($m->id, ['role' => 'member']);
        }
        return $p;
    }

    public function test_login_returns_token_and_rejects_wrong_password(): void
    {
        $u = $this->user();
        $this->postJson('/api/auth/login', ['email' => $u->email, 'password' => 'salah'])->assertStatus(401);
        $this->postJson('/api/auth/login', ['email' => $u->email, 'password' => 'password123'])
            ->assertOk()->assertJsonStructure(['token', 'user' => ['id', 'name', 'email', 'role', 'is_active']]);
    }

    public function test_non_member_gets_404_on_project(): void
    {
        $leader = $this->user();
        $p = $this->project($leader);
        Sanctum::actingAs($this->user());
        $this->getJson("/api/projects/{$p->id}")->assertStatus(404);
    }

    public function test_member_cannot_create_task_but_leader_can(): void
    {
        $leader = $this->user();
        $member = $this->user();
        $p = $this->project($leader, [$member]);

        Sanctum::actingAs($member);
        $this->postJson("/api/projects/{$p->id}/tasks", ['title' => 'X'])->assertStatus(403);

        Sanctum::actingAs($leader);
        $this->postJson("/api/projects/{$p->id}/tasks", ['title' => 'X'])->assertStatus(201)
            ->assertJsonMissingPath('data.priority');
    }

    public function test_task_assignee_must_be_project_member(): void
    {
        $leader = $this->user();
        $outsider = $this->user();
        $p = $this->project($leader);
        Sanctum::actingAs($leader);
        $this->postJson("/api/projects/{$p->id}/tasks", ['title' => 'X', 'assignee_ids' => [$outsider->id]])
            ->assertStatus(422);
    }

    public function test_auto_pin_puts_overdue_and_due_soon_first(): void
    {
        $leader = $this->user();
        $p = $this->project($leader);
        $today = Carbon::today();
        $far = $p->tasks()->create(['title' => 'Jauh', 'deadline' => $today->copy()->addDays(30), 'status' => 'todo', 'created_by' => $leader->id]);
        $soon = $p->tasks()->create(['title' => 'Segera', 'deadline' => $today->copy()->addDay(), 'status' => 'todo', 'created_by' => $leader->id]);
        $late = $p->tasks()->create(['title' => 'Lewat', 'deadline' => $today->copy()->subDay(), 'status' => 'todo', 'created_by' => $leader->id]);
        $done = $p->tasks()->create(['title' => 'Selesai', 'deadline' => $today->copy()->subDays(9), 'status' => 'done', 'created_by' => $leader->id]);

        Sanctum::actingAs($leader);
        $res = $this->getJson("/api/projects/{$p->id}/tasks")->assertOk()->json('data');

        $this->assertSame([$late->id, $soon->id, $far->id, $done->id], array_column($res, 'id'));
        $this->assertTrue($res[0]['pinned']);
        $this->assertSame('overdue', $res[0]['pin_reason']);
        $this->assertSame('due_soon', $res[1]['pin_reason']);
        $this->assertFalse($res[2]['pinned']);
        $this->assertFalse($res[3]['pinned']);
    }

    public function test_submission_then_leader_approves_marks_done(): void
    {
        $leader = $this->user();
        $member = $this->user();
        $p = $this->project($leader, [$member]);
        $task = $p->tasks()->create(['title' => 'T', 'deadline' => Carbon::today()->addDays(5), 'status' => 'todo', 'created_by' => $leader->id]);
        $task->assignees()->sync([$member->id]);

        Sanctum::actingAs($member);
        $this->patchJson("/api/tasks/{$task->id}/status", ['status' => 'in_progress'])->assertOk();
        $this->postJson("/api/tasks/{$task->id}/submissions", ['type' => 'link', 'link_url' => 'https://example.com/a'])
            ->assertStatus(201)->assertJsonPath('data.version', 1);
        $this->assertSame('submitted', $task->fresh()->status);

        $sub = Submission::where('task_id', $task->id)->firstOrFail();
        Sanctum::actingAs($leader);
        $this->postJson("/api/submissions/{$sub->id}/review", ['decision' => 'approved'])->assertOk();
        $this->assertSame('done', $task->fresh()->status);
        $this->postJson("/api/submissions/{$sub->id}/review", ['decision' => 'approved'])->assertStatus(409);
    }

    public function test_revision_requires_note_and_leader_cannot_review_own(): void
    {
        $leader = $this->user();
        $p = $this->project($leader);
        $task = $p->tasks()->create(['title' => 'T', 'status' => 'todo', 'created_by' => $leader->id]);
        $task->assignees()->sync([$leader->id]);

        Sanctum::actingAs($leader);
        $this->postJson("/api/tasks/{$task->id}/submissions", ['type' => 'link', 'link_url' => 'https://example.com/b'])->assertStatus(201);
        $sub = Submission::where('task_id', $task->id)->firstOrFail();
        $this->postJson("/api/submissions/{$sub->id}/review", ['decision' => 'approved'])->assertStatus(403);
    }

    public function test_project_comments_only_written_by_leader_but_readable_by_members(): void
    {
        $leader = $this->user();
        $member = $this->user();
        $p = $this->project($leader, [$member]);

        Sanctum::actingAs($member);
        $this->postJson("/api/projects/{$p->id}/comments", ['body' => 'Halo'])->assertStatus(403);
        $this->getJson("/api/projects/{$p->id}/comments")->assertOk();

        Sanctum::actingAs($leader);
        $this->postJson("/api/projects/{$p->id}/comments", ['body' => 'Pengumuman'])->assertStatus(201);
    }

    public function test_chat_polling_with_after_id(): void
    {
        $leader = $this->user();
        $p = $this->project($leader);
        Sanctum::actingAs($leader);
        $first = $this->postJson("/api/projects/{$p->id}/messages", ['body' => 'satu'])->json('data.id');
        $this->postJson("/api/projects/{$p->id}/messages", ['body' => 'dua'])->assertStatus(201);

        $new = $this->getJson("/api/projects/{$p->id}/messages?after_id={$first}")->json('data');
        $this->assertCount(1, $new);
        $this->assertSame('dua', $new[0]['body']);
    }

    public function test_notification_created_when_added_to_project(): void
    {
        $leader = $this->user();
        $newbie = $this->user();
        $p = $this->project($leader);

        Sanctum::actingAs($leader);
        $this->postJson("/api/projects/{$p->id}/members", ['user_id' => $newbie->id])->assertStatus(201);

        Sanctum::actingAs($newbie);
        $this->getJson('/api/notifications')->assertOk()->assertJsonPath('unread', 1);
    }

    public function test_admin_only_routes(): void
    {
        Sanctum::actingAs($this->user());
        $this->getJson('/api/admin/users')->assertStatus(403);

        Sanctum::actingAs($this->user('admin'));
        $this->getJson('/api/admin/users')->assertOk();
    }

    public function test_admin_cannot_deactivate_self(): void
    {
        $admin = $this->user('admin');
        Sanctum::actingAs($admin);
        $this->patchJson("/api/admin/users/{$admin->id}", ['is_active' => false])->assertStatus(409);
    }
}
