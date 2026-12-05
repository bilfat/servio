<?php

declare(strict_types=1);

namespace App\Domain\Finance\Payments;

use App\Models\PaymentConfiguration;
use Carbon\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpKernel\Exception\HttpException;

class MidtransCoreApiClient
{
    public function isEnabled(): bool
    {
        return strtolower((string) config('finance.payment_driver', 'mock')) === 'midtrans'
            && !empty(config('finance.midtrans.server_key'));
    }

    public function getSafeStatusSummary(): array
    {
        $driver = strtolower((string) config('finance.payment_driver', 'mock'));
        $env = strtolower((string) config('finance.midtrans.env', 'sandbox'));
        $serverKey = (string) config('finance.midtrans.server_key', '');
        $clientKey = (string) config('finance.midtrans.client_key', '');

        return [
            'driver' => $driver,
            'environment' => $env,
            'qris_acquirer' => (string) config('finance.midtrans.qris_acquirer', 'gopay'),
            'has_server_key' => $serverKey !== '',
            'server_key_masked' => $this->maskKey($serverKey),
            'has_client_key' => $clientKey !== '',
            'white_label_mode' => true,
            'payment_expiry_hours' => (int) config('finance.payment_expiry_hours', 6),
            'webhook_path' => '/api/v1/finance/webhooks/midtrans',
        ];
    }

    private function maskKey(string $key): ?string
    {
        if ($key === '') {
            return null;
        }
        $len = strlen($key);
        if ($len <= 8) {
            return str_repeat('*', $len);
        }

        return substr($key, 0, 6) . str_repeat('*', max(4, $len - 10)) . substr($key, -4);
    }

    /**
     * Safely probe Core API connectivity using an innocent nonexistent status check.
     */
    public function probeConnection(): array
    {
        $serverKey = (string) config('finance.midtrans.server_key', '');
        $baseUrl = rtrim((string) config('finance.midtrans.base_url', 'https://api.sandbox.midtrans.com'), '/');

        if ($serverKey === '') {
            return [
                'connected' => false,
                'environment' => (string) config('finance.midtrans.env', 'sandbox'),
                'message' => 'Kredensial kanal pembayaran belum dikonfigurasi.',
            ];
        }

        try {
            $response = Http::timeout(8)
                ->withBasicAuth($serverKey, '')
                ->acceptJson()
                ->get("{$baseUrl}/v2/SRV-HEALTH-PROBE-NONEXISTENT/status");

            $status = $response->status();
            $json = $response->json() ?? [];
            $code = (string) ($json['status_code'] ?? '');

            // 404 status_code from Core API proves Basic Auth succeeded cleanly without touching orders
            if ($status === 404 || $code === '404' || $response->successful()) {
                return [
                    'connected' => true,
                    'environment' => (string) config('finance.midtrans.env', 'sandbox'),
                    'message' => 'Koneksi Core API sandbox terhubung dan kredensial tervalidasi.',
                ];
            }

            if ($status === 401 || $code === '401') {
                return [
                    'connected' => false,
                    'environment' => (string) config('finance.midtrans.env', 'sandbox'),
                    'message' => 'Autentikasi Core API ditolak. Periksa kembali Server Key pada konfigurasi lingkungan.',
                ];
            }

            return [
                'connected' => false,
                'environment' => (string) config('finance.midtrans.env', 'sandbox'),
                'message' => 'Layanan pembayaran merespons dengan status ' . ($code ?: $status) . '.',
            ];
        } catch (\Throwable $e) {
            Log::warning('Payment gateway connection probe failed: ' . $e->getMessage());
            return [
                'connected' => false,
                'environment' => (string) config('finance.midtrans.env', 'sandbox'),
                'message' => 'Tidak dapat menjangkau endpoint sandbox saat ini.',
            ];
        }
    }

