<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Infrastructure\Identity\IdentityServiceClient;
use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class AuthenticateChatActor
{
    public function __construct(
        protected IdentityServiceClient $identityClient
    ) {}

    public function handle(Request $request, Closure $next, string $mode = 'required'): Response
    {
        $actor = null;

        $userId = $request->header('X-Actor-User-Id') ?: $request->header('X-User-Id');
        $role = $request->header('X-Actor-Role') ?: $request->header('X-User-Role');
        $expectedGatewayKey = config('services.gateway.key') ?: config('after_sales.gateway_key');
        $providedGatewayKey = $request->header('X-Gateway-Key');

        // 1. Trusted gateway / BFF actor header path (strictly requires valid X-Gateway-Key)
        if ($userId !== null || $role !== null) {
            if (app()->environment('production') && !empty($providedGatewayKey) && str_starts_with((string) $providedGatewayKey, 'test_')) {
                return ApiResponse::error(
                    'CHAT_UNTRUSTED_GATEWAY_CONTEXT',
                    'Kunci gateway pengujian dilarang di lingkungan produksi.',
                    403
                );
            }

            $isGatewayTrusted = !empty($expectedGatewayKey)
                && !empty($providedGatewayKey)
                && hash_equals((string) $expectedGatewayKey, (string) $providedGatewayKey);

            if (!$isGatewayTrusted) {
                return ApiResponse::error(
                    'CHAT_UNTRUSTED_GATEWAY_CONTEXT',
                    'Konteks aktor ditolak. Header gateway tidak valid atau tidak disediakan.',
                    403
                );
            }

            if ($userId !== null && $userId !== '') {
                $actor = [
                    'id' => (string) $userId,
                    'role' => strtoupper((string) ($role ?: 'CUSTOMER')),
                    'name' => $request->header('X-Actor-Name') ?: 'User',
                    'avatar' => $request->header('X-Actor-Avatar') ?: null,
                    'organization_id' => $request->header('X-Actor-Org-Id') ?: $request->header('X-Org-Id') ?: null,
                ];
            }
        }

        // 2. Mobile / web session fallback: Inspect Bearer token or servio_session/servio_token cookie via Identity Service
        if (!$actor) {
            $token = $request->bearerToken() ?: $request->cookie('servio_session') ?: $request->cookie('servio_token');
            if ($token) {
                $sessionData = $this->identityClient->introspectSession($token);
                if ($sessionData && !empty($sessionData['user_id'])) {
                    $actor = [
                        'id' => (string) $sessionData['user_id'],
                        'role' => strtoupper((string) ($sessionData['role_code'] ?? 'CUSTOMER')),
                        'name' => $sessionData['name'] ?? 'Pengguna SERVIO',
                        'avatar' => $sessionData['avatar'] ?? null,
                        'organization_id' => $sessionData['organization_id'] ?? null,
                    ];
                }
            }
        }

        if ($mode === 'required' && !$actor) {
            return ApiResponse::error(
                'CHAT_UNAUTHENTICATED',
                'Autentikasi diperlukan untuk mengakses layanan obrolan.',
                401
            );
        }

        $request->attributes->set('actor', $actor);

        return $next($request);
    }
}
