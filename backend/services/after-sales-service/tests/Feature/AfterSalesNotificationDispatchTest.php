<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\AfterSales\Sla\SlaService;
use App\Models\AfterSalesCase;
use App\Models\OrderWarrantyEntitlement;
use App\Models\ReviewEntry;
use App\Models\ReviewSubmission;
use App\Models\SolutionProposal;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request as HttpClientRequest;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AfterSalesNotificationDispatchTest extends TestCase
{
    public function test_case_submission_business_decision_return_instruction_sla_and_review_reply_dispatch_notifications(): void
    {
        Http::fake([
            'http://127.0.0.1:8010/internal/v1/notifications' => Http::response([
                'success' => true,
                'data' => ['created_count' => 1, 'deduplicated_count' => 0],
            ], 201),
        ]);

        $customerId = 'cust-notif-801';
        $merchantOrgId = 'org-merchant-202';

        // 1. Case Submission (GOODS_RETURN)
        $custHeaders = $this->customerHeaders($customerId);
        $custHeaders['Idempotency-Key'] = 'idemp-as-notif-submit-01';

        $submitRes = $this->postJson('/api/v1/after-sales/cases', [
            'source_order_kind' => 'GOODS',
            'source_order_id' => 'ord-g-202',
            'case_type' => 'GOODS_RETURN',
            'initial_solution' => 'REPLACEMENT',
            'reason_code' => 'DEFECTIVE_ON_ARRIVAL',
            'description' => 'Produk rusak saat diterima.',
            'items' => [
                [
                    'order_item_id' => 'item-202',
                    'quantity' => 1,
                ],
            ],
        ], $custHeaders);

        $submitRes->assertStatus(201);
        $caseId = $submitRes->json('data.id');

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && $req->hasHeader('X-Source-Service', 'after-sales-service')
            && $req->hasHeader('X-Internal-Service-Key', config('after_sales.services.notification.internal_key'))
            && $req['recipient_user_id'] === $customerId
            && $req['recipient_role'] === 'CUSTOMER'
            && $req['category'] === 'WARRANTY'
            && $req['title'] === 'Klaim / Retur Diajukan'
            && $req['target_route'] === "/returns/{$caseId}"
        );

        // 2. Business Decision: PROPOSE_ALTERNATIVE -> badge 'Perlu Aksi'
        $merchHeaders = $this->merchantHeaders('merch-notif-801', $merchantOrgId);
        $this->postJson("/api/v1/after-sales/business/cases/{$caseId}/decision", [
            'action' => 'PROPOSE_ALTERNATIVE',
            'alternative_solution' => 'REFUND',
            'reason' => 'Stok pengganti habis, kami tawarkan refund penuh.',
            'case_version' => 1,
        ], $merchHeaders)->assertStatus(200);

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req['recipient_user_id'] === $customerId
            && $req['category'] === 'WARRANTY'
            && $req['event_type'] === 'after_sales.case.alternative_proposed'
            && $req['badge_label'] === 'Perlu Aksi'
            && $req['target_route'] === "/returns/{$caseId}"
        );

        // 3. Customer Consent on alternative
        $proposal = SolutionProposal::where('case_id', $caseId)
            ->where('state', 'PENDING_CONSENT')
            ->latest('proposal_version')
            ->firstOrFail();

        $consentHeaders = $this->customerHeaders($customerId);
        $consentHeaders['Idempotency-Key'] = 'idemp-as-notif-consent-01';
        $this->postJson("/api/v1/after-sales/cases/{$caseId}/solutions/{$proposal->id}/decision", [
            'decision' => 'ACCEPT',
            'reason' => 'Setuju refund.',
        ], $consentHeaders)->assertStatus(200);

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req['recipient_user_id'] === $customerId
            && $req['event_type'] === 'after_sales.case.consent_accepted'
            && $req['target_route'] === "/returns/{$caseId}"
        );

        // 4. Return Instructions
        $this->postJson("/api/v1/after-sales/business/cases/{$caseId}/return-instructions", [
            'requires_physical_return' => true,
            'recipient_name' => 'Gudang Retur Toko',
            'recipient_phone' => '081234567890',
            'return_address' => 'Jl. Kebon Jeruk No. 10, Jakarta',
            'shipping_fee_payer' => 'MERCHANT',
        ], $merchHeaders)->assertStatus(200);

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req['recipient_user_id'] === $customerId
            && $req['category'] === 'WARRANTY'
            && $req['event_type'] === 'after_sales.return.instructions_issued'
            && $req['target_route'] === "/returns/{$caseId}"
        );

        // 5. SLA Overdue evaluation
        $overdueCase = AfterSalesCase::create([
            'case_type' => 'GOODS_WARRANTY',
            'customer_id' => 'cust-sla-notif-802',
            'owner_org_id' => $merchantOrgId,
            'owner_org_type' => 'MERCHANT',
            'source_order_kind' => 'GOODS',
            'source_order_id' => 'ord-g-sla-802',
            'initial_solution' => 'REPLACEMENT',
            'reason_code' => 'DEFECTIVE',
            'description' => 'Belum direspon > 72 jam',
            'main_status' => 'SUBMITTED',
            'substate' => 'NONE',
            'response_due_at' => now()->subHours(3),
            'response_state' => 'WAITING',
            'version' => 1,
        ]);

        app(SlaService::class)->evaluateOverdueCases();

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req['recipient_user_id'] === 'cust-sla-notif-802'
            && $req['category'] === 'WARRANTY'
            && $req['event_type'] === 'after_sales.case.overdue'
            && $req['badge_label'] === 'SLA 72j'
            && $req['target_route'] === "/warranties/{$overdueCase->id}"
        );

        // 6. Review Reply
        $submission = ReviewSubmission::create([
            'source_kind' => 'GOODS',
            'source_order_id' => 'ord-rev-notif-803',
            'source_merchant_order_id' => '',
            'customer_id' => 'cust-rev-notif-803',
        ]);

        $entry = ReviewEntry::create([
            'submission_id' => $submission->id,
            'owner_org_id' => $merchantOrgId,
            'target_type' => 'MERCHANT',
            'target_id' => $merchantOrgId,
            'rating' => 5,
            'text' => 'Barang bagus dan pengiriman cepat.',
            'status' => 'VISIBLE',
        ]);

        $this->postJson("/api/v1/after-sales/business/reviews/{$entry->id}/reply", [
            'text' => 'Terima kasih atas ulasannya!',
        ], $merchHeaders)->assertStatus(200);

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req['recipient_user_id'] === 'cust-rev-notif-803'
            && $req['event_type'] === 'after_sales.review.replied'
            && $req['target_route'] === '/reviews/ord-rev-notif-803'
        );
    }

    public function test_notification_service_failure_never_breaks_after_sales_flows(): void
    {
        Http::fake([
            'http://127.0.0.1:8010/internal/v1/notifications' => function () {
                throw new ConnectionException('Connection refused to :8010');
            },
        ]);

        $customerId = 'cust-as-resilient-01';
        $merchantOrgId = 'org-merchant-202';

        $entitlement = OrderWarrantyEntitlement::create([
            'source_kind' => 'GOODS',
            'order_id' => 'ord-g-202',
            'order_item_key' => 'item-202',
            'customer_id' => $customerId,
            'owner_org_type' => 'MERCHANT',
            'owner_org_id' => $merchantOrgId,
            'catalog_ref' => 'prod-202',
            'snapshot_name' => 'Garansi 30 Hari',
            'snapshot_duration_days' => 30,
            'status' => 'ACTIVE',
            'starts_at' => now()->subDays(1),
            'expires_at' => now()->addDays(29),
        ]);

        $custHeaders = $this->customerHeaders($customerId);
        $custHeaders['Idempotency-Key'] = 'idemp-as-resilient-01';
        $submitRes = $this->postJson('/api/v1/after-sales/cases', [
            'source_order_kind' => 'GOODS',
            'source_order_id' => 'ord-g-202',
            'case_type' => 'GOODS_WARRANTY',
            'initial_solution' => 'REPLACEMENT',
            'reason_code' => 'DEFECTIVE',
            'description' => 'Produk tidak menyala.',
            'entitlement_id' => $entitlement->id,
            'items' => [['order_item_id' => 'item-202', 'quantity' => 1]],
        ], $custHeaders);

        $submitRes->assertStatus(201);
        $caseId = $submitRes->json('data.id');

        // Also simulate HTTP 500 on business decision & return instructions
        Http::fake([
            'http://127.0.0.1:8010/internal/v1/notifications' => Http::response(['error' => 'Down'], 500),
        ]);

        $merchHeaders = $this->merchantHeaders('merch-resilient-01', $merchantOrgId);
        $this->postJson("/api/v1/after-sales/business/cases/{$caseId}/decision", [
            'action' => 'ACCEPT_INITIAL',
            'reason' => 'Disetujui',
            'case_version' => 1,
        ], $merchHeaders)->assertStatus(200);

        $this->postJson("/api/v1/after-sales/business/cases/{$caseId}/return-instructions", [
            'requires_physical_return' => false,
            'no_return_reason' => 'Unit rusak total, tidak perlu dikirim balik.',
        ], $merchHeaders)->assertStatus(200);

        $case = AfterSalesCase::findOrFail($caseId);
        $this->assertSame('IN_RESOLUTION', $case->main_status);
    }
}