    /**
     * Create a Core API transaction via POST /v2/charge and return normalized Servio UI payload.
     */
    public function charge(
        PaymentConfiguration $channel,
        string $orderId,
        int $grossAmountIdr,
        Carbon $issuedAt,
        Carbon $expiresAt,
        array $customerDetails = [],
        string $itemSummary = 'Pembayaran Pesanan Servio'
    ): array {
        $serverKey = (string) config('finance.midtrans.server_key', '');
        $baseUrl = rtrim((string) config('finance.midtrans.base_url', 'https://api.sandbox.midtrans.com'), '/');
        $timeoutSec = max(5, (int) ceil(((int) config('finance.midtrans.timeout_ms', 10000)) / 1000));

        if ($serverKey === '') {
            throw new HttpException(503, 'Konfigurasi kunci kanal pembayaran belum tersedia.');
        }

        $expiryMinutes = max(15, (int) $issuedAt->diffInMinutes($expiresAt, false));
        $gatewayChannel = strtolower((string) $channel->gateway_channel);

        // QRIS works cleanly with short QR validity window or custom expiry; enforce minimum 15 min
        if ($gatewayChannel === 'qris') {
            $expiryMinutes = min($expiryMinutes, 60);
        }

        $payload = [
            'transaction_details' => [
                'order_id' => $orderId,
                'gross_amount' => $grossAmountIdr,
            ],
            'custom_expiry' => [
                'order_time' => $issuedAt->format('Y-m-d H:i:s O'),
                'expiry_duration' => $expiryMinutes,
                'unit' => 'minute',
            ],
        ];

        if (!empty($customerDetails)) {
            $payload['customer_details'] = array_filter([
                'first_name' => $customerDetails['name'] ?? null,
                'email' => $customerDetails['email'] ?? null,
                'phone' => $customerDetails['phone'] ?? null,
            ]);
        }

        if ($gatewayChannel === 'qris') {
            $payload['payment_type'] = 'qris';
            $payload['qris'] = [
                'acquirer' => (string) config('finance.midtrans.qris_acquirer', 'gopay'),
            ];
        } elseif (in_array($gatewayChannel, ['bca', 'bni', 'bri'], true)) {
            $payload['payment_type'] = 'bank_transfer';
            $payload['bank_transfer'] = [
                'bank' => $gatewayChannel,
            ];
        } elseif ($gatewayChannel === 'permata') {
            $payload['payment_type'] = 'permata';
        } elseif ($gatewayChannel === 'echannel') {
            $payload['payment_type'] = 'echannel';
            $payload['echannel'] = [
                'bill_info1' => 'Pembayaran Servio:',
                'bill_info2' => mb_substr($itemSummary, 0, 30),
            ];
        } else {
            throw new HttpException(422, 'Kanal pembayaran tidak didukung: ' . $channel->code);
        }

        $response = Http::timeout($timeoutSec)
            ->withBasicAuth($serverKey, '')
            ->acceptJson()
            ->post("{$baseUrl}/v2/charge", $payload);

        $json = $response->json() ?? [];
        $statusCode = (string) ($json['status_code'] ?? $response->status());

        if ($response->failed() || !in_array($statusCode, ['200', '201'], true)) {
            Log::warning('Gateway Core API charge failed', [
                'order_id' => $orderId,
                'channel_code' => $channel->code,
                'http_status' => $response->status(),
                'status_code' => $statusCode,
                'status_message' => $json['status_message'] ?? $response->body(),
            ]);
            throw new HttpException(502, 'Gagal membuat instruksi pembayaran pada kanal ' . $channel->name . '. Silakan coba lagi.');
        }

        return [
            'raw' => $json,
            'instruction' => $this->normalizeInstruction($channel, $orderId, $json),
            'expires_at' => $this->resolveExpiry($json, $expiresAt, $issuedAt),
        ];
    }

