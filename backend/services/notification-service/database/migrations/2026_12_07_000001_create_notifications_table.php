<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('notifications', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('recipient_user_id', 36)->index();
            $table->string('recipient_role', 40)->default('CUSTOMER')->index();
            $table->string('category', 30)->index();
            $table->string('event_type', 120)->index();
            $table->string('source_service', 60)->nullable();
            $table->string('dedup_key', 160)->nullable()->unique();
            $table->string('title', 200);
            $table->text('summary');
            $table->string('target_route', 255)->nullable();
            $table->string('badge_label', 60)->nullable();
            $table->json('metadata')->nullable();
            $table->boolean('is_read')->default(false)->index();
            $table->timestamp('read_at')->nullable();
            $table->timestamps();

            $table->index(['recipient_user_id', 'is_read', 'created_at'], 'idx_notif_recipient_read_created');
            $table->index(['recipient_user_id', 'category', 'created_at'], 'idx_notif_recipient_cat_created');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notifications');
    }
};
