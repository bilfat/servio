<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\CheckoutGroup;
use App\Models\Order;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\TestCase;

class BearerAuthIntrospectionTest extends TestCase
{
    use RefreshDatabase;

    private function createOrderFor(string $customerId, string $merchantOrgId = 'ORG_STORE_A'): Order
    {
        $group = CheckoutGroup::create([
            'id' => (string) Str::ulid(),
            'customer_id' => $customerId,
            'address_id' => 'ADDR_01',
            'recipient_snapshot' => ['recipient_name' => 'Budi'],
            'address_snapshot' => ['city' => 'Jakarta'],
            'selected_items_hash' => 'hash_' . Str::random(8),
            'idempotency_key' => (string) Str::uuid(),
            'orchestration_status' => 'PAID_CONFIRMED',
            'payment_status_projection' => 'PAID',
            'customer_total_idr' => 100000,
        ]);

        return Order::create([
            'id' => (string) Str::ulid(),
            'order_number' => 'ORD-' . Str::upper(Str::random(8)),
            'checkout_group_id' => $group->id,
            'customer_id' => $customerId,
            'merchant_org_id' => $merchantOrgId,
            'merchant_display_snapshot' => ['name' => 'Toko A'],
            'address_id' => 'ADDR_01',
            'recipient_snapshot' => ['recipient_name' => 'Budi'],
            'address_snapshot' => ['city' => 'Jakarta'],
            'origin_snapshot' => ['city' => 'Jakarta'],
            'shipping_snapshot' => ['shipping_fee_idr' => 10000],
            'product_subtotal_idr' => 90000,
            'shipping_customer_idr' => 10000,
            'customer_total_idr' => 100000,
            'payment_status_projection' => 'PAID',
            'status' => Order::STATUS_CONFIRMED,
            'version' => 1,
        ]);
    }

    public function test_bearer_token_authenticates_customer_via_identity_introspection(): void
    {
        $myOrder = $this->createOrderFor('CUST_BEARER_01');
        $this->createOrderFor('CUST_OTHER_02');

        Http::fake([
            '*/internal/v1/auth/sessions/introspect' => Http::response([
                'success' => true,
                'code' => 'IDENTITY_SESSION_ACTIVE',
                'data' => [
                    'active' => true,
                    'user_id' => 'CUST_BEARER_01',
                    'name' => 'Budi Mobile',
                    'avatar' => null,
                    'role_code' => 'CUSTOMER',
                    'role_assignment_id' => 'ra-cust-01',
                    'organization_id' => null,
                    'authz_version' => 1,
                ],
            ], 200),
        ]);

        $response = $this->getJson('/api/v1/order-barang/orders', [
            'Authorization' => 'Bearer servio_test_token',
            'Accept' => 'application/json',
        ]);

        $response->assertStatus(200)
            ->assertJsonCount(1, 'data.data')
            ->assertJsonPath('data.data.0.id', $myOrder->id)
            ->assertJsonPath('data.data.0.customer_id', 'CUST_BEARER_01');

        Http::assertSent(function ($request) {
            return str_contains($request->url(), '/internal/v1/auth/sessions/introspect')
                && $request->header('X-Internal-Service-Key')[0] === config('order.services.identity.internal_key')
                && ($request['session_reference'] ?? null) === 'servio_test_token';
        });
    }

    public function test_inactive_bearer_token_is_rejected_with_401(): void
    {
        Http::fake([
            '*/internal/v1/auth/sessions/introspect' => Http::response([
                'success' => true,
                'code' => 'IDENTITY_SESSION_INACTIVE',
                'data' => [
                    'active' => false,
                ],
            ], 200),
        ]);

        $response = $this->getJson('/api/v1/order-barang/orders', [
            'Authorization' => 'Bearer inactive_servio_token',
            'Accept' => 'application/json',
        ]);

        $response->assertStatus(401)
            ->assertJsonPath('error.code', 'ORDER_UNAUTHENTICATED');
    }

    public function test_gateway_key_with_actor_headers_remains_compatible(): void
    {
        $myOrder = $this->createOrderFor('CUST_WEB_01');

        Http::fake();

        $response = $this->getJson('/api/v1/order-barang/orders', $this->customerHeaders('CUST_WEB_01'));

        $response->assertStatus(200)
            ->assertJsonCount(1, 'data.data')
            ->assertJsonPath('data.data.0.id', $myOrder->id);

        Http::assertNothingSent();
    }

    public function test_inactive_organization_in_introspection_blocks_merchant(): void
    {
        Http::fake([
            '*/internal/v1/auth/sessions/introspect' => Http::response([
                'success' => true,
                'code' => 'IDENTITY_SESSION_ACTIVE',
                'data' => [
                    'active' => true,
                    'user_id' => 'MERCH_BEARER_01',
                    'name' => 'Merchant Nonaktif Org',
                    'role_code' => 'MERCHANT',
                    'role_assignment_id' => 'ra-merch-01',
                    'organization_id' => 'ORG_STORE_INACTIVE',
                    'organization_is_active' => false,
                    'membership_is_active' => true,
                    'authz_version' => 1,
                ],
            ], 200),
        ]);

        $response = $this->getJson('/api/v1/order-barang/merchant/orders', [
            'Authorization' => 'Bearer servio_merch_inactive_org',
            'Accept' => 'application/json',
        ]);

        $response->assertStatus(403)
            ->assertJsonPath('error.code', 'ORDER_MERCHANT_ORG_INACTIVE');
    }

    public function test_inactive_membership_in_introspection_blocks_merchant(): void
    {
        Http::fake([
            '*/internal/v1/auth/sessions/introspect' => Http::response([
                'success' => true,
                'code' => 'IDENTITY_SESSION_ACTIVE',
                'data' => [
                    'active' => true,
                    'user_id' => 'MERCH_BEARER_02',
                    'name' => 'Merchant Nonaktif Member',
                    'role_code' => 'MERCHANT',
                    'role_assignment_id' => 'ra-merch-02',
                    'organization_id' => 'ORG_STORE_A',
                    'organization_is_active' => true,
                    'membership_is_active' => false,
                    'authz_version' => 1,
                ],
            ], 200),
        ]);

        $response = $this->getJson('/api/v1/order-barang/merchant/orders', [
            'Authorization' => 'Bearer servio_merch_inactive_member',
            'Accept' => 'application/json',
        ]);

        $response->assertStatus(403)
            ->assertJsonPath('error.code', 'ORDER_MERCHANT_MEMBERSHIP_INACTIVE');
    }

    public function test_active_merchant_org_and_membership_propagate_accurately(): void
    {
        $this->createOrderFor('CUST_FOR_MERCH_01', 'ORG_STORE_ACTIVE');

        Http::fake([
            '*/internal/v1/auth/sessions/introspect' => Http::response([
                'success' => true,
                'code' => 'IDENTITY_SESSION_ACTIVE',
                'data' => [
                    'active' => true,
                    'user_id' => 'MERCH_BEARER_03',
                    'name' => 'Merchant Aktif',
                    'role_code' => 'MERCHANT',
                    'role_assignment_id' => 'ra-merch-03',
                    'organization_id' => 'ORG_STORE_ACTIVE',
                    'organization_is_active' => true,
                    'membership_is_active' => true,
                    'authz_version' => 1,
                ],
            ], 200),
        ]);

        $response = $this->getJson('/api/v1/order-barang/merchant/orders', [
            'Authorization' => 'Bearer servio_merch_active',
            'Accept' => 'application/json',
        ]);

        $response->assertStatus(200);
    }
}
