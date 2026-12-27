<?php

namespace Database\Seeders;

use App\Models\ActivityLog;
use App\Models\Message;
use App\Models\Project;
use App\Models\Submission;
use App\Models\Task;
use App\Models\TaskReview;
use App\Models\User;
use App\Notifications\AppNotification;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Semua akun contoh memakai password: password123 (hanya untuk pengembangan).
        $admin = User::create(['name' => 'Admin', 'email' => 'admin@kontribusiku.test', 'password' => 'password123', 'role' => 'admin', 'is_active' => true]);

        $names = [
            'Dimas Darmawan', 'Muhammad Falih Fakhri', 'Ahsani Taqwim Sabiq',
            'Alfianus Fierik Feto', 'Reva Pramnesti Inderasari', 'Azalea Zora Ammara',
        ];
        $users = collect($names)->map(fn ($n, $i) => User::create([
            'name' => $n,
            'email' => 'anggota' . ($i + 1) . '@kontribusiku.test',
            'password' => 'password123',
            'role' => 'user',
            'is_active' => true,
        ]));
        [$dimas, $falih, $ahsani, $alfianus, $reva, $azalea] = $users->all();

        $today = Carbon::today();

        // Proyek 1: dipimpin Dimas (leader), semua anggota.
        $p1 = Project::create(['title' => 'UAS Pemrograman Web', 'description' => 'Aplikasi KontribusiKu', 'deadline' => $today->copy()->addDays(20), 'status' => 'active', 'created_by' => $dimas->id]);
        $p1->members()->attach($dimas->id, ['role' => 'leader']);
        $p1->members()->attach($users->slice(1)->pluck('id')->all(), ['role' => 'member']);

        $t1 = $p1->tasks()->create(['title' => 'Rancang skema database', 'description' => 'ERD dan tabel utama', 'deadline' => $today->copy()->subDays(2), 'status' => 'submitted', 'created_by' => $dimas->id]);
        $t1->assignees()->sync([$falih->id]);
        $t2 = $p1->tasks()->create(['title' => 'Buat halaman login', 'description' => 'Form login dan validasi', 'deadline' => $today->copy()->addDay(), 'status' => 'in_progress', 'created_by' => $dimas->id]);
        $t2->assignees()->sync([$ahsani->id]);
        $t3 = $p1->tasks()->create(['title' => 'Integrasi API tugas', 'description' => 'Hubungkan halaman Tugas ke API', 'deadline' => $today->copy()->addDays(10), 'status' => 'todo', 'created_by' => $dimas->id]);
        $t3->assignees()->sync([$alfianus->id, $reva->id]);
        $t4 = $p1->tasks()->create(['title' => 'Laporan UTS', 'description' => 'Susun PDF laporan', 'deadline' => $today->copy()->subDays(5), 'status' => 'done', 'completed_at' => $today->copy()->subDays(6), 'created_by' => $dimas->id]);
        $t4->assignees()->sync([$azalea->id]);

        // Pengumpulan & review
        $s1 = Submission::create(['task_id' => $t1->id, 'user_id' => $falih->id, 'version' => 1, 'type' => 'link', 'link_url' => 'https://example.com/erd', 'note' => 'ERD v1', 'status' => 'revision']);
        TaskReview::create(['submission_id' => $s1->id, 'reviewer_id' => $dimas->id, 'decision' => 'revision', 'note' => 'Tambahkan relasi project_members.']);
        $t1->update(['status' => 'revision']);
        $s2 = Submission::create(['task_id' => $t1->id, 'user_id' => $falih->id, 'version' => 2, 'type' => 'link', 'link_url' => 'https://example.com/erd-v2', 'note' => 'ERD v2', 'status' => 'pending']);
        $t1->update(['status' => 'submitted']);

        $s3 = Submission::create(['task_id' => $t4->id, 'user_id' => $azalea->id, 'version' => 1, 'type' => 'link', 'link_url' => 'https://example.com/laporan', 'status' => 'approved']);
        TaskReview::create(['submission_id' => $s3->id, 'reviewer_id' => $dimas->id, 'decision' => 'approved']);

        // Komentar
        $t2->comments()->create(['user_id' => $reva->id, 'body' => 'Validasi email sebaiknya sekalian di sisi server.']);
        $p1->comments()->create(['user_id' => $dimas->id, 'body' => 'Selamat bekerja! Deadline tugas skema saya majukan.']);

        // Chat
        Message::create(['project_id' => $p1->id, 'user_id' => $dimas->id, 'body' => 'Halo semua, cek tugas yang di-pin dulu ya.']);
        Message::create(['project_id' => $p1->id, 'user_id' => $falih->id, 'body' => 'Siap, ERD v2 sudah saya kumpulkan.']);

        // Notifikasi contoh untuk leader
        $dimas->notify(new AppNotification('Pengumpulan baru perlu direview', 'Rancang skema database', "/tugas/{$t1->id}"));

        // Riwayat aktivitas proyek 1 (agar dashboard dan riwayat tidak kosong)
        $logs = [
            [$dimas, 'project.created', $p1->title],
            [$dimas, 'member.added', $falih->name],
            [$dimas, 'member.added', $ahsani->name],
            [$dimas, 'member.added', $alfianus->name],
            [$dimas, 'member.added', $reva->name],
            [$dimas, 'member.added', $azalea->name],
            [$dimas, 'task.created', $t1->title],
            [$dimas, 'task.created', $t2->title],
            [$dimas, 'task.created', $t3->title],
            [$dimas, 'task.created', $t4->title],
            [$azalea, 'submission.created', $t4->title.' v1'],
            [$dimas, 'submission.reviewed', $t4->title.': approved'],
            [$falih, 'submission.created', $t1->title.' v1'],
            [$dimas, 'submission.reviewed', $t1->title.': revision'],
            [$falih, 'submission.created', $t1->title.' v2'],
        ];
        foreach ($logs as [$actor, $action, $detail]) {
            ActivityLog::create(['project_id' => $p1->id, 'user_id' => $actor->id, 'action' => $action, 'detail' => $detail]);
        }

        // Proyek 2: dipimpin Reva, Dimas sebagai anggota.
        $p2 = Project::create(['title' => 'Kelompok Riset Kecil', 'description' => 'Contoh proyek kedua', 'deadline' => $today->copy()->addDays(40), 'status' => 'active', 'created_by' => $reva->id]);
        $p2->members()->attach($reva->id, ['role' => 'leader']);
        $p2->members()->attach([$dimas->id, $ahsani->id], ['role' => 'member']);
        $u = $p2->tasks()->create(['title' => 'Kumpulkan referensi', 'deadline' => $today->copy()->addDays(2), 'status' => 'todo', 'created_by' => $reva->id]);
        $u->assignees()->sync([$dimas->id]);
    }
}
