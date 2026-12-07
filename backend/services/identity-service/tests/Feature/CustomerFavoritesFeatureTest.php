<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\RoleAssignment;
use App\Models\User;
use App\Models\UserFavorite;
use App\Models\UserProfile;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class CustomerFavoritesFeatureTest extends TestCase
{
    use DatabaseTransactions;

    protected User $customer;
    protected User $otherCustomer;

    protected function setUp(): void
    {
        parent::setUp();

        $custRole = Role::firstOrCreate(['code' => 'CUSTOMER'], ['name' => 'Customer', 'is_active' => true]);

        $this->customer = User::create([
            'email' => 'fav_cust_' . uniqid() . '@servio.id',
            'phone_e164' => '+62813' . rand(1000000, 9999999),
            'password_hash' => bcrypt('Password123!'),
            'status' => 'ACTIVE',
        ]);
        UserProfile::create([
            'user_id' => $this->customer->id,
            'display_name' => 'Favorite Customer',
        ]);
        RoleAssignment::create([
            'user_id' => $this->customer->id,
            'role_id' => $custRole->id,
            'status' => 'ACTIVE',
        ]);

        $this->otherCustomer = User::create([
            'email' => 'fav_other_' . uniqid() . '@servio.id',
            'phone_e164' => '+62814' . rand(1000000, 9999999),
            'password_hash' => bcrypt('Password123!'),
            'status' => 'ACTIVE',
        ]);
        UserProfile::create([
            'user_id' => $this->otherCustomer->id,
            'display_name' => 'Other Favorite Customer',
        ]);
        RoleAssignment::create([
            'user_id' => $this->otherCustomer->id,
            'role_id' => $custRole->id,
            'status' => 'ACTIVE',
        ]);
    }

    public function test_unauthenticated_requests_return_401(): void
    {
        $this->getJson('/api/v1/me/favorites')->assertStatus(401);
        $this->postJson('/api/v1/me/favorites', [])->assertStatus(401);
        $this->postJson('/api/v1/me/favorites/toggle', [])->assertStatus(401);
        $this->deleteJson('/api/v1/me/favorites/' . Str::uuid())->assertStatus(401);
    }

    public function test_customer_can_save_favorite_idempotently_and_filter_list(): void
    {
        $servicePayload = [
            'target_type' => 'SERVICE',
            'target_id' => 'svc-ac-cuci-01',
            'title' => 'Cuci AC Split 1 PK',
            'partner_name' => 'Dingin Jaya Teknik',
            'price_idr' => 85000,
            'rating' => 4.85,
            'default_mode' => 'ONSITE',
            'technician_name' => 'Pak Slamet',
            'last_booked_date' => '2026-11-20',
            'metadata' => ['category' => 'AC', 'warranty_days' => 14],
        ];

        $createRes = $this->actingAs($this->customer, 'web')
            ->postJson('/api/v1/me/favorites', $servicePayload);

        $createRes->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('code', 'IDENTITY_FAVORITE_SAVED')
            ->assertJsonPath('data.favorite.target_type', 'SERVICE')
            ->assertJsonPath('data.favorite.target_id', 'svc-ac-cuci-01')
            ->assertJsonPath('data.favorite.is_service', true)
            ->assertJsonPath('data.favorite.title', 'Cuci AC Split 1 PK')
            ->assertJsonPath('data.favorite.price_idr', 85000)
            ->assertJsonPath('data.favorite.metadata.category', 'AC');

        // Duplicate save (camelCase payload) upserts and returns 200 with a single DB row
        $duplicateRes = $this->actingAs($this->customer, 'web')
            ->postJson('/api/v1/me/favorites', [
                'targetType' => 'SERVICE',
                'targetId' => 'svc-ac-cuci-01',
                'title' => 'Cuci AC Split 1 PK (Updated)',
                'partnerName' => 'Dingin Jaya Teknik',
                'priceIdr' => 90000,
                'rating' => 4.9,
                'defaultMode' => 'ONSITE',
                'technicianName' => 'Pak Slamet',
                'lastBookedDate' => '2026-12-01',
            ]);

        $duplicateRes->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('code', 'IDENTITY_FAVORITE_SAVED')
            ->assertJsonPath('data.favorite.title', 'Cuci AC Split 1 PK (Updated)')
            ->assertJsonPath('data.favorite.price_idr', 90000);

        $this->assertEquals(
            1,
            DB::table('user_favorites')
                ->where('user_id', $this->customer->id)
                ->where('target_type', 'SERVICE')
                ->where('target_id', 'svc-ac-cuci-01')
                ->count()
        );

        // Add a PRODUCT favorite to verify listing and target_type filtering
        $this->actingAs($this->customer, 'web')
            ->postJson('/api/v1/me/favorites', [
                'target_type' => 'PRODUCT',
                'target_id' => 'prd-oli-01',
                'title' => 'Oli Mesin Sintetik 1L',
                'partner_name' => 'Toko Onderdil Makmur',
                'price_idr' => 125000,
                'rating' => 4.7,
            ])
            ->assertStatus(201);

        $allRes = $this->actingAs($this->customer, 'web')
            ->getJson('/api/v1/me/favorites');

        $allRes->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('code', 'IDENTITY_FAVORITES_LISTED');
        $this->assertCount(2, $allRes->json('data.items'));
        // Newest first
        $this->assertEquals('prd-oli-01', $allRes->json('data.items.0.target_id'));
        $this->assertFalse($allRes->json('data.items.0.is_service'));

        $filteredRes = $this->actingAs($this->customer, 'web')
            ->getJson('/api/v1/me/favorites?target_type=SERVICE');

        $filteredRes->assertStatus(200)
            ->assertJsonPath('code', 'IDENTITY_FAVORITES_LISTED');
        $this->assertCount(1, $filteredRes->json('data.items'));
        $this->assertEquals('svc-ac-cuci-01', $filteredRes->json('data.items.0.target_id'));
        $this->assertTrue($filteredRes->json('data.items.0.is_service'));
    }

    public function test_toggle_creates_and_deletes_favorite(): void
    {
        $payload = [
            'target_type' => 'PROVIDER',
            'target_id' => 'prov-bengkel-01',
            'title' => 'Bengkel Maju Terus',
            'partner_name' => 'Bengkel Maju Terus',
            'price_idr' => 0,
            'rating' => 4.95,
        ];

        $onRes = $this->actingAs($this->customer, 'web')
            ->postJson('/api/v1/me/favorites/toggle', $payload);

        $onRes->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('code', 'IDENTITY_FAVORITE_TOGGLED')
            ->assertJsonPath('data.favorited', true)
            ->assertJsonPath('data.favorite.target_id', 'prov-bengkel-01');

        $this->assertDatabaseHas('user_favorites', [
            'user_id' => $this->customer->id,
            'target_type' => 'PROVIDER',
            'target_id' => 'prov-bengkel-01',
        ]);

        $offRes = $this->actingAs($this->customer, 'web')
            ->postJson('/api/v1/me/favorites/toggle', $payload);

        $offRes->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('code', 'IDENTITY_FAVORITE_TOGGLED')
            ->assertJsonPath('data.favorited', false)
            ->assertJsonPath('data.favorite', null);

        $this->assertDatabaseMissing('user_favorites', [
            'user_id' => $this->customer->id,
            'target_type' => 'PROVIDER',
            'target_id' => 'prov-bengkel-01',
        ]);
    }

    public function test_delete_by_uuid_and_target_id_and_blocks_cross_user_idor(): void
    {
        // 1. Delete by UUID
        $res1 = $this->actingAs($this->customer, 'web')
            ->postJson('/api/v1/me/favorites', [
                'target_type' => 'MERCHANT',
                'target_id' => 'merch-01',
                'title' => 'Toko Sparepart Jaya',
            ])
            ->assertStatus(201);

        $uuid = $res1->json('data.favorite.id');

        $this->actingAs($this->customer, 'web')
            ->deleteJson("/api/v1/me/favorites/{$uuid}")
            ->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('code', 'IDENTITY_FAVORITE_DELETED')
            ->assertJsonPath('data.deleted', true);

        $this->assertDatabaseMissing('user_favorites', ['id' => $uuid]);

        // 2. Delete by target_id (+ ?target_type= when ambiguous)
        $this->actingAs($this->customer, 'web')
            ->postJson('/api/v1/me/favorites', [
                'target_type' => 'SERVICE',
                'target_id' => 'shared-target-99',
                'title' => 'Jasa Shared',
            ])
            ->assertStatus(201);

        $this->actingAs($this->customer, 'web')
            ->postJson('/api/v1/me/favorites', [
                'target_type' => 'PRODUCT',
                'target_id' => 'shared-target-99',
                'title' => 'Produk Shared',
            ])
            ->assertStatus(201);

        // Ambiguous without ?target_type= -> 422
        $this->actingAs($this->customer, 'web')
            ->deleteJson('/api/v1/me/favorites/shared-target-99')
            ->assertStatus(422);

        // Disambiguated with ?target_type=PRODUCT -> 200
        $this->actingAs($this->customer, 'web')
            ->deleteJson('/api/v1/me/favorites/shared-target-99?target_type=PRODUCT')
            ->assertStatus(200)
            ->assertJsonPath('code', 'IDENTITY_FAVORITE_DELETED')
            ->assertJsonPath('data.deleted', true);

        // Remaining single row for shared-target-99 (SERVICE) can be deleted unambiguously by target_id alone
        $this->actingAs($this->customer, 'web')
            ->deleteJson('/api/v1/me/favorites/shared-target-99')
            ->assertStatus(200)
            ->assertJsonPath('data.deleted', true);

        // 3. Cross-user IDOR returns 404 and preserves owner's favorite
        $ownerFav = $this->actingAs($this->customer, 'web')
            ->postJson('/api/v1/me/favorites', [
                'target_type' => 'SERVICE',
                'target_id' => 'svc-protected-01',
                'title' => 'Layanan Terproteksi',
            ])
            ->assertStatus(201);

        $ownerFavId = $ownerFav->json('data.favorite.id');

        $this->actingAs($this->otherCustomer, 'web')
            ->deleteJson("/api/v1/me/favorites/{$ownerFavId}")
            ->assertStatus(404)
            ->assertJsonPath('code', 'IDENTITY_FAVORITE_NOT_FOUND');

        $this->actingAs($this->otherCustomer, 'web')
            ->deleteJson('/api/v1/me/favorites/svc-protected-01')
            ->assertStatus(404)
            ->assertJsonPath('code', 'IDENTITY_FAVORITE_NOT_FOUND');

        $this->assertDatabaseHas('user_favorites', ['id' => $ownerFavId]);
    }

    public function test_explicit_null_snake_case_keys_fall_back_to_camel_case(): void
    {
        $res = $this->actingAs($this->customer, 'web')
            ->postJson('/api/v1/me/favorites', [
                'target_type' => null,
                'targetType' => 'SERVICE',
                'target_id' => null,
                'targetId' => 'svc-null-fallback-01',
                'title' => 'Layanan Fallback CamelCase',
                'partner_name' => null,
                'partnerName' => 'Mitra Fallback',
                'price_idr' => null,
                'priceIdr' => 75000,
                'default_mode' => null,
                'defaultMode' => 'PICKUP',
                'technician_name' => null,
                'technicianName' => 'Teknisi Budi',
                'last_booked_date' => null,
                'lastBookedDate' => '2026-12-05',
            ]);

        $res->assertStatus(201)
            ->assertJsonPath('data.favorite.target_type', 'SERVICE')
            ->assertJsonPath('data.favorite.target_id', 'svc-null-fallback-01')
            ->assertJsonPath('data.favorite.partner_name', 'Mitra Fallback')
            ->assertJsonPath('data.favorite.price_idr', 75000)
            ->assertJsonPath('data.favorite.default_mode', 'PICKUP')
            ->assertJsonPath('data.favorite.technician_name', 'Teknisi Budi')
            ->assertJsonPath('data.favorite.last_booked_date', '2026-12-05');

        $listRes = $this->actingAs($this->customer, 'web')
            ->getJson('/api/v1/me/favorites?targetType=SERVICE');

        $listRes->assertStatus(200)
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.target_id', 'svc-null-fallback-01');
    }

    public function test_concurrent_duplicate_insert_race_is_handled_gracefully_in_store_and_toggle(): void
    {
        $injectedStoreRace = false;
        UserFavorite::creating(function (UserFavorite $model) use (&$injectedStoreRace): void {
            if ($injectedStoreRace || $model->target_id !== 'svc-race-store-01') {
                return;
            }
            $injectedStoreRace = true;
            DB::table('user_favorites')->insert([
                'id' => (string) Str::orderedUuid(),
                'user_id' => $model->user_id,
                'target_type' => $model->target_type,
                'target_id' => $model->target_id,
                'title' => 'Concurrent Winner Title',
                'price_idr' => 10000,
                'created_at' => now()->format('Y-m-d H:i:s.u'),
                'updated_at' => now()->format('Y-m-d H:i:s.u'),
            ]);
        });

        try {
            $storeRes = $this->actingAs($this->customer, 'web')
                ->postJson('/api/v1/me/favorites', [
                    'target_type' => 'SERVICE',
                    'target_id' => 'svc-race-store-01',
                    'title' => 'Store Caller Title',
                    'price_idr' => 55000,
                ]);

            $storeRes->assertStatus(200)
                ->assertJsonPath('success', true)
                ->assertJsonPath('code', 'IDENTITY_FAVORITE_SAVED')
                ->assertJsonPath('data.favorite.title', 'Store Caller Title')
                ->assertJsonPath('data.favorite.price_idr', 55000);

            $this->assertTrue($injectedStoreRace);
            $this->assertEquals(
                1,
                DB::table('user_favorites')
                    ->where('user_id', $this->customer->id)
                    ->where('target_type', 'SERVICE')
                    ->where('target_id', 'svc-race-store-01')
                    ->count()
            );

            $injectedToggleRace = false;
            UserFavorite::creating(function (UserFavorite $model) use (&$injectedToggleRace): void {
                if ($injectedToggleRace || $model->target_id !== 'prd-race-toggle-01') {
                    return;
                }
                $injectedToggleRace = true;
                DB::table('user_favorites')->insert([
                    'id' => (string) Str::orderedUuid(),
                    'user_id' => $model->user_id,
                    'target_type' => $model->target_type,
                    'target_id' => $model->target_id,
                    'title' => 'Toggle Winner Product',
                    'price_idr' => 30000,
                    'created_at' => now()->format('Y-m-d H:i:s.u'),
                    'updated_at' => now()->format('Y-m-d H:i:s.u'),
                ]);
            });

            $toggleRes = $this->actingAs($this->customer, 'web')
                ->postJson('/api/v1/me/favorites/toggle', [
                    'target_type' => 'PRODUCT',
                    'target_id' => 'prd-race-toggle-01',
                    'title' => 'Toggle Winner Product',
                    'price_idr' => 30000,
                ]);

            $toggleRes->assertStatus(200)
                ->assertJsonPath('success', true)
                ->assertJsonPath('code', 'IDENTITY_FAVORITE_TOGGLED')
                ->assertJsonPath('data.favorited', true)
                ->assertJsonPath('data.favorite.target_id', 'prd-race-toggle-01');

            $this->assertTrue($injectedToggleRace);
            $this->assertEquals(
                1,
                DB::table('user_favorites')
                    ->where('user_id', $this->customer->id)
                    ->where('target_type', 'PRODUCT')
                    ->where('target_id', 'prd-race-toggle-01')
                    ->count()
            );
        } finally {
            UserFavorite::flushEventListeners();
        }
    }
}
