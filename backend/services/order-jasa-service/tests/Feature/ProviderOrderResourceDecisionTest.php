<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\ServiceOrder;
use Illuminate\Support\Str;
use Tests\TestCase;

class ProviderOrderResourceDecisionTest extends TestCase
{
    public function test_completed_or_progressed_orders_never_serialize_pending_provider_decision(): void
    {
        $orgId = 'org-prov-decision-test';
        $headers = $this->providerHeaders('prov-decision-user', $orgId);
        $now = now();

        $completedId = (string) Str::ulid();
        ServiceOrder::forceCreate([
            'id' => $completedId,
            'order_no' => 'SO-DEC-COMPLETED-01',
            'customer_id' => 'cust-dec-01',
            'provider_org_id' => $orgId,
            'service_offering_id' => 'srv-dec-01',
            'service_snapshot' => ['title' => 'Cuci AC Split'],
            'recipient_snapshot' => ['name' => 'Budi'],
            'address_snapshot' => ['city' => 'Jakarta'],
            'complaint_text' => 'AC kurang dingin',
            'diagnosis_fee_idr' => 50000,
            'status' => 'COMPLETED',
            'phase' => 'TERMINAL',
            'provider_decision_status' => 'PENDING', // legacy/seed row
            'completed_at' => $now->copy()->subDay(),
            'created_at' => $now->copy()->subDays(2),
            'updated_at' => $now->copy()->subDay(),
        ]);

        $incomingId = (string) Str::ulid();
        ServiceOrder::forceCreate([
            'id' => $incomingId,
            'order_no' => 'SO-DEC-INCOMING-02',
            'customer_id' => 'cust-dec-02',
            'provider_org_id' => $orgId,
            'service_offering_id' => 'srv-dec-02',
            'service_snapshot' => ['title' => 'Perbaikan Kulkas'],
            'recipient_snapshot' => ['name' => 'Siti'],
            'address_snapshot' => ['city' => 'Bekasi'],
            'complaint_text' => 'Tidak membeku',
            'diagnosis_fee_idr' => 50000,
            'status' => 'PAID_WAITING_DISPATCH',
            'phase' => 'DISPATCH',
            'provider_decision_status' => 'PENDING',
            'created_at' => $now->copy()->subMinutes(10),
            'updated_at' => $now->copy()->subMinutes(10),
        ]);

        $cancelledRejectedId = (string) Str::ulid();
        ServiceOrder::forceCreate([
            'id' => $cancelledRejectedId,
            'order_no' => 'SO-DEC-REJECTED-03',
            'customer_id' => 'cust-dec-03',
            'provider_org_id' => $orgId,
            'service_offering_id' => 'srv-dec-03',
            'service_snapshot' => ['title' => 'Servis Mesin Cuci'],
            'recipient_snapshot' => ['name' => 'Andi'],
            'address_snapshot' => ['city' => 'Depok'],
            'complaint_text' => 'Air tidak mengalir',
            'diagnosis_fee_idr' => 50000,
            'status' => 'CANCELLED',
            'phase' => 'TERMINAL',
            'cancel_reason_code' => 'PROVIDER_REJECTED',
            'provider_decision_status' => 'PENDING',
            'cancelled_at' => $now->copy()->subHours(2),
            'created_at' => $now->copy()->subHours(3),
            'updated_at' => $now->copy()->subHours(2),
        ]);

        $res = $this->getJson('/api/v1/order-jasa/provider/orders?per_page=20', $headers);
        $res->assertStatus(200)->assertJsonPath('success', true);

        $rows = collect($res->json('data'))->keyBy('order_no');
        $this->assertSame('ACCEPTED', $rows['SO-DEC-COMPLETED-01']['provider_decision_status']);
        $this->assertSame('PENDING', $rows['SO-DEC-INCOMING-02']['provider_decision_status']);
        $this->assertSame('REJECTED', $rows['SO-DEC-REJECTED-03']['provider_decision_status']);

        // Calling accept on COMPLETED must still return 422 cleanly without throwing
        $acceptHeaders = array_merge($headers, ['Idempotency-Key' => 'idemp-dec-test-01']);
        $acceptRes = $this->postJson("/api/v1/order-jasa/provider/orders/{$completedId}/accept", [], $acceptHeaders);
        $acceptRes->assertStatus(422)
            ->assertJsonPath('error.code', 'ORDER_JASA_INVALID_STATE');
    }
}
