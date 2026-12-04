# Service Provider Portal Overhaul Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the entire Service Provider portal into a table-first, chart-driven, 100% consistent Indonesian management workspace with per-service diagnosis analytics, individual technician ratings, timed technician suspension, active-warranty order distinction, and right slide-over drawers.

**Architecture:** Three coordinated layers: (1) Laravel microservices updates in `identity-service` (timed worker suspension & login guard), `order-jasa-service` (worker info in eligibility + per-service conversion analytics), and `after-sales-service` (`WORKER` rating target & worker reputation summary); (2) Shared UI primitives (`DataTable` with sticky header/pagination/page-size, right-side `Drawer`, and 5 interactive SVG/HTML chart components); (3) Overhauled Provider pages + unified 9-item navigation + Customer review UI extension for technician ratings.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Phosphor Icons, Laravel (PHP 8.x) + MySQL.

**Spec:** `docs/superpowers/specs/2026-12-02-provider-overhaul-design.md`

## Global Constraints
- All Provider UI labels, headings, statuses, table headers, and empty/error states must use consistent formal Indonesian (`Teknisi`, `Pesanan`, `Layanan`, `Penangguhan`, `Rekening Penampung`, `Perbaikan Ulang`, `Pengembalian Dana`, `Draf`, `Arsip`) with zero mixed English jargon or `pekerja`/`penyerapan`.
- Every operational list/ledger must use `DataTable` with sticky `<thead>`, page-size selector (`10`, `25`, `50`, default `10`), and pagination footer.
- Clicking detail/review in Orders, Warranty Claims, Reviews, and Technicians opens a right-side `Drawer` (`position="right"`).
- Completed orders with active warranty must have distinct row styling (soft emerald tint + left accent) and a dedicated tab.
- Dashboard must contain only KPI strip + 5 visual charts (no prose blocks, no order table, no worker/review card lists).
- Maintain all UI states (loading skeleton, empty with action, error with retry) and keyboard/WCAG AA contrast accessibility.

## Review Focus
- Timed suspension expiry: if `suspended_until` is in the past when a technician attempts login or session check, auto-reactivate cleanly rather than locking them out forever.
- Multi-lookup for technician IDs: `order-jasa-service` stores technician `user_id` while `identity-service` lists `membership_id` and `user_id`; suspension and rating aggregation must resolve both consistently.
- Customer review submission backward compatibility: orders without an assigned technician or goods orders must still submit reviews without failing validation.
- Warranty expiry computation: orders with `warrantyDurationDays === 0` or expired `completedAt + warrantyDurationDays` must appear in `Riwayat Selesai & Batal`, not `Selesai (Garansi Aktif)`.
- Legacy route compatibility: navigating to consolidated URLs (`/provider/taxonomy-request`, `/provider/service-area`, `/provider/hours`, `/provider/booking-settings`, `/provider/configuration`, `/provider/warranty/requests`) must redirect cleanly to the target tab without 404s.

---

### Task 1: Backend — Timed Worker Suspension & Login Blocking (`identity-service`)

**Files:**
- Create: `backend/services/identity-service/database/migrations/2026_12_02_000001_add_suspension_fields_to_users_and_memberships.php`
- Modify: `backend/services/identity-service/app/Models/User.php`
- Modify: `backend/services/identity-service/app/Models/Membership.php`
- Modify: `backend/services/identity-service/app/Http/Controllers/Api/WorkerInvitationController.php`
- Modify: `backend/services/identity-service/app/Http/Controllers/Api/AuthController.php`
- Modify: `backend/services/identity-service/app/Http/Middleware/AuthenticateIdentitySession.php`
- Modify: `backend/services/identity-service/routes/api.php`
- Test: `backend/services/identity-service/tests/Feature/WorkerSuspensionTest.php`

**Interfaces:**
- Produces:
  - `POST /api/v1/provider/workers/{id}/suspend` (`{ reason: string, duration_days?: number, suspended_until?: string }`) -> `{ id, membership_id, user_id, status: "SUSPENDED", suspended_until, suspension_reason }`
  - `POST /api/v1/provider/workers/{id}/reactivate` -> `{ id, membership_id, user_id, status: "ACTIVE" }`
  - `GET /api/v1/provider/workers` items include `suspended_until`, `suspension_reason`, `is_suspended`.

