# Merchant Overhaul Implementation Plan

1. **Backend (`product-service`)**:
   - Migration `2026_12_05_000001_create_product_stock_batches_table.php` (plus batch columns on `product_stock_adjustments` and backfill of existing variant stock into initial batches).
   - Model `ProductStockBatch` + updates to `ProductVariant` / `ProductStockAdjustment` / `ProductService` (`total_sold`, `sold_qty`, batch auto-creation when variant starts with initial stock).
   - `InternalProductController::reserveInventory` & `releaseInventory` updated to allocate/release FIFO across `product_stock_batches`.
   - `MerchantStockController` (`/v1/merchant/stocks/{summary,batches,batches/{id}/adjust,movements}`).
   - Feature tests `ProductStockBatchFifoTest.php` verifying multi-batch FIFO consumption, unique batch code per merchant, order cancellation release, manual damaged batch deduction, and sold count totals.
2. **Proxy & API Client (`next.config.ts`, `src/lib/servioApi.ts`, `src/config/navigation.ts`)**:
   - Proxy `/api/v1/merchant/stocks*` to port `8003`, add `isProductRoute` matcher & `merchantStockApi`.
   - Update `CANONICAL_NAVIGATION_SECTIONS.MERCHANT` & `CANONICAL_NAVIGATION.MERCHANT` with 13 consistent Indonesian menus.
3. **New Pages (`/merchant/stocks`, `/merchant/reports`) & Overhaul Existing Pages**:
   - Build `/merchant/stocks` (3 `DataTable` tabs + Add Batch modal + Manual Batch Adjustment modal).
   - Build `/merchant/reports` (Daily, Monthly, Per-Product charts + `DataTable` + CSV export).
   - Rebuild `/merchant/dashboard` (pure charts + KPIs, zero order/stock card lists).
   - Upgrade `/merchant/products`, `/merchant/orders`, `/merchant/warranty`, `/merchant/reviews`, `/merchant/taxonomy-request`, `/merchant/settlement`, `MerchantSPayView`, `/merchant/profile` to `DataTable` & consistent formal Indonesian copy.
4. **Verification**:
   - Run `product-service` PHPUnit tests + `npx tsc --noEmit` + `npm run build`.
