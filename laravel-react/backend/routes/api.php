<?php

use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CommentController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\MessageController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\ProjectController;
use App\Http\Controllers\Api\ProjectMemberController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\SubmissionController;
use App\Http\Controllers\Api\TaskController;
use App\Models\Comment;
use App\Models\Project;
use App\Models\Submission;
use App\Models\Task;
use App\Models\User;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->group(function () {
    Route::post('register', [AuthController::class, 'register'])->middleware('throttle:10,1');
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:10,1');

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('logout', [AuthController::class, 'logout']);
        Route::get('me', [AuthController::class, 'me']);
    });
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('dashboard', DashboardController::class);

    // Proyek
    Route::get('projects', [ProjectController::class, 'index']);
    Route::post('projects', [ProjectController::class, 'store']);
    Route::get('projects/{project}', [ProjectController::class, 'show']);
    Route::put('projects/{project}', [ProjectController::class, 'update']);
    Route::delete('projects/{project}', [ProjectController::class, 'destroy']);
    Route::post('projects/{project}/archive', [ProjectController::class, 'archive']);
    Route::post('projects/{project}/unarchive', [ProjectController::class, 'unarchive']);

    // Anggota (dikelola di halaman proyek)
    Route::get('users/search', [ProjectMemberController::class, 'search']);
    Route::post('projects/{project}/members', [ProjectMemberController::class, 'store']);
    Route::patch('projects/{project}/members/{user}', [ProjectMemberController::class, 'update']);
    Route::delete('projects/{project}/members/{user}', [ProjectMemberController::class, 'destroy']);

    // Tugas
    Route::get('tasks', [TaskController::class, 'mine']);
    Route::get('projects/{project}/tasks', [TaskController::class, 'index']);
    Route::post('projects/{project}/tasks', [TaskController::class, 'store']);
    Route::get('tasks/{task}', [TaskController::class, 'show']);
    Route::put('tasks/{task}', [TaskController::class, 'update']);
    Route::delete('tasks/{task}', [TaskController::class, 'destroy']);
    Route::patch('tasks/{task}/status', [TaskController::class, 'status']);

    // Pengumpulan & review
    Route::post('tasks/{task}/submissions', [SubmissionController::class, 'store']);
    Route::get('submissions/{submission}/download', [SubmissionController::class, 'download']);
    Route::post('submissions/{submission}/review', [SubmissionController::class, 'review']);

    // Komentar
    Route::get('tasks/{task}/comments', [CommentController::class, 'indexTask']);
    Route::post('tasks/{task}/comments', [CommentController::class, 'storeTask']);
    Route::get('projects/{project}/comments', [CommentController::class, 'indexProject']);
    Route::post('projects/{project}/comments', [CommentController::class, 'storeProject']);
    Route::delete('comments/{comment}', [CommentController::class, 'destroy']);

    // Chat (polling)
    Route::get('projects/{project}/messages', [MessageController::class, 'index']);
    Route::post('projects/{project}/messages', [MessageController::class, 'store'])->middleware('throttle:60,1');

    // Notifikasi
    Route::get('notifications', [NotificationController::class, 'index']);
    Route::post('notifications/read-all', [NotificationController::class, 'readAll']);
    Route::post('notifications/{id}/read', [NotificationController::class, 'read']);

    // Laporan & aktivitas
    Route::get('projects/{project}/report', [ReportController::class, 'show']);
    Route::get('projects/{project}/activity', [ReportController::class, 'activity']);

    // Admin
    Route::middleware('admin')->prefix('admin')->group(function () {
        Route::get('users', [AdminController::class, 'users']);
        Route::patch('users/{user}', [AdminController::class, 'updateUser']);
        Route::get('projects', [AdminController::class, 'projects']);
    });
});
