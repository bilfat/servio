<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\NotificationRecord;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class NotificationApiTest extends TestCase
{
    public function test_health_endpoints_return_ok(): void
    {
        $this->getJson('/api/health')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.service', 'notification-service')
            ->assertJsonPath('data.port', 8010);

        $this->getJson('/api/v1/notifications/health')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.service', 'notification-service')
            ->assertJsonPath('data.port', 8010);
    }

    public function test_unauthenticated_request_is_rejected_with_401(): void
    {
        $this->getJson('/api/v1/notifications')
            ->assertStatus(401)
            ->assertJsonPath('success', false)
            ->assertJsonPath('error.code', 'NOTIFICATION_UNAUTHENTICATED');
    }

    public function test_mismatched_gateway_key_is_rejected_with_403(): void
    {
        $this->getJson('/api/v1/notifications', $this->gatewayHeaders('cust-1', 'CUSTOMER', 'wrong-key'))
            ->assertStatus(403)
            ->assertJsonPath('error.code', 'NOTIFICATION_UNTRUSTED_GATEWAY_CONTEXT');
    }

    public function test_unknown_role_is_rejected_with_403(): void
    {
        $this->getJson('/api/v1/notifications', $this->gatewayHeaders('cust-1', 'ALIEN_ROLE'))
            ->assertStatus(403)
            ->assertJsonPath('error.code', 'NOTIFICATION_FORBIDDEN_ROLE');
    }

    public function test_bearer_token_introspection_authenticates_customer_and_worker_technician(): void
    {
        Http::fake([
            'http://127.0.0.1:8001/internal/v1/auth/sessions/introspect' => Http::sequence()
                ->push([
                    'success' => true,
                    'data' => [
                        'active' => true,
                        'user_id' => 'worker-101',
                        'role_code' => 'WORKER_TECHNICIAN',
                        'organization_id' => 'org-prov-1',
                        'name' => 'Teknisi Budi',
                    ],
                ], 200)
                ->push([
                    'success' => true,
                    'data' => [
                        'active' => false,
                    ],
                ], 200),
        ]);

        NotificationRecord::create([
            'recipient_user_id' => 'worker-101',
            'recipient_role' => 'WORKER_TECHNICIAN',
            'category' => 'ORDER',
            'event_type' => 'order_jasa.worker.assigned.v1',
            'title' => 'Tugas Baru Ditetapkan',
            'summary' => 'Anda ditugaskan untuk perbaikan AC.',
            'target_route' => '/worker/jobs/job-1',
        ]);

        $this->withToken('valid-worker-token')
            ->getJson('/api/v1/notifications')
            ->assertOk()
            ->assertJsonPath('data.unread_count', 1)
            ->assertJsonPath('data.items.0.recipient_user_id', 'worker-101');

        $this->withToken('expired-token')
            ->getJson('/api/v1/notifications')
            ->assertStatus(401)
            ->assertJsonPath('error.code', 'NOTIFICATION_UNAUTHENTICATED');
    }

    public function test_unencrypted_servio_session_cookie_authenticates_actor(): void
    {
        Http::fake([
            'http://127.0.0.1:8001/internal/v1/auth/sessions/introspect' => Http::response([
                'success' => true,
                'data' => [
                    'active' => true,
                    'user_id' => 'cust-cookie-1',
                    'role_code' => 'CUSTOMER',
                    'name' => 'Pelanggan Cookie',
                ],
            ], 200),
        ]);

        NotificationRecord::create([
            'recipient_user_id' => 'cust-cookie-1',
            'category' => 'SYSTEM',
            'event_type' => 'system.welcome',
            'title' => 'Selamat Datang',
            'summary' => 'Akun Anda aktif.',
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie('servio_session', 'cookie-session-token')
            ->getJson('/api/v1/notifications')
            ->assertOk()
            ->assertJsonPath('data.unread_count', 1)
            ->assertJsonPath('data.items.0.recipient_user_id', 'cust-cookie-1');
    }

    public function test_index_filters_by_category_unread_only_and_clamps_per_page(): void
    {
        NotificationRecord::create([
            'recipient_user_id' => 'cust-1',
            'category' => 'ORDER',
            'event_type' => 'order.paid',
            'title' => 'Pesanan Dibayar',
            'summary' => 'Pembayaran diterima.',
            'is_read' => false,
        ]);
        NotificationRecord::create([
            'recipient_user_id' => 'cust-1',
            'category' => 'PAYMENT',
            'event_type' => 'payment.verified',
            'title' => 'SPay Terverifikasi',
            'summary' => 'Topup berhasil.',
            'is_read' => true,
            'read_at' => now(),
        ]);
        NotificationRecord::create([
            'recipient_user_id' => 'cust-2',
            'category' => 'ORDER',
            'event_type' => 'order.paid',
            'title' => 'Milik User Lain',
            'summary' => 'Tidak boleh terlihat.',
            'is_read' => false,
        ]);

        $this->getJson('/api/v1/notifications?category=ORDER&unread_only=true&per_page=100', $this->gatewayHeaders('cust-1'))
            ->assertOk()
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.unread_count', 1)
            ->assertJsonPath('data.meta.total', 1);

        $this->getJson('/api/v1/notifications?per_page=1', $this->gatewayHeaders('cust-1'))
            ->assertOk()
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.meta.total', 2)
            ->assertJsonPath('data.meta.last_page', 2);
    }

    public function test_unread_count_returns_category_breakdown(): void
    {
        NotificationRecord::create([
            'recipient_user_id' => 'cust-1',
            'category' => 'ORDER',
            'event_type' => 'order.created',
            'title' => 'Order 1',
            'summary' => 'Summary 1',
        ]);
        NotificationRecord::create([
            'recipient_user_id' => 'cust-1',
            'category' => 'WARRANTY',
            'event_type' => 'warranty.created',
            'title' => 'Warranty 1',
            'summary' => 'Summary 2',
        ]);
        NotificationRecord::create([
            'recipient_user_id' => 'cust-1',
            'category' => 'CHAT',
            'event_type' => 'chat.message',
            'title' => 'Chat Read',
            'summary' => 'Summary 3',
            'is_read' => true,
            'read_at' => now(),
        ]);

        $this->getJson('/api/v1/notifications/unread-count', $this->gatewayHeaders('cust-1'))
            ->assertOk()
            ->assertJsonPath('data.unread_count', 2)
            ->assertJsonPath('data.by_category', [
                'ORDER' => 1,
                'PAYMENT' => 0,
                'WARRANTY' => 1,
                'CHAT' => 0,
                'SYSTEM' => 0,
            ]);
    }

    public function test_mark_as_read_enforces_anti_idor_and_updates_unread_count(): void
    {
        $notif = NotificationRecord::create([
            'recipient_user_id' => 'cust-owner',
            'category' => 'PAYMENT',
            'event_type' => 'finance.refund.done',
            'title' => 'Refund Selesai',
            'summary' => 'Dana masuk ke SPay.',
        ]);

        // Another user cannot mark it as read
        $this->postJson("/api/v1/notifications/{$notif->id}/read", [], $this->gatewayHeaders('cust-attacker'))
            ->assertStatus(403)
            ->assertJsonPath('error.code', 'NOTIFICATION_FORBIDDEN');

        // Missing ID returns 404
        $this->postJson('/api/v1/notifications/00000000-0000-0000-0000-000000000000/read', [], $this->gatewayHeaders('cust-owner'))
            ->assertStatus(404)
            ->assertJsonPath('error.code', 'NOTIFICATION_NOT_FOUND');

        // Owner marks via PATCH
        $this->patchJson("/api/v1/notifications/{$notif->id}/read", [], $this->gatewayHeaders('cust-owner'))
            ->assertOk()
            ->assertJsonPath('data.item.is_read', true)
            ->assertJsonPath('data.unread_count', 0);

        $this->assertTrue($notif->fresh()->is_read);
        $this->assertNotNull($notif->fresh()->read_at);
    }

    public function test_mark_all_read_supports_optional_category_and_isolates_actor(): void
    {
        NotificationRecord::create([
            'recipient_user_id' => 'cust-1',
            'category' => 'ORDER',
            'event_type' => 'order.a',
            'title' => 'Order A',
            'summary' => 'Summary A',
        ]);
        NotificationRecord::create([
            'recipient_user_id' => 'cust-1',
            'category' => 'CHAT',
            'event_type' => 'chat.a',
            'title' => 'Chat A',
            'summary' => 'Summary Chat',
        ]);
        NotificationRecord::create([
            'recipient_user_id' => 'cust-other',
            'category' => 'ORDER',
            'event_type' => 'order.b',
            'title' => 'Order B',
            'summary' => 'Summary B',
        ]);

        $this->postJson('/api/v1/notifications/read-all', ['category' => 'ORDER'], $this->gatewayHeaders('cust-1'))
            ->assertOk()
            ->assertJsonPath('data.updated_count', 1)
            ->assertJsonPath('data.unread_count', 1);

        $this->postJson('/api/v1/notifications/read-all', [], $this->gatewayHeaders('cust-1'))
            ->assertOk()
            ->assertJsonPath('data.updated_count', 1)
            ->assertJsonPath('data.unread_count', 0);

        $this->assertSame(
            1,
            NotificationRecord::where('recipient_user_id', 'cust-other')->where('is_read', false)->count()
        );
    }
}
