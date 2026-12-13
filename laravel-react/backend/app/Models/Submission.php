<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Submission extends Model
{
    protected $fillable = ['task_id', 'user_id', 'version', 'type', 'link_url', 'file_path', 'file_name', 'note', 'status'];

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function review(): HasOne
    {
        return $this->hasOne(TaskReview::class);
    }

    public function toApi(): array
    {
        $r = $this->review;
        return [
            'id' => $this->id,
            'task_id' => $this->task_id,
            'version' => $this->version,
            'type' => $this->type,
            'link_url' => $this->link_url,
            'file_name' => $this->file_name,
            'note' => $this->note,
            'status' => $this->status,
            'user' => ['id' => $this->user_id, 'name' => $this->user?->name],
            'created_at' => $this->created_at?->toIso8601String(),
            'review' => $r ? [
                'decision' => $r->decision,
                'note' => $r->note,
                'reviewer' => ['id' => $r->reviewer_id, 'name' => $r->reviewer?->name],
                'created_at' => $r->created_at?->toIso8601String(),
            ] : null,
        ];
    }
}
