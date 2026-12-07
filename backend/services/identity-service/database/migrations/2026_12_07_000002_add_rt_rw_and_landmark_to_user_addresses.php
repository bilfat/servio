<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('user_addresses')) {
            Schema::table('user_addresses', function (Blueprint $table) {
                if (!Schema::hasColumn('user_addresses', 'rt_rw')) {
                    $table->string('rt_rw', 32)->nullable()->after('postal_code');
                }
                if (!Schema::hasColumn('user_addresses', 'landmark')) {
                    $table->string('landmark', 190)->nullable()->after('rt_rw');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('user_addresses')) {
            Schema::table('user_addresses', function (Blueprint $table) {
                if (Schema::hasColumn('user_addresses', 'landmark')) {
                    $table->dropColumn('landmark');
                }
                if (Schema::hasColumn('user_addresses', 'rt_rw')) {
                    $table->dropColumn('rt_rw');
                }
            });
        }
    }
};
