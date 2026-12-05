<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Domain\AfterSales\Warranties\WarrantyService;
use App\Domain\AfterSales\Warranties\WarrantyTransformer;
use App\Support\ApiResponse;
use App\Support\AuthenticatedActor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BusinessWarrantyController
{
    public function __construct(
        private readonly WarrantyService $warrantyService
    ) {}

    /**
     * Lists order warranty entitlements issued for orders belonging to the merchant or provider.
     */
    public function index(Request $request): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');
        if (!$actor || !$actor->organizationId) {
            return ApiResponse::error(
                'AFTER_SALES_ORG_REQUIRED',
                'Identitas organisasi bisnis wajib disertakan.',
                403
            );
        }

        $orgType = $actor->organizationType ?: ($actor->isMerchant() ? 'MERCHANT' : 'PROVIDER');
        $state = $request->query('state'); // active, expired, claimed
        $search = $request->query('search');
        $perPage = min(200, max(1, (int) $request->query('per_page', 100)));

        $paginator = $this->warrantyService->listBusinessEntitlements(
            $actor->organizationId,
            $orgType,
            $state ? (string) $state : null,
            $search ? (string) $search : null,
            $perPage
        );

        $customerIds = collect($paginator->items())->pluck('customer_id')->all();
        $customerNamesMap = WarrantyTransformer::resolveCustomerNamesMap($customerIds);

        $transformedItems = collect($paginator->items())->map(function ($entitlement) use ($customerNamesMap) {
            $customerName = $customerNamesMap[(string) $entitlement->customer_id] ?? null;
            return WarrantyTransformer::transformEntitlement($entitlement, $customerName);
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
}
