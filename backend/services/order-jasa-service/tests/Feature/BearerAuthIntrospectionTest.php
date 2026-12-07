<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\ServiceOrder;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\TestCase;

class BearerAuthIntrospectionTest extends TestCase
{
    private function createOrderFor(string $customerId): ServiceOrder
    {
        return ServiceOrder::forceCreate([
            'id' => (string) Str::ulid(),
            'order_no' => 'JSA-BRT-' . Str::upper(Str::random(6)),
            'customer_id' => $customerId,
            'provider_org_id' => 'ORG-001',
            'service_offering_id' => 'srv-01',
            'service_snapshot' => ['title' => 'Service AC'],
            'recipient_snapshot' => ['name' => 'Budi'],
            'address_snapshot' => ['city' => 'Jakarta'],
            'complaint_text' => 'AC kurang dingin',
            'status' => 'CONFIRMED',
            'phase' => 'WORKER_ASSIGNMENT_PENDING',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function test_bearer_token_authenticates_customer_via_identity_introspection(): void
    {
        $myOrder = $this->createOrderFor('CUST_JASA_BEARER_01');
        $this->createOrderFor('CUST_JASA_OTHER_02');

        Http::fake([
            '*/internal/v1/auth/sessions/introspect' => Http::response([
                'success' => true,
                'code' => 'IDENTITY_SESSION_ACTIVE',
                'data' => [
                    'active' => true,
                    'user_id' => 'CUST_JASA_BEARER_01',
                    'name' => 'Budi Jasa Mobile',
                    'avatar' => null,
                    'role_code' => 'CUSTOMER',
                    'role_assignment_id' => 'ra-jasa-01',
                    'organization_id' => null,
                    'authz_version' => 1,
                ],
            ], 200),
        ]);

        $response = $this->getJson('/api/v1/order-jasa/orders', [
            'Authorization' => 'Bearer servio_test_token',
            'Accept' => 'application/json',
        ]);

        $response->assertStatus(200);
        $items = $response->json('data.data') ?? $response->json('data') ?? [];
        $ids = collect($items)->pluck('id')->all();
        $this->assertContains($myOrder->id, $ids);
        $this->assertCount(1, $ids);

        Http::assertSent(function ($request) {
            return str_contains($request->url(), '/internal/v1/auth/sessions/introspect')
                && $request->hasHeader('X-Internal-Service-Key')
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

        $response = $this->getJson('/api/v1/order-jasa/orders', [
            'Authorization' => 'Bearer inactive_servio_token',
            'Accept' => 'application/json',
        ]);

        $response->assertStatus(401)
            ->assertJsonPath('error.code', 'ORDER_JASA_UNAUTHENTICATED');
    }

    public function test_gateway_key_with_actor_headers_remains_compatible(): void
    {
        $myOrder = $this->createOrderFor('CUST_JASA_WEB_01');

        Http::fake();

        $response = $this->getJson('/api/v1/order-jasa/orders', $this->customerHeaders('CUST_JASA_WEB_01'));

        $response->assertStatus(200);
        $items = $response->json('data.data') ?? $response->json('data') ?? [];
        $ids = collect($items)->pluck('id')->all();
        $this->assertContains($myOrder->id, $ids);

        Http::assertNothingSent();
    }
}
