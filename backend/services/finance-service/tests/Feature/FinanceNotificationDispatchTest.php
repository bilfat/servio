<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\Finance\Payments\PaymentVerificationService;
use App\Domain\Finance\Refunds\RefundExecutionService;
use App\Domain\Finance\Withdrawals\WithdrawalService;
use App\Models\BankDestination;
use App\Models\FinanceCheckout;
use App\Models\PaymentAllocation;
use App\Models\PaymentIntent;
use App\Models\SPayAccount;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\TestCase;

class FinanceNotificationDispatchTest extends TestCase
{
    private function createCheckoutAndIntent(
        string $checkoutGroupId,
        string $merchantOrderId,
        string $customerId,
        array $feeSnapshot = []
    ): PaymentIntent {
        $checkout = FinanceCheckout::create([
            'checkout_group_id' => $checkoutGroupId,
            'customer_id' => $customerId,
            'currency' => 'IDR',
            'status' => 'QUOTED',
            'product_subtotal_idr' => 100000,
            'shipping_total_idr' => 0,
            'customer_app_fee_idr' => 3000,
            'customer_tax_total_idr' => 0,
            'discount_total_idr' => 0,
            'customer_payable_total_idr' => 103000,
            'pricing_policy_snapshot' => [],
            'tax_snapshot' => [],
            'checkout_payload_hash' => hash('sha256', $checkoutGroupId . Str::random(8)),
            'expires_at' => now()->addHours(6),
            'quoted_at' => now(),
        ]);

        PaymentAllocation::create([
            'finance_checkout_id' => $checkout->id,
            'merchant_order_id' => $merchantOrderId,
            'merchant_org_id' => 'ORG-MERCH-01',
            'customer_id' => $customerId,
            'product_subtotal_idr' => 100000,
            'shipping_customer_idr' => 0,
            'app_fee_allocated_idr' => 3000,
            'customer_tax_allocated_idr' => 0,
            'discount_allocated_idr' => 0,
            'customer_total_idr' => 103000,
            'merchant_commission_idr' => 5000,
            'merchant_tax_or_withholding_idr' => 0,
            'merchant_net_entitlement_idr' => 95000,
            'fee_snapshot' => $feeSnapshot,
            'allocation_rank' => 1,
            'status' => 'PENDING',
        ]);

        return PaymentIntent::create([
            'finance_checkout_id' => $checkout->id,
            'method' => 'QRIS',
            'channel_code' => 'QRIS',
            'provider' => 'MOCK',
            'provider_reference' => 'MOCK-REF-' . Str::random(8),
            'instruction_payload' => ['qr_string' => 'MOCK-QR'],
            'amount_idr' => 103000,
            'base_amount_idr' => 103000,
            'gateway_fee_idr' => 0,
            'currency' => 'IDR',
            'status' => 'PENDING',
            'issued_at' => now(),
            'expires_at' => now()->addHours(6),
            'is_active' => true,
        ]);
    }

