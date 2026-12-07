<?php

return [
    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'identity' => [
        'base_url' => env('IDENTITY_INTERNAL_BASE_URL', 'http://127.0.0.1:8001'),
        'internal_key' => env('IDENTITY_INTERNAL_SERVICE_KEY', env('SERVICE_INTERNAL_SERVICE_KEY', '')),
        'timeout_ms' => (float) env('SERVICE_IDENTITY_TIMEOUT_MS', 1500),
    ],

    'gateway' => [
        'key' => env('NOTIFICATION_GATEWAY_KEY', env('SERVICE_GATEWAY_KEY', '')),
    ],

    'internal' => [
        'service_key' => env('NOTIFICATION_INTERNAL_SERVICE_KEY', env('SERVICE_INTERNAL_SERVICE_KEY', '')),
    ],
];
