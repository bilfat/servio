<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('user_profiles')) {
            Schema::table('user_profiles', function (Blueprint $table) {
                if (!Schema::hasColumn('user_profiles', 'bio')) {
                    $table->text('bio')->nullable()->after('birth_date');
                }
                if (!Schema::hasColumn('user_profiles', 'emergency_contact')) {
                    $table->string('emergency_contact', 40)->nullable()->after('bio');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('user_profiles')) {
            Schema::table('user_profiles', function (Blueprint $table) {
                if (Schema::hasColumn('user_profiles', 'emergency_contact')) {
                    $table->dropColumn('emergency_contact');
                }
                if (Schema::hasColumn('user_profiles', 'bio')) {
                    $table->dropColumn('bio');
                }
            });
        }
    }
};