- [ ] **Step 1: Add migration for `suspended_until` and `suspension_reason` on `users` and `memberships`**
- [ ] **Step 2: Update `User` and `Membership` fillable/casts**
- [ ] **Step 3: Implement `suspendWorker` and `reactivateWorker` in `WorkerInvitationController` (resolving by `membership.id` or `user_id`, revoking `AuthSession`s, incrementing `authz_version`) and enrich `listWorkers`/`getWorker`**
- [ ] **Step 4: Update `AuthController::login` and `AuthenticateIdentitySession` to auto-unsuspend expired `suspended_until` or reject login with 403 + Indonesian reactivation date message**
- [ ] **Step 5: Register `/provider/workers/{id}/suspend` and `/provider/workers/{id}/reactivate` in `routes/api.php`**
- [ ] **Step 6: Run migration & PHPUnit feature tests for suspend, blocked login, and auto-expiry**

---

### Task 2: Backend — Individual Technician (`WORKER`) Rating & Summary (`after-sales-service` & `order-jasa-service`)

**Files:**
- Create: `backend/services/after-sales-service/database/migrations/2026_12_02_000001_add_worker_target_type_to_review_entries.php`
- Modify: `backend/services/order-jasa-service/app/Http/Controllers/InternalOrderJasaController.php`
- Modify: `backend/services/order-jasa-service/app/Http/Controllers/ProviderOrderController.php`
- Modify: `backend/services/order-jasa-service/routes/api.php`
- Modify: `backend/services/after-sales-service/app/Domain/AfterSales/Contracts/OrderEligibilityDto.php`
- Modify: `backend/services/after-sales-service/app/Domain/AfterSales/Integrations/HttpOrderEligibilityVerifier.php`
- Modify: `backend/services/after-sales-service/app/Domain/AfterSales/Reviews/ReviewService.php`
- Modify: `backend/services/after-sales-service/app/Http/Controllers/Api/BusinessReviewController.php`
- Test: `backend/services/after-sales-service/tests/Feature/WorkerReviewTest.php`

**Interfaces:**
- Produces:
  - `InternalOrderJasaController::show` includes `worker_id` & `worker_name` even in `projection=eligibility`.
  - `GET /api/v1/order-jasa/provider/service-analytics` -> per-service counts (`total_ordered`, `completed_count`, `diagnosis_only_count`, `cancelled_early_count`, `in_progress_count`, `conversion_rate`, `total_revenue`).
  - `POST /api/v1/after-sales/reviews` accepts `target_type: "WORKER"` for `SERVICE` orders.
  - `GET /api/v1/after-sales/business/reviews` summary includes `worker_average_rating`, `worker_total_ratings`, and `worker_ratings: Array<{ worker_id, average_rating, total_reviews, low_rating_count }>`.

- [ ] **Step 1: Update `InternalOrderJasaController::show` to include `worker_id` and `worker_name` from `booking.activeAssignment.attempt`**
- [ ] **Step 2: Add `serviceAnalytics` endpoint to `ProviderOrderController` and route in `order-jasa-service/routes/api.php`**
- [ ] **Step 3: Add migration in `after-sales-service` expanding `review_entries.target_type` enum to include `'WORKER'`**
- [ ] **Step 4: Update `OrderEligibilityDto`, `HttpOrderEligibilityVerifier`, `ReviewService`, and `BusinessReviewController` to accept, validate, summarize, and allow replies on `WORKER` reviews**
- [ ] **Step 5: Run migration & PHPUnit tests verifying `WORKER` review creation and summary aggregation**

---

### Task 3: Frontend API Clients & Domain Helpers (`servioApi`, `afterSalesApi`, `orderJasaApi`, `useOrderJasa`, `OrderReviewModal`, `/reviews/[orderId]`)

**Files:**
- Modify: `src/lib/servioApi.ts` (`ApiWorker` suspension fields + `providerApi.suspendWorker`, `providerApi.reactivateWorker`)
- Modify: `src/lib/afterSalesApi.ts` (`WORKER` target type + `worker_ratings` summary)
- Modify: `src/lib/orderJasaApi.ts` & `src/features/order-jasa/hooks/useOrderJasa.ts` (service analytics fetch + warranty status helper + `SELESAI_GARANSI` & `RIWAYAT_SELESAI_BATAL` tab categorization)
- Modify: `src/components/features/afterSales/OrderReviewModal.tsx` (add 3rd star rating block for `Teknisi Pelaksana`)
- Modify: `src/app/(customer)/reviews/[orderId]/page.tsx` (add 3rd star rating block for `Teknisi Pelaksana`)

**Interfaces:**
- Produces:
  - `providerApi.suspendWorker(id, { reason, duration_days?, suspended_until? })`
  - `providerApi.reactivateWorker(id)`
  - `getServiceOrderWarrantyState(order, activeClaims)`: `{ hasWarranty, isActive, isClaimed, daysRemaining, expiresAt }`
  - `computeServiceFunnelAnalytics(orders)`: per-service metrics array for Dashboard & Katalog Layanan.