    /**
     * Actively query current transaction status from Core API (GET /v2/{orderId}/status).
     */
    public function getStatus(string $orderId): array
    {
        $serverKey = (string) config('finance.midtrans.server_key', '');
        $baseUrl = rtrim((string) config('finance.midtrans.base_url', 'https://api.sandbox.midtrans.com'), '/');
        $timeoutSec = max(5, (int) ceil(((int) config('finance.midtrans.timeout_ms', 10000)) / 1000));

        if ($serverKey === '') {
            throw new HttpException(503, 'Konfigurasi kunci kanal pembayaran belum tersedia.');
        }

        $response = Http::timeout($timeoutSec)
            ->withBasicAuth($serverKey, '')
            ->acceptJson()
            ->get("{$baseUrl}/v2/{$orderId}/status");

        $json = $response->json() ?? [];
        if ($response->status() === 404 || ($json['status_code'] ?? '') === '404') {
            return [
                'found' => false,
                'outcome' => 'PENDING',
                'raw' => $json,
            ];
        }

        if ($response->failed()) {
            Log::warning('Gateway Core API status check failed', [
                'order_id' => $orderId,
                'http_status' => $response->status(),
                'body' => $response->body(),
            ]);
            throw new HttpException(502, 'Gagal memeriksa status transaksi saat ini. Silakan coba sesaat lagi.');
        }

        return [
            'found' => true,
            'outcome' => $this->mapMidtransStatus(
                (string) ($json['transaction_status'] ?? 'pending'),
                (string) ($json['fraud_status'] ?? '')
            ),
            'transaction_status' => (string) ($json['transaction_status'] ?? 'pending'),
            'transaction_id' => (string) ($json['transaction_id'] ?? ('SYNC_' . $orderId)),
            'gross_amount_idr' => isset($json['gross_amount']) ? (int) round((float) $json['gross_amount']) : null,
            'settlement_time' => $json['settlement_time'] ?? null,
            'raw' => $json,
        ];
    }

    public function cancelTransaction(string $orderId): void
    {
        $serverKey = (string) config('finance.midtrans.server_key', '');
        $baseUrl = rtrim((string) config('finance.midtrans.base_url', 'https://api.sandbox.midtrans.com'), '/');
        if ($serverKey === '') {
            return;
        }

        try {
            Http::timeout(4)
                ->withBasicAuth($serverKey, '')
                ->acceptJson()
                ->post("{$baseUrl}/v2/{$orderId}/cancel");
        } catch (\Throwable $e) {
            Log::info("Optional cancel for {$orderId} skipped: " . $e->getMessage());
        }
    }

    public function verifyWebhookSignature(array $payload): bool
    {
        $serverKey = (string) config('finance.midtrans.server_key', '');
        $orderId = (string) ($payload['order_id'] ?? '');
        $statusCode = (string) ($payload['status_code'] ?? '');
        $grossAmount = (string) ($payload['gross_amount'] ?? '');
        $signatureKey = strtolower((string) ($payload['signature_key'] ?? ''));

        if ($serverKey === '' || $orderId === '' || $statusCode === '' || $grossAmount === '' || $signatureKey === '') {
            return false;
        }

        $expected = hash('sha512', $orderId . $statusCode . $grossAmount . $serverKey);
        return hash_equals(strtolower($expected), $signatureKey);
    }

    public function mapMidtransStatus(string $transactionStatus, string $fraudStatus = ''): string
    {
        $tx = strtolower(trim($transactionStatus));
        $fraud = strtolower(trim($fraudStatus));

        return match ($tx) {
            'settlement' => 'PAID',
            'capture' => $fraud === 'deny' ? 'FAILED' : ($fraud === 'challenge' ? 'PENDING' : 'PAID'),
            'pending' => 'PENDING',
            'expire' => 'EXPIRED',
            'cancel', 'deny', 'failure' => 'FAILED',
            default => 'PENDING',
        };
    }

