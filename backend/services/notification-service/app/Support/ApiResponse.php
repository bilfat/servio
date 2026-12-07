<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Str;

/**
 * Standardized JSON envelope helper matching SERVIO microservices conventions.
 */
class ApiResponse
{
    public static function success(
        mixed $data = null,
        mixed $statusOrMessage = 200,
        mixed $metaOrStatus = [],
        string $code = 'NOTIFICATION_OK'
    ): JsonResponse {
        $httpStatus = 200;
        $meta = [];

        if (is_int($statusOrMessage)) {
            $httpStatus = $statusOrMessage;
        } elseif (is_string($statusOrMessage) && $statusOrMessage !== '') {
            $meta['message'] = $statusOrMessage;
        }

        if (is_int($metaOrStatus)) {
            $httpStatus = $metaOrStatus;
        } elseif (is_array($metaOrStatus)) {
            $meta = array_merge($meta, $metaOrStatus);
        }

        $requestId = request()->header('X-Request-Id', (string) Str::uuid());

        return response()->json([
            'success' => true,
            'code' => $code,
            'data' => $data,
            'meta' => array_merge([
                'request_id' => $requestId,
                'version' => 'v1',
            ], $meta),
        ], $httpStatus);
    }

    public static function error(
        string $code,
        string $message,
        mixed $status = 400,
        mixed $details = null,
        array $fields = [],
        ?int $retryAfterSeconds = null
    ): JsonResponse {
        $httpStatus = is_numeric($status) ? (int) $status : 400;
        if ($httpStatus < 100 || $httpStatus > 599) {
            $httpStatus = 400;
        }

        $requestId = request()->header('X-Request-Id', (string) Str::uuid());

        $headers = [];
        if ($retryAfterSeconds !== null) {
            $headers['Retry-After'] = (string) $retryAfterSeconds;
        }

        return response()->json([
            'success' => false,
            'error' => [
                'code' => $code,
                'message' => $message,
                'details' => $details,
                'fields' => !empty($fields) ? $fields : null,
            ],
            'meta' => [
                'request_id' => $requestId,
                'version' => 'v1',
            ],
        ], $httpStatus, $headers);
    }
}
