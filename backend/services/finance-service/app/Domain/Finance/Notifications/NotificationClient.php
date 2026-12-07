<?php

declare(strict_types=1);

namespace App\Domain\Finance\Notifications;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class NotificationClient
{
    public function dispatchAfterCommit(array $payload): void
    {
        $maxSafeLevel = app()->runningUnitTests() ? 1 : 0;
        if (DB::transactionLevel() <= $maxSafeLevel) {
            $this->dispatch($payload);
            return;
        }

        DB::afterCommit(function () use ($payload): void {
            $this->dispatch($payload);
        });
    }

    public function dispatch(array $payload): void
    {
        $recipientUserId = trim((string) ($payload['recipient_user_id'] ?? ''));
        if ($recipientUserId === '') {
            return;
        }

        $baseUrl = rtrim((string) config('finance.services.notification.base_url', 'http://127.0.0.1:8010'), '/');
        $internalKey = (string) config('finance.services.notification.internal_key', '');
        $timeoutMs = (int) config('finance.services.notification.timeout_ms', 2000);
        $timeoutSeconds = max(1, (int) ceil($timeoutMs / 1000));

        if ($baseUrl === '' || $internalKey === '') {
            Log::warning('Finance NotificationClient: notification service config is incomplete.');
            return;
        }

        try {
            $response = Http::timeout($timeoutSeconds)
                ->withHeaders([
                    'X-Internal-Service-Key' => $internalKey,
                    'X-Source-Service' => 'finance-service',
                    'Accept' => 'application/json',
                ])
                ->post("{$baseUrl}/internal/v1/notifications", $payload);

            if (!$response->successful()) {
                Log::warning('Finance NotificationClient: notification-service returned non-2xx', [
                    'status' => $response->status(),
                    'dedup_key' => $payload['dedup_key'] ?? null,
                    'recipient_user_id' => $recipientUserId,
                ]);
            }
        } catch (\Throwable $e) {
            Log::warning('Finance NotificationClient: failed to dispatch notification: ' . $e->getMessage(), [
                'dedup_key' => $payload['dedup_key'] ?? null,
                'recipient_user_id' => $recipientUserId,
            ]);
        }
    }
}
