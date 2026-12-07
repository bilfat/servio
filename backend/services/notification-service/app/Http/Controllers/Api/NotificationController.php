<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Models\NotificationRecord;
use App\Services\NotificationFeedService;
use App\Support\ApiResponse;
use App\Support\AuthenticatedActor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class NotificationController
{
    public function __construct(
        private readonly NotificationFeedService $feedService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $actor = AuthenticatedActor::fromRequest($request);
        if (!$actor) {
            return ApiResponse::error('NOTIFICATION_UNAUTHENTICATED', 'Aktor tidak terautentikasi.', 401);
        }

        $validated = $request->validate([
            'category' => ['nullable', 'string', Rule::in(NotificationRecord::CATEGORIES)],
            'unread_only' => ['nullable'],
            'per_page' => ['nullable', 'integer'],
        ]);

        $unreadOnly = filter_var($request->query('unread_only', false), FILTER_VALIDATE_BOOLEAN);
        $perPage = (int) ($validated['per_page'] ?? 30);

        $result = $this->feedService->listForActor(
            actorId: $actor['id'],
            category: $validated['category'] ?? null,
            unreadOnly: $unreadOnly,
            perPage: $perPage,
        );

        return ApiResponse::success($result);
    }

    public function unreadCount(Request $request): JsonResponse
    {
        $actor = AuthenticatedActor::fromRequest($request);
        if (!$actor) {
            return ApiResponse::error('NOTIFICATION_UNAUTHENTICATED', 'Aktor tidak terautentikasi.', 401);
        }

        return ApiResponse::success($this->feedService->unreadSummaryForActor($actor['id']));
    }

    public function markAsRead(Request $request, string $id): JsonResponse
    {
        $actor = AuthenticatedActor::fromRequest($request);
        if (!$actor) {
            return ApiResponse::error('NOTIFICATION_UNAUTHENTICATED', 'Aktor tidak terautentikasi.', 401);
        }

        $result = $this->feedService->markAsRead($id, $actor['id']);

        if ($result['status'] === 'not_found') {
            return ApiResponse::error('NOTIFICATION_NOT_FOUND', 'Notifikasi tidak ditemukan.', 404);
        }

        if ($result['status'] === 'forbidden') {
            return ApiResponse::error('NOTIFICATION_FORBIDDEN', 'Anda tidak memiliki akses ke notifikasi ini.', 403);
        }

        return ApiResponse::success([
            'item' => $result['item'],
            'unread_count' => $result['unread_count'],
        ]);
    }

    public function markAllRead(Request $request): JsonResponse
    {
        $actor = AuthenticatedActor::fromRequest($request);
        if (!$actor) {
            return ApiResponse::error('NOTIFICATION_UNAUTHENTICATED', 'Aktor tidak terautentikasi.', 401);
        }

        $validated = $request->validate([
            'category' => ['nullable', 'string', Rule::in(NotificationRecord::CATEGORIES)],
        ]);

        $result = $this->feedService->markAllRead(
            actorId: $actor['id'],
            category: $validated['category'] ?? null,
        );

        return ApiResponse::success($result);
    }
}
