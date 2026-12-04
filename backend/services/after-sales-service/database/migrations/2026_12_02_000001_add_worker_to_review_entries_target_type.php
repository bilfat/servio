<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE review_entries MODIFY COLUMN target_type ENUM('PRODUCT', 'SERVICE', 'MERCHANT', 'PROVIDER', 'WORKER') NOT NULL");
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::table('review_entries')->where('target_type', 'WORKER')->delete();
            DB::statement("ALTER TABLE review_entries MODIFY COLUMN target_type ENUM('PRODUCT', 'SERVICE', 'MERCHANT', 'PROVIDER') NOT NULL");
        }
    }
};
