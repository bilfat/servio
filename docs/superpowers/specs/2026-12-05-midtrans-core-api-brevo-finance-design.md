# Midtrans Sandbox Core API (Option C), Option B Channel Fees, Brevo Email Receipts & Finance UI Upgrade

## 1. Tujuan & Prinsip Desain
1. **White-Label Checkout & Payment (Opsi C)**: Seluruh antarmuka Customer, Provider, Merchant, maupun struk email menggunakan identitas resmi **Servio** tanpa mengekspos nama vendor payment gateway (`Midtrans`). Transaksi diproses via **Midtrans Sandbox Core API** (`charge`, `status`, `cancel`, `webhook`).
2. **Pembebanan Biaya Metode Pembayaran ke Customer (Opsi B)**: Biaya transaksi per kanal (`VA BCA/BNI/BRI/Mandiri/Permata`, `QRIS`) dikonfigurasi oleh Finance Ops di database (`payment_configurations`) dan ditambahkan secara transparan saat pembuatan `PaymentIntent` sebagai `gateway_fee_idr`.
3. **Pemisahan Akuntansi Tegas**:
   - Dana order bersih untuk Seller/Provider (`HELD` -> `AVAILABLE` di S-Pay setelah escrow 120 jam) serta komisi/biaya layanan platform dari Kebijakan CEO **tidak tergerus** oleh biaya gateway.
   - `PaymentVerificationService` mencatat entri buku besar seimbang (`DEBIT PROVIDER_CLEARING = amount_idr`, `CREDIT ORDER_FUNDS_HELD = totalGrossHeld`, `CREDIT GATEWAY_FEE_CLEARING = gateway_fee_idr`) sehingga rekonsiliasi double-entry tetap `0` selisih.
   - Event konfirmasi pembayaran ke `order-barang-service` (05A) dan `order-jasa-service` (05B) mengirim tagihan pokok order (`customer_payable_total_idr`) beserta metadata `gateway_fee_idr` agar validasi eksak di 05A/05B tetap lulus.
4. **Struk Pembayaran Otomatis via Brevo**: Setiap `PaymentIntent` yang resmi berstatus `PAID` memicu pengiriman email struk HTML beridentitas Servio melalui `identity-service` (`BrevoService` / endpoint internal `POST /internal/v1/emails/payment-receipt`) secara *non-blocking* pasca-komit dan mencatat status pengirimannya.
5. **Sinkronisasi Status & Webhook Resmi**: Menyediakan endpoint webhook publik terverifikasi SHA-512 (`POST /api/v1/finance/webhooks/midtrans`) serta endpoint sinkronisasi aktif (`POST /api/v1/finance/payments/{payment_id}/sync-status`) untuk pengujian sandbox di `localhost` maupun produksi.
6. **Perbaikan Stabilitas Lintas Layanan**:
   - Memperbaiki *outbox immediate dispatch* saat penyelesaian Order Jasa (05B) di `CompletionAndSettlementService` agar dana masuk ke alur escrow 120 jam secara otomatis.
   - Memperbaiki parameter step-up verifikasi penarikan S-Pay Provider (`DEMO_STEP_UP_VERIFIED`).

## 2. Arsitektur Kanal & Biaya (Opsi B)
- Kanal aktif & biaya default (dapat diubah di halaman Konfigurasi Pembayaran Finance):
  - `VA_BCA` (`bca`): `FIXED` Rp 4.440
  - `VA_BNI` (`bni`): `FIXED` Rp 4.440
  - `VA_BRI` (`bri`): `FIXED` Rp 4.440
  - `VA_MANDIRI` (`echannel`): `FIXED` Rp 4.440
  - `VA_PERMATA` (`permata`): `FIXED` Rp 4.440
  - `QRIS` (`qris`, acquirer dari env `MIDTRANS_QRIS_ACQUIRER`): `PERCENTAGE` `0.78%` (dibulatkan ke rupiah terdekat `ceil` atau `round` — konsisten menggunakan `round`)
- Backward compatibility penuh: metode lama (`QRIS`, `VA`, `MOCK_QRIS`, `MOCK_VA_*`) tetap dipetakan secara mulus ke kanal di atas.
- Mode Sandbox/Mock: diatur melalui `FINANCE_PAYMENT_DRIVER` (`midtrans` untuk lingkungan sandbox live di `.env`, `mock` untuk `phpunit.xml` & fallback otomatis teruji via `Http::fake()`).

## 3. Alur Keuangan End-to-End yang Terjaga
1. **Checkout & Tagihan (05A & 05B)**: Quote menghitung tagihan pokok order + biaya layanan aplikasi sesuai kebijakan CEO -> pembuatan `PaymentIntent` menambahkan `gateway_fee_idr` sesuai kanal yang dipilih -> memanggil Core API `POST /v2/charge` dengan `order_id` unik per percobaan (`SRV-...`) -> menyimpan `qr_url`/`qr_string`, `va_number`, atau `biller_code` & `bill_key` ke `instruction_payload`.
2. **Pelunasan (`PAID`)**: Webhook SHA-512 terverifikasi atau aksi `syncStatus` mengonfirmasi status `settlement`/`capture` -> memposting jurnal double-entry seimbang -> mengunci dana di `HeldOrderFund` (`HELD`, `release_eligible_at = +120h`) -> memicu outbox event ke 05A/05B -> mengirim struk email via Brevo.
3. **Pelepasan Escrow 120 Jam -> S-Pay**: Setelah masa tahan selesai (atau dipicu melalui scheduler/ops/command), saldo berpindah ke S-Pay `AVAILABLE` milik Merchant/Provider sebesar hak bersih setelah potongan komisi platform.
4. **Refund (05A / 05B / After-Sales 07)**: Mengkreditkan saldo S-Pay `AVAILABLE` customer berdasarkan alokasi pokok transaksi (`customer_total_idr`) sesuai aturan refund yang berlaku.
5. **Penarikan Saldo S-Pay**: Customer, Merchant, dan Provider mengajukan penarikan ke rekening bank tujuan setelah verifikasi step-up, dana dikunci di `withdrawal_locked_idr` sampai berstatus `SUCCEEDED`.
