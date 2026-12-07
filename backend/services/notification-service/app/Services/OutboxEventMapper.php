<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\NotificationRecord;

/**
 * Maps durable outbox events (e.g., from after-sales-service) into structured notifications.
 */
class OutboxEventMapper
{
    /**
     * Converts an outbox event envelope into a normalized notification payload,
     * or returns null when no recipient user ID is present.
     */
    public function map(
        string $eventId,
        string $eventType,
        ?string $aggregateType,
        ?string $aggregateId,
        array $payload
    ): ?array {
        $customerId = $payload['customer_id'] ?? null;
        if (!is_string($customerId) && !is_numeric($customerId)) {
            return null;
        }

        $recipientUserId = trim((string) $customerId);
        if ($recipientUserId === '') {
            return null;
        }

        $caseId = (string) ($payload['case_id'] ?? $aggregateId ?? '');
        $caseRef = (string) ($payload['case_number'] ?? ($caseId !== '' ? $caseId : 'purnajual'));
        $targetRoute = $caseId !== '' ? "/warranties/{$caseId}" : '/warranties';

        [$title, $summary, $badgeLabel, $resolvedRoute] = match ($eventType) {
            'after_sales.case.created.v1' => [
                'Klaim Purnajual Dibuat',
                "Pengajuan klaim {$caseRef} telah diterima dan menunggu tanggapan penjual.",
                'Klaim Baru',
                $targetRoute,
            ],
            'after_sales.case.solution_agreed.v1' => [
                'Solusi Klaim Disetujui',
                'Solusi '.($payload['agreed_solution'] ?? 'penanganan')." telah disepakati untuk klaim {$caseRef}.",
                'Disetujui',
                $targetRoute,
            ],
            'after_sales.case.rejected.v1' => [
                'Klaim Purnajual Ditolak',
                !empty($payload['reject_reason'])
                    ? "Klaim {$caseRef} ditolak: {$payload['reject_reason']}."
                    : "Pengajuan klaim {$caseRef} ditolak.",
                'Ditolak',
                $targetRoute,
            ],
            'after_sales.case.alternative_proposed.v1' => [
                'Alternatif Solusi Diajukan',
                "Penjual mengajukan solusi alternatif untuk klaim {$caseRef}.",
                'Opsi Baru',
                $targetRoute,
            ],
            'after_sales.case.alternative_declined.v1' => [
                'Alternatif Solusi Ditolak',
                "Solusi alternatif untuk klaim {$caseRef} telah ditolak.",
                'Ditolak',
                $targetRoute,
            ],
            'after_sales.resolution.started.v1' => [
                'Resolusi Klaim Diproses',
                "Resolusi klaim {$caseRef} sedang dijalankan.",
                'Diproses',
                $targetRoute,
            ],
            'after_sales.case.completed.v1' => [
                'Klaim Purnajual Selesai',
                "Penanganan klaim {$caseRef} telah selesai.",
                'Selesai',
                $targetRoute,
            ],
            'after_sales.case.overdue.v1' => [
                'Batas Waktu Tanggapan Terlewati',
                "Klaim {$caseRef} melewati batas waktu tanggapan 72 jam.",
                'Terlambat',
                $targetRoute,
            ],
            'after_sales.case.reported_to_support.v1' => [
                'Klaim Diteruskan ke Dukungan',
                "Klaim {$caseRef} telah dilaporkan ke tim dukungan SERVIO.",
                'Eskalasi',
                $targetRoute,
            ],
            'after_sales.review.created.v1' => [
                'Ulasan Terkirim',
                'Terima kasih, ulasan Anda telah berhasil disimpan.',
                'Ulasan',
                '/orders',
            ],
            default => [
                'Pembaruan Layanan Purnajual',
                "Ada pembaruan terbaru pada kasus purnajual {$caseRef}.",
                'Purnajual',
                $targetRoute,
            ],
        };

        $dedupKey = substr("outbox:{$eventId}", 0, 160);

        return [
            'recipient_user_id' => $recipientUserId,
            'recipient_role' => 'CUSTOMER',
            'category' => NotificationRecord::CATEGORY_WARRANTY,
            'event_type' => $eventType,
            'source_service' => 'after-sales-service',
            'dedup_key' => $dedupKey,
            'title' => $title,
            'summary' => $summary,
            'target_route' => $resolvedRoute,
            'badge_label' => $badgeLabel,
            'metadata' => [
                'event_id' => $eventId,
                'aggregate_type' => $aggregateType,
                'aggregate_id' => $aggregateId,
                'payload' => $payload,
            ],
        ];
    }
}
