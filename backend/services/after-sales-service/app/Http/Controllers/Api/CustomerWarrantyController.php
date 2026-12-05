<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Domain\AfterSales\Warranties\WarrantyService;
use App\Domain\AfterSales\Warranties\WarrantyTransformer;
use App\Support\ApiResponse;
use App\Support\AuthenticatedActor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CustomerWarrantyController
{
    public function __construct(
        private readonly WarrantyService $warrantyService
    ) {}

    public function index(Request $request): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        if ($actor && $actor->id) {
            $this->warrantyService->syncCustomerCompletedOrders($actor->id);
        }

        $state = $request->query('state'); // active, expired
        $type = $request->query('type'); // goods, service
        $perPage = (int) $request->query('per_page', 15);

        $paginator = $this->warrantyService->listCustomerEntitlements($actor->id, $state, $type, $perPage);

        $transformedItems = collect($paginator->items())->map(function ($entitlement) {
            return WarrantyTransformer::transformEntitlement($entitlement);
        })->all();

        return ApiResponse::success($transformedItems, 200, [
            'pagination' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function summary(Request $request): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        if ($actor && $actor->id) {
            $this->warrantyService->syncCustomerCompletedOrders($actor->id);
        }

        $activeCount = \App\Models\OrderWarrantyEntitlement::where('customer_id', $actor->id)
            ->where('status', 'ACTIVE')
            ->whereRaw('(quantity - COALESCE(claimed_quantity, 0)) > 0')
            ->where(function ($q) {
                $q->whereNull('expires_at')->orWhere('expires_at', '>=', now());
            })
            ->count();

        $expiredCount = \App\Models\OrderWarrantyEntitlement::where('customer_id', $actor->id)
            ->where(function ($q) {
                $q->where('status', 'EXPIRED')
                    ->orWhere(function ($sub) {
                        $sub->whereIn('status', ['ACTIVE', 'CLAIM_LOCKED'])
                            ->whereRaw('(quantity - COALESCE(claimed_quantity, 0)) > 0')
                            ->whereNotNull('expires_at')
                            ->where('expires_at', '<', now());
                    });
            })
            ->count();

        $activeCasesCount = \App\Models\AfterSalesCase::where('customer_id', $actor->id)
            ->whereIn('main_status', ['SUBMITTED', 'UNDER_REVIEW', 'ACTION_REQUIRED', 'IN_RESOLUTION'])
            ->count();

        $actionRequiredCount = \App\Models\AfterSalesCase::where('customer_id', $actor->id)
            ->where(function ($q) {
                $q->whereIn('substate', ['AWAITING_CUSTOMER_INFO', 'AWAITING_CUSTOMER_CONSENT'])
                    ->orWhere('response_state', 'OVERDUE');
            })
            ->count();

        return ApiResponse::success([
            'active_warranties_count' => $activeCount,
            'expired_warranties_count' => $expiredCount,
            'active_cases_count' => $activeCasesCount,
            'action_required_count' => $actionRequiredCount,
        ]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $entitlement = $this->warrantyService->getCustomerEntitlementDetail($id, $actor->id);

        if (!$entitlement) {
            return ApiResponse::error(
                'AFTER_SALES_WARRANTY_NOT_FOUND',
                'Hak garansi tidak ditemukan atau bukan milik akun Anda.',
                404
            );
        }

        return ApiResponse::success(WarrantyTransformer::transformEntitlement($entitlement));
    }
}

