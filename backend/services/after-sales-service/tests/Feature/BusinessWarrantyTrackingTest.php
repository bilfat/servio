<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\AfterSalesCase;
use App\Models\OrderWarrantyEntitlement;
use Tests\TestCase;

class BusinessWarrantyTrackingTest extends TestCase
{
    public function test_merchant_lists_only_own_completed_order_warranties_with_filters(): void
    {
        $merchantHeaders = $this->merchantHeaders('merch-user-1', 'org-merch-track-1');
        $otherMerchantHeaders = $this->merchantHeaders('merch-user-2', 'org-merch-track-2');

        $activeEntitlement = OrderWarrantyEntitlement::create([
            'source_kind' => 'GOODS',
            'order_id' => 'ord-track-001',
            'order_number' => 'ORD-TRACK-001',
            'order_item_key' => 'item-track-001',
            'customer_id' => 'cust-track-1',
            'owner_org_type' => 'MERCHANT',
            'owner_org_id' => 'org-merch-track-1',
            'organization_name' => 'Toko Uji Track 1',
            'catalog_ref' => 'prod-track-001',
            'item_title' => 'Kompresor AC Inverter 1 PK',
            'snapshot_name' => 'Garansi Resmi 90 Hari',
            'snapshot_duration_days' => 90,
            'snapshot_coverage' => 'Kerusakan kelistrikan dan kumparan.',
            'quantity' => 1,
            'claimed_quantity' => 0,
            'status' => 'ACTIVE',
            'starts_at' => now()->subDays(10),
            'expires_at' => now()->addDays(80),
        ]);

        $claimedEntitlement = OrderWarrantyEntitlement::create([
            'source_kind' => 'GOODS',
            'order_id' => 'ord-track-002',
            'order_number' => 'ORD-TRACK-002',
            'order_item_key' => 'item-track-002',
            'customer_id' => 'cust-track-2',
            'owner_org_type' => 'MERCHANT',
            'owner_org_id' => 'org-merch-track-1',
            'organization_name' => 'Toko Uji Track 1',
            'catalog_ref' => 'prod-track-002',
            'item_title' => 'Fan Motor Outdoor Universal',
            'snapshot_name' => 'Garansi Toko 30 Hari',
            'snapshot_duration_days' => 30,
            'snapshot_coverage' => 'Penggantian unit baru bila mati total.',
            'quantity' => 1,
            'claimed_quantity' => 0,
            'status' => 'ACTIVE',
            'starts_at' => now()->subDays(5),
            'expires_at' => now()->addDays(25),
        ]);

        AfterSalesCase::create([
            'case_number' => 'CLM-TRACK-002',
            'case_type' => 'GOODS_WARRANTY',
            'customer_id' => 'cust-track-2',
            'owner_org_id' => 'org-merch-track-1',
            'owner_org_type' => 'MERCHANT',
            'source_order_kind' => 'GOODS',
            'source_order_id' => 'ord-track-002',
            'entitlement_id' => $claimedEntitlement->id,
            'initial_solution' => 'REPLACEMENT',
            'reason_code' => 'DEFECTIVE',
            'description' => 'Fan motor tidak berputar saat dipasang.',
            'main_status' => 'SUBMITTED',
        ]);

        OrderWarrantyEntitlement::create([
            'source_kind' => 'GOODS',
            'order_id' => 'ord-track-other',
            'order_number' => 'ORD-OTHER-999',
            'order_item_key' => 'item-track-other',
            'customer_id' => 'cust-track-3',
            'owner_org_type' => 'MERCHANT',
            'owner_org_id' => 'org-merch-track-2',
            'organization_name' => 'Toko Lain',
            'catalog_ref' => 'prod-other',
            'item_title' => 'Produk Toko Lain',
            'snapshot_name' => 'Garansi Toko Lain 14 Hari',
            'snapshot_duration_days' => 14,
            'snapshot_coverage' => 'Cakupan umum.',
            'quantity' => 1,
            'claimed_quantity' => 0,
            'status' => 'ACTIVE',
            'starts_at' => now()->subDays(2),
            'expires_at' => now()->addDays(12),
        ]);

        // Unfiltered merchant listing should contain only the 2 owned entitlements
        $allRes = $this->getJson('/api/v1/after-sales/business/warranties', $merchantHeaders);
        $allRes->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonCount(2, 'data');

        // Claimed filter should return only ORD-TRACK-002 with active case linkage
        $claimedRes = $this->getJson('/api/v1/after-sales/business/warranties?state=claimed', $merchantHeaders);
        $claimedRes->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.order_number', 'ORD-TRACK-002')
            ->assertJsonPath('data.0.has_active_case', true)
            ->assertJsonPath('data.0.latest_case.case_number', 'CLM-TRACK-002');

        // Search filter matches item title / order number
        $searchRes = $this->getJson('/api/v1/after-sales/business/warranties?search=Kompresor', $merchantHeaders);
        $searchRes->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $activeEntitlement->id);

        // Other merchant stays isolated
        $otherRes = $this->getJson('/api/v1/after-sales/business/warranties', $otherMerchantHeaders);
        $otherRes->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.order_number', 'ORD-OTHER-999');
    }

    public function test_customer_role_cannot_access_business_warranties_endpoint(): void
    {
        $response = $this->getJson('/api/v1/after-sales/business/warranties', $this->customerHeaders('cust-99'));
        $response->assertStatus(403);
    }

    public function test_provider_lists_only_own_completed_service_order_warranties(): void
    {
        $providerHeaders = $this->providerHeaders('prov-user-1', 'org-prov-track-1');

        $svcWarranty = OrderWarrantyEntitlement::create([
            'source_kind' => 'SERVICE',
            'order_id' => 'svc-track-001',
            'order_number' => 'SVC-TRACK-001',
            'order_item_key' => 'off-track-001',
            'customer_id' => 'cust-svc-1',
            'owner_org_type' => 'PROVIDER',
            'owner_org_id' => 'org-prov-track-1',
            'organization_name' => 'Bengkel Uji Provider',
            'catalog_ref' => 'off-track-001',
            'item_title' => 'Cuci & Isi Freon AC Split',
            'snapshot_name' => 'Garansi Servis 30 Hari',
            'snapshot_duration_days' => 30,
            'snapshot_coverage' => 'Perbaikan ulang kebocoran freon tanpa biaya.',
            'quantity' => 1,
            'claimed_quantity' => 0,
            'status' => 'ACTIVE',
            'starts_at' => now()->subDays(3),
            'expires_at' => now()->addDays(27),
        ]);

        AfterSalesCase::create([
            'case_number' => 'CLM-SVC-001',
            'case_type' => 'SERVICE_WARRANTY',
            'customer_id' => 'cust-svc-1',
            'owner_org_id' => 'org-prov-track-1',
            'owner_org_type' => 'PROVIDER',
            'source_order_kind' => 'SERVICE',
            'source_order_id' => 'svc-track-001',
            'entitlement_id' => $svcWarranty->id,
            'initial_solution' => 'REWORK',
            'reason_code' => 'RECURRING_ISSUE',
            'description' => 'AC masih kurang dingin setelah 3 hari pengerjaan.',
            'main_status' => 'SUBMITTED',
        ]);

        $res = $this->getJson('/api/v1/after-sales/business/warranties?state=claimed', $providerHeaders);
        $res->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.order_number', 'SVC-TRACK-001')
            ->assertJsonPath('data.0.has_active_case', true)
            ->assertJsonPath('data.0.latest_case.case_number', 'CLM-SVC-001');
    }
}
