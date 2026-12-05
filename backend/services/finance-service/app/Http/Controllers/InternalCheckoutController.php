<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Domain\Finance\Payments\PaymentIntentService;
use App\Domain\Finance\Pricing\CheckoutPricingService;
use App\Http\Requests\CheckoutQuoteRequest;
use App\Http\Requests\CreatePaymentIntentRequest;
use App\Models\FinanceCheckout;
use App\Models\PaymentIntent;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class InternalCheckoutController extends Controller
{
    public function __construct(
        private readonly CheckoutPricingService $pricingService,
        private readonly PaymentIntentService $paymentIntentService,
    ) {}

    public function createQuote(CheckoutQuoteRequest $request): JsonResponse
    {
        $checkout = $this->pricingService->quoteCheckout($request->validated());

        $allocations = $checkout->paymentAllocations->map(fn ($alloc) => [
            'merchant_order_id' => $alloc->merchant_order_id,
            'merchant_org_id' => $alloc->merchant_org_id,
            'product_subtotal_idr' => $alloc->product_subtotal_idr,
            'shipping_customer_idr' => $alloc->shipping_customer_idr,
            'app_fee_allocated_idr' => $alloc->app_fee_allocated_idr,
            'discount_allocated_idr' => $alloc->discount_allocated_idr,
            'discount_bearer' => $alloc->fee_snapshot['discount_bearer'] ?? 'MERCHANT',
            'customer_total_idr' => $alloc->customer_total_idr,
            'merchant_commission_idr' => $alloc->merchant_commission_idr,
            'merchant_fee_breakdown' => $alloc->fee_snapshot['merchant_fee_breakdown'] ?? [],
            'merchant_net_entitlement_idr' => $alloc->merchant_net_entitlement_idr,
        ]);

        return ApiResponse::success([
            'checkout_group_id' => $checkout->checkout_group_id,
            'customer_id' => $checkout->customer_id,
            'quote_status' => $checkout->status,
            'currency' => $checkout->currency,
            'product_subtotal_idr' => $checkout->product_subtotal_idr,
            'shipping_total_idr' => $checkout->shipping_total_idr,
            'customer_application_fee_idr' => $checkout->customer_app_fee_idr,
            'tax_total_idr' => $checkout->customer_tax_total_idr,
            'tax_status' => 'MOCK_FIXTURE',
            'customer_total_idr' => $checkout->customer_payable_total_idr,
            'allocations' => $allocations,
            'policy_versions' => $checkout->pricing_policy_snapshot,
            'payload_hash' => $checkout->checkout_payload_hash,
        ], 201);
    }

    public function createServiceQuote(\Illuminate\Http\Request $request): JsonResponse
    {
        $validated = $request->validate([
            'checkout_group_id' => 'required|string|max:64',
            'customer_id' => 'required|string|max:64',
            'provider_org_id' => 'required|string|max:64',
            'merchant_order_id' => 'required|string|max:64',
            'purpose' => 'required|string|in:DIAGNOSIS,SERVICE_EXECUTION',
            'labor_subtotal_idr' => 'required|integer|min:0',
            'provider_part_subtotal_idr' => 'nullable|integer|min:0',
            'currency' => 'nullable|string|size:3',
        ]);

        $checkout = $this->pricingService->quoteServiceCheckout($validated);

        $allocations = $checkout->paymentAllocations->map(fn ($alloc) => [
            'merchant_order_id' => $alloc->merchant_order_id,
            'merchant_org_id' => $alloc->merchant_org_id,
            'product_subtotal_idr' => $alloc->product_subtotal_idr,
            'shipping_customer_idr' => $alloc->shipping_customer_idr,
            'app_fee_allocated_idr' => $alloc->app_fee_allocated_idr,
            'discount_allocated_idr' => $alloc->discount_allocated_idr,
            'discount_bearer' => $alloc->fee_snapshot['discount_bearer'] ?? 'MERCHANT',
            'customer_total_idr' => $alloc->customer_total_idr,
            'merchant_commission_idr' => $alloc->merchant_commission_idr,
            'merchant_fee_breakdown' => $alloc->fee_snapshot['merchant_fee_breakdown'] ?? [],
            'merchant_net_entitlement_idr' => $alloc->merchant_net_entitlement_idr,
        ]);

        return ApiResponse::success([
            'checkout_group_id' => $checkout->checkout_group_id,
            'customer_id' => $checkout->customer_id,
            'quote_status' => $checkout->status,
            'currency' => $checkout->currency,
            'product_subtotal_idr' => $checkout->product_subtotal_idr,
            'labor_subtotal_idr' => (int) ($validated['labor_subtotal_idr'] ?? $checkout->product_subtotal_idr),
            'provider_part_subtotal_idr' => (int) ($validated['provider_part_subtotal_idr'] ?? 0),
            'shipping_total_idr' => 0,
            'customer_application_fee_idr' => $checkout->customer_app_fee_idr,
            'tax_total_idr' => 0,
            'tax_status' => 'MOCK_FIXTURE',
            'customer_total_idr' => $checkout->customer_payable_total_idr,
            'allocations' => $allocations,
            'policy_versions' => $checkout->pricing_policy_snapshot,
            'payload_hash' => $checkout->checkout_payload_hash,
        ], 201);
    }

    public function createPaymentIntent(CreatePaymentIntentRequest $request, string $checkoutGroupId): JsonResponse
    {
        $data = $request->validated();

        $payment = $this->paymentIntentService->createPaymentIntent(
            checkoutGroupId: $checkoutGroupId,
            method: $data['method'],
            quotePayloadHash: $data['quote_payload_hash'],
            orderQuoteRevision: $data['order_quote_revision'] ?? 1,
            forceRefresh: (bool) ($data['force_refresh'] ?? false)
        );

        return ApiResponse::success([
            'payment_id' => $payment->id,
            'checkout_group_id' => $checkoutGroupId,
            'method' => $payment->method,
            'channel_code' => $payment->channel_code,
            'provider' => $payment->provider === 'MIDTRANS' ? 'SERVIO_GATEWAY' : $payment->provider,
            'provider_reference' => $payment->provider_reference,
            'status' => $payment->status,
            'amount_idr' => $payment->amount_idr,
            'base_amount_idr' => $payment->base_amount_idr,
            'gateway_fee_idr' => (int) ($payment->gateway_fee_idr ?? 0),
            'gateway_fee_snapshot' => $payment->gateway_fee_snapshot,
            'currency' => $payment->currency,
            'expires_at' => $payment->expires_at?->toIso8601String(),
            'payment_instruction' => $payment->instruction_payload,
            'is_real_payment' => $payment->provider === 'MIDTRANS',
        ], 201);
    }

    public function showCheckout(string $checkoutGroupId): JsonResponse
    {
        $checkout = FinanceCheckout::with(['paymentAllocations', 'paymentIntents'])->where('checkout_group_id', $checkoutGroupId)->first();

        if (!$checkout) {
            return ApiResponse::error('CHECKOUT_NOT_FOUND', 'Data checkout tidak ditemukan.', 404);
        }

        return ApiResponse::success($checkout);
    }

    public function showPayment(string $paymentId): JsonResponse
    {
        $payment = PaymentIntent::with(['checkout.paymentAllocations', 'events'])->find($paymentId);

        if (!$payment) {
            return ApiResponse::error('PAYMENT_NOT_FOUND', 'Data payment intent tidak ditemukan.', 404);
        }

        // Auto-expire check
        if ($payment->status === 'PENDING' && $payment->expires_at && now()->gte($payment->expires_at)) {
            $payment->update(['status' => 'EXPIRED', 'is_active' => false]);
            $payment->checkout?->update(['status' => 'EXPIRED']);
        }

        return ApiResponse::success([
            'payment_id' => $payment->id,
            'checkout_group_id' => $payment->checkout->checkout_group_id ?? null,
            'method' => $payment->method,
            'channel_code' => $payment->channel_code,
            'provider' => $payment->provider === 'MIDTRANS' ? 'SERVIO_GATEWAY' : $payment->provider,
            'provider_reference' => $payment->provider_reference,
            'status' => $payment->status,
            'amount_idr' => $payment->amount_idr,
            'base_amount_idr' => $payment->base_amount_idr,
            'gateway_fee_idr' => (int) ($payment->gateway_fee_idr ?? 0),
            'currency' => $payment->currency,
            'paid_at' => $payment->paid_at?->toIso8601String(),
            'expires_at' => $payment->expires_at?->toIso8601String(),
            'allocations' => $payment->checkout->paymentAllocations ?? [],
            'is_real_payment' => $payment->provider === 'MIDTRANS',
        ]);
    }

    public function voidPaymentIntent(\Illuminate\Http\Request $request, string $paymentId): JsonResponse
    {
        return \Illuminate\Support\Facades\DB::transaction(function () use ($paymentId) {
            $payment = PaymentIntent::where('id', $paymentId)->lockForUpdate()->first();
            if (!$payment) {
                return ApiResponse::error('PAYMENT_NOT_FOUND', 'Data payment intent tidak ditemukan.', 404);
            }

            if ($payment->status === 'PAID') {
                return ApiResponse::error('PAYMENT_ALREADY_PAID', 'Pembayaran telah lunas dan tidak dapat di-void.', 409);
            }

            if ($payment->status === 'VOIDED' || $payment->status === 'CANCELLED') {
                return ApiResponse::success([
                    'payment_id' => $payment->id,
                    'status' => $payment->status,
                    'message' => 'Payment intent sudah dibatalkan sebelumnya.',
                ]);
            }

            $payment->update([
                'status' => 'CANCELLED',
                'is_active' => false,
            ]);

            $payment->checkout?->update([
                'status' => 'CANCELLED',
            ]);

            \App\Models\PaymentEvent::create([
                'payment_intent_id' => $payment->id,
                'provider' => 'MOCK',
                'provider_event_id' => 'VOID_' . \Illuminate\Support\Str::random(12),
                'event_type' => 'PAYMENT_VOIDED',
                'reported_amount_idr' => $payment->amount_idr,
                'received_at' => now(),
                'validation_result' => 'VOIDED',
                'payload' => ['reason' => 'Customer cancelled unpaid checkout'],
            ]);

            \App\Models\FinanceAuditLog::create([
                'actor_user_id' => request()->header('X-Actor-User-Id') ?? 'SYSTEM',
                'actor_service' => 'finance-service',
                'action' => 'PAYMENT_VOIDED_BY_ORDER_SERVICE',
                'subject_type' => 'PaymentIntent',
                'subject_id' => $payment->id,
                'result' => 'SUCCESS',
                'after_state' => ['status' => 'CANCELLED'],
            ]);

            return ApiResponse::success([
                'payment_id' => $payment->id,
                'status' => 'CANCELLED',
                'message' => 'Payment intent berhasil di-void.',
            ]);
        });
    }
}
