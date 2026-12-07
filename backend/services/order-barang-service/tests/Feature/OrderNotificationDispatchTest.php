<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\Cancellation\CancellationService;
use App\Domain\Order\OrderTransitionService;
use App\Models\CancellationRequest;
use App\Models\CheckoutGroup;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderReplacement;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\TestCase;

class OrderNotificationDispatchTest extends TestCase
{
    use RefreshDatabase;

    private function createOrder(string $status = Order::STATUS_PAYMENT_PENDING, string $customerId = 'CUST-NOTIF-01'): Order
    {
        $group = CheckoutGroup::create([
            'id' => (string) Str::ulid(),
            'customer_id' => $customerId,
            'address_id' => 'ADDR-01',
            'recipient_snapshot' => ['recipient_name' => 'Budi'],
            'address_snapshot' => ['city' => 'Jakarta'],
            'selected_items_hash' => 'hash-' . Str::random(8),
            'idempotency_key' => (string) Str::uuid(),
            'orchestration_status' => 'PAID_CONFIRMED',
            'payment_status_projection' => 'PAID',
            'customer_total_idr' => 100000,
        ]);

        $order = Order::create([
            'id' => (string) Str::ulid(),
            'order_number' => 'ORD-' . Str::upper(Str::random(8)),
            'checkout_group_id' => $group->id,
            'customer_id' => $customerId,
            'merchant_org_id' => 'ORG-MERCH-01',
            'merchant_display_snapshot' => ['name' => 'Toko Test'],
            'address_id' => 'ADDR-01',
            'recipient_snapshot' => ['recipient_name' => 'Budi'],
            'address_snapshot' => ['city' => 'Jakarta'],
            'origin_snapshot' => ['city' => 'Jakarta'],
            'shipping_snapshot' => ['shipping_fee_idr' => 10000],
            'product_subtotal_idr' => 90000,
            'shipping_customer_idr' => 10000,
            'customer_total_idr' => 100000,
            'payment_status_projection' => 'PAID',
            'status' => $status,
            'version' => 1,
        ]);

        OrderItem::create([
            'id' => (string) Str::ulid(),
            'order_id' => $order->id,
            'product_id' => 'PROD-01',
            'variant_id' => 'VAR-01',
            'product_snapshot' => ['name' => 'Kipas Angin'],
            'variant_snapshot' => ['name' => 'Standard'],
            'quantity' => 1,
            'unit_price_idr' => 90000,
            'line_subtotal_idr' => 90000,
        ]);

        return $order;
    }