- [ ] **Step 1: Extend `servioApi.ts`, `afterSalesApi.ts`, and `orderJasaApi.ts` types & methods**
- [ ] **Step 2: Add warranty status calculation helper & per-service funnel aggregator**
- [ ] **Step 3: Update `OrderReviewModal` and customer review page to capture optional/default `WORKER` rating when `workerId` is present on service orders**

---

### Task 4: Shared Provider Design System Primitives (`DataTable`, `SlideOverDrawer`, `ProviderCharts`, `Navigation`)

**Files:**
- Create: `src/components/ui/DataTable.tsx` (Sticky header, scrollable body, page-size selector `10/25/50`, pagination footer, loading skeleton, empty state, row className callback)
- Modify: `src/components/ui/Drawer.tsx` (support `size?: "md" | "lg" | "xl"` on right-side slide-over drawer)
- Create: `src/components/provider/ProviderCharts.tsx` (5 clean SVG/HTML interactive visualization components with hover tooltips & threshold lines)
- Modify: `src/config/navigation.ts` (9 Indonesian menu items across 4 sections for `SERVICE_PROVIDER`)

- [ ] **Step 1: Build `DataTable` component with sticky header, row limit selector, pagination, skeleton & empty states**
- [ ] **Step 2: Enhance `Drawer` right-position width options (`max-w-md` / `max-w-xl` / `max-w-2xl`)**
- [ ] **Step 3: Build `ProviderCharts` (Tren Omzet & Pesanan, Corong Layanan Dipesan vs Diagnosis, Donat Status & Garansi, Grafik Rating Teknisi + Garis Batas 3.0, Komparasi Klaim & Bintang Ulasan)**
- [ ] **Step 4: Update `CANONICAL_NAVIGATION_SECTIONS.SERVICE_PROVIDER` and `CANONICAL_NAVIGATION.SERVICE_PROVIDER` to the 9 unified Indonesian menu items**

---

### Task 5: Overhaul `Dasbor Analitik` (`/provider/dashboard`) — 100% Visual Charts

**Files:**
- Modify: `src/app/(business)/provider/dashboard/page.tsx`

- [ ] **Step 1: Replace multi-tab bloated dashboard with clean 100% visual layout (Header + Status Switcher, 4 compact KPI cards, 5 interactive charts fed by live orders, service funnel, warranties, technician ratings, and reviews)**
- [ ] **Step 2: Ensure zero English jargon, zero `pekerja`/`penyerapan`, and clean closed-store state**

---

### Task 6: Overhaul `Pesanan & Penugasan` (`/provider/orders`) — Table, Warranty Coloring, 7 Tabs & Slide-Over Drawer

**Files:**
- Modify: `src/app/(business)/provider/orders/page.tsx`
- Create: `src/features/order-jasa/components/provider/ProviderOrderDrawer.tsx`

- [ ] **Step 1: Replace `ServiceOrderCard` list with `DataTable` (sticky header, 10/25/50 limit, pagination)**
- [ ] **Step 2: Implement 7 tabs (`Semua`, `Pesanan Masuk`, `Perlu Penugasan`, `Otorisasi & Verifikasi`, `Sedang Dikerjakan`, `Selesai (Garansi Aktif)`, `Riwayat Selesai & Batal`)**
- [ ] **Step 3: Apply soft emerald row tint + left emerald accent + `Garansi Aktif • Sisa X Hari` badge for active warranty orders; neutral styling for expired warranty; purple/amber highlight for active warranty claim**
- [ ] **Step 4: Build `ProviderOrderDrawer` (`Drawer position="right"`) displaying full timeline, customer/address, diagnosis & cost breakdown, before/after proof photos, and inline actions (Terima, Tolak, Tugaskan Teknisi, Otorisasi Biaya, Verifikasi Hasil)**

---

### Task 7: Overhaul `Manajemen Teknisi` (`/provider/workers`) — Table, Rating Column & Timed Suspension Modal

**Files:**
- Modify: `src/app/(business)/provider/workers/page.tsx`

- [ ] **Step 1: Convert 3-column technician cards to `DataTable` (sticky header, pagination, 10/25/50 limit)**
- [ ] **Step 2: Add `Rating Pelanggan` column (from live `WORKER` reviews + low-rating warning badge < 3.0) and `Status Akun & Penangguhan` column**
- [ ] **Step 3: Add `Tangguhkan Akun` modal (preset durations: 3, 7, 14, 30 days or custom date + reason) and `Pulihkan Akses` action**
- [ ] **Step 4: Upgrade `Rekap Pekerjaan Bulanan` table to use `DataTable` + right-side `Drawer` for technician order breakdown**
- [ ] **Step 5: Standardize all copy to Indonesian `Teknisi`**

