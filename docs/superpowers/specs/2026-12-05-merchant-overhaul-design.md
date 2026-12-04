# Merchant Overhaul: FIFO Batch Inventory, Sales Reports & Table Architecture — Design Spec

**Date:** 2026-12-05
**Status:** Approved by User ("gasss")

## 1. Core Architectural Decisions
1. **Separation of Product Catalog vs Stock Management (Batch / Lot System)**:
   - **Catalog (`/merchant/products`)** owns product identity, category/subcategory, brand, media, warranty preset, variant definitions, and selling prices. It displays total available stock and total sold count (`sold_qty`).
   - **Stock Management (`/merchant/stocks`)** owns physical inventory batches (`product_stock_batches`): unique `batch_code` per merchant, `received_at`, `initial_qty`, `sold_qty`, `adjusted_out_qty`, `remaining_qty`, `supplier_name`, and `note`.
   - **Automatic FIFO Deduction**: On order checkout/reservation (`POST /internal/v1/product/inventory/reserve`), `product-service` locks active batches in oldest-first order (`ORDER BY received_at ASC, created_at ASC`), automatically consumes across batches (closing depleted batches and rolling over remainder to newer batches), logs each per-batch `ProductStockAdjustment` with `operation_id = order_id`, and returns `batch_allocations`. On cancellation release, it restores exact quantities back to the originating `batch_id` records.
   - **Manual Batch Adjustment**: Allowed strictly for non-sale warehouse corrections (damaged, expired, stock opname +/-) targeting a specific batch.
2. **Sales Reporting (`/merchant/reports`) & Pure Visual Dashboard (`/merchant/dashboard`)**:
   - **Dasbor Toko**: Pure visual analytics (4 KPI cards + interactive SVG charts for revenue/orders trend, order status funnel, top products vs stock & buyer segmentation, star rating distribution & claim ratios) plus store operational status toggle. No card-based order queues or low-stock card grids.
   - **Laporan Penjualan**: Daily, Monthly, and Per-Product sales breakdown with date/month filters, charts, sticky-header paginated tables, and CSV download.
3. **Standardized Table UX & Consistent Indonesian Copy**:
   - All operational lists (`Katalog Produk`, `Manajemen Stok`, `Laporan Penjualan`, `Pesanan Toko`, `Purnajual & Garansi` Refund & Return tabs, `Penilaian & Ulasan`, `Ajukan Kategori`, `Pencairan & Saldo`, `Dompet S-Pay`) use shared `DataTable` with sticky headers, `10/25/50` row limits, and pagination.
   - Formal Indonesian labels consistently applied across navigation and screens (*Dasbor Toko*, *Pencairan & Saldo*, *Pesan Pembeli*, *Penilaian & Ulasan*, *Pengembalian Dana*, *Kontak & Penanggung Jawab*).
