<?php

namespace Tests\Feature;

use App\Models\OtpChallenge;
use App\Models\User;
use App\Services\OtpService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class CustomerRegistrationFeatureTest extends TestCase
{
    use DatabaseTransactions;

    public function test_customer_can_register_successfully(): void
    {
        $email = 'new_customer_' . uniqid() . '@example.com';
        $payload = [
            'name' => 'Budi Santoso',
            'email' => $email,
            'phone' => '+628129999' . rand(1000, 9999),
            'password' => 'Password123!',
            'registration_type' => 'CUSTOMER',
        ];

        $response = $this->postJson('/api/v1/auth/register', $payload);

        $response->assertStatus(201)
            ->assertJson([
                'success' => true,
                'code' => 'IDENTITY_REGISTRATION_CREATED',
            ])
            ->assertJsonStructure([
                'success',
                'code',
                'data' => ['user_id', 'status', 'next_step'],
                'meta' => ['request_id', 'version'],
            ]);

        $this->assertDatabaseHas('users', [
            'email' => $email,
            'status' => 'VERIFICATION_REQUIRED',
        ]);

        $this->assertDatabaseHas('user_profiles', [
            'display_name' => 'Budi Santoso',
        ]);
    }

    public function test_registration_with_existing_email_fails_with_409(): void
    {
        $existing = User::where('email', 'customer@servio.id')->firstOrFail();

        $payload = [
            'name' => 'Duplikat User',
            'email' => $existing->email,
            'password' => 'Password123!',
        ];

        $response = $this->postJson('/api/v1/auth/register', $payload);

        $response->assertStatus(409)
            ->assertJson([
                'success' => false,
                'code' => 'IDENTITY_EMAIL_ALREADY_REGISTERED',
            ]);
    }

    public function test_registration_with_short_password_fails_validation(): void
    {
        $payload = [
            'name' => 'Short Pass',
            'email' => 'shortpass_' . uniqid() . '@example.com',
            'password' => '123',
        ];

        $response = $this->postJson('/api/v1/auth/register', $payload);

        $response->assertStatus(422);
    }

    public function test_customer_can_request_and_verify_otp(): void
    {
        $email = 'otp_user_' . uniqid() . '@example.com';

        // 1. Request OTP challenge
        $reqResponse = $this->postJson('/api/v1/otp/challenges', [
            'purpose' => 'ACCOUNT_VERIFICATION',
            'identifier' => $email,
        ]);

        $reqResponse->assertStatus(202)
            ->assertJson([
                'success' => true,
                'code' => 'IDENTITY_OTP_REQUEST_ACCEPTED',
            ]);

        $challengeId = $reqResponse->json('data.challenge_id');
        $this->assertNotEmpty($challengeId);

        // Fetch challenge and calculate correct HMAC test code
        $rawCode = '123456';
        $challenge = OtpChallenge::find($challengeId);
        $challenge->otp_hmac = OtpService::hmacOtp($rawCode, $email);
        $challenge->save();

        // 2. Verify with wrong code fails
        $wrongResponse = $this->postJson("/api/v1/otp/challenges/{$challengeId}/verify", [
            'code' => '000000',
            'identifier' => $email,
        ]);

        $wrongResponse->assertStatus(422)
            ->assertJson([
                'success' => false,
                'code' => 'IDENTITY_OTP_INVALID',
            ]);

        // 3. Verify with correct code succeeds
        $verifyResponse = $this->postJson("/api/v1/otp/challenges/{$challengeId}/verify", [
            'code' => $rawCode,
            'identifier' => $email,
        ]);

        $verifyResponse->assertStatus(200)
            ->assertJson([
                'success' => true,
                'code' => 'IDENTITY_OTP_VERIFIED',
                'data' => [
                    'verified' => true,
                ],
            ]);
    }

    public function test_customer_can_submit_nik_and_it_is_permanently_locked(): void
    {
        $user = User::create([
            'email' => 'nik_test_' . uniqid() . '@example.com',
            'status' => 'VERIFICATION_REQUIRED',
            'authz_version' => 1,
        ]);
        $auth = $this->authenticateAs($user, 'CUSTOMER');

        $nik = '3201011234567890';
        $payload = [
            'nik' => $nik,
        ];

        // 1. First submission succeeds with 201
        $response = $this->withHeaders($auth['headers'])
            ->postJson('/api/v1/identity/customer/nik', $payload);

        $response->assertStatus(201)
            ->assertJson([
                'success' => true,
                'code' => 'IDENTITY_CUSTOMER_NIK_FORMAT_VALID',
                'data' => [
                    'nik_format_status' => 'FORMAT_VALID',
                    'nik_locked' => true,
                    'nik_masked' => '************7890',
                ],
            ]);

        $this->assertDatabaseHas('user_nik_records', [
            'user_id' => $user->id,
        ]);

        // 2. Second submission rejected with 409 Conflict per CR02-NIK-IMMUTABLE
        $secondResponse = $this->withHeaders($auth['headers'])
            ->postJson('/api/v1/identity/customer/nik', [
                'nik' => '3201019999990001',
            ]);

        $secondResponse->assertStatus(409)
            ->assertJson([
                'success' => false,
                'code' => 'IDENTITY_NIK_PERMANENTLY_LOCKED',
            ]);
    }

    public function test_customer_becomes_active_immediately_after_otp_without_nik_and_receives_real_challenge_id(): void
    {
        $email = 'opsib_cust_' . uniqid() . '@example.com';
        $password = 'Password123!';

        $regResponse = $this->postJson('/api/v1/auth/register', [
            'name' => 'Siti Aminah',
            'email' => $email,
            'phone' => '+628127777' . rand(1000, 9999),
            'password' => $password,
            'registration_type' => 'CUSTOMER',
        ]);

        $regResponse->assertStatus(201)
            ->assertJson([
                'success' => true,
                'code' => 'IDENTITY_REGISTRATION_CREATED',
            ]);

        $challengeId = $regResponse->json('data.verification.id');
        $this->assertNotEmpty($challengeId);
        $this->assertSame($challengeId, $regResponse->json('data.verification.challenge_id'));

        $challenge = OtpChallenge::find($challengeId);
        $this->assertNotNull($challenge);

        $challenge->otp_hmac = OtpService::hmacOtp('123456', $email);
        $challenge->save();

        $verifyResponse = $this->postJson("/api/v1/otp/challenges/{$challengeId}/verify", [
            'code' => '123456',
            'identifier' => $email,
        ]);

        $verifyResponse->assertStatus(200)
            ->assertJson([
                'success' => true,
                'code' => 'IDENTITY_OTP_VERIFIED',
                'data' => [
                    'verified' => true,
                    'account_status' => 'ACTIVE',
                    'next_step' => 'CUSTOMER_ACTIVE',
                ],
            ]);

        $this->assertDatabaseHas('users', [
            'email' => $email,
            'status' => 'ACTIVE',
        ]);

        $loginResponse = $this->postJson('/api/v1/auth/login', [
            'identifier' => $email,
            'password' => $password,
        ]);

        $loginResponse->assertStatus(200)
            ->assertJson([
                'success' => true,
                'code' => 'IDENTITY_LOGIN_SUCCESS',
            ]);
        $this->assertNotEmpty($loginResponse->json('data.token'));
    }

    public function test_customer_can_update_profile_bio_gender_birthdate_and_emergency_contact(): void
    {
        $user = User::where('email', 'customer@servio.id')->firstOrFail();
        $auth = $this->authenticateAs($user, 'CUSTOMER');

        $updateResponse = $this->withHeaders($auth['headers'])
            ->patchJson('/api/v1/profiles/me', [
                'display_name' => 'Pelanggan Opsi B',
                'bio' => 'Pelanggan setia layanan servis rumah tangga.',
                'gender' => 'FEMALE',
                'birth_date' => '1995-08-17',
                'emergency_contact' => '+6281199887766',
            ]);

        $updateResponse->assertStatus(200)
            ->assertJson([
                'success' => true,
                'code' => 'IDENTITY_PROFILE_UPDATED',
                'data' => [
                    'name' => 'Pelanggan Opsi B',
                    'bio' => 'Pelanggan setia layanan servis rumah tangga.',
                    'gender' => 'FEMALE',
                    'birth_date' => '1995-08-17',
                    'emergency_contact' => '+6281199887766',
                    'emergencyContact' => '+6281199887766',
                ],
            ]);

        $getResponse = $this->withHeaders($auth['headers'])
            ->getJson('/api/v1/profiles/me');

        $getResponse->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'name' => 'Pelanggan Opsi B',
                    'bio' => 'Pelanggan setia layanan servis rumah tangga.',
                    'gender' => 'FEMALE',
                    'birth_date' => '1995-08-17',
                    'emergency_contact' => '+6281199887766',
                    'emergencyContact' => '+6281199887766',
                ],
            ]);

        $nikRejectResponse = $this->withHeaders($auth['headers'])
            ->patchJson('/api/v1/profiles/me', [
                'nik' => '3201011234567890',
            ]);

        $nikRejectResponse->assertStatus(422)
            ->assertJson([
                'success' => false,
                'code' => 'IDENTITY_NIK_IMMUTABLE_FIELD',
            ]);
    }
}
