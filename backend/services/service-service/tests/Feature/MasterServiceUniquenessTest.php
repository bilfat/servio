<?php

namespace Tests\Feature;

use App\Infrastructure\Category\CategoryServiceClient;
use App\Models\ServiceDefinition;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class MasterServiceUniquenessTest extends TestCase
{
    use RefreshDatabase;

    public function test_provider_can_create_master_definition_immediately_active(): void
    {
        $catId = (string) Str::uuid();
        $subcatId = (string) Str::uuid();

        $res = $this->withHeaders($this->providerHeaders())
            ->postJson('/api/v1/provider/service-definitions', [
                'name' => '  Perbaikan   Ban   Tubeless  ',
                'category_id' => $catId,
                'subcategory_id' => $subcatId,
                'description' => 'Tambal dan perbaikan ban tubeless kendaraan.',
            ]);

        $res->assertStatus(201)
            ->assertJson([
                'success' => true,
                'code' => 'SERVICE_DEFINITION_CREATED',
                'data' => [
                    'name' => 'Perbaikan Ban Tubeless',
                    'normalized_name' => 'perbaikan ban tubeless',
                    'category_id' => $catId,
                    'subcategory_id' => $subcatId,
                    'status' => 'ACTIVE',
                ],
            ]);

        $this->assertDatabaseHas('service_definitions', [
            'name' => 'Perbaikan Ban Tubeless',
            'normalized_name' => 'perbaikan ban tubeless',
            'status' => 'ACTIVE',
        ]);
    }

    public function test_duplicate_name_is_rejected_globally_across_categories_and_cases(): void
    {
        $catA = (string) Str::uuid();
        $subA = (string) Str::uuid();
        $catB = (string) Str::uuid();
        $subB = (string) Str::uuid();

        // Provider A creates "Pensil" under Category A / Subcategory A
        $first = $this->withHeaders($this->providerHeaders())
            ->postJson('/api/v1/provider/service-definitions', [
                'name' => 'Pensil',
                'category_id' => $catA,
                'subcategory_id' => $subA,
            ]);
        $first->assertStatus(201);
        $firstId = $first->json('data.id');

        // Provider B tries "pensil" (lowercase) under a COMPLETELY DIFFERENT Category B / Subcategory B
        $second = $this->withHeaders($this->providerHeaders((string) Str::uuid(), (string) Str::uuid()))
            ->postJson('/api/v1/provider/service-definitions', [
                'name' => 'pensil',
                'category_id' => $catB,
                'subcategory_id' => $subB,
            ]);

        $second->assertStatus(409)
            ->assertJson([
                'success' => false,
                'code' => 'SERVICE_DEFINITION_DUPLICATE',
                'error' => [
                    'fields' => [
                        'conflict' => [
                            'id' => $firstId,
                            'name' => 'Pensil',
                            'category_id' => $catA,
                            'subcategory_id' => $subA,
                        ],
                    ],
                ],
            ]);

        // Admin also cannot create "   PENSIL   "
        $adminAttempt = $this->withHeaders($this->adminHeaders())
            ->postJson('/api/v1/admin/service-definitions', [
                'name' => '   PENSIL   ',
                'category_id' => $catB,
                'subcategory_id' => $subB,
            ]);

        $adminAttempt->assertStatus(409)
            ->assertJson([
                'success' => false,
                'code' => 'SERVICE_DEFINITION_DUPLICATE',
            ]);
    }

    public function test_availability_check_endpoint_detects_case_and_whitespace_variants(): void
    {
        $def = ServiceDefinition::create([
            'id' => (string) Str::uuid(),
            'code' => 'DEF-PENSIL',
            'name' => 'Cuci AC Split',
            'normalized_name' => 'cuci ac split',
            'category_id' => (string) Str::uuid(),
            'subcategory_id' => (string) Str::uuid(),
            'status' => 'ACTIVE',
            'created_by_user_id' => 'admin-1',
            'lock_version' => 1,
        ]);

        $takenRes = $this->getJson('/api/v1/service-definitions/check-availability?name=' . urlencode('  cuci   AC split '));
        $takenRes->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'available' => false,
                    'normalized_name' => 'cuci ac split',
                    'conflict' => [
                        'id' => $def->id,
                        'name' => 'Cuci AC Split',
                    ],
                ],
            ]);

        $freeRes = $this->getJson('/api/v1/service-definitions/check-availability?name=' . urlencode('Bongkar Pasang AC'));
        $freeRes->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'available' => true,
                    'normalized_name' => 'bongkar pasang ac',
                    'conflict' => null,
                ],
            ]);
    }

    public function test_multiple_providers_can_share_same_master_service_but_cannot_duplicate_own(): void
    {
        $def = ServiceDefinition::create([
            'id' => (string) Str::uuid(),
            'code' => 'DEF-BAN-01',
            'name' => 'Perbaikan Ban',
            'normalized_name' => 'perbaikan ban',
            'category_id' => (string) Str::uuid(),
            'subcategory_id' => (string) Str::uuid(),
            'status' => 'ACTIVE',
            'created_by_user_id' => 'provider-a',
            'lock_version' => 1,
        ]);

        $orgA = (string) Str::uuid();
        $orgB = (string) Str::uuid();

        // Provider A selects Master "Perbaikan Ban" (display_name omitted -> defaults to master name)
        $resA = $this->withHeaders($this->providerHeaders($orgA, (string) Str::uuid()))
            ->postJson('/api/v1/provider/services', [
                'service_definition_id' => $def->id,
                'pricing' => [
                    'model' => 'RANGE',
                    'min_price_idr' => 25000,
                    'max_price_idr' => 60000,
                ],
            ]);

        $resA->assertStatus(201)
            ->assertJson([
                'success' => true,
                'data' => [
                    'service_definition_id' => $def->id,
                    'display_name' => 'Perbaikan Ban',
                    'provider_organization_id' => $orgA,
                ],
            ]);

        // Provider B ALSO selects same Master "Perbaikan Ban" with different price
        $resB = $this->withHeaders($this->providerHeaders($orgB, (string) Str::uuid()))
            ->postJson('/api/v1/provider/services', [
                'service_definition_id' => $def->id,
                'pricing' => [
                    'model' => 'RANGE',
                    'min_price_idr' => 40000,
                    'max_price_idr' => 90000,
                ],
            ]);

        $resB->assertStatus(201)
            ->assertJson([
                'success' => true,
                'data' => [
                    'service_definition_id' => $def->id,
                    'display_name' => 'Perbaikan Ban',
                    'provider_organization_id' => $orgB,
                ],
            ]);

        // Provider A tries adding "Perbaikan Ban" a second time -> blocked (409)
        $dupA = $this->withHeaders($this->providerHeaders($orgA, (string) Str::uuid()))
            ->postJson('/api/v1/provider/services', [
                'service_definition_id' => $def->id,
            ]);

        $dupA->assertStatus(409)
            ->assertJson([
                'success' => false,
                'code' => 'SERVICE_DUPLICATE_OFFERING',
            ]);
    }

    public function test_provider_cannot_create_master_definition_outside_jasa_branch(): void
    {
        CategoryServiceClient::fake(function (string $action) {
            if ($action === 'checkEligibility') {
                return [
                    'exists' => true,
                    'master_code' => 'PRODUK',
                    'effective_active' => true,
                ];
            }

            return null;
        });

        $res = $this->withHeaders($this->providerHeaders())
            ->postJson('/api/v1/provider/service-definitions', [
                'name' => 'Oli Mesin Sintetik',
                'category_id' => (string) Str::uuid(),
                'subcategory_id' => (string) Str::uuid(),
            ]);

        $res->assertStatus(422)
            ->assertJson([
                'success' => false,
                'code' => 'SERVICE_CATEGORY_INVALID_BRANCH',
            ]);
    }
}