    public function test_order_transitions_dispatch_expected_notifications(): void
    {
        Http::fake([
            '*/internal/v1/notifications' => Http::response(['success' => true], 201),
            '*/internal/v1/finance/*' => Http::response(['success' => true], 200),
            '*/internal/v1/after-sales/*' => Http::response(['success' => true], 200),
        ]);

        /** @var OrderTransitionService $transitionService */
        $transitionService = app(OrderTransitionService::class);
        $order = $this->createOrder(Order::STATUS_PAYMENT_PENDING, 'CUST-NOTIF-01');

        $expectedSteps = [
            [Order::STATUS_CONFIRMED, 'Pesanan Barang Dikonfirmasi', "/orders/products/{$order->id}", null],
            [Order::STATUS_PROCESSING, 'Pesanan Sedang Diproses', "/orders/products/{$order->id}", null],
            [Order::STATUS_PACKED, 'Pesanan Sudah Dikemas', "/orders/products/{$order->id}", null],
            [Order::STATUS_DELIVERING, 'Paket Sedang Dikirim', "/tracking/shipment/{$order->id}", 'Dikirim'],
            [Order::STATUS_DELIVERED, 'Paket Telah Tiba', "/orders/products/{$order->id}", 'Konfirmasi'],
            [Order::STATUS_COMPLETED, 'Pesanan Barang Selesai', "/reviews/{$order->id}", null],
        ];

        foreach ($expectedSteps as [$toStatus, $expectedTitle, $expectedRoute, $expectedBadge]) {
            $order = $transitionService->transition(
                order: $order,
                newStatus: $toStatus,
                action: "TEST_{$toStatus}",
                actorId: 'ACTOR-01',
                actorRole: 'MERCHANT'
            );

            Http::assertSent(function ($request) use ($order, $toStatus, $expectedTitle, $expectedRoute, $expectedBadge) {
                if (!str_ends_with($request->url(), '/internal/v1/notifications')) {
                    return false;
                }
                $data = $request->data();

                return ($data['dedup_key'] ?? null) === "05a:{$order->id}:{$toStatus}"
                    && ($data['recipient_user_id'] ?? null) === 'CUST-NOTIF-01'
                    && ($data['recipient_role'] ?? null) === 'CUSTOMER'
                    && ($data['category'] ?? null) === 'ORDER'
                    && ($data['title'] ?? null) === $expectedTitle
                    && ($data['target_route'] ?? null) === $expectedRoute
                    && ($data['badge_label'] ?? null) === $expectedBadge
                    && $request->hasHeader('X-Internal-Service-Key', 'servio_local_internal_service_key_2026')
                    && $request->hasHeader('X-Source-Service', 'order-barang-service');
            });
        }

        // Also test STATUS_CANCELLED on a fresh order
        $cancelOrder = $this->createOrder(Order::STATUS_CONFIRMED, 'CUST-NOTIF-02');
        $transitionService->transition(
            order: $cancelOrder,
            newStatus: Order::STATUS_CANCELLED,
            action: 'TEST_CANCEL',
            actorId: 'CUST-NOTIF-02',
            actorRole: 'CUSTOMER',
            reasonCode: 'CHANGED_MIND'
        );

        Http::assertSent(function ($request) use ($cancelOrder) {
            if (!str_ends_with($request->url(), '/internal/v1/notifications')) {
                return false;
            }
            $data = $request->data();

            return ($data['dedup_key'] ?? null) === "05a:{$cancelOrder->id}:CANCELLED"
                && ($data['recipient_user_id'] ?? null) === 'CUST-NOTIF-02'
                && ($data['title'] ?? null) === 'Pesanan Barang Dibatalkan'
                && ($data['target_route'] ?? null) === "/orders/products/{$cancelOrder->id}";
        });
    }

