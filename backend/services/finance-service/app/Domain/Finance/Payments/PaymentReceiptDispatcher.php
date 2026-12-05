<?php

declare(strict_types=1);

namespace App\Domain\Finance\Payments;

use App\Models\PaymentConfiguration;
use App\Models\PaymentIntent;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class PaymentReceiptDispatcher
{
    /**
     * Dispatch payment receipt email via identity-service Brevo adapter when PaymentIntent is PAID.
     */
    public function dispatchForIntent(PaymentIntent $intent, bool $force = false): array
    {
        if ($intent->status !== 'PAID') {
            return ['sent' => false, 'status' => 'SKIPPED', 'message' => 'Pembayaran belum berstatus PAID.'];
        }

        if (!$force && $intent->email_receipt_status === 'SENT') {
            return ['sent' => true, 'status' => 'SENT', 'message' => 'Struk email sudah terkirim sebelumnya.'];
        }

        $intent->loadMissing(['checkout.paymentAllocations']);
        $checkout = $intent->checkout;
        if (!$checkout || empty($checkout->customer_id)) {
            $intent->update(['email_receipt_status' => 'SKIPPED']);
            return ['sent' => false, 'status' => 'SKIPPED', 'message' => 'Data customer tidak ditemukan pada checkout.'];
        }

        $channelCode = $intent->channel_code ?? ($intent->method === 'QRIS' ? 'QRIS' : 'VA_BCA');
        $channelName = PaymentConfiguration::where('code', $channelCode)->value('name')
            ?? ($intent->instruction_payload['channel_name'] ?? $channelCode);

        $gatewayFeeIdr = (int) ($intent->gateway_fee_idr ?? 0);
        $baseUrl = rtrim((string) config('finance.services.identity.base_url', 'http://127.0.0.1:8001'), '/');
        $internalKey = (string) config('finance.internal_service_key', '');
        $timeoutSec = max(3, (int) ceil(((int) config('finance.services.identity.timeout_ms', 4000)) / 1000));

        $payload = [
            'user_id' => (string) $checkout->customer_id,
            'receipt_number' => 'RCP-' . substr((string) $intent->id, -8),
            'checkout_group_id' => (string) $checkout->checkout_group_id,
            'provider_reference' => (string) $intent->provider_reference,
            'channel_code' => $channelCode,
            'channel_name' => $channelName,
            'paid_at_label' => ($intent->paid_at ?? now())->timezone('Asia/Jakarta')->format('d M Y, H:i') . ' WIB',
            'subtotal_idr' => (int) ($checkout->product_subtotal_idr ?? 0),
            'shipping_total_idr' => (int) ($checkout->shipping_total_idr ?? 0),
            'customer_application_fee_idr' => (int) ($checkout->customer_app_fee_idr ?? 0),
            'payment_method_fee_idr' => $gatewayFeeIdr,
            'discount_idr' => (int) ($checkout->discount_total_idr ?? 0),
            'total_paid_idr' => (int) $intent->amount_idr,
        ];

        try {
            $response = Http::timeout($timeoutSec)
                ->withHeaders([
                    'X-Internal-Service-Key' => $internalKey,
                    'X-Source-Service' => '06',
                ])
                ->acceptJson()
                ->post("{$baseUrl}/internal/v1/emails/payment-receipt", $payload);

            if ($response->successful()) {
                $sentAt = now();
                $intent->update([
                    'email_receipt_status' => 'SENT',
                    'email_receipt_sent_at' => $sentAt,
                ]);

                return [
                    'sent' => true,
                    'status' => 'SENT',
                    'sent_at' => $sentAt->toIso8601String(),
                    'message' => 'Struk pembayaran berhasil dikirim ke email pelanggan.',
                ];
            }

            $intent->update(['email_receipt_status' => 'FAILED']);
            Log::warning('PaymentReceiptDispatcher: Failed to deliver receipt via identity-service', [
                'payment_id' => $intent->id,
                'http_status' => $response->status(),
                'body' => $response->body(),
            ]);

            return [
                'sent' => false,
                'status' => 'FAILED',
                'message' => 'Pengiriman struk email gagal (HTTP ' . $response->status() . ').',
            ];
        } catch (\Throwable $e) {
            $intent->update(['email_receipt_status' => 'FAILED']);
            Log::warning('PaymentReceiptDispatcher exception: ' . $e->getMessage(), [
                'payment_id' => $intent->id,
            ]);

            return [
                'sent' => false,
                'status' => 'FAILED',
                'message' => 'Tidak dapat menghubungi layanan pengiriman email.',
            ];
        }
    }
}
