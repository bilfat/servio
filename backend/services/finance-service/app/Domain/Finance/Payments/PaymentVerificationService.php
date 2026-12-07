<?php

declare(strict_types=1);

namespace App\Domain\Finance\Payments;

use App\Domain\Finance\Integration\OutboxDispatcherService;
use App\Domain\Finance\Notifications\NotificationClient;
use App\Models\FinanceAuditLog;
use App\Models\HeldOrderFund;
use App\Models\LedgerJournal;
use App\Models\LedgerLine;
use App\Models\OutboxEvent;
use App\Models\PaymentEvent;
use App\Models\PaymentIntent;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpKernel\Exception\HttpException;

class PaymentVerificationService
{
    public function simulatePaymentOutcome(
        string $paymentId,
        string $outcome,
        string $providerEventId,
        ?int $reportedAmountIdr = null,
        ?string $actorUserId = null
    ): PaymentIntent {
        $normalizedOutcome = strtoupper(trim($outcome));
        if (!in_array($normalizedOutcome, ['SUCCESS', 'PAID', 'FAILED'], true)) {
            throw new HttpException(422, 'Outcome simulasi tidak valid. Harus SUCCESS atau FAILED.');
        }

        return $this->processOutcome(
            paymentIdentifier: $paymentId,
            outcome: $normalizedOutcome,
            providerEventId: $providerEventId,
            reportedAmountIdr: $reportedAmountIdr,
            providerName: 'MOCK',
            rawPayload: null,
            actorUserId: $actorUserId,
            isSimulation: true
        );
    }

    public function verifyFromGateway(
        PaymentIntent $intent,
        string $outcome,
        string $providerEventId,
        ?int $reportedAmountIdr = null,
        ?array $rawPayload = null,
        ?string $actorUserId = null
    ): PaymentIntent {
        $normalizedOutcome = strtoupper(trim($outcome));
        if (!in_array($normalizedOutcome, ['PAID', 'SUCCESS', 'FAILED', 'EXPIRED'], true)) {
            return $intent->load('checkout.paymentAllocations');
        }

        return $this->processOutcome(
            paymentIdentifier: $intent->id,
            outcome: $normalizedOutcome,
            providerEventId: $providerEventId,
            reportedAmountIdr: $reportedAmountIdr,
            providerName: $intent->provider ?: 'MIDTRANS',
            rawPayload: $rawPayload,
            actorUserId: $actorUserId,
            isSimulation: false
        );
    }

