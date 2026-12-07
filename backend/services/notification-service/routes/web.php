<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return response()->json([
        'service' => 'SERVIO Notification Microservice',
        'status' => 'UP',
        'port' => (int) config('notification.port', 8010),
    ]);
});
