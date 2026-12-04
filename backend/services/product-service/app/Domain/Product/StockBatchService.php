<?php

namespace App\Domain\Product;

use App\Models\Product;
use App\Models\ProductAuditLog;
use App\Models\ProductStockAdjustment;
use App\Models\ProductStockBatch;
use App\Models\ProductVariant;
use App\Support\AuthenticatedActor;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class StockBatchService
{
    /**
     * Ensure any pre-existing/unbatched variant stock has a baseline FIFO batch row.
     */
    public function reconcileLegacyVariantStock(ProductVariant $variant, ?string $actorUserId = null): void
    {
        $batchSum = (int) ProductStockBatch::where('variant_id', $variant->id)->sum('remaining_qty');
        $variantQty = max(0, (int) $variant->stock_qty);

        if ($variantQty <= $batchSum) {
            return;
        }

        $product = $variant->product;
        if (! $product) {
            return;
        }

        $gap = $variantQty - $batchSum;
        $code = ProductStockBatch::generateUniqueCode($product->merchant_organization_id, 'AWAL');

        $batch = ProductStockBatch::create([
            'id' => (string) Str::uuid(),
            'merchant_organization_id' => $product->merchant_organization_id,
            'product_id' => $product->id,
            'variant_id' => $variant->id,
            'batch_code' => $code,
            'normalized_batch_code' => ProductStockBatch::normalizeBatchCode($code),
            'received_at' => $variant->created_at ?? now(),
            'initial_qty' => $gap,
            'sold_qty' => 0,
            'adjusted_out_qty' => 0,
            'remaining_qty' => $gap,
            'supplier_name' => 'Stok Awal Varian',
            'note' => 'Penyesuaian otomatis stok awal agar masuk pelacakan batch FIFO.',
            'status' => $gap <= 5 ? 'LOW' : 'AVAILABLE',
            'created_by_user_id' => $actorUserId ?? $product->created_by_user_id,
        ]);

        $batch->refreshStatus();
        $batch->save();
    }

    /**
     * Sync authoritative variant stock_qty to match sum of batch remaining_qty.
     */
    public function syncVariantStockFromBatches(ProductVariant $variant): int
    {
        $totalRemaining = (int) ProductStockBatch::where('variant_id', $variant->id)->sum('remaining_qty');
        $variant->stock_qty = $totalRemaining;
        $variant->lock_version = (int) $variant->lock_version + 1;
        $variant->save();

        return $totalRemaining;
    }

    /**
     * Summary table per variant for merchant stock management screen.
     */
    public function getVariantSummary(AuthenticatedActor $actor, array $filters = []): array
    {
        $query = ProductVariant::query()
            ->join('products as p', 'p.id', '=', 'product_variants.product_id')
            ->where('p.merchant_organization_id', $actor->organizationId)
            ->whereNull('p.deleted_at')
            ->whereNull('product_variants.deleted_at')
            ->select([
                'product_variants.*',
                'p.name as product_name',
                'p.normalized_name as product_normalized_name',
                'p.brand_name as brand_name',
                'p.category_id as category_id',
                'p.subcategory_id as subcategory_id',
                'p.status as product_status',
            ]);

        if (! empty($filters['search'])) {
            $norm = Product::normalizeString((string) $filters['search']);
            $query->where(function ($q) use ($norm, $filters) {
                $q->where('p.normalized_name', 'LIKE', "%{$norm}%")
                    ->orWhere('product_variants.display_name', 'LIKE', '%' . trim((string) $filters['search']) . '%');
            });
        }

        if (! empty($filters['stock_status']) && strtoupper($filters['stock_status']) !== 'ALL') {
            $st = strtoupper($filters['stock_status']);
            if ($st === 'OUT_OF_STOCK') {
                $query->where('product_variants.stock_qty', '<=', 0);
            } elseif ($st === 'LOW') {
                $query->where('product_variants.stock_qty', '>', 0)->where('product_variants.stock_qty', '<=', 5);
            } elseif ($st === 'AVAILABLE') {
                $query->where('product_variants.stock_qty', '>', 5);
            }
        }

        $variants = $query->orderBy('p.name', 'asc')->get();

        // Batch aggregates keyed by variant_id
        $batchAgg = ProductStockBatch::where('merchant_organization_id', $actor->organizationId)
            ->select([
                'variant_id',
                DB::raw('COUNT(*) as batch_count'),
                DB::raw('SUM(CASE WHEN remaining_qty > 0 THEN 1 ELSE 0 END) as active_batch_count'),
                DB::raw('COALESCE(SUM(initial_qty), 0) as total_initial_qty'),
                DB::raw('COALESCE(SUM(sold_qty), 0) as total_sold_qty'),
                DB::raw('COALESCE(SUM(adjusted_out_qty), 0) as total_adjusted_out_qty'),
                DB::raw('MIN(CASE WHEN remaining_qty > 0 THEN received_at ELSE NULL END) as oldest_active_received_at'),
            ])
            ->groupBy('variant_id')
            ->get()
            ->keyBy('variant_id');

        $rows = [];
        foreach ($variants as $v) {
            $agg = $batchAgg->get($v->id);
            $variantLabel = $v->display_name ?: implode(' / ', array_values($v->attributes_json ?? []));
            $availableQty = (int) $v->stock_qty;
            $stockState = $availableQty <= 0 ? 'OUT_OF_STOCK' : ($availableQty <= 5 ? 'LOW' : 'AVAILABLE');

            $rows[] = [
                'variant_id' => $v->id,
                'product_id' => $v->product_id,
                'product_name' => $v->product_name,
                'brand_name' => $v->brand_name,
                'category_id' => $v->category_id,
                'subcategory_id' => $v->subcategory_id,
                'product_status' => $v->product_status,
                'variant_name' => $variantLabel ?: 'Varian Standar',
                'price_idr' => (int) $v->price_idr,
                'available_qty' => $availableQty,
                'total_initial_qty' => $agg ? (int) $agg->total_initial_qty : $availableQty,
                'sold_qty' => $agg ? (int) $agg->total_sold_qty : 0,
                'adjusted_out_qty' => $agg ? (int) $agg->total_adjusted_out_qty : 0,
                'batch_count' => $agg ? (int) $agg->batch_count : ($availableQty > 0 ? 1 : 0),
                'active_batch_count' => $agg ? (int) $agg->active_batch_count : ($availableQty > 0 ? 1 : 0),
                'oldest_active_received_at' => $agg?->oldest_active_received_at,
                'stock_state' => $stockState,
            ];
        }

        return $rows;
    }

    /**
     * List stock batches for merchant (FIFO visibility).
     */
    public function listBatches(AuthenticatedActor $actor, array $filters = []): array
    {
        $query = ProductStockBatch::query()
            ->with([
                'product:id,name,brand_name,category_id',
                'variant:id,display_name,attributes_json,price_idr,stock_qty',
            ])
            ->where('merchant_organization_id', $actor->organizationId);

        if (! empty($filters['variant_id'])) {
            $query->where('variant_id', $filters['variant_id']);
        }
        if (! empty($filters['product_id'])) {
            $query->where('product_id', $filters['product_id']);
        }
        if (! empty($filters['status']) && strtoupper($filters['status']) !== 'ALL') {
            $st = strtoupper($filters['status']);
            if ($st === 'ACTIVE') {
                $query->where('remaining_qty', '>', 0);
            } else {
                $query->where('status', $st);
            }
        }
        if (! empty($filters['search'])) {
            $raw = trim((string) $filters['search']);
            $normCode = ProductStockBatch::normalizeBatchCode($raw);
            $normName = Product::normalizeString($raw);
            $query->where(function ($q) use ($normCode, $normName, $raw) {
                $q->where('normalized_batch_code', 'LIKE', "%{$normCode}%")
                    ->orWhere('supplier_name', 'LIKE', "%{$raw}%")
                    ->orWhereHas('product', fn ($pq) => $pq->where('normalized_name', 'LIKE', "%{$normName}%"));
            });
        }

        $batches = $query
            ->orderBy('received_at', 'asc')
            ->orderBy('created_at', 'asc')
            ->get();

        return $batches->map(fn (ProductStockBatch $b) => $this->formatBatch($b))->all();
    }

    /**
     * Record a new incoming stock batch (restock separated from product catalog editing).
     */
    public function addBatch(AuthenticatedActor $actor, array $data): array
    {
        $variant = ProductVariant::with('product')
            ->where('id', $data['variant_id'])
            ->whereNull('deleted_at')
            ->first();

        if (! $variant || ! $variant->product || $variant->product->deleted_at !== null) {
            throw new HttpException(404, 'Varian produk tidak ditemukan.');
        }

        $product = $variant->product;
        if ($product->merchant_organization_id !== $actor->organizationId) {
            throw new HttpException(403, 'Anda tidak memiliki akses untuk menambah stok produk ini.');
        }

        $qty = (int) $data['qty'];
        if ($qty <= 0) {
            throw new HttpException(422, 'Jumlah stok masuk harus lebih dari 0.');
        }

        $rawCode = isset($data['batch_code']) ? trim((string) $data['batch_code']) : '';
        $batchCode = $rawCode !== ''
            ? ProductStockBatch::sanitizeBatchCode($rawCode)
            : ProductStockBatch::generateUniqueCode($actor->organizationId, 'STK');
        $normalizedCode = ProductStockBatch::normalizeBatchCode($batchCode);

        $dupExists = ProductStockBatch::where('merchant_organization_id', $actor->organizationId)
            ->where('normalized_batch_code', $normalizedCode)
            ->exists();
        if ($dupExists) {
            throw new HttpException(409, "Kode batch \"{$batchCode}\" sudah pernah digunakan. Gunakan kode batch atau nomor faktur yang unik.");
        }

        $receivedAt = ! empty($data['received_at'])
            ? Carbon::parse((string) $data['received_at'])
            : now();

        return DB::transaction(function () use ($actor, $product, $variant, $qty, $batchCode, $normalizedCode, $receivedAt, $data) {
            $lockedVariant = ProductVariant::where('id', $variant->id)->lockForUpdate()->firstOrFail();
            $this->reconcileLegacyVariantStock($lockedVariant, $actor->id);

            $beforeQty = (int) $lockedVariant->stock_qty;

            $batch = ProductStockBatch::create([
                'id' => (string) Str::uuid(),
                'merchant_organization_id' => $actor->organizationId,
                'product_id' => $product->id,
                'variant_id' => $lockedVariant->id,
                'batch_code' => $batchCode,
                'normalized_batch_code' => $normalizedCode,
                'received_at' => $receivedAt,
                'initial_qty' => $qty,
                'sold_qty' => 0,
                'adjusted_out_qty' => 0,
                'remaining_qty' => $qty,
                'supplier_name' => $data['supplier_name'] ?? null,
                'unit_cost_idr' => isset($data['unit_cost_idr']) ? (int) $data['unit_cost_idr'] : null,
                'note' => $data['note'] ?? null,
                'status' => $qty <= 5 ? 'LOW' : 'AVAILABLE',
                'created_by_user_id' => $actor->id,
            ]);

            $afterQty = $this->syncVariantStockFromBatches($lockedVariant);

            ProductStockAdjustment::create([
                'id' => (string) Str::uuid(),
                'product_id' => $product->id,
                'variant_id' => $lockedVariant->id,
                'batch_id' => $batch->id,
                'batch_code' => $batch->batch_code,
                'actor_user_id' => $actor->id,
                'actor_org_id' => $actor->organizationId,
                'before_qty' => $beforeQty,
                'delta_qty' => $qty,
                'after_qty' => $afterQty,
                'reason_code' => 'STOCK_IN_BATCH',
                'note' => trim('Stok masuk batch ' . $batch->batch_code . ($batch->supplier_name ? " ({$batch->supplier_name})" : '') . ($batch->note ? " - {$batch->note}" : '')),
                'occurred_at' => now(),
            ]);

            ProductAuditLog::create([
                'id' => (string) Str::uuid(),
                'product_id' => $product->id,
                'actor_user_id' => $actor->id,
                'actor_role' => $actor->role,
                'actor_org_id' => $actor->organizationId,
                'action' => 'STOCK_BATCH_ADDED',
                'entity_type' => 'STOCK_BATCH',
                'entity_id' => $batch->id,
                'after_safe' => [
                    'batch_code' => $batch->batch_code,
                    'variant_id' => $lockedVariant->id,
                    'qty' => $qty,
                    'after_variant_stock' => $afterQty,
                ],
                'request_id' => request()->header('X-Request-Id', (string) Str::uuid()),
                'occurred_at' => now(),
            ]);

            $batch->load(['product:id,name,brand_name,category_id', 'variant:id,display_name,attributes_json,price_idr,stock_qty']);

            return $this->formatBatch($batch);
        });
    }

    /**
     * Manual warehouse adjustment on a specific batch (damaged / expired / opname).
     */
    public function adjustBatch(AuthenticatedActor $actor, string $batchId, array $data): array
    {
        $qty = (int) $data['qty'];
        if ($qty <= 0) {
            throw new HttpException(422, 'Jumlah penyesuaian harus lebih dari 0.');
        }

        $direction = strtoupper((string) $data['type']); // DECREASE or INCREASE
        $reasonCode = strtoupper((string) $data['reason_code']);

        return DB::transaction(function () use ($actor, $batchId, $qty, $direction, $reasonCode, $data) {
            $batch = ProductStockBatch::where('id', $batchId)
                ->where('merchant_organization_id', $actor->organizationId)
                ->lockForUpdate()
                ->first();

            if (! $batch) {
                throw new HttpException(404, 'Batch stok tidak ditemukan.');
            }

            $variant = ProductVariant::where('id', $batch->variant_id)->lockForUpdate()->firstOrFail();
            $beforeVariantQty = (int) $variant->stock_qty;

            if ($direction === 'DECREASE') {
                if ($batch->remaining_qty < $qty) {
                    throw new HttpException(422, "Sisa stok batch {$batch->batch_code} hanya {$batch->remaining_qty} unit, tidak dapat dikurangi {$qty} unit.");
                }
                $batch->remaining_qty -= $qty;
                $batch->adjusted_out_qty += $qty;
                $delta = -$qty;
            } else {
                $batch->initial_qty += $qty;
                $batch->remaining_qty += $qty;
                $delta = $qty;
            }

            $batch->refreshStatus();
            $batch->save();

            $afterVariantQty = $this->syncVariantStockFromBatches($variant);

            ProductStockAdjustment::create([
                'id' => (string) Str::uuid(),
                'product_id' => $batch->product_id,
                'variant_id' => $variant->id,
                'batch_id' => $batch->id,
                'batch_code' => $batch->batch_code,
                'actor_user_id' => $actor->id,
                'actor_org_id' => $actor->organizationId,
                'before_qty' => $beforeVariantQty,
                'delta_qty' => $delta,
                'after_qty' => $afterVariantQty,
                'reason_code' => $reasonCode,
                'note' => $data['note'] ?? "Penyesuaian manual batch {$batch->batch_code}",
                'occurred_at' => now(),
            ]);

            $batch->load(['product:id,name,brand_name,category_id', 'variant:id,display_name,attributes_json,price_idr,stock_qty']);

            return $this->formatBatch($batch);
        });
    }

    /**
     * List stock ledger movements (inbound batch, FIFO order sale, cancellation release, manual correction).
     */
    public function listMovements(AuthenticatedActor $actor, array $filters = []): array
    {
        $query = ProductStockAdjustment::query()
            ->join('products as p', 'p.id', '=', 'product_stock_adjustments.product_id')
            ->join('product_variants as v', 'v.id', '=', 'product_stock_adjustments.variant_id')
            ->where('p.merchant_organization_id', $actor->organizationId)
            ->select([
                'product_stock_adjustments.*',
                'p.name as product_name',
                'v.display_name as variant_display_name',
                'v.attributes_json as variant_attributes',
            ]);

        if (! empty($filters['batch_id'])) {
            $query->where('product_stock_adjustments.batch_id', $filters['batch_id']);
        }
        if (! empty($filters['variant_id'])) {
            $query->where('product_stock_adjustments.variant_id', $filters['variant_id']);
        }
        if (! empty($filters['reason_code']) && strtoupper($filters['reason_code']) !== 'ALL') {
            $query->where('product_stock_adjustments.reason_code', strtoupper((string) $filters['reason_code']));
        }
        if (! empty($filters['search'])) {
            $raw = trim((string) $filters['search']);
            $query->where(function ($q) use ($raw) {
                $q->where('product_stock_adjustments.batch_code', 'LIKE', "%{$raw}%")
                    ->orWhere('p.name', 'LIKE', "%{$raw}%")
                    ->orWhere('product_stock_adjustments.operation_id', 'LIKE', "%{$raw}%")
                    ->orWhere('product_stock_adjustments.note', 'LIKE', "%{$raw}%");
            });
        }

        $rows = $query->orderBy('product_stock_adjustments.occurred_at', 'desc')
            ->limit(250)
            ->get();

        return $rows->map(function ($r) {
            $attrs = is_string($r->variant_attributes) ? json_decode($r->variant_attributes, true) : $r->variant_attributes;
            $varLabel = $r->variant_display_name ?: (is_array($attrs) ? implode(' / ', array_values($attrs)) : 'Standar');

            return [
                'id' => $r->id,
                'occurred_at' => $r->occurred_at?->toIso8601String(),
                'product_id' => $r->product_id,
                'product_name' => $r->product_name,
                'variant_id' => $r->variant_id,
                'variant_name' => $varLabel,
                'batch_id' => $r->batch_id,
                'batch_code' => $r->batch_code ?: '-',
                'reason_code' => $r->reason_code,
                'before_qty' => (int) $r->before_qty,
                'delta_qty' => (int) $r->delta_qty,
                'after_qty' => (int) $r->after_qty,
                'operation_id' => $r->operation_id,
                'note' => $r->note,
            ];
        })->all();
    }

    /**
     * Automatic FIFO deduction when Order Service reserves inventory for an order.
     */
    public function allocateFifoForOrder(ProductVariant $variant, int $qty, string $orderId): array
    {
        $this->reconcileLegacyVariantStock($variant);

        $beforeQty = (int) $variant->stock_qty;
        if ($beforeQty < $qty) {
            throw new HttpException(409, "Stok tidak mencukupi untuk varian {$variant->display_name} (tersedia: {$beforeQty}, diminta: {$qty}).");
        }

        $batches = ProductStockBatch::where('variant_id', $variant->id)
            ->where('remaining_qty', '>', 0)
            ->orderBy('received_at', 'asc')
            ->orderBy('created_at', 'asc')
            ->orderBy('id', 'asc')
            ->lockForUpdate()
            ->get();

        $remainingToTake = $qty;
        $runningTotal = $beforeQty;
        $allocations = [];

        foreach ($batches as $batch) {
            if ($remainingToTake <= 0) {
                break;
            }

            $take = min((int) $batch->remaining_qty, $remainingToTake);
            if ($take <= 0) {
                continue;
            }

            $batch->remaining_qty -= $take;
            $batch->sold_qty += $take;
            $batch->refreshStatus();
            $batch->save();

            $nextRunning = max(0, $runningTotal - $take);

            ProductStockAdjustment::create([
                'id' => (string) Str::ulid(),
                'product_id' => $variant->product_id,
                'variant_id' => $variant->id,
                'batch_id' => $batch->id,
                'batch_code' => $batch->batch_code,
                'actor_user_id' => 'system-order-service',
                'actor_org_id' => $variant->product?->merchant_organization_id,
                'before_qty' => $runningTotal,
                'delta_qty' => -$take,
                'after_qty' => $nextRunning,
                'reason_code' => 'RESERVED_FOR_ORDER',
                'note' => "Pemotongan otomatis FIFO dari batch {$batch->batch_code} untuk pesanan {$orderId}",
                'operation_id' => $orderId,
                'occurred_at' => now(),
            ]);

            $runningTotal = $nextRunning;
            $remainingToTake -= $take;

            $allocations[] = [
                'batch_id' => $batch->id,
                'batch_code' => $batch->batch_code,
                'qty' => $take,
                'batch_remaining_qty' => (int) $batch->remaining_qty,
            ];
        }

        if ($remainingToTake > 0) {
            throw new HttpException(409, "Alokasi stok FIFO gagal mencukupi kebutuhan pesanan ({$remainingToTake} unit tersisa).");
        }

        $afterVariantQty = $this->syncVariantStockFromBatches($variant);

        return [
            'remaining_stock' => $afterVariantQty,
            'allocations' => $allocations,
        ];
    }

    /**
     * Restore exact batch quantities when a reserved order is cancelled/released.
     */
    public function releaseForOrder(ProductVariant $variant, int $qty, string $orderId): array
    {
        $reservedLogs = ProductStockAdjustment::where('variant_id', $variant->id)
            ->where('operation_id', $orderId)
            ->where('reason_code', 'RESERVED_FOR_ORDER')
            ->whereNotNull('batch_id')
            ->orderBy('occurred_at', 'desc')
            ->get();

        $remainingToRelease = $qty;
        $runningTotal = (int) $variant->stock_qty;
        $restoredBatches = [];

        foreach ($reservedLogs as $log) {
            if ($remainingToRelease <= 0) {
                break;
            }
            $reservedQty = abs((int) $log->delta_qty);
            $restoreQty = min($reservedQty, $remainingToRelease);
            if ($restoreQty <= 0) {
                continue;
            }

            $batch = ProductStockBatch::where('id', $log->batch_id)->lockForUpdate()->first();
            if (! $batch) {
                continue;
            }

            $batch->remaining_qty += $restoreQty;
            $batch->sold_qty = max(0, (int) $batch->sold_qty - $restoreQty);
            $batch->refreshStatus();
            $batch->save();

            $nextRunning = $runningTotal + $restoreQty;

            ProductStockAdjustment::create([
                'id' => (string) Str::ulid(),
                'product_id' => $variant->product_id,
                'variant_id' => $variant->id,
                'batch_id' => $batch->id,
                'batch_code' => $batch->batch_code,
                'actor_user_id' => 'system-order-service',
                'actor_org_id' => $variant->product?->merchant_organization_id,
                'before_qty' => $runningTotal,
                'delta_qty' => $restoreQty,
                'after_qty' => $nextRunning,
                'reason_code' => 'RELEASE_RESERVED_ORDER',
                'note' => "Pengembalian stok ke batch {$batch->batch_code} karena pembatalan pesanan {$orderId}",
                'operation_id' => $orderId,
                'occurred_at' => now(),
            ]);

            $runningTotal = $nextRunning;
            $remainingToRelease -= $restoreQty;
            $restoredBatches[] = ['batch_id' => $batch->id, 'batch_code' => $batch->batch_code, 'qty' => $restoreQty];
        }

        // Fallback if there were no batch-linked reservation logs (legacy orders)
        if ($remainingToRelease > 0) {
            $product = $variant->product;
            $fallbackBatch = ProductStockBatch::where('variant_id', $variant->id)
                ->orderBy('received_at', 'desc')
                ->lockForUpdate()
                ->first();

            if (! $fallbackBatch && $product) {
                $code = ProductStockBatch::generateUniqueCode($product->merchant_organization_id, 'RTR');
                $fallbackBatch = ProductStockBatch::create([
                    'id' => (string) Str::uuid(),
                    'merchant_organization_id' => $product->merchant_organization_id,
                    'product_id' => $product->id,
                    'variant_id' => $variant->id,
                    'batch_code' => $code,
                    'normalized_batch_code' => ProductStockBatch::normalizeBatchCode($code),
                    'received_at' => now(),
                    'initial_qty' => 0,
                    'sold_qty' => 0,
                    'adjusted_out_qty' => 0,
                    'remaining_qty' => 0,
                    'supplier_name' => 'Pengembalian Pesanan',
                    'status' => 'AVAILABLE',
                    'created_by_user_id' => $product->created_by_user_id,
                ]);
            }

            if ($fallbackBatch) {
                $fallbackBatch->remaining_qty += $remainingToRelease;
                $fallbackBatch->initial_qty = max($fallbackBatch->initial_qty, $fallbackBatch->remaining_qty);
                $fallbackBatch->refreshStatus();
                $fallbackBatch->save();
            }

            ProductStockAdjustment::create([
                'id' => (string) Str::ulid(),
                'product_id' => $variant->product_id,
                'variant_id' => $variant->id,
                'batch_id' => $fallbackBatch?->id,
                'batch_code' => $fallbackBatch?->batch_code,
                'actor_user_id' => 'system-order-service',
                'actor_org_id' => $product?->merchant_organization_id,
                'before_qty' => $runningTotal,
                'delta_qty' => $remainingToRelease,
                'after_qty' => $runningTotal + $remainingToRelease,
                'reason_code' => 'RELEASE_RESERVED_ORDER',
                'note' => "Pengembalian reservasi stok pesanan {$orderId}",
                'operation_id' => $orderId,
                'occurred_at' => now(),
            ]);
        }

        $afterVariantQty = $this->syncVariantStockFromBatches($variant);

        return [
            'remaining_stock' => $afterVariantQty,
            'batches' => $restoredBatches,
        ];
    }

    protected function formatBatch(ProductStockBatch $b): array
    {
        $variantLabel = $b->variant
            ? ($b->variant->display_name ?: implode(' / ', array_values($b->variant->attributes_json ?? [])))
            : 'Varian Standar';

        return [
            'id' => $b->id,
            'batch_code' => $b->batch_code,
            'received_at' => $b->received_at?->toIso8601String(),
            'product_id' => $b->product_id,
            'product_name' => $b->product?->name ?? 'Produk',
            'brand_name' => $b->product?->brand_name,
            'variant_id' => $b->variant_id,
            'variant_name' => $variantLabel,
            'price_idr' => $b->variant?->price_idr ?? 0,
            'supplier_name' => $b->supplier_name,
            'unit_cost_idr' => $b->unit_cost_idr,
            'initial_qty' => (int) $b->initial_qty,
            'sold_qty' => (int) $b->sold_qty,
            'adjusted_out_qty' => (int) $b->adjusted_out_qty,
            'remaining_qty' => (int) $b->remaining_qty,
            'status' => $b->status,
            'note' => $b->note,
            'created_at' => $b->created_at?->toIso8601String(),
        ];
    }
}
