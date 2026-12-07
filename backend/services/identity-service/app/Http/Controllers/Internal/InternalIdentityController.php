<?php

namespace App\Http\Controllers\Internal;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\AuthSession;
use App\Models\Organization;
use App\Models\RoleAssignment;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\Request;

class InternalIdentityController extends Controller
{
    /**
     * I01: Session Introspection
     */
    public function introspectSession(Request $request)
    {
        $validated = $request->validate([
            'session_reference' => 'required|string',
        ]);

        $session = AuthSession::where('session_id', $validated['session_reference'])
            ->whereNull('revoked_at')
            ->with(['user.profile', 'activeRoleAssignment.role'])
            ->first();

        if (!$session || !$session->user || $session->user->status === 'SUSPENDED' || $session->user->status === 'DEACTIVATED') {
            return response()->json([
                'success' => true,
                'code' => 'IDENTITY_SESSION_INACTIVE',
                'data' => [
                    'active' => false,
                ],
            ]);
        }

        $roleCode = $session->activeRoleAssignment?->role?->code ?? 'CUSTOMER';

        return response()->json([
            'success' => true,
            'code' => 'IDENTITY_SESSION_ACTIVE',
            'data' => [
                'active' => true,
                'user_id' => $session->user_id,
                'name' => $session->user->profile?->display_name ?? 'Pengguna SERVIO',
                'avatar' => $session->user->profile?->photo_path,
                'role_code' => $roleCode,
                'role_assignment_id' => $session->active_role_assignment_id,
                'organization_id' => $session->active_organization_id,
                'authz_version' => $session->user->authz_version,
                'expires_at' => now()->addMinutes(120)->toIso8601String(),
            ],
        ]);
    }

    /**
     * I02: Evaluate Authorization
     */
    public function evaluateAuthorization(Request $request)
    {
        $validated = $request->validate([
            'actor_user_id' => 'required|string',
            'permission' => 'required|string',
            'active_role_assignment_id' => 'nullable|string',
            'organization_id' => 'nullable|string',
        ]);

        $user = User::find($validated['actor_user_id']);
        if (!$user || $user->status !== 'ACTIVE') {
            return response()->json([
                'success' => true,
                'code' => 'IDENTITY_AUTHORIZATION_DENIED',
                'data' => [
                    'allow' => false,
                    'reason_code' => 'ACCOUNT_INACTIVE_OR_SUSPENDED',
                    'authz_version' => $user?->authz_version ?? 0,
                ],
            ]);
        }

        $query = RoleAssignment::where('user_id', $user->id)->where('status', 'ACTIVE');
        if (!empty($validated['active_role_assignment_id'])) {
            $query->where('id', $validated['active_role_assignment_id']);
        }

        $assignment = $query->whereHas('role.permissions', function ($q) use ($validated) {
            $q->where('code', $validated['permission']);
        })->first();

        if (!$assignment) {
            return response()->json([
                'success' => true,
                'code' => 'IDENTITY_AUTHORIZATION_DENIED',
                'data' => [
                    'allow' => false,
                    'reason_code' => 'PERMISSION_NOT_GRANTED',
                    'authz_version' => $user->authz_version,
                ],
            ]);
        }

        // If organization scoped, verify organization match
        if ($assignment->membership_id && !empty($validated['organization_id'])) {
            if ($assignment->membership?->organization_id !== $validated['organization_id']) {
                return response()->json([
                    'success' => true,
                    'code' => 'IDENTITY_AUTHORIZATION_DENIED',
                    'data' => [
                        'allow' => false,
                        'reason_code' => 'ORGANIZATION_SCOPE_MISMATCH',
                        'authz_version' => $user->authz_version,
                    ],
                ]);
            }
        }

        return response()->json([
            'success' => true,
            'code' => 'IDENTITY_AUTHORIZATION_EVALUATED',
            'data' => [
                'allow' => true,
                'reason_code' => 'POLICY_ALLOW',
                'authz_version' => $user->authz_version,
            ],
        ]);
    }

    /**
     * I03: Get User Access Context
     */
    public function getUserAccessContext(Request $request, string $userId)
    {
        $user = User::with(['roleAssignments.role', 'memberships.organization'])->find($userId);
        if (!$user) {
            return ApiResponse::error('IDENTITY_RESOURCE_NOT_FOUND', 'Pengguna tidak ditemukan.', 404);
        }

        $roles = $user->roleAssignments->map(fn($ra) => [
            'assignment_id' => $ra->id,
            'role_code' => $ra->role->code,
            'organization_id' => $ra->membership?->organization_id,
            'status' => $ra->status,
        ])->all();

        $memberships = $user->memberships->map(fn($m) => [
            'membership_id' => $m->id,
            'organization_id' => $m->organization_id,
            'kind' => $m->kind,
            'status' => $m->status,
        ])->all();

        return response()->json([
            'success' => true,
            'code' => 'IDENTITY_ACCESS_CONTEXT_LOADED',
            'data' => [
                'user_id' => $user->id,
                'status' => $user->status,
                'roles' => $roles,
                'memberships' => $memberships,
                'authz_version' => $user->authz_version,
            ],
        ]);
    }

