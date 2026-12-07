<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Validates internal S2S callers via X-Internal-Service-Key, X-Service-Token, or Bearer token.
 */
class RequireInternalServiceKey
{
    public function handle(Request $request, Closure $next): Response
    {
        $validKeys = array_values(array_filter(array_unique([
            (string) config('notification.internal_service_key', ''),
            (string) config('services.internal.service_key', ''),
        ]), static fn (string $k): bool => $k !== ''));

        $providedKey = (string) (
            $request->header('X-Internal-Service-Key')
            ?: $request->header('X-Service-Token')
            ?: $request->bearerToken()
            ?: ''
        );

        $isValid = false;
        if ($providedKey !== '') {
            foreach ($validKeys as $expectedKey) {
                if (hash_equals($expectedKey, $providedKey)) {
                    $isValid = true;
                    break;
                }
            }
        }

        if (!$isValid) {
            return ApiResponse::error(
                'NOTIFICATION_UNAUTHORIZED_SERVICE',
                'Kunci layanan internal tidak valid atau tidak disediakan.',
                401
            );
        }

        return $next($request);
    }
}
