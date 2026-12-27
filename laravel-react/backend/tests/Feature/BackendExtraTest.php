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

    public function test_project_must_be_archived_before_delete(): void
    {
        $leader = $this->user();
        $p = $this->project($leader);

        Sanctum::actingAs($leader);
        $this->deleteJson("/api/projects/{$p->id}")->assertStatus(409);
        $this->assertDatabaseHas('projects', ['id' => $p->id]);

        $this->postJson("/api/projects/{$p->id}/archive")->assertOk();
        $this->deleteJson("/api/projects/{$p->id}")->assertNoContent();
        $this->assertDatabaseMissing('projects', ['id' => $p->id]);
    }

    public function test_deadline_reminder_sent_once_per_day_to_assignees(): void
    {
        $leader = $this->user();
        $member = $this->user();
        $p = $this->project($leader, [$member]);
        $task = $p->tasks()->create([
            'title' => 'Laporan BAB 2',
            'deadline' => now()->addDay()->toDateString(),
            'status' => 'todo',
            'created_by' => $leader->id,
        ]);
        $task->assignees()->sync([$member->id]);

        // Tugas dengan deadline jauh di depan dan tugas yang sudah selesai tidak diingatkan.
        $far = $p->tasks()->create(['title' => 'Jauh', 'deadline' => now()->addDays(30)->toDateString(), 'status' => 'todo', 'created_by' => $leader->id]);
        $far->assignees()->sync([$member->id]);
        $doneTask = $p->tasks()->create(['title' => 'Selesai', 'deadline' => now()->addDay()->toDateString(), 'status' => 'done', 'created_by' => $leader->id]);
        $doneTask->assignees()->sync([$member->id]);

        $this->artisan('kk:remind-deadlines')->assertSuccessful();
        $this->artisan('kk:remind-deadlines')->assertSuccessful();

        $notes = DB::table('notifications')->where('notifiable_id', $member->id)->get();
        $this->assertCount(1, $notes);
        $this->assertStringContainsString('Laporan BAB 2', json_decode($notes->first()->data, true)['body']);
    }

    public function test_comments_are_recorded_in_activity_log(): void
    {
        $leader = $this->user();
        $p = $this->project($leader);

        Sanctum::actingAs($leader);
        $this->postJson("/api/projects/{$p->id}/comments", ['body' => 'Pengumuman uji'])->assertStatus(201);

        $this->assertDatabaseHas('activity_logs', [
            'project_id' => $p->id,
            'user_id' => $leader->id,
            'action' => 'comment.created',
        ]);
    }

    public function test_comment_list_paginates_only_when_page_is_given(): void
    {
        $leader = $this->user();
        $p = $this->project($leader);

        Sanctum::actingAs($leader);
        for ($i = 1; $i <= 3; $i++) {
            $this->postJson("/api/projects/{$p->id}/comments", ['body' => "Pengumuman {$i}"])->assertStatus(201);
        }

        // Tanpa ?page= tetap daftar penuh dan tanpa meta.
        $this->getJson("/api/projects/{$p->id}/comments")->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonMissingPath('meta');

        $this->getJson("/api/projects/{$p->id}/comments?page=2&per_page=2")->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('meta.last_page', 2)
            ->assertJsonPath('meta.current_page', 2);
    }

    public function test_task_list_paginates_in_auto_pin_order(): void
    {
        $leader = $this->user();
        $p = $this->project($leader);
        foreach (['A', 'B', 'C'] as $i => $title) {
            $p->tasks()->create(['title' => $title, 'deadline' => now()->addDays(20 + $i)->toDateString(), 'status' => 'todo', 'created_by' => $leader->id]);
        }

        Sanctum::actingAs($leader);
        $this->getJson("/api/projects/{$p->id}/tasks?page=1&per_page=2")->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.title', 'A')
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('meta.last_page', 2);

        $this->getJson("/api/projects/{$p->id}/tasks?page=2&per_page=2")->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'C');
    }

    public function test_register_only_accepts_campus_email_when_configured(): void
    {
        config(['kontribusiku.allowed_email_domains' => ['univ.ac.id']]);
        $payload = fn (string $email) => [
            'name' => 'Mahasiswa',
            'email' => $email,
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ];

        $this->postJson('/api/auth/register', $payload('orang@gmail.com'))
            ->assertStatus(422)
            ->assertJsonValidationErrors('email');
        $this->postJson('/api/auth/register', $payload('orang@univ.ac.id'))->assertStatus(201);
        $this->postJson('/api/auth/register', $payload('dosen@mahasiswa.univ.ac.id'))->assertStatus(201);
    }

    public function test_login_requires_campus_email_except_admin(): void
    {
        config(['kontribusiku.allowed_email_domains' => ['univ.ac.id']]);
        User::factory()->create(['email' => 'mhs@univ.ac.id', 'password' => 'password123']);
        User::factory()->create(['email' => 'orang@gmail.com', 'password' => 'password123']);
        User::factory()->create(['email' => 'admin@gmail.com', 'password' => 'password123', 'role' => 'admin']);

        $this->postJson('/api/auth/login', ['email' => 'mhs@univ.ac.id', 'password' => 'password123'])->assertOk();
        $this->postJson('/api/auth/login', ['email' => 'orang@gmail.com', 'password' => 'password123'])->assertStatus(403);
        $this->postJson('/api/auth/login', ['email' => 'admin@gmail.com', 'password' => 'password123'])->assertOk();
    }
}
