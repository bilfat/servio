<?php

declare(strict_types=1);

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class BearerAuthIntrospectionTest extends TestCase
{
    use RefreshDatabase;

    public function test_bearer_token_authenticates_customer_via_identity_introspection(): void
    {
        Http::fake([
            '*/internal/v1/auth/sessions/introspect' => Http::response([
                'success' => true,
                'code' => 'IDENTITY_SESSION_ACTIVE',
                'data' => [
                    'active' => true,
                    'user_id' => 'cust-chat-bearer-01',
                    'name' => 'Budi Chat',
                    'avatar' => 'https://example.com/avatar.jpg',
                    'role_code' => 'CUSTOMER',
                    'role_assignment_id' => 'ra-chat-01',
                    'organization_id' => null,
                    'authz_version' => 1,
                ],
            ], 200),
        ]);

        $initiateResponse = $this->postJson('/api/v1/chat/conversations/initiate', [
            'target_user_id' => 'merchant-user-01',
            'target_entity_type' => 'merchant',
            'target_entity_id' => 'org-merchant-01',
            'target_display_name' => 'Toko Sejahtera',
        ], [
            'Authorization' => 'Bearer servio_test_token',
            'Accept' => 'application/json',
        ]);

        $initiateResponse->assertStatus(201);
        $participants = $initiateResponse->json('data.conversation.participants') ?? [];
        $userIds = collect($participants)->pluck('user_id')->all();
        $this->assertContains('cust-chat-bearer-01', $userIds);
        $this->assertNotContains('user-guest-001', $userIds);

        $heartbeatResponse = $this->postJson('/api/v1/chat/presence/heartbeat', [
            'is_online' => true,
        ], [
            'Authorization' => 'Bearer servio_test_token',
            'Accept' => 'application/json',
        ]);

        $heartbeatResponse->assertStatus(200)
            ->assertJsonPath('data.user_id', 'cust-chat-bearer-01');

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

        $response = $this->getJson('/api/v1/chat/conversations', [
            'Authorization' => 'Bearer inactive_servio_token',
            'Accept' => 'application/json',
        ]);

        $response->assertStatus(401);
    }

    public function test_gateway_key_and_actor_headers_remain_compatible(): void
    {
        Http::fake();

        $withGatewayResponse = $this->getJson('/api/v1/chat/conversations', [
            'X-Gateway-Key' => config('services.gateway.key', 'servio_local_gateway_key_2026'),
            'X-Actor-User-Id' => 'cust-chat-web-01',
            'X-Actor-Role' => 'CUSTOMER',
            'X-Actor-Name' => 'Web User',
            'Accept' => 'application/json',
        ]);

        $withGatewayResponse->assertStatus(200);

        Http::assertNothingSent();
    }

    public function test_unkeyed_actor_headers_are_rejected_with_403(): void
    {
        Http::fake();

        $unkeyedResponse = $this->getJson('/api/v1/chat/conversations', [
            'X-Actor-User-Id' => 'spoofed-user-01',
            'X-Actor-Role' => 'ADMIN_OPERATIONS',
            'Accept' => 'application/json',
        ]);

        $unkeyedResponse->assertStatus(403)
            ->assertJsonPath('code', 'CHAT_UNTRUSTED_GATEWAY_CONTEXT');

        $mismatchedKeyResponse = $this->getJson('/api/v1/chat/conversations', [
            'X-Gateway-Key' => 'wrong_gateway_key',
            'X-Actor-User-Id' => 'spoofed-user-02',
            'X-Actor-Role' => 'CUSTOMER',
            'Accept' => 'application/json',
        ]);

        $mismatchedKeyResponse->assertStatus(403)
            ->assertJsonPath('code', 'CHAT_UNTRUSTED_GATEWAY_CONTEXT');

        Http::assertNothingSent();
    }

    public function test_upload_media_requires_auth_and_accepts_gateway_actor_or_bearer(): void
    {
        Storage::fake('public');

        $pngBytes = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=');

        $unauthResponse = $this->post('/api/v1/chat/upload-media', [
            'file' => UploadedFile::fake()->createWithContent('photo.png', $pngBytes),
        ], [
            'Accept' => 'application/json',
        ]);
        $unauthResponse->assertStatus(401)
            ->assertJsonPath('code', 'CHAT_UNAUTHENTICATED');

        $gatewayResponse = $this->post('/api/v1/chat/upload-media', [
            'file' => UploadedFile::fake()->createWithContent('photo_web.png', $pngBytes),
        ], [
            'X-Gateway-Key' => config('services.gateway.key', 'servio_local_gateway_key_2026'),
            'X-Actor-User-Id' => 'cust-chat-web-01',
            'X-Actor-Role' => 'CUSTOMER',
            'Accept' => 'application/json',
        ]);
        $gatewayResponse->assertStatus(201)
            ->assertJsonPath('success', true);

        Http::fake([
            '*/internal/v1/auth/sessions/introspect' => Http::response([
                'success' => true,
                'code' => 'IDENTITY_SESSION_ACTIVE',
                'data' => [
                    'active' => true,
                    'user_id' => 'cust-chat-bearer-01',
                    'name' => 'Budi Chat',
                    'role_code' => 'CUSTOMER',
                    'role_assignment_id' => 'ra-chat-01',
                    'organization_id' => null,
                    'authz_version' => 1,
                ],
            ], 200),
        ]);

        $bearerResponse = $this->post('/api/v1/chat/upload-media', [
            'file' => UploadedFile::fake()->createWithContent('photo_mobile.png', $pngBytes),
        ], [
            'Authorization' => 'Bearer servio_test_token',
            'Accept' => 'application/json',
        ]);
        $bearerResponse->assertStatus(201)
            ->assertJsonPath('success', true);
    }

    public function test_servio_session_cookie_authenticates_via_identity_introspection(): void
    {
        Http::fake([
            '*/internal/v1/auth/sessions/introspect' => Http::response([
                'success' => true,
                'code' => 'IDENTITY_SESSION_ACTIVE',
                'data' => [
                    'active' => true,
                    'user_id' => 'cust-chat-cookie-01',
                    'name' => 'Cookie Chat User',
                    'role_code' => 'CUSTOMER',
                    'role_assignment_id' => 'ra-cookie-01',
                    'organization_id' => null,
                    'authz_version' => 1,
                ],
            ], 200),
        ]);

        $response = $this->withCredentials()
            ->withUnencryptedCookie('servio_session', 'servio_cookie_token')
            ->getJson('/api/v1/chat/conversations', [
                'Accept' => 'application/json',
            ]);

        $response->assertStatus(200);

        Http::assertSent(function ($request) {
            return str_contains($request->url(), '/internal/v1/auth/sessions/introspect')
                && $request->hasHeader('X-Internal-Service-Key')
                && ($request['session_reference'] ?? null) === 'servio_cookie_token';
        });
    }
}