    public function test_payment_paid_failed_and_expired_dispatch_notifications(): void
    {
        Http::fake([
            '*/internal/v1/notifications' => Http::response(['success' => true], 201),
            '*/internal/v1/emails/*' => Http::response(['success' => true], 200),
            '*/internal/v1/order-barang/*' => Http::response(['success' => true], 200),
            '*/internal/v1/order-jasa/*' => Http::response(['success' => true], 200),
        ]);

        /** @var PaymentVerificationService $service */
        $service = app(PaymentVerificationService::class);

        // 1. Product order PAID -> /orders/products/{orderId}
        $productIntent = $this->createCheckoutAndIntent('CHK-FIN-PROD-01', 'MORD-FIN-01', 'CUST-FIN-01');
        $service->simulatePaymentOutcome($productIntent->id, 'SUCCESS', 'EVT-PAID-1', 103000);

        Http::assertSent(function ($request) use ($productIntent) {
            if (!str_ends_with($request->url(), '/internal/v1/notifications')) {
                return false;
            }
            $data = $request->data();

            return ($data['dedup_key'] ?? null) === "06:payment:{$productIntent->id}:PAID"
                && ($data['recipient_user_id'] ?? null) === 'CUST-FIN-01'
                && ($data['category'] ?? null) === 'PAYMENT'
                && ($data['badge_label'] ?? null) === 'Lunas'
                && ($data['target_route'] ?? null) === '/orders/products/MORD-FIN-01'
                && $request->hasHeader('X-Internal-Service-Key', 'servio_local_internal_service_key_2026')
                && $request->hasHeader('X-Source-Service', 'finance-service');
        });

        // 2. Service order PAID -> /orders/{orderId}
        $serviceIntent = $this->createCheckoutAndIntent(
            'CHK-JSA-NOTIF-01',
            'SO-NOTIF-01',
            'CUST-FIN-02',
            ['purpose' => 'SERVICE_EXECUTION']
        );
        $service->simulatePaymentOutcome($serviceIntent->id, 'SUCCESS', 'EVT-PAID-2', 103000);

        Http::assertSent(function ($request) use ($serviceIntent) {
            if (!str_ends_with($request->url(), '/internal/v1/notifications')) {
                return false;
            }
            $data = $request->data();

            return ($data['dedup_key'] ?? null) === "06:payment:{$serviceIntent->id}:PAID"
                && ($data['recipient_user_id'] ?? null) === 'CUST-FIN-02'
                && ($data['category'] ?? null) === 'PAYMENT'
                && ($data['badge_label'] ?? null) === 'Lunas'
                && ($data['target_route'] ?? null) === '/orders/SO-NOTIF-01';
        });

        // 3. FAILED outcome
        $failedIntent = $this->createCheckoutAndIntent('CHK-FIN-FAIL-01', 'MORD-FAIL-01', 'CUST-FIN-03');
        $service->simulatePaymentOutcome($failedIntent->id, 'FAILED', 'EVT-FAIL-1', 103000);

        Http::assertSent(function ($request) use ($failedIntent) {
            if (!str_ends_with($request->url(), '/internal/v1/notifications')) {
                return false;
            }
            $data = $request->data();

            return ($data['dedup_key'] ?? null) === "06:payment:{$failedIntent->id}:FAILED"
                && ($data['recipient_user_id'] ?? null) === 'CUST-FIN-03'
                && ($data['category'] ?? null) === 'PAYMENT'
                && ($data['event_type'] ?? null) === 'PAYMENT_FAILED';
        });

        // 4. EXPIRED outcome via gateway
        $expiredIntent = $this->createCheckoutAndIntent('CHK-FIN-EXP-01', 'MORD-EXP-01', 'CUST-FIN-04');
        $service->verifyFromGateway($expiredIntent, 'EXPIRED', 'EVT-EXP-1', 103000);

        Http::assertSent(function ($request) use ($expiredIntent) {
            if (!str_ends_with($request->url(), '/internal/v1/notifications')) {
                return false;
            }
            $data = $request->data();

            return ($data['dedup_key'] ?? null) === "06:payment:{$expiredIntent->id}:EXPIRED"
                && ($data['recipient_user_id'] ?? null) === 'CUST-FIN-04'
                && ($data['category'] ?? null) === 'PAYMENT'
                && ($data['event_type'] ?? null) === 'PAYMENT_EXPIRED';
        });
    }

    public function test_notification_service_failure_never_breaks_payment_verification(): void
    {
        Http::fake([
            '*/internal/v1/notifications' => function () {
                throw new ConnectionException('Connection refused :8010');
            },
            '*/internal/v1/emails/*' => Http::response(['success' => true], 200),
            '*/internal/v1/order-barang/*' => Http::response(['success' => true], 200),
        ]);

        /** @var PaymentVerificationService $service */
        $service = app(PaymentVerificationService::class);
        $intent = $this->createCheckoutAndIntent('CHK-FIN-DOWN-01', 'MORD-DOWN-01', 'CUST-FIN-DOWN');

        $updated = $service->simulatePaymentOutcome($intent->id, 'SUCCESS', 'EVT-DOWN-1', 103000);

        $this->assertSame('PAID', $updated->status);
        $this->assertDatabaseHas('payment_intents', [
            'id' => $intent->id,
            'status' => 'PAID',
        ]);
    }

