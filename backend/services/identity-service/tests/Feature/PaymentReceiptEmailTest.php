<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\User;
use App\Models\UserProfile;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\TestCase;

class PaymentReceiptEmailTest extends TestCase
{
    use DatabaseTransactions;

    private function internalHeaders(): array
    {
        return [
            'X-Internal-Service-Key' => env('IDENTITY_INTERNAL_SERVICE_KEY', 'servio_local_internal_service_key_2026'),
            'X-Source-Service' => '06',
            'Accept' => 'application/json',
        ];
    }

    public function test_internal_payment_receipt_dispatches_servio_branded_brevo_email(): void
    {
        Http::fake([
            'https://api.brevo.com/v3/smtp/email' => Http::response([
                'messageId' => '<receipt-msg-001@servio.id>',
            ], 201),
        ]);

        config([
            'services.brevo.api_key' => 'fake_brevo_api_key_test',
            'services.brevo.sender_email' => 'noreply@servio.id',
            'services.brevo.sender_name' => 'Servio Indonesia',
            'services.brevo.test_force_http' => true,
        ]);

        $response = $this->withHeaders($this->internalHeaders())
            ->postJson('/internal/v1/emails/payment-receipt', [
                'email' => 'customer.test@servio.id',
                'recipient_name' => 'Budi Santoso',
                'receipt_number' => 'RCP-TEST1234',
                'checkout_group_id' => 'CHK-RCP-001',
                'provider_reference' => 'SRV-ORDER-001',
                'channel_code' => 'VA_BCA',
                'channel_name' => 'Virtual Account BCA',
                'paid_at_label' => '05 Des 2026, 14:30 WIB',
                'subtotal_idr' => 100000,
                'shipping_total_idr' => 0,
                'customer_application_fee_idr' => 3000,
                'payment_method_fee_idr' => 4440,
                'discount_idr' => 0,
                'total_paid_idr' => 107440,
            ]);

        $response->assertStatus(200)
            ->assertJsonPath('data.sent', true)
            ->assertJsonPath('data.email', 'customer.test@servio.id')
            ->assertJsonPath('data.state', 'SENT');

        Http::assertSent(function ($request) {
            $body = $request->data();
            $html = (string) ($body['htmlContent'] ?? '');
            return $request->url() === 'https://api.brevo.com/v3/smtp/email'
                && str_contains((string) ($body['subject'] ?? ''), 'RCP-TEST1234')
                && str_contains($html, 'Budi Santoso')
                && str_contains($html, 'Rp 107.440')
                && str_contains($html, 'Virtual Account BCA')
                && !str_contains(strtolower($html), 'midtrans');
        });
    }

    public function test_internal_payment_receipt_resolves_user_email_by_user_id_and_handles_failure(): void
    {
        $user = User::create([
            'id' => (string) Str::ulid(),
            'email' => 'auto.resolved@servio.id',
            'password_hash' => bcrypt('Secret123!'),
            'status' => 'ACTIVE',
            'email_verified_at' => now(),
        ]);

        UserProfile::create([
            'user_id' => $user->id,
            'display_name' => 'Siti Rahma',
            'legal_name' => 'Siti Rahma',
        ]);

        Http::fake([
            'https://api.brevo.com/v3/smtp/email' => Http::response(['message' => 'Brevo down'], 500),
        ]);

        config([
            'services.brevo.api_key' => 'fake_brevo_api_key_test',
            'services.brevo.test_force_http' => true,
        ]);

        $contactRes = $this->withHeaders($this->internalHeaders())
            ->getJson("/internal/v1/users/{$user->id}/contact");
        $contactRes->assertStatus(200)
            ->assertJsonPath('data.email', 'auto.resolved@servio.id')
            ->assertJsonPath('data.full_name', 'Siti Rahma');

        $failRes = $this->withHeaders($this->internalHeaders())
            ->postJson('/internal/v1/emails/payment-receipt', [
                'user_id' => $user->id,
                'receipt_number' => 'RCP-FAIL999',
                'total_paid_idr' => 54440,
            ]);

        $failRes->assertStatus(502);
    }
}
