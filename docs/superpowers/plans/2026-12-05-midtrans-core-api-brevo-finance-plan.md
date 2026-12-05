# Rencana Implementasi Integrasi Pembayaran Sandbox Core API, Struk Brevo & Finance UI

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan cleanly in order.

**Goal:** Mengintegrasikan Midtrans Sandbox Core API (Opsi C white-label + Opsi B biaya metode dibayar customer), pengiriman struk pembayaran otomatis via Brevo, peningkatan UI Finance Ops & Customer Checkout/Payment, serta perbaikan stabilitas 05B settlement dan Provider S-Pay.

**Tech Stack:** Laravel 11 (`finance-service`, `identity-service`, `order-jasa-service`), MySQL (`servio_finance_db`, `servio_finance_test_db`), Next.js 16 App Router, TypeScript, Tailwind CSS.

---

### Task 1: Migrasi Database & Konfigurasi Pembayaran Persisten (`finance-service`)
- Buat migrasi `payment_configurations` (kolom: `id`, `channel_code`, `label`, `category` (`VA`/`QRIS`), `gateway_channel`, `is_enabled`, `fee_type` (`FIXED`/`PERCENTAGE`), `fee_fixed_idr`, `fee_percentage`, `sort_order`, `metadata_json`, `updated_by`, timestamps).
- Buat migrasi tambahan pada `payment_intents` (kolom: `base_amount_idr`, `gateway_fee_idr`, `gateway_fee_snapshot`, `channel_code`, `gateway_raw_response`, `email_receipt_status`, `email_receipt_sent_at`).
- Buat model `PaymentConfiguration` dan seeder/initializer default untuk `VA_BCA`, `VA_BNI`, `VA_BRI`, `VA_MANDIRI`, `VA_PERMATA`, `QRIS`.
- Buat `PaymentConfigurationController` & rute `GET /api/v1/finance/payment-channels/active`, `GET /api/v1/finance/ops/payment-configuration` (alias kompatibel `/payment-configuration`), `POST /api/v1/finance/ops/payment-configuration/{code}` (plus test koneksi Core API aman tanpa membuka kredensial).
- Jalankan migrasi pada `servio_finance_db` dan `servio_finance_test_db`.

### Task 2: Klien Core API, Biaya Opsi B, Webhook SHA-512, Sync Status & Jurnal Double-Entry (`finance-service`)
- Perbarui `config/finance.php`, `.env` (kredensial sandbox dari user + `FINANCE_PAYMENT_DRIVER=midtrans`), dan `.env.example` (placeholder aman).
- Buat `App\Domain\Finance\Payments\MidtransCoreApiClient` untuk memanggil `/v2/charge` (`qris`, `bca`/`bni`/`bri`, `permata`, `echannel`), `/v2/{order_id}/status`, `/v2/{order_id}/cancel`, dan verifikasi SHA-512 webhook (`order_id . status_code . gross_amount . server_key`).
- Perbarui `CreatePaymentIntentRequest` & `PaymentIntentService`:
  - Terima kode kanal lengkap (`VA_BCA`, `VA_BNI`, `VA_BRI`, `VA_MANDIRI`, `VA_PERMATA`, `QRIS`) serta alias lama (`MOCK_*`, `VA`).
  - Hitung `gateway_fee_idr` dari `PaymentConfiguration` (Opsi B), simpan `base_amount_idr`, `gateway_fee_idr`, `amount_idr = base + fee`.
  - Gunakan `driver === 'midtrans'` untuk memanggil `MidtransCoreApiClient` dan menormalkan instruksi (`SERVIO_QRIS`, `SERVIO_VA`, `SERVIO_MANDIRI_BILL`) tanpa nama vendor gateway; gunakan mock deterministic jika `driver === 'mock'`.