---

### Task 8: Overhaul `Katalog & Performa Layanan` (`/provider/services` + Legacy `/provider/taxonomy-request` Redirect)

**Files:**
- Modify: `src/app/(business)/provider/services/page.tsx`
- Modify: `src/app/(business)/provider/taxonomy-request/page.tsx` (redirect cleanly to `/provider/services?tab=usulan`)

- [ ] **Step 1: Restructure into 3 tabs (`Daftar Layanan`, `Performa & Pemesanan Layanan`, `Usulan Kategori Baru`)**
- [ ] **Step 2: Remove card-grid toggle and duplicate status dropdown; use unified `DataTable` with sticky header & pagination for all 3 tabs**
- [ ] **Step 3: Implement `Performa & Pemesanan Layanan` table (Total Dipesan, Hanya Diagnosis, Selesai Tuntas, Batal Awal, Rasio Konversi %, Total Pendapatan) + right-side `Drawer` for service details**
- [ ] **Step 4: Integrate category/subcategory proposal modal + proposal history `DataTable` into Tab 3**

---

### Task 9: Overhaul `Klaim & Garansi` & `Ulasan Pelanggan` (`/provider/warranty`, `/provider/reviews`, Legacy Redirects)

**Files:**
- Modify: `src/app/(business)/provider/warranty/page.tsx`
- Modify: `src/app/(business)/provider/warranty/requests/page.tsx` (redirect to `/provider/warranty?tab=klaim`)
- Modify: `src/app/(business)/provider/reviews/page.tsx`

- [ ] **Step 1: Replace multi-layered claim cards in `/provider/warranty` with `DataTable` (sub-filters: Semua, Perbaikan Ulang Rp0, Pengembalian Dana, Lewat Batas 72 Jam) + right-side `Drawer` for evidence, resolution timeline, and decision actions**
- [ ] **Step 2: Standardize Paket Aturan Garansi tab in clean Indonesian table**
- [ ] **Step 3: Replace review cards in `/provider/reviews` with `DataTable` (filters: Semua, Layanan, Bengkel, Teknisi, Belum Dibalas + Star filter) + right-side `Drawer` for reading review & submitting official reply**

---

### Task 10: Overhaul `Keuangan & Dompet`, `Chat Operasional`, & `Pengaturan Bengkel` (`/provider/spay`, `/provider/chat`, `/provider/profile`, Legacy Redirects)

**Files:**
- Modify: `src/components/features/spay/ProviderSPayView.tsx` (remove demo switcher, 100% Indonesian labels, uniform `DataTable` across all 4 tabs)
- Modify: `src/app/(business)/provider/chat/page.tsx` / chat labels if needed
- Modify: `src/app/(business)/provider/profile/page.tsx` (5 unified tabs: `Identitas & Kontak`, `Alamat & Area Jangkauan`, `Jam Buka & Aturan Reservasi`, `Kebijakan SOP & Otorisasi`, `Dokumen Legalitas` table)
- Modify: `src/app/(business)/provider/service-area/page.tsx`, `hours/page.tsx`, `booking-settings/page.tsx`, `configuration/page.tsx`, `notifications/page.tsx` (clean redirects to `/provider/profile?tab=...` or Indonesian cleanup)

- [ ] **Step 1: Overhaul `ProviderSPayView` so all 4 tabs use `DataTable` with Indonesian column headers and zero demo switcher**
- [ ] **Step 2: Consolidate `Pengaturan Bengkel` (`/provider/profile`) with embedded Area Jangkauan table, Jam Buka Senin-Minggu + Aturan Reservasi, Kebijakan SOP & Otorisasi, and Dokumen Legalitas `DataTable`**
- [ ] **Step 3: Redirect legacy standalone settings routes to the corresponding `/provider/profile?tab=...` tabs**

---

### Task 11: Verification & Build Check

- [ ] **Step 1: Run `npm run build` / TypeScript check to verify zero compile or type errors**
- [ ] **Step 2: Run backend PHPUnit tests (`identity-service`, `after-sales-service`, `order-jasa-service`)**
- [ ] **Step 3: Start app and visually inspect key Provider routes & Customer review modal, checking mobile responsiveness, sticky headers, pagination, right drawers, active-warranty row highlighting, charts, and 100% Indonesian copy**
