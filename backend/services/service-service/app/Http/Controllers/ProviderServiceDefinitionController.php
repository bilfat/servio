<?php

namespace App\Http\Controllers;

use App\Domain\Service\Actions\RecordServiceAudit;
use App\Infrastructure\Category\CategoryServiceClient;
use App\Infrastructure\Outbox\OutboxPublisher;
use App\Models\ServiceDefinition;
use App\Support\ApiResponse;
use App\Support\AuthenticatedActor;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ProviderServiceDefinitionController extends Controller
{
    public function __construct(
        protected CategoryServiceClient $categoryClient
    ) {}

    /**
     * P-DEF01: Provider creates a globally unique canonical Master Service Definition (immediately ACTIVE)
     */
    public function store(Request $request): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $request->validate([
            'name' => 'required|string|max:160',
            'category_id' => 'required|uuid',
            'subcategory_id' => 'required|uuid',
            'description' => 'nullable|string',
        ]);

        $sanitizedName = ServiceDefinition::sanitizeDisplayName((string) $request->input('name'));
        $normalizedName = ServiceDefinition::normalizeCanonicalName($sanitizedName);

        if ($normalizedName === '') {
            return ApiResponse::error(
                'SERVICE_VALIDATION_FAILED',
                'Nama layanan master tidak boleh kosong.',
                422,
                ['name' => ['Nama layanan wajib diisi.']]
            );
        }

        // Global duplicate check across ALL categories & subcategories (case & whitespace insensitive)
        $existing = ServiceDefinition::findGlobalDuplicate($sanitizedName);
        if ($existing) {
            return ApiResponse::error(
                'SERVICE_DEFINITION_DUPLICATE',
                "Nama layanan \"{$existing->name}\" sudah terdaftar di Master Layanan (pengecekan tidak membedakan huruf besar/kecil atau spasi). Silakan pilih layanan master yang sudah ada.",
                409,
                [
                    'name' => ['Nama layanan sudah terdaftar di master database global.'],
                    'conflict' => [
                        'id' => $existing->id,
                        'name' => $existing->name,
                        'normalized_name' => $existing->normalized_name,
                        'category_id' => $existing->category_id,
                        'subcategory_id' => $existing->subcategory_id,
                        'status' => $existing->status,
                    ],
                ]
            );
        }

        $subcatCheck = $this->categoryClient->checkEligibility('SUBCATEGORY', (string) $request->input('subcategory_id'));
        if (
            $subcatCheck !== null
            && (
                ($subcatCheck['master_code'] ?? '') !== 'JASA'
                || ($subcatCheck['effective_active'] ?? true) === false
            )
        ) {
            return ApiResponse::error(
                'SERVICE_CATEGORY_INVALID_BRANCH',
                'Kategori dan subkategori layanan baru harus berada pada branch aktif JASA.',
                422,
                ['subcategory_id' => ['Subkategori tidak valid atau bukan branch JASA.']]
            );
        }

        $slugPrefix = strtoupper(Str::slug(substr($sanitizedName, 0, 24))) ?: 'SVC';
        $code = 'DEF-' . $slugPrefix . '-' . strtoupper(Str::random(4));

        try {
            $definition = DB::transaction(function () use ($request, $actor, $code, $sanitizedName, $normalizedName) {
                $definition = ServiceDefinition::create([
                    'id' => (string) Str::uuid(),
                    'code' => $code,
                    'name' => $sanitizedName,
                    'normalized_name' => $normalizedName,
                    'category_id' => $request->input('category_id'),
                    'subcategory_id' => $request->input('subcategory_id'),
                    'description' => $request->input('description'),
                    'status' => 'ACTIVE',
                    'created_by_user_id' => $actor->id,
                    'lock_version' => 1,
                ]);

                RecordServiceAudit::execute(
                    entityType: 'SERVICE_DEFINITION',
                    entityId: $definition->id,
                    action: 'PROVIDER_CREATE_DEFINITION',
                    before: null,
                    after: $definition->toArray()
                );

                OutboxPublisher::record(
                    aggregateType: 'SERVICE_DEFINITION',
                    aggregateId: $definition->id,
                    eventType: 'ServiceDefinitionCreated.v1',
                    payload: [
                        'definition_id' => $definition->id,
                        'name' => $definition->name,
                        'status' => 'ACTIVE',
                        'created_by_provider_org_id' => $actor->organizationId,
                    ]
                );

                return $definition;
            });

            return ApiResponse::success($definition, 'SERVICE_DEFINITION_CREATED', 201);
        } catch (UniqueConstraintViolationException) {
            $existing = ServiceDefinition::findGlobalDuplicate($sanitizedName);

            return ApiResponse::error(
                'SERVICE_DEFINITION_DUPLICATE',
                $existing
                    ? "Nama layanan \"{$existing->name}\" sudah terdaftar di Master Layanan."
                    : 'Nama layanan sudah terdaftar di Master Layanan.',
                409,
                $existing ? [
                    'name' => ['Nama layanan sudah terdaftar di master database global.'],
                    'conflict' => [
                        'id' => $existing->id,
                        'name' => $existing->name,
                        'normalized_name' => $existing->normalized_name,
                        'category_id' => $existing->category_id,
                        'subcategory_id' => $existing->subcategory_id,
                        'status' => $existing->status,
                    ],
                ] : []
            );
        }
    }
}
