<?php

declare(strict_types=1);

namespace Tests;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    use RefreshDatabase;

    protected string $gatewayKey = 'servio_local_gateway_key_2026';
    protected string $internalServiceKey = 'servio_local_internal_service_key_2026';

    protected function gatewayHeaders(
        string $userId,
        string $role = 'CUSTOMER',
        ?string $gatewayKey = null
    ): array {
        return [
            'X-Gateway-Key' => $gatewayKey ?? $this->gatewayKey,
            'X-Actor-User-Id' => $userId,
            'X-Actor-Role' => $role,
            'Accept' => 'application/json',
        ];
    }

    protected function internalHeaders(?string $internalKey = null): array
    {
        return [
            'X-Internal-Service-Key' => $internalKey ?? $this->internalServiceKey,
            'Accept' => 'application/json',
        ];
    }
}
