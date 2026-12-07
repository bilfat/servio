<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

/**
 * Persistent notification record for a Servio customer or internal role actor.
 */
class NotificationRecord extends Model
{
    use HasUuids;

    public const CATEGORY_ORDER = 'ORDER';
    public const CATEGORY_PAYMENT = 'PAYMENT';
    public const CATEGORY_WARRANTY = 'WARRANTY';
    public const CATEGORY_CHAT = 'CHAT';
    public const CATEGORY_SYSTEM = 'SYSTEM';

    public const CATEGORIES = [
        self::CATEGORY_ORDER,
        self::CATEGORY_PAYMENT,
        self::CATEGORY_WARRANTY,
        self::CATEGORY_CHAT,
        self::CATEGORY_SYSTEM,
    ];

    protected $table = 'notifications';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'recipient_user_id',
        'recipient_role',
        'category',
        'event_type',
        'source_service',
        'dedup_key',
        'title',
        'summary',
        'target_route',
        'badge_label',
        'metadata',
        'is_read',
        'read_at',
    ];

    protected function casts(): array
    {
        return [
            'metadata' => 'array',
            'is_read' => 'boolean',
            'read_at' => 'datetime',
        ];
    }
}