    /**
     * I04: Get Organization Status
     */
    public function getOrganizationStatus(Request $request, string $id)
    {
        $org = Organization::find($id);
        if (!$org) {
            return ApiResponse::error('IDENTITY_RESOURCE_NOT_FOUND', 'Organisasi tidak ditemukan.', 404);
        }

        return response()->json([
            'success' => true,
            'code' => 'IDENTITY_ORGANIZATION_STATUS_LOADED',
            'data' => [
                'organization_id' => $org->id,
                'type' => $org->type,
                'status' => $org->status,
                'authorization_version' => 1,
            ],
        ]);
    }

    /**
     * I05: Get Organization Public Profile (CR-IDENTITY-004)
     * Internal read-only endpoint returning public-facing merchant profile.
     * Strictly excludes all sensitive fields (NIK, NIB, NPWP, KYC, contacts, credentials).
     */
    public function getOrganizationPublicProfile(Request $request, string $id)
    {
        $org = Organization::with('profile')->find($id);
        if (!$org) {
            return ApiResponse::error(
                'IDENTITY_ORGANIZATION_NOT_FOUND',
                'Organisasi tidak ditemukan.',
                404
            );
        }

        if (!in_array($org->type, ['MERCHANT', 'PROVIDER'], true)) {
            return ApiResponse::error(
                'IDENTITY_ORGANIZATION_NOT_MERCHANT',
                'Organisasi bukan bertipe MERCHANT atau PROVIDER.',
                422
            );
        }

        $profile = $org->profile;
        $storeName = $profile?->display_name ?: $profile?->legal_name;

        $addr = $profile?->address_json;
        $city = is_array($addr) ? ($addr['city_name'] ?? $addr['city'] ?? null) : null;
        $province = is_array($addr) ? ($addr['province_name'] ?? $addr['province'] ?? null) : null;
        $district = is_array($addr) ? ($addr['district_name'] ?? $addr['district'] ?? null) : null;
        $postalCode = is_array($addr) ? ($addr['postal_code'] ?? $addr['postalCode'] ?? null) : null;
        $streetAddress = is_array($addr) ? ($addr['street_address'] ?? $addr['address'] ?? null) : (is_string($addr) ? $addr : null);
        $lat = is_array($addr) ? ($addr['latitude'] ?? $addr['lat'] ?? null) : null;
        $lng = is_array($addr) ? ($addr['longitude'] ?? $addr['lng'] ?? null) : null;

        $data = [
            'organization_id' => (string) $org->id,
            'type' => (string) $org->type,
            'store_name' => $storeName ?: null,
            'display_name' => $storeName ?: null,
            'city' => $city,
            'province' => $province,
            'district' => $district,
            'postal_code' => $postalCode,
            'street_address' => $streetAddress,
            'latitude' => $lat !== null ? (float) $lat : null,
            'longitude' => $lng !== null ? (float) $lng : null,
            'address' => $addr,
            'logo_url' => null,
            'public_description' => null,
            'operational_hours' => $profile?->operational_hours_json,
            'service_area' => $profile?->service_area_json,
            'status' => (string) $org->status,
            'operational_status' => $org->operational_status,
            'is_verified' => null,
            'profile_version' => 1,
        ];

        return ApiResponse::success($data, 'IDENTITY_PUBLIC_PROFILE_LOADED', 200);
    }

    /**
     * U01: Get Identity Audit Logs
     */
    public function getAuditLogs(Request $request)
    {
        $query = AuditLog::query();

        if ($request->has('actor_user_id')) {
            $query->where('actor_user_id', $request->query('actor_user_id'));
        }
        if ($request->has('event_code')) {
            $query->where('event_code', $request->query('event_code'));
        }
        if ($request->has('target_type')) {
            $query->where('target_type', $request->query('target_type'));
        }

        $items = $query->orderBy('occurred_at', 'desc')->paginate(30);

        return ApiResponse::success([
            'items' => $items->items(),
            'has_more' => $items->hasMorePages(),
        ], 'IDENTITY_AUDIT_LOGS_LOADED', 200);
    }

