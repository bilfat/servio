<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (!Schema::hasTable('user_favorites')) {
            Schema::create('user_favorites', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->uuid('user_id')->index();
                $table->string('target_type', 24);
                $table->string('target_id', 100);
                $table->string('title', 180);
                $table->string('partner_name', 160)->nullable();
                $table->unsignedBigInteger('price_idr')->default(0);
                $table->decimal('rating', 3, 2)->nullable();
                $table->string('default_mode', 40)->nullable();
                $table->string('technician_name', 120)->nullable();
                $table->string('last_booked_date', 64)->nullable();
                $table->json('metadata_json')->nullable();
                $table->timestamps(6);

                $table->unique(['user_id', 'target_type', 'target_id']);
                $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('user_favorites');
    }
};
