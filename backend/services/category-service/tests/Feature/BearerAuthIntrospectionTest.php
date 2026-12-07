<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Infrastructure\Identity\IdentityServiceClient;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class BearerAuthIntrospectionTest extends TestCase
{
    public function test_bearer_token_authenticates_actor_via_identity_introspection(): void
    {
        IdentityServiceClient::resetFake();
        $this->flushHeaders();

        Http::fake([
            '*/internal/v1/auth/sessions/introspect' => Http::response([
                'success' => true,
                'code' => 'IDENTITY_SESSION_ACTIVE',
                'data' => [
                    'active' => true,
                    'user_id' => 'cust-cat-bearer-01',
                    'name' => 'Budi Kategori',
                    'avatar' => null,
                    'role_code' => 'MERCHANT',
                    'role_assignment_id' => 'ra-cat-01',
                    'organization_id' => 'org-cat-01',
                    'authz_version' => 1,
                ],
            ], 200),
            '*/internal/v1/authorization/evaluate' => Http::response([
                'success' => true,
                'data' => [
                    'allow' => true,
                    'reason_code' => 'AUTHORIZED',
                    'authz_version' => 1,
                ],
            ], 200),
        ]);

        // R01 requires category.auth:required and category.perm:category.request.read_scoped
        $response = $this->withHeaders([
            'Authorization' => 'Bearer servio_test_token',
            'Accept' => 'application/json',
        ])->getJson('/api/v1/category-requests');

        $response->assertStatus(200);

        Http::assertSent(function ($request) {
            return str_contains($request->url(), '/internal/v1/auth/sessions/introspect')
                && $request->hasHeader('X-Internal-Service-Key')
                && ($request['session_reference'] ?? null) === 'servio_test_token';
        });
    }

    public function test_inactive_bearer_token_returns_401(): void
    {
        IdentityServiceClient::resetFake();
        $this->flushHeaders();

        Http::fake([
            '*/internal/v1/auth/sessions/introspect' => Http::response([
                'success' => true,
                'code' => 'IDENTITY_SESSION_INACTIVE',
                'data' => [
                    'active' => false,
                ],
            ], 200),
        ]);

        $response = $this->withHeaders([
            'Authorization' => 'Bearer inactive_token',
            'Accept' => 'application/json',
        ])->getJson('/api/v1/category-requests');

        $response->assertStatus(401)
            ->assertJson([
                'success' => false,
                'code' => 'CATEGORY_UNAUTHENTICATED',
            ]);
    }

    public function test_gateway_key_with_actor_headers_remains_compatible(): void
    {
        IdentityServiceClient::resetFake();

        Http::fake([
            '*/internal/v1/authorization/evaluate' => Http::response([
                'success' => true,
                'data' => [
                    'allow' => true,
                    'reason_code' => 'AUTHORIZED',
                    'authz_version' => 1,
                ],
            ], 200),
        ]);

        $response = $this->withHeaders([
            'X-Gateway-Key' => env('CATEGORY_GATEWAY_KEY', 'servio_local_gateway_key_2026'),
            'X-Actor-User-Id' => 'merch-cat-web-01',
            'X-Actor-Role' => 'MERCHANT',
            'X-Actor-Org-Id' => 'org-cat-01',
            'Accept' => 'application/json',
        ])->getJson('/api/v1/category-requests');

        $response->assertStatus(200);

        Http::assertNotSent(function ($request) {
            return str_contains($request->url(), '/internal/v1/auth/sessions/introspect');
        });
    }
}
