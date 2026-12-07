<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\ServiceOrder;
use App\Models\ServicePaymentAttempt;
use App\Models\ServicePaymentObligation;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request as HttpClientRequest;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class OrderJasaNotificationDispatchTest extends TestCase
{
    public function test_key_lifecycle_transitions_dispatch_notifications_to_notification_service(): void
    {
        Http::fake([
            'http://127.0.0.1:8010/internal/v1/notifications' => Http::response([
                'success' => true,
                'data' => ['created_count' => 1, 'deduplicated_count' => 0],
            ], 201),
            '*' => Http::response(['success' => true], 200),
        ]);

        $customerId = 'CUST-NOTIF-001';
        $providerOrgId = 'ORG-PROVIDER-01';
        $workerId = 'WORKER-NOTIF-001';

        // 1. Booking (free diagnosis -> PAID_WAITING_DISPATCH)
        $custHeaders = $this->customerHeaders($customerId);
        $custHeaders['Idempotency-Key'] = 'idemp-notif-book-01';
        $bookRes = $this->postJson('/api/v1/order-jasa/orders', [
            'service_offering_id' => 'offering-free-diagnosis',
            'address_id' => 'ADDR-NOTIF-01',
            'scheduled_start_at' => now()->addDay()->format('Y-m-d 10:00:00'),
            'complaint_text' => 'AC kurang dingin dan berisik.',
        ], $custHeaders);
        $bookRes->assertStatus(201);
        $orderId = $bookRes->json('data.id');

        // 2. Provider Accept
        $provHeaders = $this->providerHeaders('PROV-NOTIF-01', $providerOrgId);
        $provHeaders['Idempotency-Key'] = 'idemp-notif-accept-01';
        $this->postJson("/api/v1/order-jasa/provider/orders/{$orderId}/accept", [], $provHeaders)->assertStatus(200);

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && $req->hasHeader('X-Source-Service', 'order-jasa-service')
            && $req->hasHeader('X-Internal-Service-Key', config('order_jasa.services.notification.internal_key'))
            && $req['recipient_user_id'] === $customerId
            && $req['recipient_role'] === 'CUSTOMER'
            && $req['category'] === 'ORDER'
            && $req['title'] === 'Pesanan Jasa Diterima Penyedia'
            && $req['target_route'] === "/orders/{$orderId}"
        );

        // 3. Provider Assign Worker (notifies both worker & customer)
        $assignHeaders = $this->providerHeaders('PROV-NOTIF-01', $providerOrgId);
        $assignHeaders['Idempotency-Key'] = 'idemp-notif-assign-01';
        $assignRes = $this->postJson("/api/v1/order-jasa/provider/orders/{$orderId}/assign", [
            'worker_id' => $workerId,
        ], $assignHeaders);
        $assignRes->assertStatus(200);
        $taskId = $assignRes->json('data.attempt_id');

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && $req['recipient_user_id'] === $workerId
            && $req['recipient_role'] === 'WORKER_TECHNICIAN'
            && $req['category'] === 'ORDER'
            && $req['target_route'] === "/worker/jobs/{$orderId}"
            && $req['badge_label'] === 'Tugas Baru'
        );
        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && $req['recipient_user_id'] === $customerId
            && $req['event_type'] === 'order_jasa.worker.dispatched'
            && $req['target_route'] === "/orders/{$orderId}"
        );

        // 4. Worker Accept
        $workerHeaders = $this->workerHeaders($workerId, $providerOrgId);
        $workerHeaders['Idempotency-Key'] = 'idemp-notif-w-accept-01';
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$taskId}/respond", [
            'decision' => 'ACCEPT',
        ], $workerHeaders)->assertStatus(200);

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && ($req['recipient_user_id'] ?? null) === $customerId
            && ($req['event_type'] ?? null) === 'order_jasa.worker.accepted'
            && ($req['target_route'] ?? null) === "/orders/{$orderId}"
        );

        // 5. Worker OTW & ARRIVED & START_DIAGNOSIS
        $otwHeaders = $this->workerHeaders($workerId, $providerOrgId);
        $otwHeaders['Idempotency-Key'] = 'idemp-notif-otw-01';
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$taskId}/visit", ['action' => 'OTW'], $otwHeaders)->assertStatus(200);

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && ($req['recipient_user_id'] ?? null) === $customerId
            && ($req['title'] ?? null) === 'Teknisi Menuju Lokasi'
            && ($req['target_route'] ?? null) === "/tracking/service/{$orderId}"
        );

        $arrHeaders = $this->workerHeaders($workerId, $providerOrgId);
        $arrHeaders['Idempotency-Key'] = 'idemp-notif-arr-01';
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$taskId}/visit", ['action' => 'ARRIVED'], $arrHeaders)->assertStatus(200);

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && ($req['recipient_user_id'] ?? null) === $customerId
            && ($req['title'] ?? null) === 'Teknisi Telah Tiba'
            && ($req['target_route'] ?? null) === "/orders/{$orderId}"
        );

        $diagStartHeaders = $this->workerHeaders($workerId, $providerOrgId);
        $diagStartHeaders['Idempotency-Key'] = 'idemp-notif-diagstart-01';
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$taskId}/visit", ['action' => 'START_DIAGNOSIS'], $diagStartHeaders)->assertStatus(200);

        // 6. Worker Submit Diagnosis
        $diagHeaders = $this->workerHeaders($workerId, $providerOrgId);
        $diagHeaders['Idempotency-Key'] = 'idemp-notif-diag-01';
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$taskId}/diagnosis", [
            'findings' => 'Evaporator kotor dan kapasitor melemah.',
            'work_items' => [
                ['name' => 'Cuci AC', 'unit_price_idr' => 100000, 'quantity' => 1],
            ],
            'part_items' => [],
        ], $diagHeaders)->assertStatus(201);

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && ($req['recipient_user_id'] ?? null) === $customerId
            && ($req['title'] ?? null) === 'Diagnosa & Biaya Siap Disetujui'
            && ($req['target_route'] ?? null) === "/quotations/{$orderId}"
            && ($req['badge_label'] ?? null) === 'Perlu Aksi'
        );

        // 7. Customer Consent APPROVED (notifies worker)
        $consentHeaders = $this->customerHeaders($customerId);
        $consentHeaders['Idempotency-Key'] = 'idemp-notif-consent-01';
        $this->postJson("/api/v1/order-jasa/orders/{$orderId}/consent", [
            'method' => 'CUSTOMER_REMOTE',
            'decision' => 'APPROVED',
            'statement_acknowledged' => true,
        ], $consentHeaders)->assertStatus(200);

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && ($req['recipient_user_id'] ?? null) === $workerId
            && ($req['recipient_role'] ?? null) === 'WORKER_TECHNICIAN'
            && ($req['target_route'] ?? null) === "/worker/jobs/{$orderId}"
        );

        // 8. Start Execution + Finish Execution
        $startExecHeaders = $this->workerHeaders($workerId, $providerOrgId);
        $startExecHeaders['Idempotency-Key'] = 'idemp-notif-startexec-01';
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$taskId}/visit", ['action' => 'START_EXECUTION'], $startExecHeaders)->assertStatus(200);

        $finishHeaders = $this->workerHeaders($workerId, $providerOrgId);
        $finishHeaders['Idempotency-Key'] = 'idemp-notif-finish-01';
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$taskId}/execution/finish", [
            'summary' => 'Servis selesai normal.',
            'test_result' => 'Dingin normal.',
            'evidence' => [
                ['evidence_type' => 'BEFORE', 'media_reference' => 'https://img.servio.id/before.jpg'],
                ['evidence_type' => 'AFTER', 'media_reference' => 'https://img.servio.id/after.jpg'],
            ],
        ], $finishHeaders)->assertStatus(200);

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && ($req['recipient_user_id'] ?? null) === $customerId
            && ($req['title'] ?? null) === 'Pengerjaan Selesai — Cek Bukti & Bayar'
            && ($req['target_route'] ?? null) === "/proof/{$orderId}"
            && ($req['badge_label'] ?? null) === 'Perlu Aksi'
        );

        // 9. Finance confirms execution payment -> Worker closeVisit -> Customer completeOrder
        $execObligation = ServicePaymentObligation::where('order_id', $orderId)->where('purpose', 'SERVICE_EXECUTION')->firstOrFail();
        $execAttempt = ServicePaymentAttempt::where('obligation_id', $execObligation->id)->firstOrFail();

        $this->postJson('/internal/v1/order-jasa/finance-events', [
            'event_id' => 'EVT-PAY-NOTIF-01',
            'event_type' => 'finance.payment.confirmed.v1',
            'payload' => [
                'payment_id' => $execAttempt->finance_payment_id,
                'amount_idr' => 100000,
                'status' => 'PAID',
                'merchant_order_ids' => [$orderId . '-service_execution'],
            ],
        ], $this->internalHeaders())->assertStatus(200);

        $closeHeaders = $this->workerHeaders($workerId, $providerOrgId);
        $closeHeaders['Idempotency-Key'] = 'idemp-notif-close-01';
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$taskId}/visit/close", [
            'reason' => 'NORMAL_COMPLETION',
        ], $closeHeaders)->assertStatus(200);

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && ($req['recipient_user_id'] ?? null) === $customerId
            && ($req['title'] ?? null) === 'Kunjungan Servis Ditutup'
            && ($req['target_route'] ?? null) === "/orders/{$orderId}"
        );

        $completeHeaders = $this->customerHeaders($customerId);
        $completeHeaders['Idempotency-Key'] = 'idemp-notif-complete-01';
        $this->postJson("/api/v1/order-jasa/orders/{$orderId}/complete", [], $completeHeaders)->assertStatus(200);

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && ($req['recipient_user_id'] ?? null) === $customerId
            && ($req['category'] ?? null) === 'ORDER'
            && ($req['target_route'] ?? null) === "/reviews/{$orderId}"
        );
    }

    public function test_provider_reject_customer_cancel_and_warranty_job_dispatch_notifications(): void
    {
        Http::fake([
            'http://127.0.0.1:8010/internal/v1/notifications' => Http::response(['success' => true], 201),
            '*' => Http::response(['success' => true], 200),
        ]);

        $providerOrgId = 'ORG-PROVIDER-01';

        // A. Provider Reject
        $custHeaders1 = $this->customerHeaders('CUST-REJ-01');
        $custHeaders1['Idempotency-Key'] = 'idemp-notif-book-rej-01';
        $book1 = $this->postJson('/api/v1/order-jasa/orders', [
            'service_offering_id' => 'offering-free-diagnosis',
            'address_id' => 'ADDR-REJ-01',
            'scheduled_start_at' => now()->addDay()->format('Y-m-d 11:00:00'),
            'complaint_text' => 'Butuh cek mesin cuci.',
        ], $custHeaders1)->assertStatus(201);
        $orderId1 = $book1->json('data.id');

        $provHeaders1 = $this->providerHeaders('PROV-REJ-01', $providerOrgId);
        $provHeaders1['Idempotency-Key'] = 'idemp-notif-reject-01';
        $this->postJson("/api/v1/order-jasa/provider/orders/{$orderId1}/reject", [
            'reason' => 'Teknisi penuh di jam tersebut',
        ], $provHeaders1)->assertStatus(200);

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && ($req['recipient_user_id'] ?? null) === 'CUST-REJ-01'
            && ($req['title'] ?? null) === 'Pesanan Jasa Ditolak Penyedia'
            && ($req['target_route'] ?? null) === "/orders/{$orderId1}"
        );

        // B. Customer Cancel after worker assigned
        $custHeaders2 = $this->customerHeaders('CUST-CANC-01');
        $custHeaders2['Idempotency-Key'] = 'idemp-notif-book-canc-01';
        $book2 = $this->postJson('/api/v1/order-jasa/orders', [
            'service_offering_id' => 'offering-free-diagnosis',
            'address_id' => 'ADDR-CANC-01',
            'scheduled_start_at' => now()->addDay()->format('Y-m-d 13:00:00'),
            'complaint_text' => 'Butuh cek kulkas.',
        ], $custHeaders2)->assertStatus(201);
        $orderId2 = $book2->json('data.id');

        $provAcceptHeaders = $this->providerHeaders('PROV-CANC-01', $providerOrgId);
        $provAcceptHeaders['Idempotency-Key'] = 'idemp-notif-canc-acc-01';
        $this->postJson("/api/v1/order-jasa/provider/orders/{$orderId2}/accept", [], $provAcceptHeaders)->assertStatus(200);

        $provAssignHeaders = $this->providerHeaders('PROV-CANC-01', $providerOrgId);
        $provAssignHeaders['Idempotency-Key'] = 'idemp-notif-canc-asg-01';
        $this->postJson("/api/v1/order-jasa/provider/orders/{$orderId2}/assign", [
            'worker_id' => 'WORKER-CANC-01',
        ], $provAssignHeaders)->assertStatus(200);

        $custCancelHeaders = $this->customerHeaders('CUST-CANC-01');
        $custCancelHeaders['Idempotency-Key'] = 'idemp-notif-cancel-01';
        $this->postJson("/api/v1/order-jasa/orders/{$orderId2}/cancel", [
            'reason_code' => 'CUSTOMER_REQUEST',
            'reason_text' => 'Jadwal berubah',
        ], $custCancelHeaders)->assertStatus(200);

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && ($req['recipient_user_id'] ?? null) === 'CUST-CANC-01'
            && ($req['event_type'] ?? null) === 'order_jasa.order.cancelled'
            && ($req['target_route'] ?? null) === "/orders/{$orderId2}"
        );
        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && ($req['recipient_user_id'] ?? null) === 'WORKER-CANC-01'
            && ($req['recipient_role'] ?? null) === 'WORKER_TECHNICIAN'
            && ($req['event_type'] ?? null) === 'order_jasa.order.cancelled_worker'
            && ($req['target_route'] ?? null) === "/worker/jobs/{$orderId2}"
        );

        // C. Warranty Job creation & worker rework transitions
        $warrantyRes = $this->postJson('/internal/v1/order-jasa/warranty-jobs', [
            'case_id' => 'CASE-NOTIF-001',
            'source_order_id' => $orderId2,
            'provider_org_id' => $providerOrgId,
            'customer_id' => 'CUST-WARRANTY-01',
            'scope_description' => 'Perbaikan ulang kebocoran pipa',
            'worker_id' => 'WORKER-WARR-01',
        ], $this->internalHeaders());
        $warrantyRes->assertStatus(201);
        $jobId = $warrantyRes->json('data.id');

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && ($req['recipient_user_id'] ?? null) === 'CUST-WARRANTY-01'
            && ($req['category'] ?? null) === 'WARRANTY'
            && ($req['event_type'] ?? null) === 'order_jasa.warranty_job.created'
            && ($req['target_route'] ?? null) === '/warranties'
        );

        $wHeaders = $this->workerHeaders('WORKER-WARR-01', $providerOrgId);
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$jobId}/accept", [], $wHeaders)->assertStatus(200);
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$jobId}/otw", [], $wHeaders)->assertStatus(200);
        $wCompleteHeaders = $this->workerHeaders('WORKER-WARR-01', $providerOrgId);
        $wCompleteHeaders['Idempotency-Key'] = 'idemp-notif-warr-comp-01';
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$jobId}/complete", [
            'completion_evidence' => 'https://img.servio.id/rework-done.jpg',
        ], $wCompleteHeaders)->assertStatus(200);

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && ($req['recipient_user_id'] ?? null) === 'CUST-WARRANTY-01'
            && ($req['category'] ?? null) === 'WARRANTY'
            && ($req['event_type'] ?? null) === 'order_jasa.warranty_job.accepted'
            && ($req['target_route'] ?? null) === '/warranties'
        );
        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && ($req['recipient_user_id'] ?? null) === 'CUST-WARRANTY-01'
            && ($req['category'] ?? null) === 'WARRANTY'
            && ($req['event_type'] ?? null) === 'order_jasa.warranty_job.otw'
            && ($req['target_route'] ?? null) === '/warranties'
        );
        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && ($req['recipient_user_id'] ?? null) === 'CUST-WARRANTY-01'
            && ($req['category'] ?? null) === 'WARRANTY'
            && ($req['event_type'] ?? null) === 'order_jasa.warranty_job.completed'
            && ($req['target_route'] ?? null) === '/warranties'
        );
    }

    public function test_notification_service_offline_or_5xx_never_aborts_booking_or_visit_flow(): void
    {
        Http::fake([
            'http://127.0.0.1:8010/internal/v1/notifications' => function () {
                throw new ConnectionException('Connection refused to :8010');
            },
        ]);

        $customerId = 'CUST-RESILIENT-01';
        $providerOrgId = 'ORG-PROVIDER-01';
        $workerId = 'WORKER-RESILIENT-01';

        $custHeaders = $this->customerHeaders($customerId);
        $custHeaders['Idempotency-Key'] = 'idemp-resilient-book-01';
        $bookRes = $this->postJson('/api/v1/order-jasa/orders', [
            'service_offering_id' => 'offering-free-diagnosis',
            'address_id' => 'ADDR-RESILIENT-01',
            'scheduled_start_at' => now()->addDay()->format('Y-m-d 15:00:00'),
            'complaint_text' => 'AC mati total.',
        ], $custHeaders);
        $bookRes->assertStatus(201);
        $orderId = $bookRes->json('data.id');

        $provHeaders = $this->providerHeaders('PROV-RESILIENT-01', $providerOrgId);
        $provHeaders['Idempotency-Key'] = 'idemp-resilient-acc-01';
        $this->postJson("/api/v1/order-jasa/provider/orders/{$orderId}/accept", [], $provHeaders)->assertStatus(200);

        // Switch fake to 500 error to verify HTTP 5xx tolerance as well
        Http::fake([
            'http://127.0.0.1:8010/internal/v1/notifications' => Http::response(['error' => 'Internal Server Error'], 500),
        ]);

        $assignHeaders = $this->providerHeaders('PROV-RESILIENT-01', $providerOrgId);
        $assignHeaders['Idempotency-Key'] = 'idemp-resilient-asg-01';
        $assignRes = $this->postJson("/api/v1/order-jasa/provider/orders/{$orderId}/assign", [
            'worker_id' => $workerId,
        ], $assignHeaders);
        $assignRes->assertStatus(200);
        $taskId = $assignRes->json('data.attempt_id');

        $workerHeaders = $this->workerHeaders($workerId, $providerOrgId);
        $workerHeaders['Idempotency-Key'] = 'idemp-resilient-wacc-01';
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$taskId}/respond", ['decision' => 'ACCEPT'], $workerHeaders)->assertStatus(200);

        $otwHeaders = $this->workerHeaders($workerId, $providerOrgId);
        $otwHeaders['Idempotency-Key'] = 'idemp-resilient-otw-01';
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$taskId}/visit", ['action' => 'OTW'], $otwHeaders)->assertStatus(200);

        $order = ServiceOrder::findOrFail($orderId);
        $this->assertSame('WORKER_ON_THE_WAY', $order->status);
    }
}
