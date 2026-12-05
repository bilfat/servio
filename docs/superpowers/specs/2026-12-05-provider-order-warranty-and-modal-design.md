# Provider Order-to-Warranty Integration & Modal Conversion Design

**Date:** 2026-12-05
**Role:** Service Provider (`provider`)
**Related:** `2026-12-05-merchant-order-warranty-link-design.md`

## Problem Statement

1. **Unlinked Order-to-Warranty Flow:** While Provider order tables already fetch real service orders via `GET /api/v1/order-jasa/provider/orders`, the Provider portal currently calculates warranty status locally (`completedAt + warrantyDurationDays`) without syncing `GET /api/v1/after-sales/business/warranties` or `useAfterSales` cases. As a result:
   - Order rows do not surface active warranty claims/refunds or link directly to Warranty Claims.
   - Completed orders are fragmented into two tabs (`Selesai (Garansi Aktif)` and `Riwayat Selesai & Batal`) instead of 1 unified `Selesai` tab with clear sub-filters like Merchant.
   - `/provider/warranty` lacks a `Daftar Garansi Pesanan` tab and two-way `Lihat Pesanan` navigation links.
2. **Side Slide-Over Drawers:** Five detail views in the Provider portal currently slide open from the right (`Drawer`), which users find cramped/uncomfortable compared to centered pop-up `Modal` dialogs.

## Approved Design Decisions

1. **Unified `Selesai` Tab + Option B Sub-filters on `/provider/orders`:**
   - Replace split `SELESAI_GARANSI` & `RIWAYAT` tabs with unified **`Selesai`** (`SELESAI`) + **`Dibatalkan`** (`BATAL`).
   - Add Option B sub-filters inside `SELESAI`: **Semua Selesai**, **Garansi Aktif**, and **Ada Pengajuan Klaim** with live counters.
   - Fetch real `afterSalesApi.business.getWarranties({ per_page: 200 })` alongside `useAfterSales()` cases and index by `orderId` / `orderNumber`.
   - Render **"Garansi & Pengajuan"** column inside `SELESAI` showing active warranty countdown OR active claim status badge (`Ada Klaim · #CLM-...`), with direct `<Link>` to `/provider/warranty?tab=...&search=...`.
   - Use subtle full-tint row highlights (`bg-amber-50/55` when active claim exists; `bg-emerald-50/35` when active warranty exists, avoiding one-sided `border-l-4` bars per `impeccable` craft floor).
   - Support `?tab=...&search=...` query parameters so `Lihat Pesanan` lands directly on the target order.

2. **Two-Way Links & `Daftar Garansi Pesanan` on `/provider/warranty`:**
   - Add **`Daftar Garansi Pesanan`** (`warranties`) tab backed by `afterSalesApi.business.getWarranties({ per_page: 200 })` and shared `DataTable` with status filter pills (*Semua Pesanan Bergaransi*, *Garansi Aktif*, *Ada Pengajuan Klaim*, *Garansi Berakhir*).
   - Add clickable `Order #...` links + **"Lihat Pesanan"** buttons across *Daftar Garansi Pesanan*, *Klaim Perbaikan*, and *Pengajuan Pengembalian Dana* rows navigating to `/provider/orders?tab=SELESAI&search=...`.
   - Add **"Proses Klaim"** action button on claimed entitlements jumping to `klaim` or `refund` filtered to that order.
   - Support `?tab=...&search=...` (and `?order=...`) query parameters.

3. **Convert All 5 Provider Side-Slide Drawers to Centered `Modal` Pop-ups:**
   - **`ProviderOrderModal` (replacing slide-over in `ProviderOrderDrawer.tsx`)**: Convert `<Drawer>` to `<Modal size="3xl">` displaying full customer/address details, schedule & worker, complaint & diagnosis findings, cost breakdown, AND a **Status Garansi & Pengajuan Purnajual** card with direct action links to `/provider/warranty`. Remove secondary "Buka Halaman Penuh" redirection emphasis so everything stays accessible inside the centered pop-up.
   - **Warranty Claim Detail (`/provider/warranty`)**: Convert `<Drawer>` to `<Modal size="xl">`.
   - **Technician Detail & Monthly Recap (`/provider/workers`)**: Convert both `<Drawer>` components to centered `<Modal size="xl">`.
   - **Review Detail & Reply (`/provider/reviews`)**: Convert `<Drawer>` to `<Modal size="lg">`.
   - **Service Performance Detail (`ServicePerformanceTab.tsx`)**: Convert `<Drawer>` to `<Modal size="lg">`.

4. **Backend Assurance (`after-sales-service`):**
   - Add Provider (`SERVICE` entitlement) coverage test in `BusinessWarrantyTrackingTest.php` verifying `GET /api/v1/after-sales/business/warranties` works identically for Provider organizations.
