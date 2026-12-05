# Order-to-Warranty Two-Way Connection Implementation Plan

1. **Backend (`after-sales-service`)**:
   - Extract `WarrantyTransformer::transformEntitlement($entitlement)` helper and update `CustomerWarrantyController` to use it.
   - Refactor `WarrantyService` with shared `syncGoodsOrdersCollection` / `syncServiceOrdersCollection`, add `syncOrganizationCompletedOrders`, and add `listBusinessEntitlements`.
   - Create `BusinessWarrantyController` and register `GET /v1/after-sales/business/warranties` in `routes/api.php`.
   - Add feature tests in `BusinessWarrantyTrackingTest.php` verifying Merchant/Provider sees completed-order warranties, active vs claimed vs expired filtering, and cross-organization isolation.
2. **Frontend API & Modals**:
   - Add `afterSalesApi.business.getWarranties` in `src/lib/afterSalesApi.ts`.
   - Update `MerchantOrderDetailModal` in `MerchantFulfillmentModals.tsx` with optional warranty/claim summary section & action link.
3. **Merchant Orders Page (`src/app/(business)/merchant/orders/page.tsx`)**:
   - Implement Option B inside `SELESAI` tab (*Semua Selesai*, *Garansi Aktif*, *Ada Pengajuan Klaim*).
   - Add **Garansi & Pengajuan** table column, row color accents (`rowClassName`), `?tab` & `?search` deep-link support, and direct jump links to `/merchant/warranty`.
4. **Merchant Warranty Page (`src/app/(business)/merchant/warranty/page.tsx`)**:
   - Add **"Daftar Garansi Pesanan"** tab using `DataTable` + status filters (*Semua*, *Garansi Aktif*, *Ada Klaim*, *Garansi Berakhir*).
   - Support `?search` / `?caseId` query synchronization and bidirectional links back to `/merchant/orders`.
5. **Verification**:
   - Run `after-sales-service` PHPUnit test suite + `npx tsc --noEmit` + `npm run build`.
