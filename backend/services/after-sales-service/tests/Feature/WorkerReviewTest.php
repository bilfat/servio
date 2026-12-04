<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\AfterSales\Contracts\OrderEligibilityDto;
use App\Domain\AfterSales\Contracts\OrderEligibilityVerifierInterface;
use App\Domain\AfterSales\Integrations\InMemoryOrderEligibilityVerifier;
use Tests\TestCase;

class WorkerReviewTest extends TestCase
{
    public function test_customer_can_rate_worker_on_completed_service_order_and_provider_receives_summary(): void
    {
        /** @var InMemoryOrderEligibilityVerifier $verifier */
        $verifier = $this->app->make(OrderEligibilityVerifierInterface::class);

        $orderId = 'ord-srv-worker-001';
        $customerId = 'cust-worker-review-01';
        $providerOrgId = 'org-provider-worker-01';
        $serviceId = 'srv-ac-cuci-01';
        $workerId = 'worker-user-001';

        $verifier->setOrder($orderId, new OrderEligibilityDto(
            isValid: true,
            orderId: $orderId,
            subOrderId: null,
            customerId: $customerId,
            ownerOrgId: $providerOrgId,
            ownerOrgType: 'PROVIDER',
            orderStatus: 'COMPLETED',
            isEligibleForAfterSales: true,
            items: [[
                'item_id' => $serviceId,
                'source_ref' => $serviceId,
                'name' => 'Cuci AC Split 1 PK',
                'price' => 125000.0,
                'quantity' => 1,
                'claimed_quantity' => 0,
                'remaining_quantity' => 1,
                'catalog_snapshot' => ['service_id' => $serviceId, 'service_offering_id' => $serviceId],
            ]],
            orderedAt: now()->subDays(2)->toIso8601String(),
            customerDisplayName: 'Rama Pratama',
            workerId: $workerId,
            workerName: 'Budi Santoso'
        ));

        $submitResponse = $this->withHeaders(array_merge(
            $this->actorHeaders($customerId, 'CUSTOMER'),
            ['Idempotency-Key' => 'idem-worker-review-001']
        ))->postJson('/api/v1/after-sales/reviews', [
            'source_kind' => 'SERVICE',
            'source_order_id' => $orderId,
            'ratings' => [
                [
                    'target_type' => 'SERVICE',
                    'target_id' => $serviceId,
                    'rating' => 5,
                    'text' => 'AC kembali dingin maksimal.',
                ],
                [
                    'target_type' => 'PROVIDER',
                    'target_id' => $providerOrgId,
                    'rating' => 5,
                    'text' => 'Pelayanan bengkel sangat rapi.',
                ],
                [
                    'target_type' => 'WORKER',
                    'target_id' => $workerId,
                    'rating' => 2,
                    'text' => 'Datang sedikit terlambat dari jadwal.',
                ],
            ],
        ]);

        $submitResponse->assertStatus(201);

        $inboxResponse = $this->withHeaders(
            $this->actorHeaders('owner-worker-01', 'SERVICE_PROVIDER', $providerOrgId, 'PROVIDER')
        )->getJson('/api/v1/after-sales/business/reviews?target_type=WORKER');

        $inboxResponse->assertStatus(200)
            ->assertJsonPath('meta.summary.worker_total_ratings', 1)
            ->assertJsonPath('meta.summary.worker_average_rating', 2)
            ->assertJsonPath('meta.summary.worker_ratings.0.worker_id', $workerId)
            ->assertJsonPath('meta.summary.worker_ratings.0.worker_name', 'Budi Santoso')
            ->assertJsonPath('meta.summary.worker_ratings.0.average_rating', 2);
    }

    public function test_customer_cannot_rate_wrong_worker_for_service_order(): void
    {
        /** @var InMemoryOrderEligibilityVerifier $verifier */
        $verifier = $this->app->make(OrderEligibilityVerifierInterface::class);

        $orderId = 'ord-srv-worker-002';
        $customerId = 'cust-worker-review-02';
        $providerOrgId = 'org-provider-worker-01';
        $serviceId = 'srv-ac-cuci-02';

        $verifier->setOrder($orderId, new OrderEligibilityDto(
            isValid: true,
            orderId: $orderId,
            subOrderId: null,
            customerId: $customerId,
            ownerOrgId: $providerOrgId,
            ownerOrgType: 'PROVIDER',
            orderStatus: 'COMPLETED',
            isEligibleForAfterSales: true,
            items: [[
                'item_id' => $serviceId,
                'source_ref' => $serviceId,
                'name' => 'Perbaikan Kulkas',
                'price' => 150000.0,
                'quantity' => 1,
                'claimed_quantity' => 0,
                'remaining_quantity' => 1,
                'catalog_snapshot' => ['service_id' => $serviceId, 'service_offering_id' => $serviceId],
            ]],
            orderedAt: now()->subDay()->toIso8601String(),
            customerDisplayName: 'Sinta Wijaya',
            workerId: 'worker-asli-999',
            workerName: 'Andi Teknisi'
        ));

        $submitResponse = $this->withHeaders(array_merge(
            $this->actorHeaders($customerId, 'CUSTOMER'),
            ['Idempotency-Key' => 'idem-worker-review-002']
        ))->postJson('/api/v1/after-sales/reviews', [
            'source_kind' => 'SERVICE',
            'source_order_id' => $orderId,
            'ratings' => [
                ['target_type' => 'SERVICE', 'target_id' => $serviceId, 'rating' => 5],
                ['target_type' => 'PROVIDER', 'target_id' => $providerOrgId, 'rating' => 5],
                ['target_type' => 'WORKER', 'target_id' => 'worker-palsu-000', 'rating' => 1],
            ],
        ]);

        $submitResponse->assertStatus(422);
    }
}
