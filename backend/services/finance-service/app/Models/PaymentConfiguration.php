<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class PaymentConfiguration extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'code',
        'type',
        'name',
        'category',
        'gateway_channel',
        'fee_type',
        'fee_fixed_idr',
        'fee_percentage',
        'is_enabled',
        'status',
        'sort_order',
        'configuration',
        'is_dummy',
        'updated_by',
    ];

    protected $casts = [
        'fee_fixed_idr' => 'integer',
        'fee_percentage' => 'float',
        'is_enabled' => 'boolean',
        'sort_order' => 'integer',
        'configuration' => 'array',
        'is_dummy' => 'boolean',
    ];

    protected static function booted(): void
    {
        static::creating(function ($model) {
            if (empty($model->id)) {
                $model->id = (string) Str::ulid();
            }
        });
    }

    /**
     * Normalized catalog of Servio payment channels with default Option B convenience fees.
     */
    public static function defaultDefinitions(): array
    {
        return [
            [
                'code' => 'VA_BCA',
                'type' => 'PAYMENT_CHANNEL',
                'name' => 'Virtual Account BCA',
                'category' => 'VA',
                'gateway_channel' => 'bca',
                'fee_type' => 'FIXED',
                'fee_fixed_idr' => 4440,
                'fee_percentage' => 0,
                'is_enabled' => true,
                'status' => 'ACTIVE',
                'sort_order' => 1,
                'is_dummy' => false,
                'configuration' => [
                    'bankCode' => 'BCA',
                    'displayTitle' => 'BCA Virtual Account',
                    'subtitle' => 'Verifikasi otomatis instan melalui m-BCA, myBCA, atau ATM BCA',
                    'feeType' => 'FIXED',
                    'feeFixedIdr' => 4440,
                    'feePercentage' => 0,
                    'feeBearer' => 'CUSTOMER',
                    'expiryHours' => 6,
                ],
            ],
            [
                'code' => 'VA_BNI',
                'type' => 'PAYMENT_CHANNEL',
                'name' => 'Virtual Account BNI',
                'category' => 'VA',
                'gateway_channel' => 'bni',
                'fee_type' => 'FIXED',
                'fee_fixed_idr' => 4440,
                'fee_percentage' => 0,
                'is_enabled' => true,
                'status' => 'ACTIVE',
                'sort_order' => 2,
                'is_dummy' => false,
                'configuration' => [
                    'bankCode' => 'BNI',
                    'displayTitle' => 'BNI Virtual Account',
                    'subtitle' => 'Pembayaran via BNI Mobile Banking, Internet Banking, atau ATM BNI',
                    'feeType' => 'FIXED',
                    'feeFixedIdr' => 4440,
                    'feePercentage' => 0,
                    'feeBearer' => 'CUSTOMER',
                    'expiryHours' => 6,
                ],
            ],
            [
                'code' => 'VA_BRI',
                'type' => 'PAYMENT_CHANNEL',
                'name' => 'Virtual Account BRI',
                'category' => 'VA',
                'gateway_channel' => 'bri',
                'fee_type' => 'FIXED',
                'fee_fixed_idr' => 4440,
                'fee_percentage' => 0,
                'is_enabled' => true,
                'status' => 'ACTIVE',
                'sort_order' => 3,
                'is_dummy' => false,
                'configuration' => [
                    'bankCode' => 'BRI',
                    'displayTitle' => 'BRI BRIVA Virtual Account',
                    'subtitle' => 'Pembayaran praktis melalui BRImo, Internet Banking, atau ATM BRI',
                    'feeType' => 'FIXED',
                    'feeFixedIdr' => 4440,
                    'fee_percentage' => 0,
                    'feeBearer' => 'CUSTOMER',
                    'expiryHours' => 6,
                ],
            ],
            [
                'code' => 'VA_MANDIRI',
                'type' => 'PAYMENT_CHANNEL',
                'name' => 'Mandiri Virtual Account / Bill',
                'category' => 'VA',
                'gateway_channel' => 'echannel',
                'fee_type' => 'FIXED',
                'fee_fixed_idr' => 4440,
                'fee_percentage' => 0,
                'is_enabled' => true,
                'status' => 'ACTIVE',
                'sort_order' => 4,
                'is_dummy' => false,
                'configuration' => [
                    'bankCode' => 'MANDIRI',
                    'displayTitle' => 'Mandiri Bill Payment',
                    'subtitle' => 'Gunakan Kode Perusahaan & Kode Bayar di aplikasi Livin by Mandiri',
                    'feeType' => 'FIXED',
                    'feeFixedIdr' => 4440,
                    'feePercentage' => 0,
                    'feeBearer' => 'CUSTOMER',
                    'expiryHours' => 6,
                ],
            ],
            [
                'code' => 'VA_PERMATA',
                'type' => 'PAYMENT_CHANNEL',
                'name' => 'Virtual Account Permata',
                'category' => 'VA',
                'gateway_channel' => 'permata',
                'fee_type' => 'FIXED',
                'fee_fixed_idr' => 4440,
                'fee_percentage' => 0,
                'is_enabled' => true,
                'status' => 'ACTIVE',
                'sort_order' => 5,
                'is_dummy' => false,
                'configuration' => [
                    'bankCode' => 'PERMATA',
                    'displayTitle' => 'Permata Virtual Account',
                    'subtitle' => 'Mendukung pembayaran dari PermataMobile X maupun transfer antar bank',
                    'feeType' => 'FIXED',
                    'feeFixedIdr' => 4440,
                    'feePercentage' => 0,
                    'feeBearer' => 'CUSTOMER',
                    'expiryHours' => 6,
                ],
            ],
            [
                'code' => 'QRIS',
                'type' => 'PAYMENT_CHANNEL',
                'name' => 'QRIS Servio',
                'category' => 'QRIS',
                'gateway_channel' => 'qris',
                'fee_type' => 'PERCENTAGE',
                'fee_fixed_idr' => 0,
                'fee_percentage' => 0.7800,
                'is_enabled' => true,
                'status' => 'ACTIVE',
                'sort_order' => 6,
                'is_dummy' => false,
                'configuration' => [
                    'bankCode' => 'QRIS',
                    'displayTitle' => 'QRIS Instant Pay',
                    'subtitle' => 'Scan dari GoPay, OVO, DANA, ShopeePay, LinkAja, atau Mobile Banking',
                    'feeType' => 'PERCENTAGE',
                    'feeFixedIdr' => 0,
                    'feePercentage' => 0.78,
                    'feeBearer' => 'CUSTOMER',
                    'expiryMinutes' => 15,
                ],
            ],
        ];
    }

    public static function ensureDefaultsSeeded(): void
    {
        foreach (self::defaultDefinitions() as $def) {
            self::firstOrCreate(
                ['code' => $def['code']],
                $def
            );
        }
    }

    /**
     * Resolve incoming method / channel identifier (supports legacy MOCK_* aliases).
     */
    public static function normalizeChannelCode(string $rawMethod): string
    {
        return match (strtoupper(trim($rawMethod))) {
            'QRIS', 'MOCK_QRIS' => 'QRIS',
            'VA', 'MOCK_VA', 'MOCK_VA_BCA', 'VA_BCA', 'BCA' => 'VA_BCA',
            'MOCK_VA_BNI', 'VA_BNI', 'BNI' => 'VA_BNI',
            'MOCK_VA_BRI', 'VA_BRI', 'BRI' => 'VA_BRI',
            'MOCK_VA_MANDIRI', 'VA_MANDIRI', 'MANDIRI' => 'VA_MANDIRI',
            'MOCK_VA_PERMATA', 'VA_PERMATA', 'PERMATA' => 'VA_PERMATA',
            default => strtoupper(trim($rawMethod)),
        };
    }

    public function calculateFeeIdr(int $baseAmountIdr): int
    {
        if (!$this->is_enabled || $baseAmountIdr <= 0) {
            return 0;
        }

        if (strtoupper((string) $this->fee_type) === 'PERCENTAGE') {
            $pct = (float) $this->fee_percentage;
            return max(0, (int) round($baseAmountIdr * ($pct / 100.0)));
        }

        return max(0, (int) $this->fee_fixed_idr);
    }

    public function toApiArray(): array
    {
        return [
            '_id' => $this->id,
            'code' => $this->code,
            'type' => $this->type,
            'name' => $this->name,
            'category' => $this->category,
            'gateway_channel' => $this->gateway_channel,
            'fee_type' => $this->fee_type,
            'fee_fixed_idr' => (int) $this->fee_fixed_idr,
            'fee_percentage' => (float) $this->fee_percentage,
            'is_enabled' => (bool) $this->is_enabled,
            'status' => $this->status,
            'sort_order' => (int) $this->sort_order,
            'configuration' => array_merge($this->configuration ?? [], [
                'feeType' => $this->fee_type,
                'feeFixedIdr' => (int) $this->fee_fixed_idr,
                'feePercentage' => (float) $this->fee_percentage,
                'isEnabled' => (bool) $this->is_enabled,
                'gatewayChannel' => $this->gateway_channel,
            ]),
            'isDummy' => (bool) $this->is_dummy,
            'updatedAt' => $this->updated_at?->toISOString(),
        ];
    }
}
