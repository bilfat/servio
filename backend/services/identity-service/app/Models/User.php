<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Str;

class User extends Authenticatable
{
    use HasFactory, Notifiable;

    protected $table = 'users';

    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'email',
        'phone_e164',
        'password_hash',
        'status',
        'authz_version',
        'email_verified_at',
        'phone_verified_at',
        'last_login_at',
        'suspended_at',
        'suspended_until',
        'suspension_reason',
    ];

    protected $hidden = [
        'password_hash',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'phone_verified_at' => 'datetime',
            'last_login_at' => 'datetime',
            'suspended_at' => 'datetime',
            'suspended_until' => 'datetime',
            'authz_version' => 'integer',
        ];
    }

    protected static function booted()
    {
        static::creating(function ($model) {
            if (empty($model->id)) {
                $model->id = (string) Str::uuid();
            }
        });
    }

    public function getAuthPassword(): ?string
    {
        return $this->password_hash;
    }

    /**
     * Automatically restore expired timed suspensions on both user and worker memberships.
     */
    public function restoreExpiredSuspensionIfApplicable(): bool
    {
        $now = now();
        $expiredMemberships = Membership::where('user_id', $this->id)
            ->where('status', 'SUSPENDED')
            ->whereNotNull('suspended_until')
            ->where('suspended_until', '<=', $now)
            ->get();

        foreach ($expiredMemberships as $membership) {
            $membership->status = 'ACTIVE';
            $membership->suspended_until = null;
            $membership->suspension_reason = null;
            $membership->save();

            RoleAssignment::where('membership_id', $membership->id)
                ->where('status', 'REVOKED')
                ->update(['status' => 'ACTIVE', 'revoked_at' => null, 'reason' => null]);
        }

        if ($this->status === 'SUSPENDED' && $this->suspended_until !== null && $this->suspended_until->lte($now)) {
            $this->status = 'ACTIVE';
            $this->suspended_at = null;
            $this->suspended_until = null;
            $this->suspension_reason = null;
            $this->authz_version = ($this->authz_version ?? 0) + 1;
            $this->save();

            return true;
        }

        if ($expiredMemberships->isNotEmpty()) {
            $this->authz_version = ($this->authz_version ?? 0) + 1;
            $this->save();
            return true;
        }

        return false;
    }

    /**
     * Format a clear Indonesian suspension notice for login and session rejection.
     */
    public function suspensionMessage(): string
    {
        $untilText = $this->suspended_until
            ? $this->suspended_until->timezone('Asia/Jakarta')->format('d/m/Y H:i') . ' WIB'
            : null;

        $base = $untilText
            ? "Akun Anda sedang ditangguhkan hingga {$untilText}."
            : 'Akun Anda sedang ditangguhkan.';

        if (!empty($this->suspension_reason)) {
            return "{$base} Alasan: {$this->suspension_reason}";
        }

        return "{$base} Hubungi pengelola bengkel atau tim dukungan untuk informasi lebih lanjut.";
    }

    public function profile()
    {
        return $this->hasOne(UserProfile::class, 'user_id', 'id');
    }

    public function addresses()
    {
        return $this->hasMany(UserAddress::class, 'user_id', 'id');
    }

    public function nikRecord()
    {
        return $this->hasOne(UserNikRecord::class, 'user_id', 'id');
    }

    public function roleAssignments()
    {
        return $this->hasMany(RoleAssignment::class, 'user_id', 'id');
    }

    public function memberships()
    {
        return $this->hasMany(Membership::class, 'user_id', 'id');
    }

    public function staffOnboarding()
    {
        return $this->hasOne(StaffOnboarding::class, 'staff_user_id', 'id');
    }

    public function externalIdentities()
    {
        return $this->hasMany(ExternalAuthIdentity::class, 'user_id', 'id');
    }

    public function verificationRequests()
    {
        return $this->hasMany(IdentityVerificationRequest::class, 'user_id', 'id');
    }

    public function businessApplications()
    {
        return $this->hasMany(BusinessApplication::class, 'applicant_user_id', 'id');
    }

    public function authSessions()
    {
        return $this->hasMany(AuthSession::class, 'user_id', 'id');
    }

    public function isActive(): bool
    {
        return $this->status === 'ACTIVE';
    }

    public function isSuspended(): bool
    {
        return $this->status === 'SUSPENDED';
    }

    public function hasRole(string $roleCode): bool
    {
        return $this->roleAssignments()
            ->where('status', 'ACTIVE')
            ->whereHas('role', function ($q) use ($roleCode) {
                $q->where('code', $roleCode);
            })->exists();
    }

    public function hasActiveRole(string $roleCode): bool
    {
        return $this->hasRole($roleCode);
    }

    public function getActiveRoleAssignments()
    {
        return $this->roleAssignments()
            ->where('status', 'ACTIVE')
            ->with(['role', 'membership.organization'])
            ->get();
    }

    public function hasPermission(string $permissionCode): bool
    {
        if ($this->hasRole('CEO_PRODUCT_OWNER')) {
            return true;
        }

        return RoleAssignment::where('user_id', $this->id)
            ->where('status', 'ACTIVE')
            ->whereHas('role.permissions', function ($q) use ($permissionCode) {
                $q->where('code', $permissionCode);
            })->exists();
    }

    public function applicationRevisions()
    {
        return $this->hasMany(ApplicationRevision::class, 'submitted_by', 'id');
    }

    /**
     * Hapus akun pengguna yang statusnya masih VERIFICATION_REQUIRED dan tidak memasukkan
     * kode verifikasi dalam jangka waktu tertentu (default: 1 jam).
     */
    public static function cleanupUnverifiedExpiredUsers(int $hours = 1): int
    {
        $threshold = now()->subHours($hours);
        $expiredUsers = self::where('status', 'VERIFICATION_REQUIRED')
            ->whereNull('email_verified_at')
            ->whereNull('phone_verified_at')
            ->where('created_at', '<', $threshold)
            ->whereDoesntHave('businessApplications')
            ->whereDoesntHave('applicationRevisions')
            ->whereDoesntHave('verificationRequests')
            ->whereDoesntHave('staffOnboarding')
            ->whereDoesntHave('memberships')
            ->get();

        $count = 0;
        foreach ($expiredUsers as $user) {
            try {
                \Illuminate\Support\Facades\DB::transaction(function () use ($user) {
                    UserProfile::where('user_id', $user->id)->delete();
                    RoleAssignment::where('user_id', $user->id)->delete();
                    Membership::where('user_id', $user->id)->delete();
                    AuthSession::where('user_id', $user->id)->delete();
                    PasswordResetGrant::where('user_id', $user->id)->delete();
                    OtpChallenge::where('user_id', $user->id)->delete();
                    if ($user->email) {
                        $hash = \App\Services\OtpService::hashIdentifier($user->email);
                        OtpChallenge::where('identifier_hash', $hash)->delete();
                    }
                    $user->delete();
                });
                $count++;
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::warning("Failed to cleanup expired user {$user->id}: " . $e->getMessage());
            }
        }

        return $count;
    }
}
