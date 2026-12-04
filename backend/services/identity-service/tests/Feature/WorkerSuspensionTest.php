<?php

namespace Tests\Feature;

use App\Models\Membership;
use App\Models\Organization;
use App\Models\Role;
use App\Models\RoleAssignment;
use App\Models\User;
use App\Models\UserProfile;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Tests\TestCase;

class WorkerSuspensionTest extends TestCase
{
    use DatabaseTransactions;

    private function seedProviderAndWorker(): array
    {
        $providerRole = Role::firstOrCreate(['code' => 'SERVICE_PROVIDER'], ['id' => (string) Str::uuid(), 'name' => 'Penyedia Jasa']);
        $workerRole = Role::firstOrCreate(['code' => 'WORKER_TECHNICIAN'], ['id' => (string) Str::uuid(), 'name' => 'Teknisi']);

        $providerUser = User::create([
            'id' => (string) Str::uuid(),
            'email' => 'owner_' . uniqid() . '@servio.test',
            'password_hash' => Hash::make('Secret123!'),
            'status' => 'ACTIVE',
            'authz_version' => 1,
        ]);

        UserProfile::create([
            'user_id' => $providerUser->id,
            'display_name' => 'Pemilik Bengkel Uji',
        ]);

        $org = Organization::create([
            'id' => (string) Str::uuid(),
            'type' => 'PROVIDER',
            'name' => 'Bengkel Uji ' . uniqid(),
            'status' => 'ACTIVE',
        ]);

        $ownerMembership = Membership::create([
            'id' => (string) Str::uuid(),
            'user_id' => $providerUser->id,
            'organization_id' => $org->id,
            'kind' => 'OWNER',
            'status' => 'ACTIVE',
            'started_at' => now(),
        ]);

        RoleAssignment::create([
            'id' => (string) Str::uuid(),
            'user_id' => $providerUser->id,
            'membership_id' => $ownerMembership->id,
            'role_id' => $providerRole->id,
            'status' => 'ACTIVE',
        ]);

        $workerEmail = 'teknisi_' . uniqid() . '@servio.test';
        $workerUser = User::create([
            'id' => (string) Str::uuid(),
            'email' => $workerEmail,
            'password_hash' => Hash::make('Teknisi123!'),
            'status' => 'ACTIVE',
            'authz_version' => 1,
        ]);

        UserProfile::create([
            'user_id' => $workerUser->id,
            'display_name' => 'Budi Teknisi Uji',
        ]);

        $workerMembership = Membership::create([
            'id' => (string) Str::uuid(),
            'user_id' => $workerUser->id,
            'organization_id' => $org->id,
            'kind' => 'WORKER',
            'status' => 'ACTIVE',
            'started_at' => now(),
        ]);

        RoleAssignment::create([
            'id' => (string) Str::uuid(),
            'user_id' => $workerUser->id,
            'membership_id' => $workerMembership->id,
            'role_id' => $workerRole->id,
            'status' => 'ACTIVE',
        ]);

        return [
            'providerUser' => $providerUser,
            'workerUser' => $workerUser,
            'workerEmail' => $workerEmail,
            'workerMembership' => $workerMembership,
            'org' => $org,
        ];
    }

    public function test_provider_can_suspend_worker_with_duration_and_block_login_until_reactivated(): void
    {
        $ctx = $this->seedProviderAndWorker();
        $ownerAuth = $this->authenticateAs($ctx['providerUser'], 'SERVICE_PROVIDER', $ctx['org']->id);
        $workerAuth = $this->authenticateAs($ctx['workerUser'], 'WORKER_TECHNICIAN', $ctx['org']->id);

        $suspendResponse = $this->withHeaders($ownerAuth['headers'])
            ->postJson("/api/v1/provider/workers/{$ctx['workerMembership']->id}/suspend", [
                'duration_days' => 7,
                'reason' => 'Rating pelanggan di bawah batas minimal bengkel.',
            ]);

        $suspendResponse->assertStatus(200)
            ->assertJson([
                'success' => true,
                'code' => 'IDENTITY_WORKER_SUSPENDED',
                'data' => [
                    'status' => 'SUSPENDED',
                    'is_suspended' => true,
                    'suspension_reason' => 'Rating pelanggan di bawah batas minimal bengkel.',
                ],
            ]);

        $this->withHeaders($workerAuth['headers'])
            ->getJson('/api/v1/auth/me')
            ->assertStatus(401);

        $loginWhileSuspended = $this->postJson('/api/v1/auth/login', [
            'identifier' => $ctx['workerEmail'],
            'password' => 'Teknisi123!',
        ]);

        $loginWhileSuspended->assertStatus(403)
            ->assertJson([
                'success' => false,
                'code' => 'IDENTITY_ACCOUNT_SUSPENDED',
            ]);

        $reactivateResponse = $this->withHeaders($ownerAuth['headers'])
            ->postJson("/api/v1/provider/workers/{$ctx['workerMembership']->id}/reactivate", [
                'reason' => 'Sudah selesai pembinaan.',
            ]);

        $reactivateResponse->assertStatus(200)
            ->assertJson([
                'success' => true,
                'code' => 'IDENTITY_WORKER_REACTIVATED',
                'data' => [
                    'status' => 'ACTIVE',
                    'is_suspended' => false,
                ],
            ]);

        $loginAfterReactivate = $this->postJson('/api/v1/auth/login', [
            'identifier' => $ctx['workerEmail'],
            'password' => 'Teknisi123!',
        ]);

        $loginAfterReactivate->assertStatus(200)
            ->assertJson(['success' => true]);
    }

    public function test_expired_worker_suspension_auto_restores_on_login_attempt(): void
    {
        $ctx = $this->seedProviderAndWorker();

        $ctx['workerUser']->update([
            'status' => 'SUSPENDED',
            'suspended_at' => now()->subDays(10),
            'suspended_until' => now()->subMinute(),
            'suspension_reason' => 'Penangguhan sementara telah berakhir.',
        ]);

        $ctx['workerMembership']->update([
            'status' => 'SUSPENDED',
            'suspended_until' => now()->subMinute(),
            'suspension_reason' => 'Penangguhan sementara telah berakhir.',
        ]);

        $loginResponse = $this->postJson('/api/v1/auth/login', [
            'identifier' => $ctx['workerEmail'],
            'password' => 'Teknisi123!',
        ]);

        $loginResponse->assertStatus(200)
            ->assertJson(['success' => true]);

        $this->assertDatabaseHas('users', [
            'id' => $ctx['workerUser']->id,
            'status' => 'ACTIVE',
            'suspended_until' => null,
        ]);

        $this->assertDatabaseHas('memberships', [
            'id' => $ctx['workerMembership']->id,
            'status' => 'ACTIVE',
            'suspended_until' => null,
        ]);
    }
}
