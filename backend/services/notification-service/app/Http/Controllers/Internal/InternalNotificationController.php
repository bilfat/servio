<?php

declare(strict_types=1);

namespace App\Http\Controllers\Internal;

use App\Models\NotificationRecord;
use App\Services\NotificationFeedService;
use App\Services\OutboxEventMapper;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class InternalNotificationController
{
    public function __construct(
        private readonly NotificationFeedService $feedService,
        private readonly OutboxEventMapper $outboxMapper
    ) {}

    public function ingest(Request $request): JsonResponse
    {
        $isBatch = $request->has('items');

        if ($isBatch) {
            $validated = $request->validate([
                'items' => ['required', 'array', 'min:1', 'max:100'],
                ...$this->itemValidationRules('items.*.'),
            ]);
            $items = $validated['items'];
        } else {
            $validated = $request->validate($this->itemValidationRules());
            $items = [$validated];
        }

        $records = [];
        $createdCount = 0;
        $deduplicatedCount = 0;

        foreach ($items as $item) {
            $result = $this->feedService->ingestOne($item);
            $records[] = $result['record'];
            if ($result['created']) {
                $createdCount++;
            } else {
                $deduplicatedCount++;
            }
        }

        $status = $createdCount > 0 ? 201 : 200;

        if ($isBatch) {
            return ApiResponse::success([
                'items' => $records,
                'created_count' => $createdCount,
                'deduplicated_count' => $deduplicatedCount,
            ], $status);
        }

        return ApiResponse::success([
            'item' => $records[0],
            'deduplicated' => $createdCount === 0,
            'created_count' => $createdCount,
            'deduplicated_count' => $deduplicatedCount,
        ], $status);
    }

    public function ingestEvent(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'event_id' => ['required', 'string', 'max:150'],
            'event_type' => ['required', 'string', 'max:120'],
            'aggregate_type' => ['nullable', 'string', 'max:80'],
            'aggregate_id' => ['nullable', 'string', 'max:80'],
            'payload' => ['nullable', 'array'],
        ]);

        $mapped = $this->outboxMapper->map(
            eventId: (string) $validated['event_id'],
            eventType: (string) $validated['event_type'],
            aggregateType: $validated['aggregate_type'] ?? null,
            aggregateId: $validated['aggregate_id'] ?? null,
            payload: $validated['payload'] ?? [],
        );

        if ($mapped === null) {
            return ApiResponse::success([
                'skipped' => true,
                'reason' => 'missing_recipient',
            ], 200);
        }

        $result = $this->feedService->ingestOne($mapped);

        return ApiResponse::success([
            'skipped' => false,
            'deduplicated' => !$result['created'],
            'item' => $result['record'],
        ], $result['created'] ? 201 : 200);
    }

    private function itemValidationRules(string $prefix = ''): array
    {
        return [
            "{$prefix}recipient_user_id" => ['required', 'string', 'max:36'],
            "{$prefix}recipient_role" => ['nullable', 'string', 'max:40'],
            "{$prefix}category" => ['required', 'string', Rule::in(NotificationRecord::CATEGORIES)],
            "{$prefix}event_type" => ['required', 'string', 'max:120'],
            "{$prefix}source_service" => ['nullable', 'string', 'max:60'],
            "{$prefix}dedup_key" => ['nullable', 'string', 'max:160'],
            "{$prefix}title" => ['required', 'string', 'max:200'],
            "{$prefix}summary" => ['required', 'string'],
            "{$prefix}target_route" => ['nullable', 'string', 'max:255'],
            "{$prefix}badge_label" => ['nullable', 'string', 'max:60'],
            "{$prefix}metadata" => ['nullable', 'array'],
        ];
    }
}
