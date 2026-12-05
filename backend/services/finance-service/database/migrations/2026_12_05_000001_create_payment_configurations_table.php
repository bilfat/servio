<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('payment_configurations')) {
            return;
        }

        Schema::create('payment_configurations', function (Blueprint $table) {
            $table->char('id', 26)->primary();
            $table->string('code', 64)->unique();
            $table->string('type', 32)->default('PAYMENT_CHANNEL'); // PAYMENT_CHANNEL, GATEWAY_POLICY
            $table->string('name', 120);
            $table->string('category', 32)->nullable(); // VA, QRIS, SYSTEM
            $table->string('gateway_channel', 64)->nullable(); // bca, bni, bri, echannel, permata, qris
            $table->string('fee_type', 24)->default('FIXED'); // FIXED, PERCENTAGE
            $table->unsignedBigInteger('fee_fixed_idr')->default(0);
            $table->decimal('fee_percentage', 6, 4)->default(0);
            $table->boolean('is_enabled')->default(true);
            $table->string('status', 32)->default('ACTIVE'); // ACTIVE, INACTIVE
            $table->integer('sort_order')->default(0);
            $table->json('configuration')->nullable();
            $table->boolean('is_dummy')->default(false);
            $table->string('updated_by', 64)->nullable();
            $table->timestamps(6);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_configurations');
    }
};
