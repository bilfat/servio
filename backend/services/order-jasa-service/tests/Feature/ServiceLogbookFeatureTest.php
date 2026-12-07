<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\BookingActiveAssignment;
use App\Models\CustomerConsent;
use App\Models\DiagnosisVersion;
use App\Models\ServiceBooking;
use App\Models\ServiceExecution;
use App\Models\ServiceOrder;
use App\Models\ServicePartItem;
use App\Models\ServicePaymentObligation;
use App\Models\ServiceVisit;
use App\Models\ServiceWorkItem;
use App\Models\WorkerAssignmentAttempt;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\TestCase;

class ServiceLogbookFeatureTest extends TestCase
{
    public function test_unauthenticated_logbook_request_returns_401(): void
    {
        $response = $this->getJson('/api/v1/order-jasa/logbook');

        $response->assertStatus(401)
            ->assertJsonPath('error.code', 'ORDER_JASA_UNAUTHENTICATED');
    }

    public function test_customer_can_fetch_completed_service_logbook_with_parts_work_and_technician_via_bearer(): void
    {
        $customerId = 'CUST_LOGBOOK_01';
        $otherCustomerId = 'CUST_LOGBOOK_OTHER';

        $completedOrder = $this->seedOrderWithDetails(
            customerId: $customerId,
            status: 'COMPLETED',
            orderNo: 'JSA-LOG-001',
            title: 'Cuci AC Split & Cek Freon',
            brandLabel: 'AC Daikin Inverter 1 PK',
            technicianName: 'Ahmad Teknisi',
            parts: ['Kapasitor 25uF', 'Sensor Thermistor AC'],
            workSubtotal: 125000,
            partSubtotal: 85000,
        );

        // Non-completed order for same customer MUST NOT appear in logbook
        $this->seedOrderWithDetails(
            customerId: $customerId,
            status: 'CONFIRMED',
            orderNo: 'JSA-LOG-OPEN',
            title: 'Perbaikan Kulkas Belum Selesai',
            brandLabel: 'Kulkas LG',
            technicianName: 'Teknisi B',
            parts: ['Relay'],
            workSubtotal: 90000,
            partSubtotal: 40000,
        );

        // Completed order for OTHER customer MUST NOT leak
        $this->seedOrderWithDetails(
            customerId: $otherCustomerId,
            status: 'COMPLETED',
            orderNo: 'JSA-LOG-OTHER',
            title: 'Service AC Orang Lain',
            brandLabel: 'AC Sharp',
            technicianName: 'Teknisi C',
            parts: ['Freon'],
            workSubtotal: 100000,
            partSubtotal: 50000,
        );

        Http::fake([
            '*/internal/v1/auth/sessions/introspect' => Http::response([
                'success' => true,
                'code' => 'IDENTITY_SESSION_ACTIVE',
                'data' => [
                    'active' => true,
                    'user_id' => $customerId,
                    'role_code' => 'CUSTOMER',
                    'organization_id' => null,
                    'authz_version' => 1,
                ],
            ], 200),
        ]);

        $response = $this->getJson('/api/v1/order-jasa/logbook', [
            'Authorization' => 'Bearer logbook_bearer_token',
            'Accept' => 'application/json',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.order_id', $completedOrder->id)
            ->assertJsonPath('data.items.0.order_no', 'JSA-LOG-001')
            ->assertJsonPath('data.items.0.service_title', 'Cuci AC Split & Cek Freon')
            ->assertJsonPath('data.items.0.technician_name', 'Ahmad Teknisi')
            ->assertJsonPath('data.items.0.total_cost_idr', 210000)
            ->assertJsonPath('data.items.0.parts_replaced.0', 'Kapasitor 25uF')
            ->assertJsonPath('data.items.0.parts_replaced.1', 'Sensor Thermistor AC');
    }

    public function test_logbook_supports_search_filter(): void
    {
        $customerId = 'CUST_LOGBOOK_FILTER';

        $this->seedOrderWithDetails(
            customerId: $customerId,
            status: 'COMPLETED',
            orderNo: 'JSA-FLT-01',
            title: 'Cuci AC Split 1 PK',
            brandLabel: 'AC Daikin',
            technicianName: 'Ahmad Teknisi',
            parts: ['Filter Mesh'],
            workSubtotal: 85000,
            partSubtotal: 25000,
        );
        $this->seedOrderWithDetails(
            customerId: $customerId,
            status: 'COMPLETED',
            orderNo: 'JSA-FLT-02',
            title: 'Perbaikan Panel MCB',
            brandLabel: 'Panel Schneider',
            technicianName: 'Riko Listrik',
            parts: ['MCB 10A'],
            workSubtotal: 150000,
            partSubtotal: 75000,
        );

        Http::fake([
            '*/internal/v1/auth/sessions/introspect' => Http::response([
                'success' => true,
                'data' => [
                    'active' => true,
                    'user_id' => $customerId,
                    'role_code' => 'CUSTOMER',
                ],
            ], 200),
        ]);

        $response = $this->getJson('/api/v1/order-jasa/logbook?search=MCB', [
            'Authorization' => 'Bearer logbook_filter_token',
            'Accept' => 'application/json',
        ]);

        $response->assertStatus(200)
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.order_no', 'JSA-FLT-02');
    }

    private function seedOrderWithDetails(
        string $customerId,
        string $status,
        string $orderNo,
        string $title,
        string $brandLabel,
        string $technicianName,
        array $parts,
        int $workSubtotal,
        int $partSubtotal,
    ): ServiceOrder {
        $now = now();
        $orderId = (string) Str::ulid();
        $order = ServiceOrder::forceCreate([
            'id' => $orderId,
            'order_no' => $orderNo,
            'customer_id' => $customerId,
            'provider_org_id' => 'ORG-PROV-LOG-01',
            'service_offering_id' => 'srv-cuci-ac',
            'service_snapshot' => [
                'title' => $title,
                'category_name' => 'AC & Pendingin',
                'asset_name' => $brandLabel,
            ],
            'recipient_snapshot' => ['name' => 'Pelanggan Logbook'],
            'address_snapshot' => ['city' => 'Jakarta Selatan', 'street_address' => 'Jl. Kemang No. 1'],
            'complaint_text' => 'AC kurang dingin dan berisik pada unit ' . $brandLabel,
            'symptoms_json' => ['asset_name' => $brandLabel],
            'diagnosis_fee_idr' => 0,
            'status' => $status,
            'phase' => $status === 'COMPLETED' ? 'TERMINAL' : 'ACTIVE',
            'completed_at' => $status === 'COMPLETED' ? $now : null,
            'version' => 1,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $bookingId = (string) Str::ulid();
        ServiceBooking::forceCreate([
            'id' => $bookingId,
            'order_id' => $orderId,
            'customer_id' => $customerId,
            'provider_org_id' => 'ORG-PROV-LOG-01',
            'scheduled_start_at' => $now->copy()->subDay(),
            'scheduled_end_at' => $now->copy()->subDay()->addHours(2),
            'timezone' => 'Asia/Jakarta',
            'status' => 'CONFIRMED',
            'schedule_revision' => 1,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $attemptId = (string) Str::ulid();
        WorkerAssignmentAttempt::forceCreate([
            'id' => $attemptId,
            'booking_id' => $bookingId,
            'order_id' => $orderId,
            'worker_id' => 'WRK-LOG-01',
            'provider_org_id' => 'ORG-PROV-LOG-01',
            'status' => 'ACCEPTED',
            'attempt_no' => 1,
            'assigned_by_id' => 'PROV-01',
            'assigned_at' => $now->copy()->subDay(),
            'response_due_at' => $now->copy()->subDay()->addMinutes(30),
            'accepted_at' => $now->copy()->subDay(),
            'worker_membership_snapshot' => ['name' => $technicianName],
            'version' => 1,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        BookingActiveAssignment::forceCreate([
            'booking_id' => $bookingId,
            'attempt_id' => $attemptId,
            'worker_id' => 'WRK-LOG-01',
            'status' => 'ACCEPTED',
            'assigned_at' => $now->copy()->subDay(),
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $visitId = (string) Str::ulid();
        ServiceVisit::forceCreate([
            'id' => $visitId,
            'order_id' => $orderId,
            'assignment_id' => $attemptId,
            'worker_id' => 'WRK-LOG-01',
            'status' => 'VISIT_CLOSED',
            'otw_at' => $now->copy()->subHours(3),
            'arrived_at' => $now->copy()->subHours(2),
            'diagnosis_started_at' => $now->copy()->subHours(2),
            'diagnosis_submitted_at' => $now->copy()->subHour(),
            'visit_closed_at' => $now,
            'version' => 1,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $diagId = (string) Str::ulid();
        DiagnosisVersion::forceCreate([
            'id' => $diagId,
            'order_id' => $orderId,
            'visit_id' => $visitId,
            'worker_id' => 'WRK-LOG-01',
            'version_no' => 1,
            'status' => 'SUBMITTED',
            'findings' => 'Tekanan freon turun dan kapasitor melemah.',
            'suspected_cause' => 'Komponen aus pemakaian.',
            'recommended_actions' => 'Ganti komponen dan bersihkan evaporator.',
            'work_subtotal_idr' => $workSubtotal,
            'provider_part_subtotal_idr' => $partSubtotal,
            'service_total_base_idr' => $workSubtotal + $partSubtotal,
            'submitted_at' => $now,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $consentId = (string) Str::ulid();
        CustomerConsent::forceCreate([
            'id' => $consentId,
            'order_id' => $orderId,
            'diagnosis_version_id' => $diagId,
            'method' => 'CUSTOMER_REMOTE',
            'decision' => 'APPROVED',
            'recorded_by_type' => 'CUSTOMER',
            'recorded_by_id' => $customerId,
            'customer_id' => $customerId,
            'statement_acknowledged' => true,
            'submitted_at' => $now,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        ServiceWorkItem::forceCreate([
            'id' => (string) Str::ulid(),
            'diagnosis_version_id' => $diagId,
            'line_no' => 1,
            'name' => $title,
            'quantity' => 1,
            'unit_price_idr' => $workSubtotal,
            'subtotal_idr' => $workSubtotal,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        foreach ($parts as $idx => $partName) {
            ServicePartItem::forceCreate([
                'id' => (string) Str::ulid(),
                'diagnosis_version_id' => $diagId,
                'line_no' => $idx + 1,
                'part_name' => $partName,
                'source' => 'PROVIDER',
                'quantity' => 1,
                'unit_price_idr' => $idx === 0 ? $partSubtotal : 0,
                'subtotal_idr' => $idx === 0 ? $partSubtotal : 0,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        ServiceExecution::forceCreate([
            'id' => (string) Str::ulid(),
            'order_id' => $orderId,
            'visit_id' => $visitId,
            'diagnosis_version_id' => $diagId,
            'consent_id' => $consentId,
            'worker_id' => 'WRK-LOG-01',
            'status' => $status === 'COMPLETED' ? 'WORKER_FINISHED' : 'IN_PROGRESS',
            'summary' => 'Suhu keluaran AC normal 11C setelah servis.',
            'test_result' => 'PASS',
            'finished_at' => $status === 'COMPLETED' ? $now : null,
            'version' => 1,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        return $order;
    }
}