    private function processOutcome(
        string $paymentIdentifier,
        string $outcome,
        string $providerEventId,
        ?int $reportedAmountIdr,
        string $providerName,
        ?array $rawPayload,
        ?string $actorUserId,
        bool $isSimulation
    ): PaymentIntent {
        $isExpired = false;
        $expiredMessage = null;
        $justTransitionedToPaid = false;
        $transitionedOutcome = null;

        $intent = DB::transaction(function () use (
            $paymentIdentifier,
            $outcome,
            $providerEventId,
            $reportedAmountIdr,
            $providerName,
            $rawPayload,
            $actorUserId,
            $isSimulation,
            &$isExpired,
            &$expiredMessage,
            &$justTransitionedToPaid,
            &$transitionedOutcome
        ) {
            /** @var PaymentIntent|null $intent */
            $cleanId = ltrim($paymentIdentifier, '#');
            $cleanNoDiag = preg_replace('/^INV-(DIAG|EXEC)-/', '', $cleanId);

            $orderJasaId = null;
            try {
                $orderJasaId = DB::table('servio_order_jasa_db.service_orders')
                    ->where('order_no', $cleanNoDiag)
                    ->orWhere('order_no', $cleanId)
                    ->orWhere('order_no', $paymentIdentifier)
                    ->value('id');
            } catch (\Throwable) {}

            $intent = PaymentIntent::where('id', $paymentIdentifier)
                ->orWhere('id', $cleanId)
                ->orWhere('provider_reference', $paymentIdentifier)
                ->orWhere('provider_reference', $cleanId)
                ->orWhere('finance_checkout_id', $paymentIdentifier)
                ->orWhere('finance_checkout_id', $cleanId)
                ->orWhereHas('checkout', function ($q) use ($paymentIdentifier, $cleanId, $cleanNoDiag, $orderJasaId) {
                    $q->where('checkout_group_id', $paymentIdentifier)
                      ->orWhere('checkout_group_id', $cleanId)
                      ->orWhere('checkout_group_id', 'like', "%{$cleanId}%")
                      ->orWhere('checkout_group_id', 'like', "%{$cleanNoDiag}%");
                    if ($orderJasaId) {
                        $q->orWhere('checkout_group_id', 'like', "%{$orderJasaId}%");
                    }
                })
                ->orWhereHas('checkout.paymentAllocations', function ($q) use ($paymentIdentifier, $cleanId, $cleanNoDiag, $orderJasaId) {
                    $q->where('merchant_order_id', $paymentIdentifier)
                      ->orWhere('merchant_order_id', $cleanId)
                      ->orWhere('merchant_order_id', 'like', "%{$cleanId}%")
                      ->orWhere('merchant_order_id', 'like', "%{$cleanNoDiag}%");
                    if ($orderJasaId) {
                        $q->orWhere('merchant_order_id', 'like', "%{$orderJasaId}%");
                    }
                })
                ->lockForUpdate()
                ->first();

            if (!$intent) {
                throw new HttpException(404, 'Tagihan pembayaran tidak ditemukan.');
            }

            $effectiveProvider = $intent->provider ?: $providerName;
            $isSuccess = in_array($outcome, ['SUCCESS', 'PAID'], true);

            // Deduplicate identical provider event under lock
            $existingEvent = PaymentEvent::where('payment_intent_id', $intent->id)
                ->where('provider_event_id', $providerEventId)
                ->first();

            if ($existingEvent) {
                return $intent->load('checkout.paymentAllocations');
            }

            $baseAmountIdr = $intent->base_amount_idr > 0
                ? (int) $intent->base_amount_idr
                : max(0, (int) $intent->amount_idr - (int) ($intent->gateway_fee_idr ?? 0));
            $gatewayFeeIdr = (int) ($intent->gateway_fee_idr ?? 0);

            // Already PAID -> strictly idempotent, never downgrade
            if ($intent->status === 'PAID') {
                if ($isSuccess) {
                    OutboxEvent::create([
                        'event_type' => 'finance.payment.confirmed.v1',
                        'aggregate_type' => 'PaymentIntent',
                        'aggregate_id' => $intent->id,
                        'payload' => [
                            'checkout_group_id' => $intent->checkout?->checkout_group_id,
                            'payment_id' => $intent->id,
                            'amount_idr' => $baseAmountIdr,
                            'gross_paid_idr' => $intent->amount_idr,
                            'gateway_fee_idr' => $gatewayFeeIdr,
                            'currency' => $intent->currency,
                            'paid_at' => ($intent->paid_at ?? now())->toIso8601String(),
                            'merchant_order_ids' => $intent->checkout?->paymentAllocations?->pluck('merchant_order_id')->filter()->values()->all() ?? [],
                        ],
                    ]);
                }
                return $intent->load('checkout.paymentAllocations');
            }

            if ($intent->status === 'FAILED') {
                if ($isSuccess) {
                    throw new HttpException(409, 'Pembayaran ditolak: tagihan telah berstatus FAILED dan tidak dapat diubah menjadi PAID.');
                }
                return $intent->load('checkout.paymentAllocations');
            }

            if (in_array($intent->status, ['CANCELLED', 'VOIDED'], true)) {
                if ($isSuccess) {
                    throw new HttpException(409, 'Pembayaran ditolak: tagihan telah dibatalkan (VOIDED/CANCELLED) dan tidak dapat dibayar.');
                }
                return $intent->load('checkout.paymentAllocations');
            }

            // Explicit EXPIRED outcome from gateway OR local timestamp expiry
            if ($outcome === 'EXPIRED' || $intent->status === 'EXPIRED' || ($intent->status === 'PENDING' && $intent->expires_at && now()->gte($intent->expires_at))) {
                $wasAlreadyExpired = $intent->status === 'EXPIRED';
                $intent->update(['status' => 'EXPIRED', 'is_active' => false]);
                if (!$wasAlreadyExpired) {
                    $transitionedOutcome = 'EXPIRED';
                }

                $checkout = $intent->checkout;
                $checkoutDeadline = $checkout
                    ? ($checkout->quoted_at ?? $checkout->created_at ?? now())
                        ->copy()
                        ->addHours((int) config('finance.payment_expiry_hours', 6))
                    : null;
                $isEarlyMidtransQris = (
                    $effectiveProvider === 'MIDTRANS'
                    && $intent->method === 'QRIS'
                    && !$isSuccess
                    && !$isSimulation
                    && $checkoutDeadline !== null
                    && now()->lt($checkoutDeadline)
                );

                if (!$isEarlyMidtransQris) {
                    $checkout?->update(['status' => 'EXPIRED']);

                    OutboxEvent::create([
                        'event_type' => 'finance.payment.expired.v1',
                        'aggregate_type' => 'PaymentIntent',
                        'aggregate_id' => $intent->id,
                        'payload' => [
                            'checkout_group_id' => $checkout?->checkout_group_id,
                            'payment_id' => $intent->id,
                            'status' => 'EXPIRED',
                        ],
                    ]);
                }

                PaymentEvent::firstOrCreate(
                    [
                        'payment_intent_id' => $intent->id,
                        'provider_event_id' => $providerEventId,
                    ],
                    [
                        'provider' => $effectiveProvider,
                        'event_type' => 'PAYMENT_EXPIRED',
                        'reported_amount_idr' => $reportedAmountIdr,
                        'received_at' => now(),
                        'validation_result' => 'EXPIRED',
                        'payload' => $rawPayload ?? ['reason' => 'Event arrived at or after expiration timestamp'],
                    ]
                );

                if ($isSuccess || $isSimulation) {
                    $isExpired = true;
                    $expiredMessage = 'Pembayaran ditolak: tagihan telah kedaluwarsa.';
                }
                return $intent->load('checkout.paymentAllocations');
            }

            // Amount mismatch guard
            if ($reportedAmountIdr !== null && (int) $reportedAmountIdr !== (int) $intent->amount_idr) {
                PaymentEvent::create([
                    'payment_intent_id' => $intent->id,
                    'provider' => $effectiveProvider,
                    'provider_event_id' => $providerEventId,
                    'event_type' => 'PAYMENT_INVALID_AMOUNT',
                    'reported_amount_idr' => $reportedAmountIdr,
                    'received_at' => now(),
                    'validation_result' => 'AMOUNT_MISMATCH',
                    'payload' => ['expected' => $intent->amount_idr, 'reported' => $reportedAmountIdr],
                ]);

                throw new HttpException(422, 'Jumlah pembayaran yang dilaporkan tidak sesuai dengan nilai tagihan.');
            }

            // FAILED outcome
            if ($outcome === 'FAILED') {
                $intent->update([
                    'status' => 'FAILED',
                    'is_active' => false,
                    'last_provider_event_id' => $providerEventId,
                ]);
                $transitionedOutcome = 'FAILED';

                $intent->checkout?->update(['status' => 'FAILED']);

                PaymentEvent::create([
                    'payment_intent_id' => $intent->id,
                    'provider' => $effectiveProvider,
                    'provider_event_id' => $providerEventId,
                    'event_type' => 'PAYMENT_FAILED',
                    'reported_amount_idr' => $reportedAmountIdr ?? $intent->amount_idr,
                    'received_at' => now(),
                    'validation_result' => 'FAILED',
                    'payload' => $rawPayload ?? ['outcome' => 'FAILED'],
                ]);

                OutboxEvent::create([
                    'event_type' => 'finance.payment.failed.v1',
                    'aggregate_type' => 'PaymentIntent',
                    'aggregate_id' => $intent->id,
                    'payload' => [
                        'checkout_group_id' => $intent->checkout?->checkout_group_id,
                        'payment_id' => $intent->id,
                        'status' => 'FAILED',
                    ],
                ]);

                return $intent->load('checkout.paymentAllocations');
            }

            // SUCCESS / PAID atomic settlement
            $paidAt = now();
            $intent->update([
                'status' => 'PAID',
                'paid_at' => $paidAt,
                'is_active' => false,
                'last_provider_event_id' => $providerEventId,
                'gateway_raw_response' => $rawPayload ?? $intent->gateway_raw_response,
            ]);

            $intent->checkout?->update(['status' => 'PAID']);
            $justTransitionedToPaid = true;
            $transitionedOutcome = 'PAID';

            PaymentEvent::create([
                'payment_intent_id' => $intent->id,
                'provider' => $effectiveProvider,
                'provider_event_id' => $providerEventId,
                'event_type' => 'PAYMENT_PAID',
                'reported_amount_idr' => $reportedAmountIdr ?? $intent->amount_idr,
                'provider_occurred_at' => $paidAt,
                'received_at' => $paidAt,
                'validation_result' => 'VALID',
                'payload' => $rawPayload ?? [
                    'outcome' => 'SUCCESS',
                    'amount_idr' => $intent->amount_idr,
                    'base_amount_idr' => $baseAmountIdr,
                    'gateway_fee_idr' => $gatewayFeeIdr,
                ],
            ]);

            $merchantOrderIds = [];
            $totalPlatformSubsidy = 0;
            $totalGrossHeld = 0;

            foreach ($intent->checkout->paymentAllocations as $alloc) {
                $alloc->update(['status' => 'PAID']);
                $merchantOrderIds[] = $alloc->merchant_order_id;

                $feeSnapshot = $alloc->fee_snapshot ?? [];
                $discountBearer = $feeSnapshot['discount_bearer'] ?? 'MERCHANT';
                $discountAmount = (int) ($alloc->discount_allocated_idr ?? 0);

                $grossHeldForOrder = (int) $alloc->customer_total_idr;
                if ($discountBearer === 'PLATFORM' && $discountAmount > 0) {
                    $grossHeldForOrder += $discountAmount;
                    $totalPlatformSubsidy += $discountAmount;
                }

                $totalGrossHeld += $grossHeldForOrder;

                HeldOrderFund::firstOrCreate(
                    ['payment_allocation_id' => $alloc->id],
                    [
                        'status' => 'HELD',
                        'gross_held_idr' => $grossHeldForOrder,
                        'merchant_entitlement_idr' => $alloc->merchant_net_entitlement_idr,
                    ]
                );
            }

            // Balanced Double-Entry Ledger Journal:
            // Debit clearing = amount_idr (= base_amount_idr + gateway_fee_idr)
            // Debit promo (if any) = totalPlatformSubsidy
            // Credit ORDER_FUNDS_HELD = totalGrossHeld (= base_amount_idr + totalPlatformSubsidy)
            // Credit GATEWAY_FEE_CLEARING (if Option B fee > 0) = gateway_fee_idr
            $clearingAccount = $effectiveProvider === 'MOCK' ? 'MOCK_PROVIDER_CLEARING' : 'GATEWAY_PROVIDER_CLEARING';

            $journal = LedgerJournal::create([
                'journal_type' => 'PAYMENT_SETTLEMENT',
                'source_type' => 'PaymentIntent',
                'source_id' => $intent->id,
                'payment_intent_id' => $intent->id,
                'currency' => $intent->currency,
                'posted_at' => $paidAt,
                'description' => 'Pembayaran tagihan checkout ' . $intent->checkout->checkout_group_id . ' lunas',
            ]);

            LedgerLine::create([
                'ledger_journal_id' => $journal->id,
                'account_code' => $clearingAccount,
                'entry_side' => 'DEBIT',
                'amount_idr' => $intent->amount_idr,
            ]);

            if ($totalPlatformSubsidy > 0) {
                LedgerLine::create([
                    'ledger_journal_id' => $journal->id,
                    'account_code' => 'PLATFORM_PROMO_EXPENSE',
                    'entry_side' => 'DEBIT',
                    'amount_idr' => $totalPlatformSubsidy,
                ]);
            }

            LedgerLine::create([
                'ledger_journal_id' => $journal->id,
                'account_code' => 'ORDER_FUNDS_HELD',
                'entry_side' => 'CREDIT',
                'amount_idr' => $totalGrossHeld,
            ]);

            if ($gatewayFeeIdr > 0) {
                LedgerLine::create([
                    'ledger_journal_id' => $journal->id,
                    'account_code' => 'GATEWAY_FEE_CLEARING',
                    'entry_side' => 'CREDIT',
                    'amount_idr' => $gatewayFeeIdr,
                ]);
            }

            // Outbox event to 05A / 05B carries base order payable amount + Option B fee metadata
            OutboxEvent::create([
                'event_type' => 'finance.payment.confirmed.v1',
                'aggregate_type' => 'PaymentIntent',
                'aggregate_id' => $intent->id,
                'payload' => [
                    'checkout_group_id' => $intent->checkout->checkout_group_id,
                    'payment_id' => $intent->id,
                    'amount_idr' => $baseAmountIdr,
                    'gross_paid_idr' => $intent->amount_idr,
                    'gateway_fee_idr' => $gatewayFeeIdr,
                    'currency' => $intent->currency,
                    'paid_at' => $paidAt->toIso8601String(),
                    'merchant_order_ids' => $merchantOrderIds,
                ],
            ]);

            FinanceAuditLog::create([
                'actor_user_id' => $actorUserId ?? ($isSimulation ? 'SYSTEM' : 'PAYMENT_GATEWAY'),
                'actor_service' => 'finance-service',
                'action' => $isSimulation ? 'PAYMENT_SIMULATED_PAID' : 'PAYMENT_GATEWAY_SETTLED',
                'subject_type' => 'PaymentIntent',
                'subject_id' => $intent->id,
                'result' => 'SUCCESS',
                'after_state' => [
                    'status' => 'PAID',
                    'amount_idr' => $intent->amount_idr,
                    'base_amount_idr' => $baseAmountIdr,
                    'gateway_fee_idr' => $gatewayFeeIdr,
                    'provider' => $effectiveProvider,
                ],
            ]);

            return $intent->load('checkout.paymentAllocations');
        }, 3);

        if ($transitionedOutcome !== null) {
            $this->dispatchPaymentNotification($intent, $transitionedOutcome);
        }

        if ($isExpired) {
            throw new HttpException(410, $expiredMessage ?? 'Pembayaran ditolak: tagihan telah kedaluwarsa.');
        }

        // Post-commit: immediately dispatch outbox event to 05A / 05B
        try {
            app(OutboxDispatcherService::class)->dispatchPendingEvents();
        } catch (\Throwable $e) {
            Log::warning('PaymentVerificationService: Post-commit outbox dispatch deferred: ' . $e->getMessage());
        }

        // Post-commit: send payment receipt email via identity-service / Brevo if newly PAID
        if ($justTransitionedToPaid) {
            try {
                app(PaymentReceiptDispatcher::class)->dispatchForIntent($intent);
            } catch (\Throwable $e) {
                Log::warning('PaymentVerificationService: Receipt email dispatch deferred: ' . $e->getMessage());
            }
        }

        return $intent->fresh(['checkout.paymentAllocations']) ?? $intent;
    }

