<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class ProductStockBatch extends Model
{
    use HasFactory;

    protected $table = 'product_stock_batches';
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'merchant_organization_id',
        'product_id',
        'variant_id',
        'batch_code',
        'normalized_batch_code',
        'received_at',
        'initial_qty',
        'sold_qty',
        'adjusted_out_qty',
        'remaining_qty',
        'supplier_name',
        'unit_cost_idr',
        'note',
        'status',
        'created_by_user_id',
    ];

    protected function casts(): array
    {
        return [
            'received_at' => 'datetime',
            'initial_qty' => 'integer',
            'sold_qty' => 'integer',
            'adjusted_out_qty' => 'integer',
            'remaining_qty' => 'integer',
            'unit_cost_idr' => 'integer',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public static function sanitizeBatchCode(string $code): string
    {
        $clean = preg_replace('/\s+/u', '-', trim($code));

        return strtoupper($clean !== null ? $clean : trim($code));
    }

    public static function normalizeBatchCode(string $code): string
    {
        return mb_strtolower(self::sanitizeBatchCode($code), 'UTF-8');
    }

    public static function generateUniqueCode(string $merchantOrgId, string $prefix = 'STK'): string
    {
        $datePart = now()->format('Ymd');
        for ($i = 0; $i < 10; $i++) {
            $candidate = strtoupper($prefix) . '-' . $datePart . '-' . strtoupper(Str::random(4));
            $exists = static::where('merchant_organization_id', $merchantOrgId)
                ->where('normalized_batch_code', self::normalizeBatchCode($candidate))
                ->exists();
            if (! $exists) {
                return $candidate;
            }
        }

        return strtoupper($prefix) . '-' . $datePart . '-' . strtoupper(substr((string) Str::uuid(), 0, 8));
    }

    public function refreshStatus(): string
    {
        if ($this->remaining_qty <= 0) {
            $this->status = 'DEPLETED';
        } elseif ($this->remaining_qty <= 5) {
            $this->status = 'LOW';
        } else {
            $this->status = 'AVAILABLE';
        }

        return $this->status;
    }
}
