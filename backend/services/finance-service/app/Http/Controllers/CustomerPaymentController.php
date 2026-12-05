<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Domain\Finance\Payments\MidtransCoreApiClient;
use App\Domain\Finance\Payments\PaymentVerificationService;
use App\Models\FinanceCheckout;
use App\Models\PaymentIntent;
use App\Models\RefundTransaction;
use App\Models\SPayAccount;
use App\Support\ApiResponse;
use App\Support\AuthenticatedActor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CustomerPaymentController extends Controller
{
    public function show(Request $request, string $paymentId): JsonResponse
    {
        $actor = AuthenticatedActor::fromRequest($request);
        $payment = PaymentIntent::with('checkout')->find($paymentId);

        if (!$payment) {
            return ApiResponse::error('PAYMENT_NOT_FOUND', 'Tagihan pembayaran tidak ditemukan.', 404);
        }

        // Ownership verification
        if ($actor && !$actor->isFinanceOps() && !$actor->isAdmin() && !$actor->isCeo() && $payment->checkout && $payment->checkout->customer_id !== $actor->actorId) {
            return ApiResponse::error('FORBIDDEN_PAYMENT_ACCESS', 'Anda tidak memiliki akses ke tagihan pembayaran ini.', 403);
        }

        $this->expireIfPastDeadline($payment);

        return ApiResponse::success($this->formatCustomerPayment($payment));
    }

    /**
     * Actively synchronize status from Core API for PENDING payments.
     */
    public function syncStatus(
        Request $request,
        string $paymentId,
        MidtransCoreApiClient $midtransClient,
        PaymentVerificationService $verificationService
    ): JsonResponse {
        $actor = AuthenticatedActor::fromRequest($request);
        $payment = PaymentIntent::with('checkout')->find($paymentId);

        if (!$payment) {
            return ApiResponse::error('PAYMENT_NOT_FOUND', 'Tagihan pembayaran tidak ditemukan.', 404);
        }

        if ($actor && !$actor->isFinanceOps() && !$actor->isAdmin() && !$actor->isCeo() && $payment->checkout && $payment->checkout->customer_id !== $actor->actorId) {
            return ApiResponse::error('FORBIDDEN_PAYMENT_ACCESS', 'Anda tidak memiliki akses ke tagihan pembayaran ini.', 403);
        }

        if ($payment->status === 'PAID') {
            return ApiResponse::success(array_merge($this->formatCustomerPayment($payment), [
                'synced' => true,
                'sync_message' => 'Pembayaran telah tercatat lunas.',
            ]));
        }

        if ($payment->provider === 'MIDTRANS' && $midtransClient->isEnabled() && !empty($payment->provider_reference)) {
            $statusResult = $midtransClient->getStatus($payment->provider_reference);
            $outcome = $statusResult['outcome'] ?? 'PENDING';

            if (in_array($outcome, ['PAID', 'FAILED', 'EXPIRED'], true)) {
                $txId = $statusResult['transaction_id'] ?? ('SYNC_' . $payment->provider_reference);
                $txStatus = strtoupper((string) ($statusResult['transaction_status'] ?? $outcome));
                $payment = $verificationService->verifyFromGateway(
                    intent: $payment,
                    outcome: $outcome,
                    providerEventId: "SYNC-{$txId}-{$txStatus}",
                    reportedAmountIdr: $statusResult['gross_amount_idr'] ?? null,
                    rawPayload: $statusResult['raw'] ?? null,
                    actorUserId: $actor?->actorId ?? 'CUSTOMER_SYNC'
                );
            }
        } else {
            $this->expireIfPastDeadline($payment);
        }

        $payment->refresh()->load('checkout');

        return ApiResponse::success(array_merge($this->formatCustomerPayment($payment), [
            'synced' => true,
            'sync_message' => $payment->status === 'PAID'
                ? 'Pembayaran berhasil terkonfirmasi lunas.'
                : ($payment->status === 'PENDING'
                    ? 'Pembayaran masih menunggu konfirmasi dari bank atau penyedia dompet digital Anda.'
                    : 'Status pembayaran diperbarui menjadi ' . $payment->status . '.'),
        ]));
    }

    private function formatCustomerPayment(PaymentIntent $payment): array
    {
        $isRealGateway = ($payment->provider === 'MIDTRANS');
        $gatewayFeeIdr = (int) ($payment->gateway_fee_idr ?? 0);
        $baseAmountIdr = $payment->base_amount_idr > 0
            ? (int) $payment->base_amount_idr
            : max(0, (int) $payment->amount_idr - $gatewayFeeIdr);

        $checkout = $payment->checkout;
        $checkoutDeadline = $checkout
            ? ($checkout->quoted_at ?? $checkout->created_at ?? now())
                ->copy()
                ->addHours((int) config('finance.payment_expiry_hours', 6))
            : null;
        $canRegenerateQr = ($payment->method === 'QRIS'
            && $checkout !== null
            && $checkout->status !== 'PAID'
            && $checkout->status !== 'CANCELLED'
            && $checkoutDeadline !== null
            && now()->lt($checkoutDeadline));

        return [
            'payment_id' => $payment->id,
            'checkout_group_id' => $checkout?->checkout_group_id,
            'method' => $payment->method,
            'channel_code' => $payment->channel_code ?? ($payment->method === 'QRIS' ? 'QRIS' : 'VA_BCA'),
            'provider' => $isRealGateway ? 'SERVIO_GATEWAY' : ($payment->provider ?? 'MOCK'),
            'provider_reference' => $payment->provider_reference,
            'status' => $payment->status,
            'amount_idr' => (int) $payment->amount_idr,
            'base_amount_idr' => $baseAmountIdr,
            'gateway_fee_idr' => $gatewayFeeIdr,
            'gateway_fee_snapshot' => $payment->gateway_fee_snapshot,
            'currency' => $payment->currency,
            'expires_at' => $payment->expires_at?->toIso8601String(),
            'checkout_expires_at' => $checkoutDeadline?->toIso8601String(),
            'can_regenerate_qr' => $canRegenerateQr,
            'paid_at' => $payment->paid_at?->toIso8601String(),
            'email_receipt_status' => $payment->email_receipt_status,
            'email_receipt_sent_at' => $payment->email_receipt_sent_at?->toIso8601String(),
            'payment_instruction' => $payment->instruction_payload,
            'is_real_payment' => $isRealGateway,
            'disclaimer' => $isRealGateway
                ? 'Diproses melalui sistem pembayaran otomatis Servio Sandbox.'
                : 'SIMULASI PEMBAYARAN MOCK - Tidak melibatkan dana nyata perbankan.',
        ];
    }

    private function expireIfPastDeadline(PaymentIntent $payment): void
    {
        if ($payment->status !== 'PENDING' || !$payment->expires_at || now()->lt($payment->expires_at)) {
            return;
        }

        $payment->update(['status' => 'EXPIRED', 'is_active' => false]);

        $checkout = $payment->checkout;
        if ($checkout) {
            $checkoutDeadline = ($checkout->quoted_at ?? $checkout->created_at ?? now())
                ->copy()
                ->addHours((int) config('finance.payment_expiry_hours', 6));

            $isEarlyMidtransQris = ($payment->provider === 'MIDTRANS' && $payment->method === 'QRIS' && now()->lt($checkoutDeadline));
            if (!$isEarlyMidtransQris) {
                $checkout->update(['status' => 'EXPIRED']);
            }
        }
    }

    public function receipt(Request $request, string $paymentId): JsonResponse
    {
        $actor = AuthenticatedActor::fromRequest($request);
        $payment = PaymentIntent::with(['checkout.paymentAllocations'])->find($paymentId);

        if (!$payment) {
            return ApiResponse::error('PAYMENT_NOT_FOUND', 'Tagihan pembayaran tidak ditemukan.', 404);
        }

        if ($actor && !$actor->isFinanceOps() && !$actor->isAdmin() && !$actor->isCeo() && $payment->checkout && $payment->checkout->customer_id !== $actor->actorId) {
            return ApiResponse::error('FORBIDDEN_PAYMENT_ACCESS', 'Anda tidak memiliki akses ke resi pembayaran ini.', 403);
        }

        if ($payment->status !== 'PAID') {
            return ApiResponse::error('PAYMENT_NOT_PAID', 'Resi hanya tersedia untuk pembayaran yang telah berstatus PAID.', 400);
        }

        $checkout = $payment->checkout;
        $isRealGateway = ($payment->provider === 'MIDTRANS');
        $gatewayFeeIdr = (int) ($payment->gateway_fee_idr ?? 0);

        return ApiResponse::success([
            'receipt_number' => 'RCP-' . substr($payment->id, -8),
            'payment_id' => $payment->id,
            'checkout_group_id' => $checkout?->checkout_group_id,
            'paid_at' => $payment->paid_at?->toIso8601String(),
            'method' => $payment->method,
            'channel_code' => $payment->channel_code,
            'currency' => $payment->currency,
            'total_paid_idr' => (int) $payment->amount_idr,
            'email_receipt_status' => $payment->email_receipt_status,
            'email_receipt_sent_at' => $payment->email_receipt_sent_at?->toIso8601String(),
            'breakdown' => [
                'product_subtotal_idr' => $checkout?->product_subtotal_idr ?? 0,
                'shipping_total_idr' => $checkout?->shipping_total_idr ?? 0,
                'customer_application_fee_idr' => $checkout?->customer_app_fee_idr ?? 0,
                'payment_method_fee_idr' => $gatewayFeeIdr,
                'tax_total_idr' => $checkout?->customer_tax_total_idr ?? 0,
            ],
            'orders' => ($checkout?->paymentAllocations ?? collect())->map(fn ($alloc) => [
                'merchant_order_id' => $alloc->merchant_order_id,
                'merchant_org_id' => $alloc->merchant_org_id,
                'customer_total_idr' => $alloc->customer_total_idr,
            ]),
            'is_real_receipt' => $isRealGateway,
            'mock_label' => $isRealGateway
                ? 'Bukti Pembayaran Resmi Servio (Lingkungan Sandbox).'
                : 'SIMULASI DEMO RESI SERVIO - Bukan bukti setor pajak atau faktur komersial.',
        ]);
    }

    public function customerRefunds(Request $request): JsonResponse
    {
        $actor = AuthenticatedActor::fromRequest($request);
        $customerId = $actor?->actorId;

        if (!$customerId) {
            return ApiResponse::error('UNAUTHENTICATED', 'Pengguna belum terautentikasi.', 401);
        }

        $query = RefundTransaction::with(['paymentAllocation.checkout', 'customerSPayAccount'])
            ->where(function ($q) use ($customerId) {
                $q->whereHas('paymentAllocation', function ($allocQ) use ($customerId) {
                    $allocQ->where('customer_id', $customerId);
                })->orWhereHas('customerSPayAccount', function ($spayQ) use ($customerId) {
                    $spayQ->where('owner_external_id', $customerId);
                });
            })->latest();

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        $refunds = $query->paginate((int) $request->query('per_page', 15));
        $refunds->getCollection()->transform(function (RefundTransaction $r) {
            $alloc = $r->paymentAllocation;
            $arr = $r->toArray();
            $orderId = $alloc?->merchant_order_id ?? '';

            $isJasa = str_contains($orderId, '-diagnosis') ||
                      str_contains($orderId, '-service_execution') ||
                      str_starts_with($orderId, 'SRV-') ||
                      str_contains($orderId, '-jasa');

            $isAfterSales = ($r->refund_reason_scope === 'AFTER_SALES_07' ||
                str_starts_with((string) $r->order_cancellation_event_id, 'AS-REF-') ||
                str_starts_with((string) $r->source_funding_reference, 'case-') ||
                str_starts_with((string) $r->order_cancellation_event_id, 'case'));

            $caseId = null;
            if ($isAfterSales) {
                $caseId = $r->source_funding_reference ??
                    str_replace('AS-REF-', '', (string) $r->order_cancellation_event_id);
            }

            $arr['payment_id'] = $r->payment_intent_id;
            $arr['merchant_order_id'] = $orderId ?: null;
            $arr['merchant_org_id'] = $alloc?->merchant_org_id;
            $arr['checkout_group_id'] = $alloc?->checkout?->checkout_group_id;
            $arr['source_event_id'] = $r->order_cancellation_event_id ?? $r->id;
            $arr['decision_source'] = $isAfterSales ? 'AFTER_SALES_07' : 'ORDER_05A';
            $arr['source_kind'] = $isJasa ? 'JASA_05B' : 'BARANG_05A';
            $arr['case_id'] = $caseId;
            $arr['reason_code'] = $r->refund_reason_scope ?? 'ORDER_REFUND';
            $arr['gross_refund_amount_idr'] = $r->requested_amount_idr;
            $arr['customer_net_refund_idr'] = $r->credited_amount_idr > 0 ? $r->credited_amount_idr : $r->requested_amount_idr;
            $arr['product_subtotal_idr'] = $alloc?->product_subtotal_idr ?? 0;
            $arr['shipping_customer_idr'] = $alloc?->shipping_customer_idr ?? 0;
            $arr['app_fee_allocated_idr'] = $alloc?->app_fee_allocated_idr ?? 0;
            $arr['processed_at'] = $r->credited_at?->toIso8601String() ?? $r->funded_at?->toIso8601String();
            return $arr;
        });

        return ApiResponse::success($refunds);
    }
}
