<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class HealthController
{
    public function __invoke(): JsonResponse
    {
        return ApiResponse::success([
            'service' => 'notification-service',
            'status' => 'UP',
            'port' => (int) config('notification.port', 8010),
            'timestamp' => now()->toIso8601String(),
        ]);
    }
}
