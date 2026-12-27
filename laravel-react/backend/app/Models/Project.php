<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;

class Project extends Model
{
    protected $fillable = ['title', 'description', 'deadline', 'status', 'created_by'];

    protected $casts = ['deadline' => 'date:Y-m-d'];

    public function members(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'project_members')->withPivot('role')->withTimestamps();
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class);
    }

    public function messages(): HasMany
    {
        return $this->hasMany(Message::class);
    }

    public function comments(): MorphMany
    {
        return $this->morphMany(Comment::class, 'commentable');
    }

    public function toApi(?string $myRole = null, bool $withMembers = true): array
    {
        $data = [
            'id' => $this->id,
            'title' => $this->title,
            'description' => $this->description,
            'deadline' => $this->deadline?->format('Y-m-d'),
            'status' => $this->status,
            'my_role' => $myRole,
            'tasks_count' => $this->tasks_count ?? $this->tasks()->count(),
            'done_count' => $this->done_count ?? $this->tasks()->where('status', 'done')->count(),
        ];
        if ($withMembers) {
            $data['members'] = $this->members->map(fn ($u) => [
                'id' => $u->id, 'name' => $u->name, 'email' => $u->email, 'role' => $u->pivot->role,
            ])->values();
        }
        return $data;
    }
}