    public function test_notification_service_failure_never_breaks_order_transition(): void
    {
        Http::fake([
            '*/internal/v1/notifications' => function () {
                throw new ConnectionException('Connection refused :8010');
            },
        ]);

        /** @var OrderTransitionService $transitionService */
        $transitionService = app(OrderTransitionService::class);
        $order = $this->createOrder(Order::STATUS_PAYMENT_PENDING, 'CUST-NOTIF-03');

        $updated = $transitionService->transition(
            order: $order,
            newStatus: Order::STATUS_CONFIRMED,
            action: 'PAYMENT_CONFIRMED',
            actorId: 'FINANCE_06',
            actorRole: 'SYSTEM'
        );

        $this->assertSame(Order::STATUS_CONFIRMED, $updated->status);
        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'status' => Order::STATUS_CONFIRMED,
        ]);

        // Also verify HTTP 500 does not break transition
        Http::fake([
            '*/internal/v1/notifications' => Http::response(['message' => 'Internal Server Error'], 500),
        ]);

        $updated2 = $transitionService->transition(
            order: $updated,
            newStatus: Order::STATUS_PROCESSING,
            action: 'MERCHANT_PROCESS',
            actorId: 'MERCH-01',
            actorRole: 'MERCHANT'
        );

        $this->assertSame(Order::STATUS_PROCESSING, $updated2->status);
    }

    public function test_cancellation_decision_dispatches_notification(): void
    {
        Http::fake([
            '*/internal/v1/notifications' => Http::response(['success' => true], 201),
            '*/internal/v1/finance/*' => Http::response(['success' => true], 200),
        ]);

        /** @var CancellationService $cancellationService */
        $cancellationService = app(CancellationService::class);

        $orderApproved = $this->createOrder(Order::STATUS_PROCESSING, 'CUST-NOTIF-04');
        $reqApproved = CancellationRequest::create([
            'id' => (string) Str::ulid(),
            'order_id' => $orderApproved->id,
            'requested_by_id' => 'CUST-NOTIF-04',
            'reason_code' => 'CHANGED_MIND',
            'status' => CancellationRequest::STATUS_PENDING,
            'requested_at' => now(),
            'version' => 1,
        ]);
        $orderApproved->update(['active_cancellation_request_id' => $reqApproved->id]);

        $cancellationService->decideCancellationRequest(
            merchantOrgId: 'ORG-MERCH-01',
            actorId: 'MERCH-01',
            requestId: $reqApproved->id,
            decision: 'APPROVED',
            reasonCode: 'MERCHANT_AGREED',
            note: 'Oke'
        );

        Http::assertSent(function ($request) use ($orderApproved, $reqApproved) {
            if (!str_ends_with($request->url(), '/internal/v1/notifications')) {
                return false;
            }
            $data = $request->data();

            return ($data['dedup_key'] ?? null) === "05a:cancel:{$reqApproved->id}:APPROVED"
                && ($data['recipient_user_id'] ?? null) === 'CUST-NOTIF-04'
                && ($data['category'] ?? null) === 'ORDER'
                && ($data['target_route'] ?? null) === "/orders/products/{$orderApproved->id}";
        });

        $orderRejected = $this->createOrder(Order::STATUS_PROCESSING, 'CUST-NOTIF-05');
        $reqRejected = CancellationRequest::create([
            'id' => (string) Str::ulid(),
            'order_id' => $orderRejected->id,
            'requested_by_id' => 'CUST-NOTIF-05',
            'reason_code' => 'CHANGED_MIND',
            'status' => CancellationRequest::STATUS_PENDING,
            'requested_at' => now(),
            'version' => 1,
        ]);
        $orderRejected->update(['active_cancellation_request_id' => $reqRejected->id]);

        $cancellationService->decideCancellationRequest(
            merchantOrgId: 'ORG-MERCH-01',
            actorId: 'MERCH-01',
            requestId: $reqRejected->id,
            decision: 'REJECTED',
            reasonCode: 'ALREADY_PACKED',
            note: 'Sedang dikemas'
        );

        Http::assertSent(function ($request) use ($orderRejected, $reqRejected) {
            if (!str_ends_with($request->url(), '/internal/v1/notifications')) {
                return false;
            }
            $data = $request->data();

            return ($data['dedup_key'] ?? null) === "05a:cancel:{$reqRejected->id}:REJECTED"
                && ($data['recipient_user_id'] ?? null) === 'CUST-NOTIF-05'
                && ($data['category'] ?? null) === 'ORDER'
                && ($data['target_route'] ?? null) === "/orders/products/{$orderRejected->id}";
        });
    }

    public function test_deliver_replacement_dispatches_warranty_notification(): void
    {
        Http::fake([
            '*/internal/v1/notifications' => Http::response(['success' => true], 201),
        ]);

        $order = $this->createOrder(Order::STATUS_COMPLETED, 'CUST-NOTIF-06');
        $replacement = OrderReplacement::create([
            'case_id' => 'CASE-REP-01',
            'source_order_id' => $order->id,
            'merchant_org_id' => 'ORG-MERCH-01',
            'customer_id' => 'CUST-NOTIF-06',
            'items_json' => [['product_id' => 'PROD-01', 'quantity' => 1]],
            'status' => 'PREPARING',
            'waybill_number' => 'REP-12345',
            'courier_name' => 'SERVIO Express',
        ]);

        $response = $this->postJson(
            "/internal/v1/order-barang/replacements/{$replacement->id}/deliver",
            ['proof_of_delivery' => 'pod_image_01.jpg'],
            $this->internalHeaders()
        );

        $response->assertStatus(200);

        Http::assertSent(function ($request) use ($replacement) {
            if (!str_ends_with($request->url(), '/internal/v1/notifications')) {
                return false;
            }
            $data = $request->data();

            return ($data['dedup_key'] ?? null) === "05a:replacement:{$replacement->id}:DELIVERED"
                && ($data['recipient_user_id'] ?? null) === 'CUST-NOTIF-06'
                && ($data['category'] ?? null) === 'WARRANTY'
                && ($data['target_route'] ?? null) === '/warranties';
        });
    }
}