    private function resolveExpiry(array $raw, Carbon $fallback, ?Carbon $issuedAt = null): Carbon
    {
        // Midtrans returns transaction_time & expiry_time in Asia/Jakarta without offset.
        // Deriving duration between the two timestamps avoids timezone drift on UTC servers.
        if (!empty($raw['transaction_time']) && !empty($raw['expiry_time']) && $issuedAt !== null) {
            try {
                $tx = Carbon::parse((string) $raw['transaction_time']);
                $exp = Carbon::parse((string) $raw['expiry_time']);
                $ttlSeconds = $tx->diffInSeconds($exp, false);
                if ($ttlSeconds > 0) {
                    return $issuedAt->copy()->addSeconds($ttlSeconds);
                }
            } catch (\Throwable) {
                // Fall through to standard parsing
            }
        }

        if (!empty($raw['expiry_time'])) {
            try {
                return Carbon::parse((string) $raw['expiry_time']);
            } catch (\Throwable) {
                return $fallback;
            }
        }

        return $fallback;
    }

    private function normalizeInstruction(PaymentConfiguration $channel, string $orderId, array $raw): array
    {
        $gatewayChannel = strtolower((string) $channel->gateway_channel);
        $txId = $raw['transaction_id'] ?? null;

        if ($gatewayChannel === 'qris') {
            $qrUrl = null;
            foreach ((array) ($raw['actions'] ?? []) as $action) {
                if (($action['name'] ?? '') === 'generate-qr-code' && !empty($action['url'])) {
                    $qrUrl = (string) $action['url'];
                    break;
                }
            }

            return [
                'type' => 'SERVIO_QRIS',
                'channel_code' => $channel->code,
                'channel_name' => $channel->name,
                'qr_url' => $qrUrl,
                'qr_string' => $raw['qr_string'] ?? null,
                'reference' => $orderId,
                'transaction_id' => $txId,
                'steps' => [
                    'Buka aplikasi e-wallet atau mobile banking yang mendukung QRIS.',
                    'Pindai kode QR Servio di atas sebelum batas waktu berakhir.',
                    'Periksa nominal total beserta biaya metode pembayaran, lalu selesaikan transaksi.',
                ],
            ];
        }

        if ($gatewayChannel === 'echannel') {
            $billerCode = (string) ($raw['biller_code'] ?? '');
            $billKey = (string) ($raw['bill_key'] ?? '');

            return [
                'type' => 'SERVIO_MANDIRI_BILL',
                'channel_code' => 'VA_MANDIRI',
                'channel_name' => $channel->name,
                'bank_code' => 'MANDIRI',
                'biller_code' => $billerCode,
                'bill_key' => $billKey,
                'va_number' => ($billerCode && $billKey) ? "{$billerCode}-{$billKey}" : null,
                'reference' => $orderId,
                'transaction_id' => $txId,
                'steps' => [
                    'Buka aplikasi Livin by Mandiri atau ATM Mandiri.',
                    'Pilih menu Bayar > E-Commerce / Multipayment.',
                    'Masukkan Kode Perusahaan (' . $billerCode . ') dan Kode Bayar (' . $billKey . ').',
                    'Pastikan detail tagihan Servio sudah benar dan konfirmasi pembayaran.',
                ],
            ];
        }

        $vaNumber = '';
        if ($gatewayChannel === 'permata') {
            $vaNumber = (string) ($raw['permata_va_number'] ?? '');
        }
        if ($vaNumber === '' && !empty($raw['va_numbers'][0]['va_number'])) {
            $vaNumber = (string) $raw['va_numbers'][0]['va_number'];
        }

        $bankCode = strtoupper((string) ($raw['va_numbers'][0]['bank'] ?? $channel->configuration['bankCode'] ?? str_replace('VA_', '', $channel->code)));

        return [
            'type' => 'SERVIO_VA',
            'channel_code' => $channel->code,
            'channel_name' => $channel->name,
            'bank_code' => $bankCode,
            'va_number' => $vaNumber,
            'reference' => $orderId,
            'transaction_id' => $txId,
            'steps' => [
                'Buka aplikasi mobile banking, internet banking, atau ATM ' . $bankCode . '.',
                'Pilih menu Transfer > Virtual Account ' . $bankCode . '.',
                'Masukkan Nomor Virtual Account (' . $vaNumber . ') dengan nominal sesuai tagihan.',
                'Konfirmasi detail tagihan atas nama Servio dan selesaikan transaksi.',
            ],
        ];
    }
}
