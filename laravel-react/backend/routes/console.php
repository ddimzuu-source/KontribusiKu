<?php

use Illuminate\Support\Facades\Schedule;

// Pengingat deadline dikirim sekali sehari. Di server, scheduler harus jalan (cron: php artisan schedule:run tiap menit).
Schedule::command('kk:remind-deadlines')->dailyAt('07:00');
