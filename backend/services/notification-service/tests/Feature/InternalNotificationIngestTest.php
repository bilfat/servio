<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\NotificationRecord;
use Tests\TestCase;

class InternalNotificationIngestTest extends TestCase
{
    public function test_internal_endpoints_require_valid_service_key(): void
    {
        $this->getJson('/internal/v1/notifications/ping')
            ->assertStatus(401)
            ->assertJsonPath('error.code', 'NOTIFICATION_UNAUTHORIZED_SERVICE');

        $this->postJson('/internal/v1/notifications', [], $this->internalHeaders('wrong-key'))
            ->assertStatus(401)
            ->assertJsonPath('error.code', 'NOTIFICATION_UNAUTHORIZED_SERVICE');

        $this->getJson('/internal/v1/notifications/ping', $this->internalHeaders())
            ->assertOk()
            ->assertJsonPath('data.service', 'notification-service')
            ->assertJsonPath('data.status', 'ok');

        $this->getJson('/internal/v1/notifications/ping', [
            'X-Service-Token' => $this->internalServiceKey,
            'Accept' => 'application/json',
        ])->assertOk();

        $this->withToken($this->internalServiceKey)
            ->getJson('/internal/v1/notifications/ping')
            ->assertOk();
    }

    public function test_ingest_single_notification_and_deduplicate_idempotently(): void
    {
        $payload = [
            'recipient_user_id' => 'cust-10',
            'recipient_role' => 'CUSTOMER',
            'category' => 'ORDER',
            'event_type' => 'order_barang.order.shipped.v1',
            'source_service' => 'order-barang-service',
            'dedup_key' => 'order_barang:shipped:ord-10',
            'title' => 'Pesanan Dikirim',
            'summary' => 'Pesanan Anda sedang dalam perjalanan.',
            'target_route' => '/orders/products/ord-10',
            'badge_label' => 'Dikirim',
            'metadata' => ['order_id' => 'ord-10'],
        ];

        $this->postJson('/internal/v1/notifications', $payload, $this->internalHeaders())
            ->assertStatus(201)
            ->assertJsonPath('data.deduplicated', false)
            ->assertJsonPath('data.created_count', 1)
            ->assertJsonPath('data.item.category', 'ORDER')
            ->assertJsonPath('data.item.target_route', '/orders/products/ord-10');

        // Retry with same dedup_key returns 200 without duplicate row
        $this->postJson('/internal/v1/notifications', $payload, $this->internalHeaders())
            ->assertStatus(200)
            ->assertJsonPath('data.deduplicated', true)
            ->assertJsonPath('data.created_count', 0)
            ->assertJsonPath('data.deduplicated_count', 1);

        $this->assertSame(1, NotificationRecord::where('dedup_key', 'order_barang:shipped:ord-10')->count());
    }

    public function test_ingest_batch_items_and_reject_invalid_category(): void
    {
        $this->postJson('/internal/v1/notifications', [
            'recipient_user_id' => 'cust-10',
            'category' => 'INVALID_CAT',
            'event_type' => 'x',
            'title' => 'Bad',
            'summary' => 'Bad',
        ], $this->internalHeaders())
            ->assertStatus(422)
            ->assertJsonPath('error.code', 'NOTIFICATION_VALIDATION_FAILED');

        $batch = [
            'items' => [
                [
                    'recipient_user_id' => 'cust-10',
                    'category' => 'PAYMENT',
                    'event_type' => 'finance.payment.verified.v1',
                    'dedup_key' => 'fin:pay:1',
                    'title' => 'Pembayaran Terverifikasi',
                    'summary' => 'Pembayaran Anda berhasil diverifikasi.',
                ],
                [
                    'recipient_user_id' => 'worker-10',
                    'recipient_role' => 'WORKER_TECHNICIAN',
                    'category' => 'CHAT',
                    'event_type' => 'chat.message.created.v1',
                    'dedup_key' => 'chat:msg:1',
                    'title' => 'Pesan Baru',
                    'summary' => 'Pelanggan mengirim pesan baru.',
                    'target_route' => '/chat/conv-1',
                ],
            ],
        ];

        $this->postJson('/internal/v1/notifications', $batch, $this->internalHeaders())
            ->assertStatus(201)
            ->assertJsonPath('data.created_count', 2)
            ->assertJsonPath('data.deduplicated_count', 0)
            ->assertJsonCount(2, 'data.items');
    }

    public function test_ingest_outbox_event_maps_warranty_notification_and_skips_missing_customer_gracefully(): void
    {
        $event = [
            'event_id' => 'evt-after-sales-001',
            'event_type' => 'after_sales.case.created.v1',
            'aggregate_type' => 'AFTER_SALES_CASE',
            'aggregate_id' => 'case-uuid-1',
            'payload' => [
                'case_id' => 'case-uuid-1',
                'case_number' => 'ASC-2026-0001',
                'customer_id' => 'cust-77',
            ],
        ];

        $this->postJson('/internal/v1/notifications/events', $event, $this->internalHeaders())
            ->assertStatus(201)
            ->assertJsonPath('data.skipped', false)
            ->assertJsonPath('data.deduplicated', false)
            ->assertJsonPath('data.item.category', 'WARRANTY')
            ->assertJsonPath('data.item.dedup_key', 'outbox:evt-after-sales-001')
            ->assertJsonPath('data.item.target_route', '/warranties/case-uuid-1');

        // Retry same outbox event
        $this->postJson('/internal/v1/notifications/events', $event, $this->internalHeaders())
            ->assertStatus(200)
            ->assertJsonPath('data.deduplicated', true);

        // Missing customer_id skips gracefully
        $this->postJson('/internal/v1/notifications/events', [
            'event_id' => 'evt-no-cust',
            'event_type' => 'after_sales.review.moderated.v1',
            'aggregate_type' => 'REVIEW_ENTRY',
            'aggregate_id' => 'rev-1',
            'payload' => [
                'review_entry_id' => 'rev-1',
                'action' => 'HIDE',
            ],
        ], $this->internalHeaders())
            ->assertStatus(200)
            ->assertJsonPath('data.skipped', true);

        // Additional outbox event types map cleanly
        $this->postJson('/internal/v1/notifications/events', [
            'event_id' => 'evt-after-sales-002',
            'event_type' => 'after_sales.case.completed.v1',
            'aggregate_type' => 'AFTER_SALES_CASE',
            'aggregate_id' => 'case-uuid-2',
            'payload' => [
                'case_id' => 'case-uuid-2',
                'case_number' => 'ASC-2026-0002',
                'customer_id' => 'cust-78',
            ],
        ], $this->internalHeaders())
            ->assertStatus(201)
            ->assertJsonPath('data.item.badge_label', 'Selesai')
            ->assertJsonPath('data.item.target_route', '/warranties/case-uuid-2');
    }
}
