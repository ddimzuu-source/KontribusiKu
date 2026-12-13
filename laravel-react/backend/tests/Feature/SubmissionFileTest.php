<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SubmissionFileTest extends TestCase
{
    use RefreshDatabase;

    private function setupProject(): array
    {
        $leader = User::factory()->create(['is_active' => true]);
        $member = User::factory()->create(['is_active' => true]);
        $outsider = User::factory()->create(['is_active' => true]);
        $p = Project::create(['title' => 'Upload', 'status' => 'active', 'created_by' => $leader->id]);
        $p->members()->attach($leader->id, ['role' => 'leader']);
        $p->members()->attach($member->id, ['role' => 'member']);
        $task = $p->tasks()->create(['title' => 'Laporan', 'status' => 'todo', 'created_by' => $leader->id]);
        $task->assignees()->sync([$member->id]);

        return [$leader, $member, $outsider, $task];
    }

    public function test_assignee_uploads_file_and_member_downloads_it(): void
    {
        Storage::fake();
        [, $member, , $task] = $this->setupProject();

        Sanctum::actingAs($member);
        $file = UploadedFile::fake()->create('laporan.pdf', 120, 'application/pdf');
        $this->post("/api/tasks/{$task->id}/submissions", ['type' => 'file', 'file' => $file, 'note' => 'v1'], ['Accept' => 'application/json'])
            ->assertStatus(201)
            ->assertJsonPath('data.type', 'file')
            ->assertJsonPath('data.file_name', 'laporan.pdf')
            ->assertJsonPath('data.version', 1);

        $sub = Submission::where('task_id', $task->id)->firstOrFail();
        Storage::assertExists($sub->file_path);
        $this->assertSame('submitted', $task->fresh()->status);

        $this->get("/api/submissions/{$sub->id}/download")
            ->assertOk()
            ->assertHeader('content-disposition');
    }

    public function test_disallowed_file_type_is_rejected(): void
    {
        Storage::fake();
        [, $member, , $task] = $this->setupProject();

        Sanctum::actingAs($member);
        $bad = UploadedFile::fake()->create('virus.exe', 10);
        $this->post("/api/tasks/{$task->id}/submissions", ['type' => 'file', 'file' => $bad], ['Accept' => 'application/json'])
            ->assertStatus(422);
        $this->assertSame(0, Submission::count());
    }

    public function test_leader_who_is_not_assignee_cannot_upload(): void
    {
        Storage::fake();
        [$leader, , , $task] = $this->setupProject();

        Sanctum::actingAs($leader);
        $file = UploadedFile::fake()->create('laporan.pdf', 50, 'application/pdf');
        $this->post("/api/tasks/{$task->id}/submissions", ['type' => 'file', 'file' => $file], ['Accept' => 'application/json'])
            ->assertStatus(403);
    }

    public function test_outsider_cannot_download(): void
    {
        Storage::fake();
        [, $member, $outsider, $task] = $this->setupProject();

        Sanctum::actingAs($member);
        $file = UploadedFile::fake()->create('laporan.pdf', 50, 'application/pdf');
        $this->post("/api/tasks/{$task->id}/submissions", ['type' => 'file', 'file' => $file], ['Accept' => 'application/json']);
        $sub = Submission::firstOrFail();

        Sanctum::actingAs($outsider);
        $this->get("/api/submissions/{$sub->id}/download")->assertStatus(404);
    }
}