- Perbarui `PaymentVerificationService`:
  - Terima pelunasan melalui webhook maupun `syncStatus` menggunakan kunci atomik + idempoten.
  - Tambah kredit `GATEWAY_FEE_CLEARING` sebesar `$intent->gateway_fee_idr` pada jurnal `PAYMENT_SETTLEMENT` sehingga total DEBIT (`PROVIDER_CLEARING = amount_idr`) = total CREDIT (`ORDER_FUNDS_HELD + GATEWAY_FEE_CLEARING`).
  - Pastikan payload `OutboxEvent` mengirim `amount_idr = $intent->checkout->customer_payable_total_idr` agar validasi eksak di 05A/05B tetap lolos 100%, sambil menyertakan `gateway_fee_idr` dan `gross_paid_idr`.
- Tambah `MidtransWebhookController` (`POST /api/v1/finance/webhooks/midtrans`) dan `CustomerPaymentController::syncStatus` (`POST /api/v1/finance/payments/{paymentId}/sync-status`) serta endpoint ops sinkronisasi & kirim ulang struk.

### Task 3: Pengiriman Struk Email Otomatis via Brevo (`identity-service` & `finance-service`)
- Tambah `BrevoService::sendPaymentReceiptEmail(string $toEmail, string $toName, array $receiptData)` di `identity-service` dengan template HTML bertema Servio yang rapi dan tanpa menyebut penyedia payment gateway.
- Tambah `POST /internal/v1/emails/payment-receipt` pada `routes/internal.php` & `InternalIdentityController` di `identity-service`.
- Buat `PaymentReceiptDispatcher` di `finance-service` yang mengambil data email customer melalui internal API `identity-service`, mengirim struk setelah `PaymentIntent` menjadi `PAID` (pasca-komit & anti-duplikat), serta memperbarui `email_receipt_status` (`SENT`/`FAILED`/`SKIPPED`).
- Tambah PHPUnit feature test di `identity-service` (`PaymentReceiptEmailTest`) dan `finance-service` (`MidtransCoreApiIntegrationTest`) dengan `Http::fake()`, menguji seluruh kanal, biaya Opsi B, rekonsiliasi saldo 0, penolakan signature tidak sah, refund, serta pengiriman struk Brevo.

### Task 4: Perbaikan Lintas Layanan 05B & Upgrade Frontend UI
- `order-jasa-service`: pastikan `CompletionAndSettlementService::completeOrder` langsung memicu `OrderJasaOutboxDispatcherService::dispatchPendingEvents()` pasca-komit (beserta test verifikasi).
- `ProviderSPayView.tsx`: perbaiki `step_up_reference` dari `PROVIDER_VERIFIED` menjadi `DEMO_STEP_UP_VERIFIED`.
- Perbarui `src/lib/servioApi.ts`, `src/lib/financeServiceApi.ts`, dan `src/lib/orderJasaApi.ts` untuk kanal aktif, `gateway_fee_idr`, Mandiri `biller_code`/`bill_key`, `syncStatus`, serta resend receipt.
- Perbarui halaman Checkout & Pembayaran Customer (`checkout/products/page.tsx`, `payments/products/[paymentId]/page.tsx`, `ServiceOrderDetailLayout.tsx`): tampilkan kanal resmi Servio beserta biaya metode Opsi B transparan, tampilkan QRIS / VA / Kode Perusahaan+Kode Bayar Mandiri, dan sediakan tombol `"Cek Status Pembayaran"` nyata (hapus jalan pintas simulasi langsung di sisi customer).
- Perbarui halaman Finance Ops (`/finance/payments`, `/finance/payment-configuration`, serta review `/finance/payouts`, `/finance/refunds`, `/finance/reconciliation`) agar informatif, mudah dipakai, kontras tinggi, dan menampilkan rincian biaya metode + status struk email.

### Task 5: Pengujian Menyeluruh & Verifikasi Akhir
- Jalankan PHPUnit suite lengkap pada `finance-service`, test Brevo/Receipt di `identity-service`, dan test settlement/order di `order-jasa-service`.
- Verifikasi handshake charge & cek status Midtrans Sandbox asli dari lingkungan lokal (tanpa mengotori data uji) atau catat hasil observasinya secara jujur.
- Jalankan `npx tsc --noEmit` dan `npm run build` pada frontend Next.js dan pastikan nol error.
