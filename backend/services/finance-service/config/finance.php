<?php

return [
    'payment_driver' => env('FINANCE_PAYMENT_DRIVER', 'mock'), // 'midtrans' or 'mock'
    'mock_payment_enabled' => env('FINANCE_MOCK_PAYMENT_ENABLED', true),
    'mock_payout_enabled' => env('FINANCE_MOCK_PAYOUT_ENABLED', true),
    'internal_service_key' => env('FINANCE_INTERNAL_SERVICE_KEY'),
    'gateway_key' => env('FINANCE_GATEWAY_KEY'),
    'step_up_secret' => env('FINANCE_STEP_UP_SECRET'),
    'platform_subsidy_enabled' => env('FINANCE_PLATFORM_SUBSIDY_ENABLED', false),

    'midtrans' => [
        'env' => env('MIDTRANS_ENV', 'sandbox'),
        'server_key' => env('MIDTRANS_ENV', 'sandbox') === 'production'
            ? env('MIDTRANS_PRODUCTION_SERVER_KEY', env('MIDTRANS_SERVER_KEY', ''))
            : env('MIDTRANS_SANDBOX_SERVER_KEY', env('MIDTRANS_SERVER_KEY', '')),
        'client_key' => env('MIDTRANS_ENV', 'sandbox') === 'production'
            ? env('MIDTRANS_PRODUCTION_CLIENT_KEY', env('MIDTRANS_CLIENT_KEY', ''))
            : env('MIDTRANS_SANDBOX_CLIENT_KEY', env('MIDTRANS_CLIENT_KEY', '')),
        'qris_acquirer' => env('MIDTRANS_QRIS_ACQUIRER', 'gopay'),
        'base_url' => env('MIDTRANS_ENV', 'sandbox') === 'production'
            ? 'https://api.midtrans.com'
            : 'https://api.sandbox.midtrans.com',
        'timeout_ms' => (int) env('MIDTRANS_TIMEOUT_MS', 10000),
    ],
    
    'min_withdrawal_idr' => 20000,
    'mock_transfer_fee_idr' => 2500,
    'hold_duration_hours' => 120, // 5 days (120 hours) after order COMPLETED
    'payment_expiry_hours' => 6, // 6 hours expiration for QRIS / VA
    
    'services' => [
        'identity' => [
            'base_url' => env('IDENTITY_INTERNAL_BASE_URL', 'http://127.0.0.1:8001'),
            'timeout_ms' => env('FINANCE_IDENTITY_TIMEOUT_MS', 2000),
        ],
        'order' => [
            'base_url' => env('ORDER_INTERNAL_BASE_URL', 'http://127.0.0.1:8005'),
            'timeout_ms' => env('FINANCE_ORDER_TIMEOUT_MS', 2000),
        ],
        'notification' => [
            'base_url' => env('NOTIFICATION_INTERNAL_BASE_URL', 'http://127.0.0.1:8010'),
            'internal_key' => env('NOTIFICATION_INTERNAL_SERVICE_KEY', env('FINANCE_INTERNAL_SERVICE_KEY', env('SERVICE_INTERNAL_SERVICE_KEY', 'servio_local_internal_service_key_2026'))),
            'timeout_ms' => (int) env('NOTIFICATION_TIMEOUT_MS', 2000),
        ],
    ],
];
