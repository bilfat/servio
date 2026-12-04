<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'suspended_until')) {
                $table->dateTime('suspended_until', 6)->nullable()->after('suspended_at');
            }
            if (!Schema::hasColumn('users', 'suspension_reason')) {
                $table->text('suspension_reason')->nullable()->after('suspended_until');
            }
        });

        Schema::table('memberships', function (Blueprint $table) {
            if (!Schema::hasColumn('memberships', 'suspended_until')) {
                $table->dateTime('suspended_until', 6)->nullable()->after('ended_at');
            }
            if (!Schema::hasColumn('memberships', 'suspension_reason')) {
                $table->text('suspension_reason')->nullable()->after('suspended_until');
            }
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $cols = array_filter(['suspended_until', 'suspension_reason'], fn($c) => Schema::hasColumn('users', $c));
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });

        Schema::table('memberships', function (Blueprint $table) {
            $cols = array_filter(['suspended_until', 'suspension_reason'], fn($c) => Schema::hasColumn('memberships', $c));
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};
