<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class UserFavorite extends Model
{
    use HasFactory, HasUuids;

    protected $table = 'user_favorites';

    protected $dateFormat = 'Y-m-d H:i:s.u';

    protected $fillable = [
        'id',
        'user_id',
        'target_type',
        'target_id',
        'title',
        'partner_name',
        'price_idr',
        'rating',
        'default_mode',
        'technician_name',
        'last_booked_date',
        'metadata_json',
    ];

    protected $casts = [
        'price_idr' => 'integer',
        'rating' => 'float',
        'metadata_json' => 'array',
    ];

    public function user()
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * Map model attributes to the API favorite response contract.
     */
    public function toApiArray(): array
    {
        return [
            'id' => (string) $this->id,
            'target_type' => (string) $this->target_type,
            'target_id' => (string) $this->target_id,
            'is_service' => $this->target_type === 'SERVICE',
            'title' => (string) $this->title,
            'partner_name' => $this->partner_name,
            'price_idr' => (int) ($this->price_idr ?? 0),
            'rating' => $this->rating !== null ? (float) $this->rating : null,
            'default_mode' => $this->default_mode,
            'technician_name' => $this->technician_name,
            'last_booked_date' => $this->last_booked_date,
            'metadata' => $this->metadata_json,
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
