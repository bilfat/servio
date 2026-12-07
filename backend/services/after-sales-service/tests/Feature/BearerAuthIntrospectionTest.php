<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\AfterSalesCase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class BearerAuthIntrospectionTest extends TestCase
{
    private function createCaseFor(string $customerId, string $orderSuffix): AfterSalesCase
    {
        return AfterSalesCase::create([
            'case_type' => 'GOODS_RETURN',
            'customer_id' => $customerId,
            'owner_org_id' => 'org-merchant-001',
            'owner_org_type' => 'MERCHANT',
            'source_order_kind' => 'GOODS',
            'source_order_id' => 'ord-brt-' . $orderSuffix,
            'initial_solution' => 'REFUND',
            'reason_code' => 'DAMAGED',
            'description' => 'Barang rusak',
            'main_status' => 'SUBMITTED',
            'response_due_at' => now()->addHours(72),
            'response_state' => 'WAITING',
            'version' => 1,
        ]);
    }

    public function test_bearer_token_authenticates_customer_via_identity_introspection(): void
    {
        $myCase = $this->createCaseFor('cust-as-bearer-01', '001');
        $this->createCaseFor('cust-as-other-02', '002');

        Http::fake([
            '*/internal/v1/auth/sessions/introspect' => Http::response([
                'success' => true,
                'code' => 'IDENTITY_SESSION_ACTIVE',
                'data' => [
                    'active' => true,
                    'user_id' => 'cust-as-bearer-01',
                    'name' => 'Budi AfterSales',
                    'avatar' => null,
                    'role_code' => 'CUSTOMER',
                    'role_assignment_id' => 'ra-as-01',
                    'organization_id' => null,
                    'authz_version' => 1,
                ],
            ], 200),
        ]);

        $response = $this->getJson('/api/v1/after-sales/cases', [
            'Authorization' => 'Bearer servio_test_token',
            'Accept' => 'application/json',
        ]);

        $response->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $myCase->id)
            ->assertJsonPath('data.0.customer_id', 'cust-as-bearer-01');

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

        $response = $this->getJson('/api/v1/after-sales/cases', [
            'Authorization' => 'Bearer inactive_servio_token',
            'Accept' => 'application/json',
        ]);

        $response->assertStatus(401)
            ->assertJsonPath('error.code', 'AFTER_SALES_UNAUTHENTICATED');
    }

    public function test_gateway_key_with_actor_headers_remains_compatible(): void
    {
        $myCase = $this->createCaseFor('cust-as-web-01', '003');

        Http::fake();

        $response = $this->getJson('/api/v1/after-sales/cases', $this->customerHeaders('cust-as-web-01'));

        $response->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $myCase->id);

        Http::assertNothingSent();
    }
}
