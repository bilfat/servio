# Merchant & Provider Recharts Dashboard Upgrade Design

**Date:** 2026-12-05
**Scope:** `/merchant/dashboard`, `/provider/dashboard`, shared/role chart components, and `ServicePerformanceTab` label cleanup.

## Design Goals

1. **Professional Interactive Charts (`recharts`):** Replace plain HTML/CSS bars and static SVGs across both Merchant and Provider dashboards with responsive, animated Recharts visualizations featuring clean axes, dashed horizontal gridlines, interactive hover tooltips, and accessible legends.
2. **Clear Indonesian Business Titles (No "Corong"):** Replace awkward literal terms like `"Corong Pemesanan per Layanan"` and `"Ringkasan Corong Pemesanan"` with clear operational titles (`"Performa Penyelesaian per Layanan"`, `"Ringkasan Penyelesaian Layanan"`).
3. **Complete Operational Coverage:**
   - **Merchant Dashboard (`/merchant/dashboard`):**
     1. *Tren Pendapatan & Volume Pesanan* (ComposedChart: Bar omzet Rp + Area/Line jumlah pesanan, 7 Hari / 30 Hari).
     2. *Proporsi Status Pesanan Toko* (PieChart donut dengan total di tengah + legenda persentase).
     3. *Produk Terlaris vs Sisa Stok Aktif* (Grouped Horizontal BarChart: Unit Terjual vs Sisa Stok FIFO).
     4. *Kesehatan Ketersediaan Stok Varian* (PieChart donut: Stok Aman > 5, Menipis 1–5, Habis 0).
     5. *Segmentasi Pembeli Toko* (PieChart donut: Mitra Teknisi vs Pembeli Reguler).
     6. *Distribusi Bintang Ulasan & Penyelesaian Purnajual* (BarChart 1–5 bintang + PieChart status kasus retur/refund + ringkasan garansi aktif).
   - **Provider Dashboard (`/provider/dashboard`):**
     1. *Tren Pendapatan Servis & Volume Pesanan* (ComposedChart: Bar omzet + Area/Line pesanan, 7 Hari / 30 Hari / 6 Bulan).
     2. *Status Pesanan & Perlindungan Garansi* (PieChart donut: Selesai Garansi Aktif, Selesai Non-Garansi, Sedang Dikerjakan, Dibatalkan).
     3. *Performa Penyelesaian per Layanan* (Stacked Horizontal BarChart: Selesai Tuntas, Hanya Diagnosis, Sedang Berjalan, Batal Sebelum Diagnosis).
     4. *Rating Pelanggan per Teknisi* (Horizontal BarChart dengan ReferenceLine batas evaluasi 3,0 bintang) + *Pembagian Beban Tugas Teknisi* (PieChart proporsi order per teknisi).
     5. *Sebaran Rating Ulasan & Status Klaim Garansi* (BarChart bintang 1–5 + PieChart status klaim menunggu/ditangani/selesai/ditolak).

## Visual & Accessibility Floor (`impeccable`)

- High-contrast `#0F4C81` (deep slate navy), `#10B981` (emerald), `#F59E0B` (amber), `#E11D48` (rose), `#0284C7` (sky), `#64748B` (slate) palette; text contrast >= 4.5:1.
- Clean custom React tooltip cards (white background, crisp border, shadow-md, tabular numerals) avoiding clipped edges.
- Graceful empty states when dataset has zero items or zero transactions.
- Zero `ResponsiveContainer` SSR hydration issues (`minWidth={0}` + fixed pixel height wrapper).

