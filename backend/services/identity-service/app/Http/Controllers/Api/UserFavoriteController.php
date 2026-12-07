<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\UserFavorite;
use App\Support\ApiResponse;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class UserFavoriteController extends Controller
{
    private const ALLOWED_TARGET_TYPES = 'SERVICE,PRODUCT,PROVIDER,MERCHANT';

    /**
     * List customer favorites, optionally filtered by target_type.
     */
    public function index(Request $request): JsonResponse
    {
        $user = Auth::user();
        if (!$user) {
            return ApiResponse::error('IDENTITY_UNAUTHENTICATED', 'Pengguna belum terautentikasi.', 401);
        }

        [$targetType, $queryError] = $this->validateTargetTypeQuery($request);
        if ($queryError !== null) {
            return $queryError;
        }

        $query = UserFavorite::where('user_id', $user->id);
        if ($targetType !== null) {
            $query->where('target_type', $targetType);
        }

        $items = $query
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get()
            ->map(fn (UserFavorite $favorite) => $favorite->toApiArray())
            ->values()
            ->all();

        return ApiResponse::success(['items' => $items], 'IDENTITY_FAVORITES_LISTED', 200);
    }

    /**
     * Save or idempotently update a customer favorite.
     */
    public function store(Request $request): JsonResponse
    {
        $user = Auth::user();
        if (!$user) {
            return ApiResponse::error('IDENTITY_UNAUTHENTICATED', 'Pengguna belum terautentikasi.', 401);
        }

        [$validated, $errorResponse] = $this->validateFavoriteRequest($request);
        if ($errorResponse !== null) {
            return $errorResponse;
        }

        $existing = $this->findByTarget((string) $user->id, $validated['target_type'], $validated['target_id']);
        if ($existing) {
            $existing->update($this->buildSnapshotAttributes($validated));

            return ApiResponse::success(
                ['favorite' => $existing->fresh()->toApiArray()],
                'IDENTITY_FAVORITE_SAVED',
                200
            );
        }

        try {
            $favorite = $this->createFavorite((string) $user->id, $validated);

            return ApiResponse::success(
                ['favorite' => $favorite->toApiArray()],
                'IDENTITY_FAVORITE_SAVED',
                201
            );
        } catch (UniqueConstraintViolationException) {
            $winner = $this->findByTarget((string) $user->id, $validated['target_type'], $validated['target_id']);
            if (!$winner) {
                $favorite = $this->createFavorite((string) $user->id, $validated);

                return ApiResponse::success(
                    ['favorite' => $favorite->toApiArray()],
                    'IDENTITY_FAVORITE_SAVED',
                    201
                );
            }

            $winner->update($this->buildSnapshotAttributes($validated));

            return ApiResponse::success(
                ['favorite' => $winner->fresh()->toApiArray()],
                'IDENTITY_FAVORITE_SAVED',
                200
            );
        }
    }

    /**
     * Toggle a customer favorite on or off.
     */
    public function toggle(Request $request): JsonResponse
    {
        $user = Auth::user();
        if (!$user) {
            return ApiResponse::error('IDENTITY_UNAUTHENTICATED', 'Pengguna belum terautentikasi.', 401);
        }

        [$validated, $errorResponse] = $this->validateFavoriteRequest($request);
        if ($errorResponse !== null) {
            return $errorResponse;
        }

        $existing = $this->findByTarget((string) $user->id, $validated['target_type'], $validated['target_id']);
        if ($existing) {
            $existing->delete();

            return ApiResponse::success(
                ['favorited' => false, 'favorite' => null],
                'IDENTITY_FAVORITE_TOGGLED',
                200
            );
        }

        try {
            $favorite = $this->createFavorite((string) $user->id, $validated);

            return ApiResponse::success(
                ['favorited' => true, 'favorite' => $favorite->toApiArray()],
                'IDENTITY_FAVORITE_TOGGLED',
                201
            );
        } catch (UniqueConstraintViolationException) {
            // Concurrent double-tap created the row first; resolve cleanly without 500.
            $winner = $this->findByTarget((string) $user->id, $validated['target_type'], $validated['target_id']);
            if (!$winner) {
                return ApiResponse::success(
                    ['favorited' => false, 'favorite' => null],
                    'IDENTITY_FAVORITE_TOGGLED',
                    200
                );
            }

            return ApiResponse::success(
                ['favorited' => true, 'favorite' => $winner->toApiArray()],
                'IDENTITY_FAVORITE_TOGGLED',
                200
            );
        }
    }

    /**
     * Delete a customer favorite by UUID or target_id (optionally scoped by target_type).
     */
    public function destroy(Request $request, string $id): JsonResponse
    {
        $user = Auth::user();
        if (!$user) {
            return ApiResponse::error('IDENTITY_UNAUTHENTICATED', 'Pengguna belum terautentikasi.', 401);
        }

        $byPrimaryKey = UserFavorite::where('user_id', $user->id)
            ->where('id', $id)
            ->first();

        if ($byPrimaryKey) {
            $byPrimaryKey->delete();

            return ApiResponse::success(['deleted' => true], 'IDENTITY_FAVORITE_DELETED', 200);
        }

        [$targetType, $queryError] = $this->validateTargetTypeQuery($request);
        if ($queryError !== null) {
            return $queryError;
        }

        $query = UserFavorite::where('user_id', $user->id)
            ->where('target_id', $id);

        if ($targetType !== null) {
            $query->where('target_type', $targetType);
        }

        $matches = $query->get();

        if ($matches->isEmpty()) {
            return ApiResponse::error(
                'IDENTITY_FAVORITE_NOT_FOUND',
                'Favorit tidak ditemukan atau bukan milik akun Anda.',
                404
            );
        }

        if ($matches->count() > 1) {
            return ApiResponse::error(
                'IDENTITY_VALIDATION_FAILED',
                'Parameter query target_type wajib disertakan karena target_id dimiliki lebih dari satu tipe.',
                422,
                ['target_type' => ['Parameter target_type wajib disertakan untuk menghapus favorit ini.']]
            );
        }

        $matches->first()->delete();

        return ApiResponse::success(['deleted' => true], 'IDENTITY_FAVORITE_DELETED', 200);
    }

    /**
     * Find a favorite scoped by user and composite target key.
     */
    private function findByTarget(string $userId, string $targetType, string $targetId): ?UserFavorite
    {
        return UserFavorite::where('user_id', $userId)
            ->where('target_type', $targetType)
            ->where('target_id', $targetId)
            ->first();
    }

    /**
     * Validate optional target_type query parameter.
     *
     * @return array{0: ?string, 1: ?JsonResponse}
     */
    private function validateTargetTypeQuery(Request $request): array
    {
        $targetType = $request->query('target_type') ?? $request->query('targetType');
        if ($targetType === null || $targetType === '') {
            return [null, null];
        }

        $validator = Validator::make(
            ['target_type' => $targetType],
            ['target_type' => ['required', 'string', 'in:' . self::ALLOWED_TARGET_TYPES]]
        );

        if ($validator->fails()) {
            return [
                null,
                ApiResponse::error(
                    'IDENTITY_VALIDATION_FAILED',
                    'Tipe target favorit tidak valid.',
                    422,
                    $validator->errors()->toArray()
                ),
            ];
        }

        return [(string) $targetType, null];
    }

    /**
     * Normalize snake_case / camelCase inputs and validate favorite payload.
     *
     * @return array{0: array<string, mixed>, 1: ?JsonResponse}
     */
    private function validateFavoriteRequest(Request $request): array
    {
        $input = [
            'target_type' => $request->input('target_type') ?? $request->input('targetType'),
            'target_id' => $request->input('target_id') ?? $request->input('targetId'),
            'title' => $request->input('title'),
            'partner_name' => $request->input('partner_name') ?? $request->input('partnerName'),
            'price_idr' => $request->input('price_idr') ?? $request->input('priceIdr'),
            'rating' => $request->input('rating'),
            'default_mode' => $request->input('default_mode') ?? $request->input('defaultMode'),
            'technician_name' => $request->input('technician_name') ?? $request->input('technicianName'),
            'last_booked_date' => $request->input('last_booked_date') ?? $request->input('lastBookedDate'),
            'metadata' => $request->input('metadata') ?? $request->input('metadata_json'),
        ];

        $validator = Validator::make($input, [
            'target_type' => ['required', 'string', 'in:' . self::ALLOWED_TARGET_TYPES],
            'target_id' => ['required', 'string', 'max:100'],
            'title' => ['required', 'string', 'max:180'],
            'partner_name' => ['nullable', 'string', 'max:160'],
            'price_idr' => ['nullable', 'integer', 'min:0'],
            'rating' => ['nullable', 'numeric', 'min:0', 'max:5'],
            'default_mode' => ['nullable', 'string', 'max:40'],
            'technician_name' => ['nullable', 'string', 'max:120'],
            'last_booked_date' => ['nullable', 'string', 'max:64'],
            'metadata' => ['nullable', 'array'],
        ]);

        if ($validator->fails()) {
            return [
                [],
                ApiResponse::error(
                    'IDENTITY_VALIDATION_FAILED',
                    'Data favorit tidak valid.',
                    422,
                    $validator->errors()->toArray()
                ),
            ];
        }

        return [$validator->validated(), null];
    }

    /**
     * Create a new UserFavorite row from validated attributes.
     *
     * @param array<string, mixed> $validated
     */
    private function createFavorite(string $userId, array $validated): UserFavorite
    {
        return UserFavorite::create(array_merge([
            'id' => (string) Str::orderedUuid(),
            'user_id' => $userId,
            'target_type' => $validated['target_type'],
            'target_id' => $validated['target_id'],
        ], $this->buildSnapshotAttributes($validated)));
    }

    /**
     * Build snapshot column attributes from validated payload.
     *
     * @param array<string, mixed> $validated
     * @return array<string, mixed>
     */
    private function buildSnapshotAttributes(array $validated): array
    {
        return [
            'title' => $validated['title'],
            'partner_name' => $validated['partner_name'] ?? null,
            'price_idr' => $validated['price_idr'] ?? 0,
            'rating' => $validated['rating'] ?? null,
            'default_mode' => $validated['default_mode'] ?? null,
            'technician_name' => $validated['technician_name'] ?? null,
            'last_booked_date' => $validated['last_booked_date'] ?? null,
            'metadata_json' => $validated['metadata'] ?? null,
        ];
    }
}
