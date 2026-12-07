<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Http\Request;

/**
 * Helper to build and retrieve the normalized actor attribute array from a request.
 */
class AuthenticatedActor
{
    public static function build(
        string $id,
        string $role,
        ?string $organizationId = null,
        ?string $name = null
    ): array {
        return [
            'id' => $id,
            'role' => strtoupper(trim($role)) ?: 'CUSTOMER',
            'organization_id' => $organizationId,
            'name' => $name,
        ];
    }

    public static function fromRequest(Request $request): ?array
    {
        $actor = $request->attributes->get('actor');

        return is_array($actor) && !empty($actor['id']) ? $actor : null;
    }
}
