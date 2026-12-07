<?php

declare(strict_types=1);

namespace App\Infrastructure\Identity;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * HTTP client for introspecting Bearer/cookie session tokens against Identity Service (:8001).
 */
class IdentityServiceClient
{
    private string $baseUrl;
    private ?string $internalKey;
    private float $timeoutMs;

    public function __construct()
    {
        $this->baseUrl = rtrim(
            (string) (config('notification.services.identity.base_url') ?: config('services.identity.base_url', 'http://127.0.0.1:8001')),
            '/'
        );
        $this->internalKey = config('notification.services.identity.internal_key')
            ?: config('notification.internal_service_key')
            ?: config('services.identity.internal_key');
        $this->timeoutMs = (float) (config('notification.services.identity.timeout_ms') ?: config('services.identity.timeout_ms', 1500));
    }

    /**
     * Introspect a Bearer token or session reference against Identity Service (:8001).
     */
    public function introspectSession(string $sessionReference): ?array
    {
        if (empty($this->internalKey)) {
            Log::error('IdentityServiceClient: internal_key is not configured for introspectSession.');
            return null;
        }

        try {
            $response = Http::withHeaders([
                'X-Internal-Service-Key' => (string) $this->internalKey,
                'Accept' => 'application/json',
            ])
                ->timeout(max(0.2, $this->timeoutMs / 1000))
                ->post("{$this->baseUrl}/internal/v1/auth/sessions/introspect", [
                    'session_reference' => $sessionReference,
                ]);

            if ($response->successful()) {
                $data = $response->json('data');
                if (is_array($data) && !empty($data['active'])) {
                    return $data;
                }
            }
        } catch (Throwable $e) {
            Log::warning("IdentityServiceClient: introspectSession failed: {$e->getMessage()}");
        }

        return null;
    }
}
