<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Conversation;
use App\Models\ConversationParticipant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\TestCase;

class ChatNotificationDispatchTest extends TestCase
{
    use RefreshDatabase;

    private function gatewayHeaders(string $userId, string $role = 'CUSTOMER', string $name = 'Budi Pelanggan'): array
    {
        return [
            'X-Gateway-Key' => config('services.gateway.key', 'servio_local_gateway_key_2026'),
            'X-Actor-User-Id' => $userId,
            'X-Actor-Role' => $role,
            'X-Actor-Name' => $name,
            'Accept' => 'application/json',
        ];
    }

    private function createConversation(string $senderId, string $senderType, string $senderName, string $recipientId, string $recipientType, string $recipientName): Conversation
    {
        $conversation = Conversation::create([
            'id' => (string) Str::uuid(),
            'type' => 'direct',
        ]);

        ConversationParticipant::create([
            'id' => (string) Str::uuid(),
            'conversation_id' => $conversation->id,
            'user_id' => $senderId,
            'entity_type' => $senderType,
            'entity_id' => $senderId,
            'display_name' => $senderName,
            'unread_count' => 0,
        ]);

        ConversationParticipant::create([
            'id' => (string) Str::uuid(),
            'conversation_id' => $conversation->id,
            'user_id' => $recipientId,
            'entity_type' => $recipientType,
            'entity_id' => $recipientId,
            'display_name' => $recipientName,
            'unread_count' => 0,
        ]);

        return $conversation;
    }

    public function test_sending_message_dispatches_chat_notification_to_other_participants(): void
    {
        Http::fake([
            '*/internal/v1/notifications' => Http::response([
                'success' => true,
                'data' => ['created_count' => 1],
            ], 201),
        ]);

        $conversation = $this->createConversation(
            'cust-chat-01',
            'customer',
            'Budi Pelanggan',
            'worker-tech-01',
            'worker',
            'Teknisi Andi'
        );

        $longBody = str_repeat('Halo teknisi, apakah unit AC sudah dicek? ', 4);

        $response = $this->postJson(
            "/api/v1/chat/conversations/{$conversation->id}/messages",
            [
                'type' => 'text',
                'body' => $longBody,
            ],
            $this->gatewayHeaders('cust-chat-01', 'CUSTOMER', 'Budi Pelanggan')
        );

        $response->assertStatus(201);
        $messageId = $response->json('data.message.id');

        Http::assertSent(function ($request) use ($conversation, $messageId) {
            $payload = $request->data();

            return str_ends_with($request->url(), '/internal/v1/notifications')
                && $request->hasHeader('X-Internal-Service-Key', 'servio_local_internal_service_key_2026')
                && $request->hasHeader('X-Source-Service', 'chat-service')
                && ($payload['recipient_user_id'] ?? null) === 'worker-tech-01'
                && ($payload['recipient_role'] ?? null) === 'WORKER_TECHNICIAN'
                && ($payload['category'] ?? null) === 'CHAT'
                && ($payload['title'] ?? null) === 'Pesan Baru dari Budi Pelanggan'
                && ($payload['target_route'] ?? null) === "/chat/{$conversation->id}"
                && ($payload['dedup_key'] ?? null) === "chat:{$messageId}:worker-tech-01"
                && is_string($payload['summary'] ?? null)
                && mb_strlen($payload['summary']) <= 120;
        });
    }

    public function test_sending_attachment_message_uses_attachment_summary(): void
    {
        Http::fake([
            '*/internal/v1/notifications' => Http::response(['success' => true], 201),
        ]);

        $conversation = $this->createConversation(
            'worker-tech-02',
            'worker',
            'Teknisi Sari',
            'cust-chat-02',
            'customer',
            'Rina Customer'
        );

        $response = $this->postJson(
            "/api/v1/chat/conversations/{$conversation->id}/messages",
            [
                'type' => 'image',
                'media_url' => 'https://cdn.example.com/photo.jpg',
            ],
            $this->gatewayHeaders('worker-tech-02', 'WORKER_TECHNICIAN', 'Teknisi Sari')
        );

        $response->assertStatus(201);

        Http::assertSent(function ($request) use ($conversation) {
            $payload = $request->data();

            return str_ends_with($request->url(), '/internal/v1/notifications')
                && ($payload['recipient_user_id'] ?? null) === 'cust-chat-02'
                && ($payload['recipient_role'] ?? null) === 'CUSTOMER'
                && ($payload['summary'] ?? null) === 'Mengirim lampiran foto/file'
                && ($payload['target_route'] ?? null) === "/chat/{$conversation->id}";
        });
    }

    public function test_notification_service_failure_does_not_fail_message_store(): void
    {
        Http::fake([
            '*/internal/v1/notifications' => function () {
                throw new ConnectionException('Connection refused to :8010');
            },
        ]);

        $conversation = $this->createConversation(
            'cust-chat-03',
            'customer',
            'Doni',
            'merch-user-03',
            'merchant',
            'Toko Jaya'
        );

        $response = $this->postJson(
            "/api/v1/chat/conversations/{$conversation->id}/messages",
            [
                'type' => 'text',
                'body' => 'Halo kak, barang ready?',
            ],
            $this->gatewayHeaders('cust-chat-03', 'CUSTOMER', 'Doni')
        );

        $response->assertStatus(201);
        $this->assertDatabaseHas('messages', [
            'conversation_id' => $conversation->id,
            'sender_id' => 'cust-chat-03',
            'body' => 'Halo kak, barang ready?',
        ]);
    }
}
