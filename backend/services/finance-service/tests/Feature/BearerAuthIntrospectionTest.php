<?php

declare(strict_types=1);

namespace Tests\Feature;

use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class BearerAuthIntrospectionTest extends TestCase
{
    public function test_bearer_token_authenticates_customer_spay_account_via_identity_introspection(): void
    {
        Http::fake([
            '*/internal/v1/auth/sessions/introspect' => Http::response([
                'success' => true,
                'code' => 'IDENTITY_SESSION_ACTIVE',
                'data' => [
                    'active' => true,
                    'user_id' => 'CUST_FINANCE_BEARER_01',
                    'role_code' => 'CUSTOMER',
                    'role_assignment_id' => 'ra-fin-01',
                    'organization_id' => null,
                    'authz_version' => 1,
                ],
            ], 200),
        ]);

        $response = $this->getJson('/api/v1/finance/spay/me', [
            'Authorization' => 'Bearer finance_test_token_123',
            'Accept' => 'application/json',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('data.owner_id', 'CUST_FINANCE_BEARER_01')
            ->assertJsonPath('data.source_label', 'REFUND_ONLY');

        Http::assertSent(function ($request) {
            return str_contains($request->url(), '/internal/v1/auth/sessions/introspect')
                && $request->hasHeader('X-Internal-Service-Key')
                && ($request['session_reference'] ?? null) === 'finance_test_token_123';
        });
    }

    public function test_servio_token_cookie_authenticates_customer_spay_via_identity_introspection(): void
    {
        Http::fake([
            '*/internal/v1/auth/sessions/introspect' => Http::response([
                'success' => true,
                'code' => 'IDENTITY_SESSION_ACTIVE',
                'data' => [
                    'active' => true,
                    'user_id' => 'CUST_FINANCE_COOKIE_01',
                    'role_code' => 'CUSTOMER',
                    'organization_id' => null,
                    'authz_version' => 1,
                ],
            ], 200),
        ]);

        $response = $this->call(
            'GET',
            '/api/v1/finance/spay/me',
            [],
            ['servio_token' => 'cookie_tok_fin_1'],
            [],
            ['HTTP_ACCEPT' => 'application/json']
        );

        $response->assertStatus(200)
            ->assertJsonPath('data.owner_id', 'CUST_FINANCE_COOKIE_01');
    }

    public function test_inactive_bearer_token_is_rejected_with_401(): void
    {
        Http::fake([
            '*/internal/v1/auth/sessions/introspect' => Http::response([
                'success' => true,
                'data' => ['active' => false],
            ], 200),
        ]);

        $response = $this->getJson('/api/v1/finance/spay/me', [
            'Authorization' => 'Bearer expired_fin_token',
            'Accept' => 'application/json',
        ]);

        $response->assertStatus(401)
            ->assertJsonPath('error.code', 'FINANCE_UNAUTHENTICATED');
    }

    public function test_inactive_organization_on_bearer_token_propagates_to_actor(): void
    {
        Http::fake([
            '*/internal/v1/auth/sessions/introspect' => Http::response([
                'success' => true,
                'data' => [
                    'active' => true,
                    'user_id' => 'MERCH_FIN_01',
                    'role_code' => 'MERCHANT',
                    'organization_id' => 'ORG-MERCH-FIN-01',
                    'organization_is_active' => false,
                    'membership_is_active' => false,
                    'authz_version' => 1,
                ],
            ], 200),
        ]);

        $response = $this->postJson('/api/v1/finance/withdrawals/quote', [
            'owner_type' => 'MERCHANT_ORGANIZATION',
            'owner_id' => 'ORG-MERCH-FIN-01',
            'amount_idr' => 50000,
            'bank_destination_id' => '01M98CJ0000000000000000001',
        ], [
            'Authorization' => 'Bearer merch_token',
            'Accept' => 'application/json',
        ]);

        $response->assertStatus(403)
            ->assertJsonPath('error.code', 'INACTIVE_ORGANIZATION');
    }

    public function test_gateway_headers_without_key_are_rejected_with_403(): void
    {
        $response = $this->getJson('/api/v1/finance/spay/me', [
            'X-Actor-User-Id' => 'SPOOF_USER',
            'X-Actor-Role' => 'CUSTOMER',
            'Accept' => 'application/json',
        ]);

        $response->assertStatus(403)
            ->assertJsonPath('error.code', 'FINANCE_UNTRUSTED_GATEWAY_CONTEXT');
    }
}
