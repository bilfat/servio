<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\ProductStockBatch;
use App\Models\ProductVariant;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Str;
use Tests\TestCase;

class ProductStockBatchFifoTest extends TestCase
{
    use DatabaseTransactions;

    protected string $internalKey = 'servio_local_internal_service_key_2026';

    public function test_fifo_automatic_deduction_spans_oldest_and_newest_batches_and_releases_cleanly(): void
    {
        $prod = Product::create([
            'id' => (string) Str::uuid(),
            'merchant_organization_id' => $this->defaultMerchantOrg,
            'created_by_user_id' => $this->defaultMerchantUser,
            'name' => 'Oli Mesin Sintetik 10W-40',
            'normalized_name' => 'oli mesin sintetik 10w-40',
            'status' => 'ACTIVE',
            'lock_version' => 1,
        ]);

        $variant = ProductVariant::create([
            'id' => (string) Str::uuid(),
            'product_id' => $prod->id,
            'attributes_json' => ['volume' => '1 Liter'],
            'attribute_signature' => ProductVariant::computeSignature(['volume' => '1 Liter']),
            'display_name' => '1 Liter',
            'price_idr' => 95000,
            'stock_qty' => 0,
            'status' => 'ACTIVE',
            'lock_version' => 1,
        ]);

        $headers = $this->merchantHeaders();

        // Batch 1 (older date): 3 units
        $b1Res = $this->withHeaders($headers)->postJson('/api/v1/merchant/stocks/batches', [
            'variant_id' => $variant->id,
            'batch_code' => 'OLI-BATCH-001',
            'qty' => 3,
            'received_at' => '2026-12-01 08:00:00',
            'supplier_name' => 'Distributor Pertama',
        ]);
        $b1Res->assertStatus(201);
        $b1Id = $b1Res->json('data.id');

        // Batch 2 (newer date): 10 units
        $b2Res = $this->withHeaders($headers)->postJson('/api/v1/merchant/stocks/batches', [
            'variant_id' => $variant->id,
            'batch_code' => 'OLI-BATCH-002',
            'qty' => 10,
            'received_at' => '2026-12-04 09:00:00',
            'supplier_name' => 'Distributor Kedua',
        ]);
        $b2Res->assertStatus(201);
        $b2Id = $b2Res->json('data.id');

        // Duplicate batch code (case-insensitive) for same merchant is rejected (409)
        $dupRes = $this->withHeaders($headers)->postJson('/api/v1/merchant/stocks/batches', [
            'variant_id' => $variant->id,
            'batch_code' => 'oli-batch-001',
            'qty' => 5,
        ]);
        $dupRes->assertStatus(409);

        // Total variant stock should be 13
        $this->assertEquals(13, $variant->fresh()->stock_qty);

        // Customer orders 5 units -> FIFO consumes 3 from Batch 1 (depleted) + 2 from Batch 2 (8 left)
        $orderId = (string) Str::uuid();
        $reserveRes = $this->withHeaders(['X-Internal-Service-Key' => $this->internalKey])
            ->postJson('/internal/v1/product/inventory/reserve', [
                'order_id' => $orderId,
                'items' => [
                    ['variant_id' => $variant->id, 'quantity' => 5],
                ],
            ]);

        $reserveRes->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'reservations' => [
                        [
                            'variant_id' => $variant->id,
                            'remaining_stock' => 8,
                            'batch_allocations' => [
                                ['batch_id' => $b1Id, 'batch_code' => 'OLI-BATCH-001', 'qty' => 3, 'batch_remaining_qty' => 0],
                                ['batch_id' => $b2Id, 'batch_code' => 'OLI-BATCH-002', 'qty' => 2, 'batch_remaining_qty' => 8],
                            ],
                        ],
                    ],
                ],
            ]);

        $this->assertDatabaseHas('product_stock_batches', [
            'id' => $b1Id,
            'sold_qty' => 3,
            'remaining_qty' => 0,
            'status' => 'DEPLETED',
        ]);

        $this->assertDatabaseHas('product_stock_batches', [
            'id' => $b2Id,
            'sold_qty' => 2,
            'remaining_qty' => 8,
            'status' => 'AVAILABLE',
        ]);

        // Cancel order -> releases back exact batch quantities (Batch 1 -> 3, Batch 2 -> 10)
        $releaseRes = $this->withHeaders(['X-Internal-Service-Key' => $this->internalKey])
            ->postJson('/internal/v1/product/inventory/release', [
                'order_id' => $orderId,
                'items' => [
                    ['variant_id' => $variant->id, 'quantity' => 5],
                ],
            ]);
        $releaseRes->assertStatus(200);

        $this->assertDatabaseHas('product_stock_batches', [
            'id' => $b1Id,
            'sold_qty' => 0,
            'remaining_qty' => 3,
            'status' => 'LOW',
        ]);
        $this->assertDatabaseHas('product_stock_batches', [
            'id' => $b2Id,
            'sold_qty' => 0,
            'remaining_qty' => 10,
            'status' => 'AVAILABLE',
        ]);
        $this->assertEquals(13, $variant->fresh()->stock_qty);
    }

    public function test_merchant_can_manually_adjust_damaged_batch_and_read_movements(): void
    {
        $prod = Product::create([
            'id' => (string) Str::uuid(),
            'merchant_organization_id' => $this->defaultMerchantOrg,
            'created_by_user_id' => $this->defaultMerchantUser,
            'name' => 'Filter Kabin AC',
            'normalized_name' => 'filter kabin ac',
            'status' => 'ACTIVE',
            'lock_version' => 1,
        ]);

        $variant = ProductVariant::create([
            'id' => (string) Str::uuid(),
            'product_id' => $prod->id,
            'attributes_json' => ['ukuran' => 'Standar'],
            'attribute_signature' => ProductVariant::computeSignature(['ukuran' => 'Standar']),
            'price_idr' => 65000,
            'stock_qty' => 0,
            'status' => 'ACTIVE',
            'lock_version' => 1,
        ]);

        $headers = $this->merchantHeaders();
        $bRes = $this->withHeaders($headers)->postJson('/api/v1/merchant/stocks/batches', [
            'variant_id' => $variant->id,
            'qty' => 12,
        ]);
        $bRes->assertStatus(201);
        $batchId = $bRes->json('data.id');

        // Mark 2 damaged units in this specific batch
        $adjRes = $this->withHeaders($headers)->postJson("/api/v1/merchant/stocks/batches/{$batchId}/adjust", [
            'type' => 'DECREASE',
            'qty' => 2,
            'reason_code' => 'DAMAGED',
            'note' => 'Kemasan penyok terkena air hujan',
        ]);
        $adjRes->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'initial_qty' => 12,
                    'adjusted_out_qty' => 2,
                    'remaining_qty' => 10,
                ],
            ]);

        $this->assertEquals(10, $variant->fresh()->stock_qty);

        // Summary endpoint reflects 10 available, 0 sold
        $sumRes = $this->withHeaders($headers)->getJson('/api/v1/merchant/stocks/summary');
        $sumRes->assertStatus(200);
        $matched = collect($sumRes->json('data'))->firstWhere('variant_id', $variant->id);
        $this->assertNotNull($matched);
        $this->assertEquals(10, $matched['available_qty']);
        $this->assertEquals(0, $matched['sold_qty']);

        // Movements ledger lists both STOCK_IN_BATCH and DAMAGED entries
        $movRes = $this->withHeaders($headers)->getJson("/api/v1/merchant/stocks/movements?variant_id={$variant->id}");
        $movRes->assertStatus(200);
        $codes = collect($movRes->json('data'))->pluck('reason_code')->all();
        $this->assertContains('STOCK_IN_BATCH', $codes);
        $this->assertContains('DAMAGED', $codes);
    }
}