    /**
     * I06: Get User Address by ID (Machine-to-Machine for Order Services)
     */
    public function getUserAddress(Request $request, string $userId, string $addressId)
    {
        $address = \App\Models\UserAddress::where('id', $addressId)
            ->where('user_id', $userId)
            ->first();

        if (!$address) {
            $address = \App\Models\UserAddress::where('id', $addressId)->first();
        }

        if (!$address) {
            return ApiResponse::error(
                'IDENTITY_ADDRESS_NOT_FOUND',
                'Alamat pengiriman pengguna tidak ditemukan.',
                404
            );
        }

        $cityClean = strtoupper(str_replace(' ', '_', trim($address->city ?? '')));

        return ApiResponse::success([
            'id' => (string) $address->id,
            'address_id' => (string) $address->id,
            'customer_id' => (string) $userId,
            'user_id' => (string) $address->user_id,
            'recipient_name' => $address->recipient_name,
            'recipient_phone' => $address->phone,
            'phone' => $address->phone,
            'label' => $address->label ?? 'Alamat Pengiriman',
            'address_line' => $address->address_line,
            'street_address' => $address->address_line,
            'province' => $address->province,
            'city' => $address->city,
            'city_name' => $address->city,
            'region_code' => $cityClean ?: 'KOTA_JAKARTA_PUSAT',
            'district' => $address->district,
            'subdistrict' => $address->village,
            'village' => $address->village,
            'postal_code' => $address->postal_code,
            'latitude' => $address->latitude !== null ? (float) $address->latitude : -6.190241,
            'longitude' => $address->longitude !== null ? (float) $address->longitude : 106.816601,
            'is_default' => (bool) $address->is_default,
        ], 'IDENTITY_USER_ADDRESS_LOADED', 200);
    }

    /**
     * I07: Get User Contact Details (Machine-to-Machine)
     */
    public function getUserContact(Request $request, string $userId)
    {
        $user = User::with('profile')->find($userId);
        if (!$user) {
            return ApiResponse::error('IDENTITY_RESOURCE_NOT_FOUND', 'Pengguna tidak ditemukan.', 404);
        }

        return ApiResponse::success([
            'user_id' => (string) $user->id,
            'full_name' => $user->profile?->display_name ?? $user->profile?->legal_name ?? $user->name ?? 'Pelanggan Servio',
            'email' => $user->email,
            'phone' => $user->phone ?? null,
        ], 'IDENTITY_USER_CONTACT_LOADED', 200);
    }

    /**
     * I08: Send Servio Payment Receipt Email via Brevo API
     */
    public function sendPaymentReceiptEmail(Request $request)
    {
        $validated = $request->validate([
            'user_id' => ['nullable', 'string', 'max:64'],
            'email' => ['nullable', 'email', 'max:255'],
            'recipient_name' => ['nullable', 'string', 'max:150'],
            'receipt_number' => ['required', 'string', 'max:64'],
            'checkout_group_id' => ['nullable', 'string', 'max:100'],
            'provider_reference' => ['nullable', 'string', 'max:100'],
            'channel_code' => ['nullable', 'string', 'max:64'],
            'channel_name' => ['nullable', 'string', 'max:120'],
            'paid_at_label' => ['nullable', 'string', 'max:100'],
            'subtotal_idr' => ['nullable', 'integer', 'min:0'],
            'shipping_total_idr' => ['nullable', 'integer', 'min:0'],
            'customer_application_fee_idr' => ['nullable', 'integer', 'min:0'],
            'payment_method_fee_idr' => ['nullable', 'integer', 'min:0'],
            'discount_idr' => ['nullable', 'integer', 'min:0'],
            'total_paid_idr' => ['required', 'integer', 'min:0'],
        ]);

        $email = $validated['email'] ?? null;
        $name = $validated['recipient_name'] ?? '';

        if ((empty($email) || $name === '') && !empty($validated['user_id'])) {
            $user = User::with('profile')->find($validated['user_id']);
            if ($user) {
                $email = $email ?: $user->email;
                $name = $name !== '' ? $name : ($user->profile?->display_name ?? $user->profile?->legal_name ?? $user->name ?? 'Pelanggan Servio');
            }
        }

        if (empty($email)) {
            return ApiResponse::error(
                'IDENTITY_EMAIL_REQUIRED',
                'Alamat email penerima tidak tersedia untuk pengiriman struk pembayaran.',
                422
            );
        }

        $result = \App\Services\BrevoService::sendPaymentReceiptEmail(
            recipientEmail: $email,
            recipientName: $name !== '' ? $name : 'Pelanggan Servio',
            receiptData: $validated
        );

        if (!($result['success'] ?? false)) {
            return ApiResponse::error(
                'IDENTITY_EMAIL_DELIVERY_FAILED',
                'Gagal mengirim struk pembayaran ke email penerima.',
                502,
                ['delivery' => $result]
            );
        }

        return ApiResponse::success([
            'sent' => true,
            'email' => $email,
            'message_id' => $result['message_id'] ?? null,
            'state' => $result['state'] ?? 'SENT',
        ], 'IDENTITY_PAYMENT_RECEIPT_SENT', 200);
    }
}
