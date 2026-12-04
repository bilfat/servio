<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class ServiceDefinition extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'service_definitions';

    protected $fillable = [
        'id',
        'code',
        'name',
        'normalized_name',
        'category_id',
        'subcategory_id',
        'description',
        'status',
        'created_by_user_id',
        'lock_version',
    ];

    protected function casts(): array
    {
        return [
            'lock_version' => 'integer',
        ];
    }

    public function capabilities(): BelongsToMany
    {
        return $this->belongsToMany(
            Capability::class,
            'service_definition_capabilities',
            'definition_id',
            'capability_id'
        )->withTimestamps();
    }

    public function media(): HasMany
    {
        return $this->hasMany(ServiceDefinitionMedia::class, 'definition_id');
    }

    public function offerings(): HasMany
    {
        return $this->hasMany(ServiceOffering::class, 'service_definition_id');
    }

    public function requests(): HasMany
    {
        return $this->hasMany(ServiceDefinitionRequest::class, 'fulfilled_definition_id');
    }

    public function isActive(): bool
    {
        return $this->status === 'ACTIVE';
    }

    /**
     * Normalize display spacing (trim edges, collapse multiple whitespace chars).
     */
    public static function sanitizeDisplayName(string $name): string
    {
        $collapsed = preg_replace('/\s+/u', ' ', trim($name));

        return $collapsed !== null ? $collapsed : trim($name);
    }

    /**
     * Canonical comparison key (lowercase, whitespace-collapsed, case-insensitive).
     */
    public static function normalizeCanonicalName(string $name): string
    {
        return mb_strtolower(self::sanitizeDisplayName($name), 'UTF-8');
    }

    /**
     * Find any globally conflicting master service definition regardless of category/subcategory.
     */
    public static function findGlobalDuplicate(string $name, ?string $excludeId = null): ?self
    {
        $normalized = self::normalizeCanonicalName($name);
        if ($normalized === '') {
            return null;
        }

        $query = static::query()->where('normalized_name', $normalized);

        if ($excludeId !== null && $excludeId !== '') {
            $query->where('id', '!=', $excludeId);
        }

        return $query->first();
    }
}
