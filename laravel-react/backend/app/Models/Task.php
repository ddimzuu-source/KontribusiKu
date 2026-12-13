<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

class Task extends Model
{
    protected $fillable = ['project_id', 'title', 'description', 'deadline', 'status', 'completed_at', 'created_by'];

    protected $casts = ['deadline' => 'date:Y-m-d', 'completed_at' => 'datetime'];

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function assignees(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'task_assignees')->withTimestamps();
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(Submission::class);
    }

    public function comments(): MorphMany
    {
        return $this->morphMany(Comment::class, 'commentable');
    }

    /** Auto pin: [pinned(bool), reason(null|overdue|due_soon)] */
    public function pin(): array
    {
        if ($this->status === 'done' || !$this->deadline) {
            return [false, null];
        }
        $today = Carbon::today();
        $deadline = $this->deadline->copy()->startOfDay();
        if ($deadline->lt($today)) {
            return [true, 'overdue'];
        }
        $window = (int) config('kontribusiku.pin_window_days', 3);
        if ($today->diffInDays($deadline) <= $window) {
            return [true, 'due_soon'];
        }
        return [false, null];
    }

    public function isLate(): bool
    {
        return $this->status !== 'done' && $this->deadline && $this->deadline->copy()->startOfDay()->lt(Carbon::today());
    }

    /** Urut: overdue, due_soon, lainnya, selesai; lalu deadline naik (kosong terakhir), lalu id. */
    public static function sortAutoPin(Collection $tasks): Collection
    {
        return $tasks->sortBy(function (Task $t) {
            [, $reason] = $t->pin();
            $rank = $t->status === 'done' ? 3 : match ($reason) {
                'overdue' => 0,
                'due_soon' => 1,
                default => 2,
            };
            $deadline = $t->deadline ? $t->deadline->format('Y-m-d') : '9999-12-31';
            return sprintf('%d|%s|%010d', $rank, $deadline, $t->id);
        })->values();
    }

    public function toApi(): array
    {
        [$pinned, $reason] = $this->pin();
        return [
            'id' => $this->id,
            'project_id' => $this->project_id,
            'project_title' => $this->project?->title,
            'title' => $this->title,
            'description' => $this->description,
            'deadline' => $this->deadline?->format('Y-m-d'),
            'status' => $this->status,
            'pinned' => $pinned,
            'pin_reason' => $reason,
            'is_late' => $this->isLate(),
            'assignees' => $this->assignees->map(fn ($u) => ['id' => $u->id, 'name' => $u->name])->values(),
            'comments_count' => $this->comments_count ?? $this->comments()->count(),
            'completed_at' => $this->completed_at?->toIso8601String(),
        ];
    }
}
