# Order-to-Warranty Two-Way Connection (Merchant Option B) — Design Spec

**Date:** 2026-12-05
**Status:** Approved by User (Option B + Daftar Garansi Pesanan tab)

## 1. Domain Flow Alignment
Warranty entitlements originate directly from completed orders (`order_warranty_entitlements`). When a customer purchases a product carrying a warranty template and completes the order, the warranty becomes active for that order (`ACTIVE`, `starts_at`, `expires_at`). When the customer submits a warranty claim, return, or refund against that order, the claim connects back to the order row and enters the After-Sales resolution tabs.

## 2. Backend (`after-sales-service`)
- Extract shared order sync helpers in `WarrantyService` (`syncGoodsOrdersCollection`, `syncServiceOrdersCollection`) so both `syncCustomerCompletedOrders` and new `syncOrganizationCompletedOrders(orgType, orgId)` share identical reconciliation logic cleanly.
- Add `WarrantyService::listBusinessEntitlements(string $orgType, string $orgId, ?string $state, ?string $search, int $perPage)` + shared `WarrantyTransformer` helper so customer & business warranty endpoints share identical payload formatting.
- Add `BusinessWarrantyController::index` at `GET /api/v1/after-sales/business/warranties` behind `after_sales.auth` + `after_sales.role:MERCHANT,PROVIDER,SERVICE_PROVIDER`.

## 3. Frontend Two-Way UX (`Merchant Orders` <-> `Purnajual & Garansi`)
- **API Client (`src/lib/afterSalesApi.ts`)**: Add `afterSalesApi.business.getWarranties(...)`.
- **`Pesanan Toko` (`/merchant/orders`)**:
  - Sync warranty entitlements (`business.getWarranties`) + active after-sales cases (`useAfterSales`).
  - Option B filter inside `SELESAI` tab: *Semua Selesai*, *Garansi Aktif*, *Ada Pengajuan Klaim*.
  - Table column **Garansi & Pengajuan** + colored row highlighting (`emerald` tint for active warranty, `amber/rose` tint for active claim/return) + deep-link buttons to **Purnajual & Garansi** (`?tab=returns&search=...`, `?tab=refunds&search=...`, or `?tab=warranties&search=...`).
  - Support `?tab=...&search=...` query params cleanly on page load and display linked warranty/claim card inside `MerchantOrderDetailModal`.
- **`Purnajual & Garansi` (`/merchant/warranty`)**:
  - Add **"Daftar Garansi Pesanan"** tab backed by `DataTable` (sticky header, 10/25/50 row limit, pagination) with status pills (*Aktif*, *Ada Klaim*, *Berakhir*), deep-links back to **Pesanan Toko** (`?tab=SELESAI&search=...`), and one-click jump to **Pengembalian Dana / Retur Barang** when a case exists.
  - Add **"Lihat Pesanan"** quick action on rows in *Pengembalian Dana* & *Retur Barang*, and support `?search=...` / `?caseId=...` deep-linking cleanly.