    public function test_refund_execution_dispatches_warranty_notification(): void
    {
        Http::fake([
            '*/internal/v1/notifications' => Http::response(['success' => true], 201),
            '*/internal/v1/emails/*' => Http::response(['success' => true], 200),
            '*/internal/v1/order-barang/*' => Http::response(['success' => true], 200),
        ]);

        // Set up paid intent first for cancellation refund
        $intent = $this->createCheckoutAndIntent('CHK-FIN-REF-01', 'MORD-FIN-REF-01', 'CUST-REF-NOTIF');
        app(PaymentVerificationService::class)->simulatePaymentOutcome($intent->id, 'SUCCESS', 'EVT-REF-PAY-1', 103000);

        /** @var RefundExecutionService $refundService */
        $refundService = app(RefundExecutionService::class);
        $cancelRefund = $refundService->executeOrderCancellationRefund(
            sourceEventId: 'CXL-EVT-NOTIF-01',
            merchantOrderId: 'MORD-FIN-REF-01',
            checkoutGroupId: 'CHK-FIN-REF-01',
            reasonCode: 'CUSTOMER_CANCEL'
        );

        $this->assertSame('SUCCEEDED', $cancelRefund['status']);

        Http::assertSent(function ($request) use ($cancelRefund) {
            if (!str_ends_with($request->url(), '/internal/v1/notifications')) {
                return false;
            }
            $data = $request->data();

            return ($data['dedup_key'] ?? null) === "06:refund:{$cancelRefund['refund_id']}:SUCCEEDED"
                && ($data['recipient_user_id'] ?? null) === 'CUST-REF-NOTIF'
                && ($data['category'] ?? null) === 'WARRANTY'
                && ($data['target_route'] ?? null) === '/spay'
                && ($data['badge_label'] ?? null) === 'Refund'
                && ($data['title'] ?? null) === 'Dana Refund Masuk ke S-Pay';
        });

        // After-sales refund
        $asRefund = $refundService->executeAfterSalesRefund(
            caseId: 'CASE-AS-NOTIF-01',
            merchantOrderId: 'MORD-FIN-AS-01',
            customerId: 'CUST-AS-NOTIF',
            refundAmountIdr: 50000,
            reasonCode: 'DEFECTIVE'
        );

        $this->assertSame('SUCCEEDED', $asRefund['status']);

        Http::assertSent(function ($request) use ($asRefund) {
            if (!str_ends_with($request->url(), '/internal/v1/notifications')) {
                return false;
            }
            $data = $request->data();

            return ($data['dedup_key'] ?? null) === "06:refund:{$asRefund['refund_id']}:SUCCEEDED"
                && ($data['recipient_user_id'] ?? null) === 'CUST-AS-NOTIF'
                && ($data['category'] ?? null) === 'WARRANTY'
                && ($data['target_route'] ?? null) === '/spay'
                && ($data['badge_label'] ?? null) === 'Refund'
                && ($data['title'] ?? null) === 'Dana Refund Masuk ke S-Pay';
        });
    }

    public function test_withdrawal_outcome_dispatches_payment_notification(): void
    {
        Http::fake([
            '*/internal/v1/notifications' => Http::response(['success' => true], 201),
        ]);

        $account = SPayAccount::create([
            'owner_type' => 'CUSTOMER',
            'owner_external_id' => 'CUST-WD-NOTIF-01',
            'currency' => 'IDR',
            'available_idr' => 200000,
            'withdrawal_locked_idr' => 0,
            'account_status' => 'ACTIVE',
        ]);

        $bank = new BankDestination();
        $bank->owner_type = 'CUSTOMER';
        $bank->owner_external_id = 'CUST-WD-NOTIF-01';
        $bank->bank_code = 'BCA';
        $bank->account_number = '1234567890';
        $bank->account_holder_name = 'Budi';
        $bank->verification_status = 'VERIFIED';
        $bank->verification_method = 'MOCK';
        $bank->created_by_user_id = 'CUST-WD-NOTIF-01';
        $bank->save();

        /** @var WithdrawalService $wdService */
        $wdService = app(WithdrawalService::class);
        $quote = $wdService->quoteWithdrawal('CUSTOMER', 'CUST-WD-NOTIF-01', 50000, $bank->id);
        $proof = $this->generateValidStepUpProof('CUST-WD-NOTIF-01', null, $account->id, 50000, $bank->id);
        $wd = $wdService->createWithdrawal('CUST-WD-NOTIF-01', 'CUSTOMER', 'CUST-WD-NOTIF-01', $quote['quote_id'], $bank->id, $proof);

        $wdService->simulatePayoutOutcome($wd->id, 'SUCCESS', 'PO-EVT-01');

        Http::assertSent(function ($request) use ($wd) {
            if (!str_ends_with($request->url(), '/internal/v1/notifications')) {
                return false;
            }
            $data = $request->data();

            return ($data['dedup_key'] ?? null) === "06:withdrawal:{$wd->id}:SUCCEEDED"
                && ($data['recipient_user_id'] ?? null) === 'CUST-WD-NOTIF-01'
                && ($data['category'] ?? null) === 'PAYMENT'
                && ($data['target_route'] ?? null) === '/spay';
        });
    }
}
