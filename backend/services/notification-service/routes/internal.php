<?php

use App\Http\Controllers\Internal\InternalNotificationController;
use App\Support\ApiResponse;
use Illuminate\Support\Facades\Route;

Route::prefix('internal/v1/notifications')
    ->middleware('notification.internal')
    ->group(function () {
        Route::get('/ping', function () {
            return ApiResponse::success([
                'service' => 'notification-service',
                'status' => 'ok',
            ]);
        });

        Route::post('/', [InternalNotificationController::class, 'ingest']);
        Route::post('/events', [InternalNotificationController::class, 'ingestEvent']);
    });
