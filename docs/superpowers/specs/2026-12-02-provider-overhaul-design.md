# Service Provider Portal Overhaul Design Specification

**Date:** 2026-12-02  
**Status:** Approved for Planning  
**Mode:** Operate (Back-Office Business Portal)

## 1. Intent & Goals
Overhaul the entire `SERVICE_PROVIDER` portal to be structured, informative, professional, table-first, and 100% consistent in formal Indonesian terminology.

### Key Requirements
1. **Navigation Consolidation (9 Menu Items in 4 Groups)**:
   - **Ringkasan Utama**: Dasbor Analitik
   - **Operasional & Layanan**: Pesanan & Penugasan, Katalog & Performa Layanan (includes Usulan Kategori tab), Manajemen Teknisi, Chat Operasional
   - **Purnajual & Reputasi**: Klaim & Garansi, Ulasan Pelanggan
   - **Keuangan & Pengaturan**: Keuangan & Dompet, Pengaturan Bengkel (includes Profil & Kontak, Alamat & Area Jangkauan, Jam Operasional & Aturan Reservasi, Kebijakan SOP & Otorisasi, Dokumen Legalitas)
2. **100% Visualization Dashboard**:
   - Remove long paragraphs, operational tables, worker card grids, and review card lists from the Dashboard.
   - Replace with 4 concise KPI cards + 5 visual interactive charts:
     1. Tren Pendapatan & Volume Pesanan (Combo Bar/Line Chart)
     2. Corong Pemesanan per Layanan: Dipesan vs Selesai Tuntas vs Hanya Sampai Diagnosis vs Batal Awal (Horizontal Stacked Bar Chart)
     3. Sebaran Status Pesanan & Perlindungan Garansi (Donut Chart)
     4. Visualisasi Rating & Kinerja per Teknisi with 3.0 threshold line (Horizontal Bar Chart)
     5. Tren Klaim Garansi & Sebaran Bintang Ulasan (Comparison Chart)
3. **Table-First Operational Management (Sticky Header + Pagination + Limit Selector)**:
   - Replace card lists across Pesanan & Penugasan, Manajemen Teknisi, Klaim & Garansi, Ulasan Pelanggan, Riwayat Mutasi Keuangan, Usulan Kategori, and Dokumen Legalitas with a standardized `DataTable` component.
   - Sticky table header inside a scrollable table container, row limit selector (`10`, `25`, `50`, default `10`), and pagination controls.
4. **Active Warranty Visual Distinction & Dedicated Tab on Orders**:
   - Add dedicated tab `Selesai (Garansi Aktif)` alongside `Semua`, `Pesanan Masuk`, `Perlu Penugasan`, `Otorisasi & Verifikasi`, `Sedang Dikerjakan`, and `Riwayat Selesai & Batal`.
   - Highlight completed orders with active warranty using a soft emerald row tint, emerald badge showing remaining warranty days (`Garansi Aktif • Sisa X Hari`), and distinct status badge when a warranty claim is ongoing.
5. **Right Slide-Over Drawer for Details**:
   - Clicking "Detail" / "Tinjau" on Orders, Warranty Claims, Reviews, Technicians, and Service Analytics opens a right-side `Drawer` (`position="right"`) without losing table scroll/filter/page state.
6. **Service Order Conversion Analytics (Ordered vs Diagnosis-Only)**:
   - Backend + Frontend aggregation per service offering showing total ordered, completed execution, diagnosis-only (cancelled post-diagnosis), early cancelled, conversion rate %, and revenue.
7. **Individual Technician (`WORKER`) Rating & Timed Manual Suspension**:
   - Enable `WORKER` target type in `after-sales-service` reviews and customer review UI (`OrderReviewModal` and `/reviews/[orderId]`).
   - Display technician rating & review count in Dashboard chart, Reviews table, and Technicians table.
   - Allow Provider to manually suspend a technician for a chosen duration (`duration_days` or custom `suspended_until`) with reason, revoking sessions and blocking login with clear expiry message until duration ends or Provider reactivates early.
8. **100% Consistent Indonesian Terminology**:
   - Standardize on `Teknisi` (never `pekerja`, `worker`, `workforce`, `penyerapan`) and eliminate mixed English jargon (`settlement`, `rework`, `after-sales`, `triage`, `standby`, `on duty`, `OTW`, `leaderboard`, `draft`, `archive`) across all Provider UI copy.

## 2. Constraints & Trade-offs
- **Legacy Routes**: Keep existing routes (`/provider/taxonomy-request`, `/provider/service-area`, `/provider/hours`, `/provider/booking-settings`, `/provider/configuration`, `/provider/warranty/requests`, `/provider/warranties`, `/provider/notifications`) redirecting cleanly to the consolidated tabs so bookmarks/deep-links do not break.
- **Zero-Regression on Customer/Worker Flows**: Customer review changes must preserve existing `SERVICE` + `PROVIDER` and `PRODUCT` + `MERCHANT` validation while allowing optional/present `WORKER` rating on completed `SERVICE` orders that have an assigned technician.
- **No Unnecessary Dependencies**: Build clean, accessible SVG/HTML charts directly in React + Tailwind CSS without adding third-party charting packages.
