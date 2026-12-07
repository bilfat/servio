<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Infrastructure\Identity\IdentityServiceClient;
use App\Support\ApiResponse;
use App\Support\AuthenticatedActor;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Authenticates incoming notification API requests via trusted gateway headers
 * or Identity Service (:8001) session introspection.
 */
class AuthenticateNotificationActor
{
    private const ALLOWED_ROLES = [
        'CUSTOMER',
        'WORKER_TECHNICIAN',
        'WORKER',
        'TECHNICIAN',
        'MERCHANT',
        'PROVIDER',
        'SERVICE_PROVIDER',
        'ADMIN_OPERATIONS',
        'SUPER_ADMIN',
        'ADMIN',
        'FINANCE',
        'FINANCE_OPS',
        'FINANCE_PAYMENT_OPS',
        'FINANCE_CONTROLLER',
        'FINANCE_MANAGER',
        'CUSTOMER_SUPPORT',
        'SUPPORT',
        'CEO_PRODUCT_OWNER',
    ];

    public function __construct(
        protected IdentityServiceClient $identityClient
    ) {}

    public function handle(Request $request, Closure $next, string $mode = 'required'): Response
    {
        $actor = null;

        $userId = $request->header('X-Actor-User-Id') ?: $request->header('X-User-Id');
        $role = $request->header('X-Actor-Role') ?: $request->header('X-User-Role');
        $orgId = $request->header('X-Actor-Org-Id') ?: $request->header('X-Org-Id');

        $expectedGatewayKey = (string) (config('notification.gateway_key') ?: config('services.gateway.key') ?: '');
        $providedGatewayKey = (string) ($request->header('X-Gateway-Key') ?: '');

        // 1. Trusted gateway / BFF actor headers
        if ($userId !== null || $role !== null) {
            if (app()->environment('production') && $providedGatewayKey !== '' && str_starts_with($providedGatewayKey, 'test_')) {
                return ApiResponse::error(
                    'NOTIFICATION_UNTRUSTED_GATEWAY_CONTEXT',
                    'Kunci gateway pengujian dilarang di lingkungan produksi.',
                    403
                );
            }

            $isGatewayTrusted = $expectedGatewayKey !== ''
                && $providedGatewayKey !== ''
                && hash_equals($expectedGatewayKey, $providedGatewayKey);

            if (!$isGatewayTrusted) {
                return ApiResponse::error(
                    'NOTIFICATION_UNTRUSTED_GATEWAY_CONTEXT',
                    'Konteks aktor ditolak. Header gateway tidak valid atau tidak disediakan.',
                    403
                );
            }

            if ($userId !== null && trim((string) $userId) !== '') {
                $roleUpper = strtoupper(trim((string) ($role ?: 'CUSTOMER')));
                if (!in_array($roleUpper, self::ALLOWED_ROLES, true)) {
                    return ApiResponse::error(
                        'NOTIFICATION_FORBIDDEN_ROLE',
                        'Role aktor tidak dikenali dalam layanan notifikasi.',
                        403
                    );
                }

                $actor = AuthenticatedActor::build(
                    id: trim((string) $userId),
                    role: $roleUpper,
                    organizationId: $orgId ? (string) $orgId : null,
                    name: $request->header('X-Actor-Name') ?: null,
                );
            }
        }

        // 2. Mobile / web fallback via Bearer token or session cookies -> :8001 introspection
        if (!$actor) {
            $token = $request->bearerToken()
                ?: $request->cookie('servio_session')
                ?: $request->cookie('servio_token');

            if ($token) {
                $sessionData = $this->identityClient->introspectSession((string) $token);
                if ($sessionData && !empty($sessionData['user_id'])) {
                    $roleUpper = strtoupper(trim((string) ($sessionData['role_code'] ?? $sessionData['role'] ?? 'CUSTOMER')));
                    if (!in_array($roleUpper, self::ALLOWED_ROLES, true)) {
                        return ApiResponse::error(
                            'NOTIFICATION_FORBIDDEN_ROLE',
                            'Role aktor tidak dikenali dalam layanan notifikasi.',
                            403
                        );
                    }

                    $actor = AuthenticatedActor::build(
                        id: (string) $sessionData['user_id'],
                        role: $roleUpper,
                        organizationId: !empty($sessionData['organization_id']) ? (string) $sessionData['organization_id'] : null,
                        name: $sessionData['name'] ?? null,
                    );
                }
            }
        }

        if ($mode === 'required' && !$actor) {
            return ApiResponse::error(
                'NOTIFICATION_UNAUTHENTICATED',
                'Autentikasi diperlukan untuk mengakses layanan notifikasi.',
                401
            );
        }

        $request->attributes->set('actor', $actor);

        return $next($request);
    }
}
