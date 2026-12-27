<?php

namespace App\Console\Commands;

use App\Models\Task;
use App\Notifications\AppNotification;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;

class SendDeadlineReminders extends Command
{
    protected $signature = 'kk:remind-deadlines';

    protected $description = 'Kirim notifikasi ke penerima tugas yang sudah lewat atau mendekati deadline';

    public function handle(): int
    {
        $window = (int) config('kontribusiku.pin_window_days', 3);
        $today = Carbon::today();
        $sent = 0;

        Task::with('assignees')
            ->where('status', '!=', 'done')
            ->whereNotNull('deadline')
            ->whereDate('deadline', '<=', $today->copy()->addDays($window)->toDateString())
            ->chunkById(100, function ($tasks) use ($today, &$sent) {
                foreach ($tasks as $task) {
                    $overdue = $task->deadline->copy()->startOfDay()->lt($today);
                    $title = $overdue ? 'Tugas terlambat' : 'Deadline tugas dekat';
                    $body = $overdue
                        ? "{$task->title} sudah lewat deadline"
                        : "{$task->title} deadline {$task->deadline->format('d M Y')}";

                    foreach ($task->assignees as $user) {
                        // Satu pengingat per tugas per penerima per hari, meski perintah dijalankan berulang.
                        $key = "deadline-reminder:{$task->id}:{$user->id}:{$today->toDateString()}";
                        if (Cache::add($key, true, now()->endOfDay())) {
                            $user->notify(new AppNotification($title, $body, "/tugas/{$task->id}"));
                            $sent++;
                        }
                    }
                }
            });

        $this->info("Pengingat terkirim: {$sent}");
        return self::SUCCESS;
    }
}
