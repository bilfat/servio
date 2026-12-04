<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Canonicalize existing names and merge any duplicate normalized names safely
        $rows = DB::table('service_definitions')
            ->orderByRaw("CASE WHEN status = 'ACTIVE' THEN 0 WHEN status = 'DRAFT' THEN 1 ELSE 2 END")
            ->orderBy('created_at')
            ->get();

        $canonicalSurvivors = [];

        foreach ($rows as $row) {
            $sanitized = preg_replace('/\s+/u', ' ', trim((string) $row->name));
            $sanitized = $sanitized !== null ? $sanitized : trim((string) $row->name);
            $normalized = mb_strtolower($sanitized, 'UTF-8');

            if (isset($canonicalSurvivors[$normalized])) {
                $survivorId = $canonicalSurvivors[$normalized];

                // Re-point dependent records cleanly to the surviving canonical definition
                DB::table('service_offerings')
                    ->where('service_definition_id', $row->id)
                    ->update(['service_definition_id' => $survivorId]);

                DB::table('service_definition_media')
                    ->where('definition_id', $row->id)
                    ->update(['definition_id' => $survivorId]);

                DB::table('service_definition_requests')
                    ->where('fulfilled_definition_id', $row->id)
                    ->update(['fulfilled_definition_id' => $survivorId]);

                DB::table('service_definition_capabilities')
                    ->where('definition_id', $row->id)
                    ->delete();

                DB::table('service_definitions')
                    ->where('id', $row->id)
                    ->delete();

                continue;
            }

            $canonicalSurvivors[$normalized] = $row->id;

            if ($row->name !== $sanitized || $row->normalized_name !== $normalized) {
                DB::table('service_definitions')
                    ->where('id', $row->id)
                    ->update([
                        'name' => $sanitized,
                        'normalized_name' => $normalized,
                    ]);
            }
        }

        // 2. Replace scoped subcategory index with a global unique index on normalized_name
        Schema::table('service_definitions', function (Blueprint $table) {
            $table->dropIndex(['subcategory_id', 'normalized_name']);
            $table->index('subcategory_id', 'idx_service_definitions_subcategory');
            $table->unique('normalized_name', 'uq_service_definitions_normalized_name');
        });
    }

    public function down(): void
    {
        Schema::table('service_definitions', function (Blueprint $table) {
            $table->dropUnique('uq_service_definitions_normalized_name');
            $table->dropIndex('idx_service_definitions_subcategory');
            $table->index(['subcategory_id', 'normalized_name']);
        });
    }
};
