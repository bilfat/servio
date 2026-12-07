<?php

return [
    'port' => (int) env('NOTIFICATION_SERVICE_PORT', 8010),

    'gateway_key' => env(
        'NOTIFICATION_GATEWAY_KEY',
        env('GATEWAY_INTERNAL_SECRET', env('SERVICE_GATEWAY_KEY', ''))
    ),

    'internal_service_key' => env(
        'NOTIFICATION_INTERNAL_SERVICE_KEY',
        env('SERVICE_INTERNAL_SERVICE_KEY', env('IDENTITY_INTERNAL_SERVICE_KEY', ''))
    ),

    'services' => [
        'identity' => [
            'base_url' => env('IDENTITY_INTERNAL_BASE_URL', 'http://127.0.0.1:8001'),
            'internal_key' => env('IDENTITY_INTERNAL_SERVICE_KEY', env('SERVICE_INTERNAL_SERVICE_KEY', '')),
            'timeout_ms' => (float) env('SERVICE_IDENTITY_TIMEOUT_MS', 1500),
        ],
    ],
];
