<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('service_warranty_jobs')) {
            Schema::table('service_warranty_jobs', function (Blueprint $table) {
                if (!Schema::hasColumn('service_warranty_jobs', 'worker_name')) {
                    $table->string('worker_name')->nullable()->after('worker_id');
                }
                if (!Schema::hasColumn('service_warranty_jobs', 'scheduled_date')) {
                    $table->string('scheduled_date')->nullable()->after('worker_name');
                }
                if (!Schema::hasColumn('service_warranty_jobs', 'notes')) {
                    $table->text('notes')->nullable()->after('scheduled_date');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('service_warranty_jobs')) {
            Schema::table('service_warranty_jobs', function (Blueprint $table) {
                $cols = array_values(array_filter([
                    Schema::hasColumn('service_warranty_jobs', 'worker_name') ? 'worker_name' : null,
                    Schema::hasColumn('service_warranty_jobs', 'scheduled_date') ? 'scheduled_date' : null,
                    Schema::hasColumn('service_warranty_jobs', 'notes') ? 'notes' : null,
                ]));
                if (!empty($cols)) {
                    $table->dropColumn($cols);
                }
            });
        }
    }
};
