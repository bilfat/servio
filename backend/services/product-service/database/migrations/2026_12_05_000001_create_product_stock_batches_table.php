<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('product_stock_batches', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('merchant_organization_id');
            $table->foreignUuid('product_id')->constrained('products')->restrictOnDelete();
            $table->foreignUuid('variant_id')->constrained('product_variants')->restrictOnDelete();
            $table->string('batch_code', 64);
            $table->string('normalized_batch_code', 64);
            $table->dateTime('received_at', 6);
            $table->unsignedBigInteger('initial_qty')->default(0);
            $table->unsignedBigInteger('sold_qty')->default(0);
            $table->unsignedBigInteger('adjusted_out_qty')->default(0);
            $table->unsignedBigInteger('remaining_qty')->default(0);
            $table->string('supplier_name', 160)->nullable();
            $table->unsignedBigInteger('unit_cost_idr')->nullable();
            $table->text('note')->nullable();
            $table->string('status', 20)->default('AVAILABLE'); // AVAILABLE, LOW, DEPLETED
            $table->uuid('created_by_user_id')->nullable();
            $table->timestamps(6);

            $table->unique(['merchant_organization_id', 'normalized_batch_code'], 'uq_merchant_batch_code');
            $table->index(['variant_id', 'remaining_qty', 'received_at'], 'idx_batches_fifo_lookup');
            $table->index(['merchant_organization_id', 'received_at'], 'idx_batches_merchant_received');
        });

        Schema::table('product_stock_adjustments', function (Blueprint $table) {
            $table->uuid('batch_id')->nullable()->after('variant_id');
            $table->string('batch_code', 64)->nullable()->after('batch_id');
            $table->index(['batch_id', 'occurred_at'], 'idx_stock_adj_batch');
        });

        // Backfill existing variant stock into initial batches so every existing unit participates in FIFO
        $variants = DB::table('product_variants as v')
            ->join('products as p', 'p.id', '=', 'v.product_id')
            ->whereNull('v.deleted_at')
            ->where('v.stock_qty', '>', 0)
            ->select([
                'v.id as variant_id',
                'v.product_id',
                'v.stock_qty',
                'v.created_at',
                'p.merchant_organization_id',
                'p.created_by_user_id',
            ])
            ->get();

        foreach ($variants as $idx => $v) {
            $short = strtoupper(substr(str_replace('-', '', (string) $v->variant_id), 0, 6));
            $code = 'BATCH-AWAL-' . $short . '-' . str_pad((string) ($idx + 1), 3, '0', STR_PAD_LEFT);
            $qty = (int) $v->stock_qty;

            DB::table('product_stock_batches')->insert([
                'id' => (string) Str::uuid(),
                'merchant_organization_id' => $v->merchant_organization_id,
                'product_id' => $v->product_id,
                'variant_id' => $v->variant_id,
                'batch_code' => $code,
                'normalized_batch_code' => mb_strtolower($code, 'UTF-8'),
                'received_at' => $v->created_at ?? now(),
                'initial_qty' => $qty,
                'sold_qty' => 0,
                'adjusted_out_qty' => 0,
                'remaining_qty' => $qty,
                'supplier_name' => 'Stok Awal Migrasi',
                'note' => 'Migrasi otomatis stok awal varian.',
                'status' => $qty <= 5 ? 'LOW' : 'AVAILABLE',
                'created_by_user_id' => $v->created_by_user_id,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        Schema::table('product_stock_adjustments', function (Blueprint $table) {
            $table->dropIndex('idx_stock_adj_batch');
            $table->dropColumn(['batch_id', 'batch_code']);
        });

        Schema::dropIfExists('product_stock_batches');
    }
};
