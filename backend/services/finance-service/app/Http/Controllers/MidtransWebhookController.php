<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Domain\Finance\Payments\MidtransCoreApiClient;
use App\Domain\Finance\Payments\PaymentVerificationService;
use App\Models\PaymentEvent;
use App\Models\PaymentIntent;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpKernel\Exception\HttpException;

class MidtransWebhookController extends Controller
{
    public function __construct(
        protected MidtransCoreApiClient $midtransClient,
        protected PaymentVerificationService $verificationService
    ) {}

    /**
     * Public Midtrans Webhook receiver secured by SHA-512 signature_key validation.
     */
    public function handle(Request $request): JsonResponse
    {
        $payload = $request->all();

        if (!$this->midtransClient->verifyWebhookSignature($payload)) {
            Log::warning('Gateway webhook rejected due to invalid SHA-512 signature', [
                'order_id' => $payload['order_id'] ?? null,
                'status_code' => $payload['status_code'] ?? null,
            ]);

            return ApiResponse::error(
                'INVALID_WEBHOOK_SIGNATURE',
                'Tanda tangan notifikasi pembayaran tidak valid.',
                403
            );
        }

        $orderId = (string) ($payload['order_id'] ?? '');
        $intent = PaymentIntent::with('checkout')->where('provider_reference', $orderId)->first();

        if (!$intent) {
            // Acknowledge unknown test probes without 5xx storm
            return ApiResponse::success([
                'processed' => false,
                'order_id' => $orderId,
                'message' => 'Transaksi tidak terdaftar pada layanan keuangan.',
            ], 200);
        }

        $transactionStatus = (string) ($payload['transaction_status'] ?? 'pending');
        $fraudStatus = (string) ($payload['fraud_status'] ?? '');
        $outcome = $this->midtransClient->mapMidtransStatus($transactionStatus, $fraudStatus);
        $providerEventId = 'MDT-' . ($payload['transaction_id'] ?? $orderId) . '-' . strtoupper($transactionStatus);
        $reportedAmountIdr = isset($payload['gross_amount']) ? (int) round((float) $payload['gross_amount']) : null;

        if ($outcome === 'PENDING') {
            PaymentEvent::firstOrCreate(
                [
                    'payment_intent_id' => $intent->id,
                    'provider_event_id' => $providerEventId,
                ],
                [
                    'provider' => 'MIDTRANS',
                    'event_type' => 'PAYMENT_PENDING',
                    'reported_amount_idr' => $reportedAmountIdr ?? $intent->amount_idr,
                    'received_at' => now(),
                    'validation_result' => 'PENDING',
                    'payload' => $payload,
                ]
            );

            return ApiResponse::success([
                'processed' => true,
                'payment_id' => $intent->id,
                'status' => $intent->status,
            ]);
        }

        try {
            $updated = $this->verificationService->verifyFromGateway(
                intent: $intent,
                outcome: $outcome,
                providerEventId: $providerEventId,
                reportedAmountIdr: $reportedAmountIdr,
                rawPayload: $payload,
                actorUserId: 'GATEWAY_WEBHOOK'
            );

            return ApiResponse::success([
                'processed' => true,
                'payment_id' => $updated->id,
                'status' => $updated->status,
            ]);
        } catch (HttpException $e) {
            return ApiResponse::error('WEBHOOK_PROCESSING_NOTICE', $e->getMessage(), $e->getStatusCode());
        }
    }
}
