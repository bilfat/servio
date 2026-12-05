<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\Finance\Funds\HeldFundService;
use App\Models\HeldOrderFund;
use App\Models\LedgerLine;
use App\Models\OutboxEvent;
use App\Models\PaymentConfiguration;
use App\Models\PaymentIntent;
use App\Models\SPayAccount;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class MidtransCoreApiIntegrationTest extends TestCase
{
    private const TEST_DUMMY_SERVER_KEY = 'SB-Mid-server-TEST-DUMMY-ONLY';
    private const TEST_DUMMY_CLIENT_KEY = 'SB-Mid-client-TEST-DUMMY-ONLY';

    private function enableSandboxGateway(): void
    {
        Config::set('finance.payment_driver', 'midtrans');
        Config::set('finance.midtrans.env', 'sandbox');
        Config::set('finance.midtrans.server_key', self::TEST_DUMMY_SERVER_KEY);
        Config::set('finance.midtrans.client_key', self::TEST_DUMMY_CLIENT_KEY);
        Config::set('finance.midtrans.qris_acquirer', 'gopay');
        Config::set('finance.midtrans.base_url', 'https://api.sandbox.midtrans.com');
        PaymentConfiguration::ensureDefaultsSeeded();
    }

    private function createOrderQuote(string $checkoutGroupId = 'CHK-MDT-001', string $orderId = 'MORD-MDT-1', string $customerId = 'CUST-MDT-01'): array
    {
        $this->createStandardActivePolicy();

        $res = $this->withHeaders($this->internalHeaders())
            ->postJson('/internal/v1/finance/checkout-quotes', [
                'checkout_group_id' => $checkoutGroupId,
                'customer_id' => $customerId,
                'currency' => 'IDR',
                'validated_by_order_service' => true,
                'order_quote_revision' => 1,
                'merchant_orders' => [
                    [
                        'merchant_order_id' => $orderId,
                        'merchant_org_id' => 'ORG-MDT-ALPHA',
                        'product_subtotal_idr' => 100000,
                        'shipping_customer_idr' => 10000,
                        'discount_idr' => 0,
                    ],
                ],
            ]);

        $res->assertStatus(201);
        return $res->json('data');
    }

    public function test_charge_va_bca_switch_mandiri_and_qris_with_option_b_fees_and_whitelabel_masking(): void
    {
        $this->enableSandboxGateway();
        $quote = $this->createOrderQuote('CHK-MDT-CH-01', 'MORD-CH-1');

        Http::fake([
            'http://*/internal/v1/users/*' => Http::response(['data' => ['email' => 'cust@servio.id']], 200),
            'https://api.sandbox.midtrans.com/v2/charge' => Http::sequence()
                ->push([
                    'status_code' => '201',
                    'transaction_id' => 'tx-bca-001',
                    'transaction_status' => 'pending',
                    'payment_type' => 'bank_transfer',
                    'va_numbers' => [['bank' => 'bca', 'va_number' => '12345678901']],
                    'expiry_time' => now()->addHours(6)->format('Y-m-d H:i:s'),
                ], 200)
                ->push([
                    'status_code' => '201',
                    'transaction_id' => 'tx-mandiri-001',
                    'transaction_status' => 'pending',
                    'payment_type' => 'echannel',
                    'biller_code' => '70012',
                    'bill_key' => '998877665544',
                    'expiry_time' => now()->addHours(6)->format('Y-m-d H:i:s'),
                ], 200)
                ->push([
                    'status_code' => '201',
                    'transaction_id' => 'tx-qris-001',
                    'transaction_status' => 'pending',
                    'payment_type' => 'qris',
                    'qr_string' => '00020101021226620014ID.CO.GOPAY.WWW',
                    'actions' => [['name' => 'generate-qr-code', 'method' => 'GET', 'url' => 'https://api.sandbox.midtrans.com/v2/qris/tx-qris-001/qr-code']],
                    'expiry_time' => now()->addMinutes(60)->format('Y-m-d H:i:s'),
                ], 200),
            'https://api.sandbox.midtrans.com/v2/*/cancel' => Http::response(['status_code' => '200'], 200),
        ]);

        // 1. Check active channels with Option B estimate on base 113.000
        $channelsRes = $this->getJson('/api/v1/finance/payment-channels/active?amount_idr=113000');
        $channelsRes->assertStatus(200)
            ->assertJsonPath('data.mode', 'SANDBOX_CORE_API')
            ->assertJsonPath('data.fee_bearer', 'CUSTOMER');

        // 2. Issue VA_BCA: base 113.000 + fee 4.440 = 117.440
        $bcaRes = $this->withHeaders($this->internalHeaders())
            ->postJson("/internal/v1/finance/checkouts/{$quote['checkout_group_id']}/payment-intents", [
                'method' => 'VA_BCA',
                'quote_payload_hash' => $quote['payload_hash'],
            ]);

        $bcaRes->assertStatus(201)
            ->assertJsonPath('data.provider', 'SERVIO_GATEWAY')
            ->assertJsonPath('data.channel_code', 'VA_BCA')
            ->assertJsonPath('data.base_amount_idr', 113000)
            ->assertJsonPath('data.gateway_fee_idr', 4440)
            ->assertJsonPath('data.amount_idr', 117440)
            ->assertJsonPath('data.payment_instruction.type', 'SERVIO_VA')
            ->assertJsonPath('data.payment_instruction.va_number', '12345678901');

        $bcaPaymentId = $bcaRes->json('data.payment_id');

        // 3. Switch to VA_MANDIRI -> cancels previous BCA intent cleanly, returns biller_code & bill_key
        $mandiriRes = $this->withHeaders($this->internalHeaders())
            ->postJson("/internal/v1/finance/checkouts/{$quote['checkout_group_id']}/payment-intents", [
                'method' => 'VA_MANDIRI',
                'quote_payload_hash' => $quote['payload_hash'],
            ]);

        $mandiriRes->assertStatus(201)
            ->assertJsonPath('data.channel_code', 'VA_MANDIRI')
            ->assertJsonPath('data.amount_idr', 117440)
            ->assertJsonPath('data.payment_instruction.type', 'SERVIO_MANDIRI_BILL')
            ->assertJsonPath('data.payment_instruction.biller_code', '70012')
            ->assertJsonPath('data.payment_instruction.bill_key', '998877665544');

        $this->assertDatabaseHas('payment_intents', ['id' => $bcaPaymentId, 'status' => 'CANCELLED', 'is_active' => 0]);

        // 4. Switch to QRIS -> Option B 0.78% of 113.000 = round(881.4) = 881 -> total 113.881
        $qrisRes = $this->withHeaders($this->internalHeaders())
            ->postJson("/internal/v1/finance/checkouts/{$quote['checkout_group_id']}/payment-intents", [
                'method' => 'QRIS',
                'quote_payload_hash' => $quote['payload_hash'],
            ]);

        $qrisRes->assertStatus(201)
            ->assertJsonPath('data.channel_code', 'QRIS')
            ->assertJsonPath('data.base_amount_idr', 113000)
            ->assertJsonPath('data.gateway_fee_idr', 881)
            ->assertJsonPath('data.amount_idr', 113881)
            ->assertJsonPath('data.payment_instruction.type', 'SERVIO_QRIS');

        $this->assertNotEmpty($qrisRes->json('data.payment_instruction.qr_url'));
    }

    public function test_webhook_signature_validation_settlement_ledger_balance_escrow_release_and_brevo_receipt(): void
    {
        $this->enableSandboxGateway();
        $quote = $this->createOrderQuote('CHK-MDT-WH-01', 'MORD-WH-1', 'CUST-MDT-WH');

        Http::fake([
            'http://*/internal/v1/users/*' => Http::response(['data' => ['email' => 'budi@servio.id', 'full_name' => 'Budi']], 200),
            'http://*/internal/v1/emails/payment-receipt' => Http::response(['data' => ['sent' => true, 'state' => 'SENT']], 200),
            'http://*:8005/*' => Http::response(['success' => true], 200),
            'https://api.sandbox.midtrans.com/v2/charge' => Http::response([
                'status_code' => '201',
                'transaction_id' => 'tx-wh-bca-01',
                'transaction_status' => 'pending',
                'payment_type' => 'bank_transfer',
                'va_numbers' => [['bank' => 'bca', 'va_number' => '777788889999']],
                'expiry_time' => now()->addHours(6)->format('Y-m-d H:i:s'),
            ], 200),
        ]);

        $bcaRes = $this->withHeaders($this->internalHeaders())
            ->postJson("/internal/v1/finance/checkouts/{$quote['checkout_group_id']}/payment-intents", [
                'method' => 'VA_BCA',
                'quote_payload_hash' => $quote['payload_hash'],
            ]);

        $paymentId = $bcaRes->json('data.payment_id');
        $orderId = $bcaRes->json('data.provider_reference');
        $grossString = '117440.00';
        $statusCode = '200';
        $serverKey = self::TEST_DUMMY_SERVER_KEY;

        // 1. Invalid signature rejected with 403
        $badWebhook = $this->postJson('/api/v1/finance/webhooks/midtrans', [
            'order_id' => $orderId,
            'status_code' => $statusCode,
            'gross_amount' => $grossString,
            'transaction_status' => 'settlement',
            'transaction_id' => 'tx-wh-bca-01',
            'signature_key' => 'tampered-invalid-signature',
        ]);
        $badWebhook->assertStatus(403);

        // 2. Valid SHA-512 webhook settles payment, balances ledger, dispatches receipt email
        $validSig = hash('sha512', $orderId . $statusCode . $grossString . $serverKey);
        $goodWebhook = $this->postJson('/api/v1/finance/webhooks/midtrans', [
            'order_id' => $orderId,
            'status_code' => $statusCode,
            'gross_amount' => $grossString,
            'transaction_status' => 'settlement',
            'transaction_id' => 'tx-wh-bca-01',
            'signature_key' => $validSig,
        ]);

        $goodWebhook->assertStatus(200)
            ->assertJsonPath('data.processed', true)
            ->assertJsonPath('data.status', 'PAID');

        $intent = PaymentIntent::findOrFail($paymentId);
        $this->assertSame('PAID', $intent->status);
        $this->assertSame('SENT', $intent->email_receipt_status);

        // Double-entry ledger strictly balanced (117440 DEBIT = 113000 HELD + 4440 GATEWAY_FEE_CLEARING CREDIT)
        $this->assertDatabaseHas('ledger_lines', ['account_code' => 'GATEWAY_PROVIDER_CLEARING', 'entry_side' => 'DEBIT', 'amount_idr' => 117440]);
        $this->assertDatabaseHas('ledger_lines', ['account_code' => 'ORDER_FUNDS_HELD', 'entry_side' => 'CREDIT', 'amount_idr' => 113000]);
        $this->assertDatabaseHas('ledger_lines', ['account_code' => 'GATEWAY_FEE_CLEARING', 'entry_side' => 'CREDIT', 'amount_idr' => 4440]);

        $totalDebit = (int) LedgerLine::where('entry_side', 'DEBIT')->sum('amount_idr');
        $totalCredit = (int) LedgerLine::where('entry_side', 'CREDIT')->sum('amount_idr');
        $this->assertSame($totalDebit, $totalCredit);

        $recon = $this->withHeaders($this->financeOpsHeaders())->getJson('/api/v1/finance/ops/reconciliation');
        $recon->assertStatus(200)
            ->assertJsonPath('data.is_double_entry_balanced', true)
            ->assertJsonPath('data.discrepancy_idr', 0)
            ->assertJsonPath('data.audit_status', 'CLEAN_AND_BALANCED');

        // Verify Outbox confirmed payload matches order base total 113000 for 05A/05B strict match
        $outbox = OutboxEvent::where('aggregate_id', $paymentId)->where('event_type', 'finance.payment.confirmed.v1')->latest()->first();
        $this->assertNotNull($outbox);
        $this->assertSame(113000, (int) ($outbox->payload['amount_idr'] ?? 0));
        $this->assertSame(4440, (int) ($outbox->payload['gateway_fee_idr'] ?? 0));
        $this->assertSame(117440, (int) ($outbox->payload['gross_paid_idr'] ?? 0));

        // Verify receipt endpoint includes payment_method_fee_idr
        $receiptRes = $this->withHeaders($this->customerHeaders('CUST-MDT-WH'))
            ->getJson("/api/v1/finance/payments/{$paymentId}/receipt");
        $receiptRes->assertStatus(200)
            ->assertJsonPath('data.total_paid_idr', 117440)
            ->assertJsonPath('data.breakdown.payment_method_fee_idr', 4440)
            ->assertJsonPath('data.email_receipt_status', 'SENT');

        // Complete order -> mature 121h -> release held funds -> verify merchant S-Pay receives net 105000 intact!
        $completedTime = CarbonImmutable::now('UTC')->subHours(121);
        $this->withHeaders($this->internalHeaders())
            ->postJson('/internal/v1/finance/order-events', [
                'event_id' => 'EVT-MDT-COMPL-1',
                'event_type' => 'ORDER_COMPLETED',
                'merchant_order_id' => 'MORD-WH-1',
                'payload' => ['completed_at' => $completedTime->toIso8601String()],
            ])->assertStatus(200);

        $released = app(HeldFundService::class)->releaseMaturedHeldFunds();
        $this->assertSame(1, $released);

        $merchantSpay = SPayAccount::where('owner_type', 'MERCHANT_ORGANIZATION')
            ->where('owner_external_id', 'ORG-MDT-ALPHA')
            ->first();
        $this->assertSame(105000, (int) $merchantSpay->available_idr);
    }

    public function test_customer_sync_status_ops_configuration_and_refund_after_option_b_settlement(): void
    {
        $this->enableSandboxGateway();

        // 1. Finance Ops reads & updates VA_BRI Option B fee to Rp 5.000
        $cfgGet = $this->withHeaders($this->financeOpsHeaders())
            ->getJson('/api/v1/finance/ops/payment-configuration');
        $cfgGet->assertStatus(200)
            ->assertJsonPath('data.VA_BRI.fee_fixed_idr', 4440);

        $cfgSave = $this->withHeaders($this->financeOpsHeaders())
            ->postJson('/api/v1/finance/ops/payment-configuration/VA_BRI', [
                'fee_type' => 'FIXED',
                'fee_fixed_idr' => 5000,
                'is_enabled' => true,
            ]);
        $cfgSave->assertStatus(200)
            ->assertJsonPath('data.fee_fixed_idr', 5000);

        $quote = $this->createOrderQuote('CHK-MDT-SYNC-01', 'MORD-SYNC-1', 'CUST-MDT-SYNC');

        Http::fake([
            'http://*/internal/v1/users/*' => Http::response(['data' => ['email' => 'sync@servio.id']], 200),
            'http://*/internal/v1/emails/payment-receipt' => Http::response(['data' => ['sent' => true, 'state' => 'SENT']], 200),
            'http://*:8005/*' => Http::response(['success' => true], 200),
            'https://api.sandbox.midtrans.com/v2/charge' => Http::response([
                'status_code' => '201',
                'transaction_id' => 'tx-bri-sync-01',
                'transaction_status' => 'pending',
                'payment_type' => 'bank_transfer',
                'va_numbers' => [['bank' => 'bri', 'va_number' => '888811112222']],
                'expiry_time' => now()->addHours(6)->format('Y-m-d H:i:s'),
            ], 200),
            'https://api.sandbox.midtrans.com/v2/*/status' => Http::response([
                'status_code' => '200',
                'transaction_id' => 'tx-bri-sync-01',
                'transaction_status' => 'settlement',
                'gross_amount' => '118000.00',
            ], 200),
        ]);

        // 2. Charge VA_BRI -> picks up updated Option B fee Rp 5.000 (113000 + 5000 = 118000)
        $briRes = $this->withHeaders($this->internalHeaders())
            ->postJson("/internal/v1/finance/checkouts/{$quote['checkout_group_id']}/payment-intents", [
                'method' => 'VA_BRI',
                'quote_payload_hash' => $quote['payload_hash'],
            ]);
        $briRes->assertStatus(201)
            ->assertJsonPath('data.gateway_fee_idr', 5000)
            ->assertJsonPath('data.amount_idr', 118000);

        $paymentId = $briRes->json('data.payment_id');

        // 3. Customer clicks "Cek Status Pembayaran" -> sync-status pulls settlement & credits HELD
        $syncRes = $this->withHeaders($this->customerHeaders('CUST-MDT-SYNC'))
            ->postJson("/api/v1/finance/payments/{$paymentId}/sync-status");
        $syncRes->assertStatus(200)
            ->assertJsonPath('data.status', 'PAID')
            ->assertJsonPath('data.synced', true)
            ->assertJsonPath('data.email_receipt_status', 'SENT');

        // 4. Cancellation Refund credits Customer S-Pay with base order total 113.000 cleanly & keeps reconciliation balanced
        $refundRes = $this->withHeaders($this->internalHeaders())
            ->postJson('/internal/v1/finance/refunds/order-cancellations', [
                'source_event_id' => '05A-CANCEL-MDT-001',
                'merchant_order_id' => 'MORD-SYNC-1',
                'checkout_group_id' => 'CHK-MDT-SYNC-01',
                'order_status' => 'CANCELLED',
                'cancelled_at' => now()->toIso8601String(),
                'decision_source' => '05A_ORDER_SERVICE',
                'reason_code' => 'CUSTOMER_REQUESTED_CANCEL',
            ]);

        $refundRes->assertStatus(200)
            ->assertJsonPath('data.status', 'SUCCEEDED')
            ->assertJsonPath('data.refund_amount_idr', 113000);

        $held = HeldOrderFund::whereHas('allocation', fn ($q) => $q->where('merchant_order_id', 'MORD-SYNC-1'))->first();
        $this->assertSame('REFUNDED', $held->status);

        $totalDebit = (int) LedgerLine::where('entry_side', 'DEBIT')->sum('amount_idr');
        $totalCredit = (int) LedgerLine::where('entry_side', 'CREDIT')->sum('amount_idr');
        $this->assertSame($totalDebit, $totalCredit);

        // 5. Disable channel blocks new intent creation
        $this->withHeaders($this->financeOpsHeaders())
            ->postJson('/api/v1/finance/ops/payment-configuration/VA_PERMATA', ['is_enabled' => false])
            ->assertStatus(200)
            ->assertJsonPath('data.is_enabled', false);

        $blockedRes = $this->withHeaders($this->internalHeaders())
            ->postJson("/internal/v1/finance/checkouts/{$quote['checkout_group_id']}/payment-intents", [
                'method' => 'VA_PERMATA',
                'quote_payload_hash' => $quote['payload_hash'],
            ]);
        $blockedRes->assertStatus(409); // checkout already PAID, so test on fresh quote below:

        $quote2 = $this->createOrderQuote('CHK-MDT-DISABLED', 'MORD-DIS-1', 'CUST-DIS');
        $this->withHeaders($this->internalHeaders())
            ->postJson("/internal/v1/finance/checkouts/{$quote2['checkout_group_id']}/payment-intents", [
                'method' => 'VA_PERMATA',
                'quote_payload_hash' => $quote2['payload_hash'],
            ])
            ->assertStatus(422);
    }

    public function test_qris_wib_expiry_and_regeneration_within_checkout_window(): void
    {
        $this->enableSandboxGateway();
        $quote = $this->createOrderQuote('CHK-QRIS-REGEN-01', 'MORD-QR-1', 'CUST-QR-01');

        Http::fake([
            'https://api.sandbox.midtrans.com/v2/charge' => Http::sequence()
                ->push([
                    'status_code' => '201',
                    'transaction_id' => 'tx-qris-1',
                    'transaction_status' => 'pending',
                    'payment_type' => 'qris',
                    'qr_string' => '00020101021226-QR-ONE',
                    'actions' => [['name' => 'generate-qr-code', 'method' => 'GET', 'url' => 'https://api.sandbox.midtrans.com/v2/qris/tx-qris-1/qr-code']],
                    'transaction_time' => '2026-12-05 19:00:00',
                    'expiry_time' => '2026-12-05 20:00:00',
                ], 200)
                ->push([
                    'status_code' => '201',
                    'transaction_id' => 'tx-qris-2',
                    'transaction_status' => 'pending',
                    'payment_type' => 'qris',
                    'qr_string' => '00020101021226-QR-TWO',
                    'actions' => [['name' => 'generate-qr-code', 'method' => 'GET', 'url' => 'https://api.sandbox.midtrans.com/v2/qris/tx-qris-2/qr-code']],
                    'transaction_time' => '2026-12-05 20:05:00',
                    'expiry_time' => '2026-12-05 21:05:00',
                ], 200),
            'https://api.sandbox.midtrans.com/v2/*/status' => Http::response([
                'status_code' => '407',
                'transaction_id' => 'tx-qris-1',
                'transaction_status' => 'expire',
                'gross_amount' => '113881.00',
            ], 200),
            'https://api.sandbox.midtrans.com/v2/*/cancel' => Http::response(['status_code' => '200'], 200),
        ]);

        // 1. Issue first QRIS: WIB duration 60m must resolve near now + 60m (no +7h UTC drift)
        $firstRes = $this->withHeaders($this->internalHeaders())
            ->postJson("/internal/v1/finance/checkouts/{$quote['checkout_group_id']}/payment-intents", [
                'method' => 'QRIS',
                'quote_payload_hash' => $quote['payload_hash'],
            ]);

        $firstRes->assertStatus(201);
        $firstPaymentId = $firstRes->json('data.payment_id');
        $firstIntent = PaymentIntent::findOrFail($firstPaymentId);
        $diffMinutes = $firstIntent->issued_at->diffInMinutes($firstIntent->expires_at);
        $this->assertEqualsWithDelta(60, $diffMinutes, 1);

        // 2. Sync reports early QRIS expire from Midtrans while 6h checkout window is still open
        $syncRes = $this->withHeaders($this->customerHeaders('CUST-QR-01'))
            ->postJson("/api/v1/finance/payments/{$firstPaymentId}/sync-status");

        $syncRes->assertStatus(200)
            ->assertJsonPath('data.status', 'EXPIRED')
            ->assertJsonPath('data.can_regenerate_qr', true);

        // Checkout must remain PAYMENT_PENDING so customer can regenerate QRIS
        $this->assertSame('PAYMENT_PENDING', $firstIntent->checkout->fresh()->status);

        // 3. Force refresh generates a brand new QRIS intent cleanly
        $regenRes = $this->withHeaders($this->internalHeaders())
            ->postJson("/internal/v1/finance/checkouts/{$quote['checkout_group_id']}/payment-intents", [
                'method' => 'QRIS',
                'quote_payload_hash' => $quote['payload_hash'],
                'force_refresh' => true,
            ]);

        $regenRes->assertStatus(201)
            ->assertJsonPath('data.payment_instruction.qr_url', 'https://api.sandbox.midtrans.com/v2/qris/tx-qris-2/qr-code');
        $this->assertNotSame($firstPaymentId, $regenRes->json('data.payment_id'));
    }
}
