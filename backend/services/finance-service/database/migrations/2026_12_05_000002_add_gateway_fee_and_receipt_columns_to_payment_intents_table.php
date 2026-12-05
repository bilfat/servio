<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payment_intents', function (Blueprint $table) {
            if (!Schema::hasColumn('payment_intents', 'channel_code')) {
                $table->string('channel_code', 64)->nullable()->after('method');
            }
            if (!Schema::hasColumn('payment_intents', 'base_amount_idr')) {
                $table->unsignedBigInteger('base_amount_idr')->default(0)->after('amount_idr');
            }
            if (!Schema::hasColumn('payment_intents', 'gateway_fee_idr')) {
                $table->unsignedBigInteger('gateway_fee_idr')->default(0)->after('base_amount_idr');
            }
            if (!Schema::hasColumn('payment_intents', 'gateway_fee_snapshot')) {
                $table->json('gateway_fee_snapshot')->nullable()->after('gateway_fee_idr');
            }
            if (!Schema::hasColumn('payment_intents', 'gateway_raw_response')) {
                $table->json('gateway_raw_response')->nullable()->after('instruction_payload');
            }
            if (!Schema::hasColumn('payment_intents', 'email_receipt_status')) {
                $table->string('email_receipt_status', 32)->nullable()->after('last_provider_event_id');
            }
            if (!Schema::hasColumn('payment_intents', 'email_receipt_sent_at')) {
                $table->dateTime('email_receipt_sent_at', 6)->nullable()->after('email_receipt_status');
            }
        });
    }

    public function down(): void
    {
        Schema::table('payment_intents', function (Blueprint $table) {
            $cols = array_filter([
                'channel_code',
                'base_amount_idr',
                'gateway_fee_idr',
                'gateway_fee_snapshot',
                'gateway_raw_response',
                'email_receipt_status',
                'email_receipt_sent_at',
            ], fn (string $col) => Schema::hasColumn('payment_intents', $col));

            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};
