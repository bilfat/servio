<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\NotificationRecord;
use Illuminate\Database\QueryException;

/**
 * Application service for querying, reading, and idempotently ingesting notifications.
 */
class NotificationFeedService
{
    public function listForActor(
        string $actorId,
        ?string $category = null,
        bool $unreadOnly = false,
        int $perPage = 30
    ): array {
        $clampedPerPage = max(1, min(50, $perPage));

        $query = NotificationRecord::query()
            ->where('recipient_user_id', $actorId);

        if ($category !== null && $category !== '') {
            $query->where('category', strtoupper($category));
        }

        if ($unreadOnly) {
            $query->where('is_read', false);
        }

        $paginator = $query
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($clampedPerPage);

        return [
            'items' => $paginator->items(),
            'unread_count' => $this->totalUnreadCount($actorId),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'total' => $paginator->total(),
            ],
        ];
    }

    public function unreadSummaryForActor(string $actorId): array
    {
        $byCategory = array_fill_keys(NotificationRecord::CATEGORIES, 0);

        $rows = NotificationRecord::query()
            ->where('recipient_user_id', $actorId)
            ->where('is_read', false)
            ->selectRaw('category, COUNT(*) as aggregate_count')
            ->groupBy('category')
            ->get();

        $total = 0;
        foreach ($rows as $row) {
            $cat = (string) $row->category;
            $count = (int) $row->aggregate_count;
            if (array_key_exists($cat, $byCategory)) {
                $byCategory[$cat] = $count;
            }
            $total += $count;
        }

        return [
            'unread_count' => $total,
            'by_category' => $byCategory,
        ];
    }

    /**
     * Marks a single notification as read if owned by $actorId.
     *
     * @return array{status: 'ok'|'not_found'|'forbidden', item?: NotificationRecord, unread_count?: int}
     */
    public function markAsRead(string $notificationId, string $actorId): array
    {
        $record = NotificationRecord::query()->find($notificationId);
        if (!$record) {
            return ['status' => 'not_found'];
        }

        if ($record->recipient_user_id !== $actorId) {
            return ['status' => 'forbidden'];
        }

        if (!$record->is_read) {
            $record->is_read = true;
            $record->read_at = now();
            $record->save();
        }

        return [
            'status' => 'ok',
            'item' => $record->fresh(),
            'unread_count' => $this->totalUnreadCount($actorId),
        ];
    }

    public function markAllRead(string $actorId, ?string $category = null): array
    {
        $query = NotificationRecord::query()
            ->where('recipient_user_id', $actorId)
            ->where('is_read', false);

        if ($category !== null && $category !== '') {
            $query->where('category', strtoupper($category));
        }

        $now = now();
        $updatedCount = $query->update([
            'is_read' => true,
            'read_at' => $now,
            'updated_at' => $now,
        ]);

        return [
            'updated_count' => $updatedCount,
            'unread_count' => $this->totalUnreadCount($actorId),
        ];
    }

    /**
     * Idempotently inserts a notification record using dedup_key when supplied.
     *
     * @return array{record: NotificationRecord, created: bool}
     */
    public function ingestOne(array $payload): array
    {
        $dedupKey = !empty($payload['dedup_key']) ? (string) $payload['dedup_key'] : null;

        if ($dedupKey !== null) {
            $existing = NotificationRecord::query()->where('dedup_key', $dedupKey)->first();
            if ($existing) {
                return ['record' => $existing, 'created' => false];
            }
        }

        $attributes = [
            'recipient_user_id' => (string) $payload['recipient_user_id'],
            'recipient_role' => strtoupper((string) ($payload['recipient_role'] ?? 'CUSTOMER')),
            'category' => strtoupper((string) $payload['category']),
            'event_type' => (string) $payload['event_type'],
            'source_service' => isset($payload['source_service']) ? (string) $payload['source_service'] : null,
            'dedup_key' => $dedupKey,
            'title' => (string) $payload['title'],
            'summary' => (string) $payload['summary'],
            'target_route' => isset($payload['target_route']) ? (string) $payload['target_route'] : null,
            'badge_label' => isset($payload['badge_label']) ? (string) $payload['badge_label'] : null,
            'metadata' => is_array($payload['metadata'] ?? null) ? $payload['metadata'] : null,
            'is_read' => false,
            'read_at' => null,
        ];

        try {
            $record = NotificationRecord::query()->create($attributes);
            return ['record' => $record, 'created' => true];
        } catch (QueryException $e) {
            if ($dedupKey !== null && $this->isUniqueConstraintViolation($e)) {
                $existing = NotificationRecord::query()->where('dedup_key', $dedupKey)->first();
                if ($existing) {
                    return ['record' => $existing, 'created' => false];
                }
            }
            throw $e;
        }
    }

    public function totalUnreadCount(string $actorId): int
    {
        return NotificationRecord::query()
            ->where('recipient_user_id', $actorId)
            ->where('is_read', false)
            ->count();
    }

    private function isUniqueConstraintViolation(QueryException $e): bool
    {
        $sqlState = (string) ($e->errorInfo[0] ?? $e->getCode());
        return in_array($sqlState, ['23000', '23505', '19'], true)
            || str_contains(strtolower($e->getMessage()), 'unique');
    }
}
