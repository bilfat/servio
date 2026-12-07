<?php

use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\NotificationController;
use Illuminate\Support\Facades\Route;

Route::get('/health', HealthController::class);

Route::prefix('v1/notifications')->group(function () {
    Route::get('/health', HealthController::class);

    Route::middleware('notification.auth:required')->group(function () {
        Route::get('/', [NotificationController::class, 'index']);
        Route::get('/unread-count', [NotificationController::class, 'unreadCount']);
        Route::post('/read-all', [NotificationController::class, 'markAllRead']);
        Route::post('/{id}/read', [NotificationController::class, 'markAsRead']);
        Route::patch('/{id}/read', [NotificationController::class, 'markAsRead']);
    });
});
