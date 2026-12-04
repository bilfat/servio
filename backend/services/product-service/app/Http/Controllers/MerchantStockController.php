<?php

namespace App\Http\Controllers;

use App\Domain\Product\StockBatchService;
use App\Support\ApiResponse;
use App\Support\AuthenticatedActor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MerchantStockController extends Controller
{
    public function __construct(
        protected StockBatchService $stockBatchService
    ) {}

    /**
     * S01: GET /api/v1/merchant/stocks/summary
     */
    public function summary(Request $request): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $filters = $request->only(['search', 'stock_status']);
        $rows = $this->stockBatchService->getVariantSummary($actor, $filters);

        return ApiResponse::success($rows, 'MERCHANT_STOCK_SUMMARY_LOADED', 200);
    }

    /**
     * S02: GET /api/v1/merchant/stocks/batches
     */
    public function batches(Request $request): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $filters = $request->only(['variant_id', 'product_id', 'status', 'search']);
        $items = $this->stockBatchService->listBatches($actor, $filters);

        return ApiResponse::success($items, 'MERCHANT_STOCK_BATCHES_LOADED', 200);
    }

    /**
     * S03: POST /api/v1/merchant/stocks/batches
     */
    public function storeBatch(Request $request): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $validated = $request->validate([
            'variant_id' => 'required|string|uuid',
            'batch_code' => 'nullable|string|max:64',
            'qty' => 'required|integer|min:1',
            'received_at' => 'nullable|date',
            'supplier_name' => 'nullable|string|max:160',
            'unit_cost_idr' => 'nullable|integer|min:0',
            'note' => 'nullable|string|max:500',
        ]);

        $batch = $this->stockBatchService->addBatch($actor, $validated);

        return ApiResponse::success($batch, 'STOCK_BATCH_CREATED', 201);
    }

    /**
     * S04: POST /api/v1/merchant/stocks/batches/{batch_id}/adjust
     */
    public function adjustBatch(Request $request, string $batchId): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $validated = $request->validate([
            'type' => 'required|string|in:DECREASE,INCREASE',
            'qty' => 'required|integer|min:1',
            'reason_code' => 'required|string|in:DAMAGED,EXPIRED,STOCK_OPNAME_LOSS,STOCK_OPNAME_GAIN,SUPPLIER_RETURN',
            'note' => 'nullable|string|max:500',
        ]);

        $batch = $this->stockBatchService->adjustBatch($actor, $batchId, $validated);

        return ApiResponse::success($batch, 'STOCK_BATCH_ADJUSTED', 200);
    }

    /**
     * S05: GET /api/v1/merchant/stocks/movements
     */
    public function movements(Request $request): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $filters = $request->only(['batch_id', 'variant_id', 'reason_code', 'search']);
        $items = $this->stockBatchService->listMovements($actor, $filters);

        return ApiResponse::success($items, 'MERCHANT_STOCK_MOVEMENTS_LOADED', 200);
    }
}