    private function dispatchPaymentNotification(PaymentIntent $intent, string $outcome): void
    {
        $intent->loadMissing(['checkout.paymentAllocations']);
        $checkout = $intent->checkout;
        $customerId = $checkout?->customer_id;

        if (empty($customerId)) {
            return;
        }

        $allocations = $checkout?->paymentAllocations ?? collect();
        $firstAlloc = $allocations->first();
        $checkoutGroupId = (string) ($checkout?->checkout_group_id ?? '');
        $firstOrderId = (string) ($firstAlloc?->merchant_order_id ?? '');
        $purpose = (string) ($firstAlloc?->fee_snapshot['purpose'] ?? '');

        $isOrderJasa = in_array($purpose, ['DIAGNOSIS', 'SERVICE_EXECUTION'], true)
            || str_starts_with($checkoutGroupId, 'CHK-JSA-')
            || str_starts_with($checkoutGroupId, 'SO-')
            || str_starts_with($checkoutGroupId, '#SO-')
            || str_contains($checkoutGroupId, 'SO-')
            || str_starts_with($firstOrderId, 'SO-')
            || str_starts_with($firstOrderId, '#SO-');

        if ($allocations->count() === 1 && $firstOrderId !== '') {
            $targetRoute = $isOrderJasa ? "/orders/{$firstOrderId}" : "/orders/products/{$firstOrderId}";
        } else {
            $targetRoute = '/spay';
        }

        $formattedAmount = number_format((int) $intent->amount_idr, 0, ',', '.');
        [$title, $summary, $badgeLabel] = match ($outcome) {
            'PAID' => [
                'Pembayaran Berhasil',
                "Pembayaran sebesar Rp{$formattedAmount} telah berhasil dikonfirmasi.",
                'Lunas',
            ],
            'FAILED' => [
                'Pembayaran Gagal',
                "Pembayaran sebesar Rp{$formattedAmount} gagal diproses.",
                'Gagal',
            ],
            'EXPIRED' => [
                'Pembayaran Kedaluwarsa',
                "Batas waktu pembayaran sebesar Rp{$formattedAmount} telah berakhir.",
                'Kedaluwarsa',
            ],
            default => [
                'Pembaruan Status Pembayaran',
                "Status pembayaran Anda telah diperbarui menjadi {$outcome}.",
                null,
            ],
        };

        app(NotificationClient::class)->dispatchAfterCommit([
            'recipient_user_id' => (string) $customerId,
            'recipient_role' => 'CUSTOMER',
            'category' => 'PAYMENT',
            'event_type' => 'PAYMENT_' . $outcome,
            'source_service' => 'finance-service',
            'dedup_key' => substr("06:payment:{$intent->id}:{$outcome}", 0, 160),
            'title' => $title,
            'summary' => $summary,
            'target_route' => $targetRoute,
            'badge_label' => $badgeLabel,
            'metadata' => [
                'payment_id' => (string) $intent->id,
                'checkout_group_id' => $checkoutGroupId,
                'amount_idr' => (int) $intent->amount_idr,
                'status' => $outcome,
            ],
        ]);
    }
}
