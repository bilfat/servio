"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  Storefront,
  CurrencyCircleDollar,
  ClipboardText,
  Package,
  Star,
  ArrowsClockwise,
  CheckCircle,
  TrendUp,
  ChartPie,
  Users,
  ShieldCheck,
  ArrowRight,
  Stack,
  FileText,
} from "@phosphor-icons/react";
import {
  DonutBreakdownChart,
  RevenueVolumeComboChart,
  StockComparisonGroupedBarChart,
  StarRatingDistributionBarChart,
  DonutSegment,
} from "@/components/merchant/MerchantCharts";
import { useMerchantOperations, MerchantStoreStatus } from "@/features/merchant/useMerchantOperations";
import { useOrderBarang } from "@/features/order-barang/hooks/useOrderBarang";
import { useAfterSales } from "@/features/afterSales/useAfterSales";
import { MockMerchantOrder } from "@/types/order-barang";
import { Badge } from "@/components/ui/Badge";
import { Toast } from "@/components/feedback/Toast";
import { SPayBalanceCard } from "@/components/features/spay/SPayBalanceCard";
import { useSPay } from "@/features/spay/spay.frontend-provider";
import { financeServiceApi, MerchantSPayAccount } from "@/lib/financeServiceApi";
import { afterSalesApi, ReviewEntryDto, BusinessReviewSummary } from "@/lib/afterSalesApi";
import { merchantStockApi, MerchantStockSummaryRow } from "@/lib/servioApi";

type SalesTimeframe = "7_DAYS" | "30_DAYS";

export default function MerchantDashboardPage() {
  const { summary: spaySummary, isBalanceVisible, toggleBalanceVisibility } = useSPay();
  const [merchantSPay, setMerchantSPay] = useState<MerchantSPayAccount | null>(null);
  const [salesTimeframe, setSalesTimeframe] = useState<SalesTimeframe>("7_DAYS");
  const [stockSummary, setStockSummary] = useState<MerchantStockSummaryRow[]>([]);
  const [reviews, setReviews] = useState<ReviewEntryDto[]>([]);
  const [reviewSummary, setReviewSummary] = useState<BusinessReviewSummary | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const { storeStatus, updateStoreStatus, products } = useMerchantOperations();
  const { merchantOrders, merchantOrdersByTab, syncBackendOrders, isLoadingBackend } = useOrderBarang();
  const { cases } = useAfterSales();

  const loadAnalytics = useCallback(async () => {
    try {
      const [spayRes, revRes, stockRes] = await Promise.allSettled([
        financeServiceApi.merchant.getSpay("0c1467e7-af68-4b26-ae84-daa41d51aed0"),
        afterSalesApi.business.getReviews({ per_page: 100 }),
        merchantStockApi.summary(),
        syncBackendOrders(),
      ]);

      if (spayRes.status === "fulfilled" && spayRes.value?.data) {
        setMerchantSPay(spayRes.value.data);
      }
      if (revRes.status === "fulfilled" && revRes.value?.success) {
        if (revRes.value.meta?.summary) {
          setReviewSummary(revRes.value.meta.summary);
        }
        if (Array.isArray(revRes.value.data)) {
          setReviews(revRes.value.data);
        }
      }
      if (stockRes.status === "fulfilled" && Array.isArray(stockRes.value?.data)) {
        setStockSummary(stockRes.value.data);
      }
    } catch {
      // fallback gracefully
    }
  }, [syncBackendOrders]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const statusConfig: Record<
    MerchantStoreStatus,
    { label: string; bg: string; text: string; dot: string }
  > = {
    ONLINE_ACCEPTING: {
      label: "Buka - Menerima Pesanan",
      bg: "bg-emerald-50 border-emerald-200",
      text: "text-emerald-700",
      dot: "bg-emerald-500",
    },
    BUSY_DELAYED: {
      label: "Sibuk - Antrean Pengemasan",
      bg: "bg-amber-50 border-amber-200",
      text: "text-amber-700",
      dot: "bg-amber-500",
    },
    TEMPORARY_CLOSED: {
      label: "Tutup Sementara",
      bg: "bg-rose-50 border-rose-200",
      text: "text-rose-700",
      dot: "bg-rose-500",
    },
  };
  const currentCfg = statusConfig[storeStatus];

  const getBuyerType = useCallback((order: MockMerchantOrder) => {
    const isTech =
      order.customerName?.toLowerCase().includes("teknisi") ||
      order.customerName?.toLowerCase().includes("bengkel") ||
      order.customerNote?.toLowerCase().includes("teknisi") ||
      order.items.some((it) => it.quantity >= 3);
    return isTech ? "TECHNICIAN" : "RETAIL";
  }, []);

  // 1. Dynamic Sales Trend Chart Data
  const salesChartData = useMemo(() => {
    if (salesTimeframe === "7_DAYS") {
      const dayNames = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
      const buckets: { label: string; dateStr: string; revenueIdr: number; orderCount: number }[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        buckets.push({
          label: dayNames[d.getDay()],
          dateStr: d.toISOString().slice(0, 10),
          revenueIdr: 0,
          orderCount: 0,
        });
      }
      merchantOrders.forEach((o) => {
        if (o.status === "CANCELLED" || o.paymentStatus === "PENDING" || o.paymentStatus === "FAILED" || o.paymentStatus === "EXPIRED") return;
        const dt = (o.paidAt || o.createdAt || "").slice(0, 10);
        const match = buckets.find((b) => b.dateStr === dt);
        if (match) {
          match.revenueIdr += o.totalAmount || 0;
          match.orderCount += 1;
        }
      });
      return buckets.map(({ label, revenueIdr, orderCount }) => ({ label, revenueIdr, orderCount }));
    }

    const weeks = [
      { label: "Minggu 1", minDays: 21, maxDays: 30, revenueIdr: 0, orderCount: 0 },
      { label: "Minggu 2", minDays: 14, maxDays: 21, revenueIdr: 0, orderCount: 0 },
      { label: "Minggu 3", minDays: 7, maxDays: 14, revenueIdr: 0, orderCount: 0 },
      { label: "Minggu 4", minDays: 0, maxDays: 7, revenueIdr: 0, orderCount: 0 },
    ];
    const nowMs = Date.now();
    merchantOrders.forEach((o) => {
      if (o.status === "CANCELLED" || o.paymentStatus === "PENDING" || o.paymentStatus === "FAILED" || o.paymentStatus === "EXPIRED") return;
      const diffDays = Math.floor((nowMs - new Date(o.paidAt || o.createdAt).getTime()) / (1000 * 60 * 60 * 24));
      const target = weeks.find((w) => diffDays >= w.minDays && diffDays < w.maxDays);
      if (target) {
        target.revenueIdr += o.totalAmount || 0;
        target.orderCount += 1;
      }
    });
    return weeks.map(({ label, revenueIdr, orderCount }) => ({ label, revenueIdr, orderCount }));
  }, [merchantOrders, salesTimeframe]);

  const periodTotalSales = salesChartData.reduce((s, b) => s + b.revenueIdr, 0);
  const periodOrderCount = salesChartData.reduce((s, b) => s + b.orderCount, 0);

  // 2. Order Status Donut Data
  const orderStatusSegments = useMemo<DonutSegment[]>(() => [
    { key: "masuk", label: "Masuk (Siap Proses)", count: merchantOrdersByTab.MASUK.length, color: "#0F4C81" },
    { key: "diproses", label: "Diproses / Dikemas", count: merchantOrdersByTab.DIPROSES.length, color: "#3B82F6" },
    { key: "dikirim", label: "Dalam Pengiriman", count: merchantOrdersByTab.DIKIRIM.length, color: "#8B5CF6" },
    { key: "tiba", label: "Tiba di Tujuan", count: merchantOrdersByTab.TIBA.length, color: "#14B8A6" },
    { key: "selesai", label: "Selesai", count: merchantOrdersByTab.SELESAI.length, color: "#10B981" },
    { key: "belum-bayar", label: "Belum Bayar", count: merchantOrdersByTab.BELUM_BAYAR?.length || 0, color: "#F59E0B" },
    { key: "batal", label: "Dibatalkan", count: merchantOrdersByTab.BATAL.length, color: "#E11D48" },
  ], [merchantOrdersByTab]);

  // 3. Inventory Sold vs Available Chart, Stock Health Donut & Top Products
  const stockStats = useMemo(() => {
    const totalAvailable = stockSummary.reduce((sum, s) => sum + (s.available_qty || 0), 0);
    const totalSold = stockSummary.reduce((sum, s) => sum + (s.sold_qty || 0), 0);
    const healthyCount = stockSummary.filter((s) => (s.available_qty || 0) > 5).length;
    const lowCount = stockSummary.filter((s) => (s.available_qty || 0) > 0 && (s.available_qty || 0) <= 5).length;
    const emptyCount = stockSummary.filter((s) => (s.available_qty || 0) <= 0).length;
    const criticalCount = lowCount + emptyCount;

    const topItems = [...stockSummary]
      .sort((a, b) => b.sold_qty - a.sold_qty || a.available_qty - b.available_qty)
      .slice(0, 6);

    const healthSegments: DonutSegment[] = [
      { key: "safe", label: "Stok Aman (> 5 unit)", count: healthyCount, color: "#10B981" },
      { key: "low", label: "Stok Menipis (1-5 unit)", count: lowCount, color: "#F59E0B" },
      { key: "empty", label: "Stok Habis (0 unit)", count: emptyCount, color: "#E11D48" },
    ];

    return { totalAvailable, totalSold, criticalCount, topItems, healthSegments };
  }, [stockSummary]);

  // 4. Buyer Segmentation Donut (Mitra Teknisi vs Konsumen Reguler)
  const buyerSplitSegments = useMemo<DonutSegment[]>(() => {
    let tech = 0;
    let retail = 0;
    merchantOrders.forEach((o) => {
      if (o.status === "CANCELLED") return;
      if (getBuyerType(o) === "TECHNICIAN") tech += 1;
      else retail += 1;
    });
    return [
      { key: "tech", label: "Mitra Teknisi & Bengkel", count: tech, color: "#0F4C81" },
      { key: "retail", label: "Pembeli Reguler", count: retail, color: "#10B981" },
    ];
  }, [merchantOrders, getBuyerType]);

  // 5. Star Rating Distribution (1-5) & After-Sales Claims Donut
  const ratingDistribution = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    reviews.forEach((r) => {
      const star = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 0)));
      counts[star] = (counts[star] || 0) + 1;
    });
    return [5, 4, 3, 2, 1].map((star) => ({
      star,
      count: counts[star] || 0,
    }));
  }, [reviews]);

  const afterSalesStats = useMemo(() => {
    const merchantCases = cases.filter((c) => c.organizationType === "MERCHANT");
    const pending = merchantCases.filter((c) => ["SUBMITTED", "UNDER_REVIEW", "AWAITING_RETURN", "IN_RESOLUTION"].includes(c.mainStatus)).length;
    const completed = merchantCases.filter((c) => c.mainStatus === "COMPLETED").length;
    const rejected = merchantCases.filter((c) => ["REJECTED", "CANCELLED"].includes(c.mainStatus)).length;
    const segments: DonutSegment[] = [
      { key: "active", label: "Aktif Ditangani", count: pending, color: "#F59E0B" },
      { key: "done", label: "Selesai", count: completed, color: "#10B981" },
      { key: "rejected", label: "Ditolak / Batal", count: rejected, color: "#E11D48" },
    ];
    return { total: merchantCases.length, pending, completed, rejected, segments };
  }, [cases]);

  const storeRating = reviewSummary?.business_average_rating ?? 0;
  const productRating = reviewSummary?.item_average_rating ?? 0;

  return (
    <div className="min-h-screen bg-slate-50/50 pb-20 font-body space-y-6">
      {/* Top Operational Store Controls */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-20 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="p-1.5 rounded-xl bg-sky-50 text-[#0F4C81] border border-sky-200">
                <Storefront size={20} weight="bold" />
              </span>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 font-heading">
                Dasbor Analitik Toko
              </h1>
              <Badge variant="neutral" size="sm" className="font-mono">
                #MCH-8821
              </Badge>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle size={12} weight="fill" />
                <span>Mitra Terverifikasi</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Visualisasi kinerja penjualan, arus pesanan, perputaran stok batch, dan reputasi toko secara menyeluruh.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold ${currentCfg.bg} ${currentCfg.text}`}>
              <span className={`w-2 h-2 rounded-full ${currentCfg.dot}`} />
              <span>{currentCfg.label}</span>
            </div>

            <select
              value={storeStatus}
              onChange={(e) => {
                const val = e.target.value as MerchantStoreStatus;
                updateStoreStatus(val);
                setToastMessage(`Status operasional toko diubah: ${statusConfig[val].label}`);
              }}
              className="text-xs bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 font-bold text-slate-700 cursor-pointer"
            >
              <option value="ONLINE_ACCEPTING">Buka (Normal)</option>
              <option value="BUSY_DELAYED">Mode Sibuk</option>
              <option value="TEMPORARY_CLOSED">Tutup Toko</option>
            </select>

            <button
              type="button"
              onClick={loadAnalytics}
              className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition cursor-pointer"
              title="Muat ulang data analitik"
            >
              <ArrowsClockwise size={16} className={isLoadingBackend ? "animate-spin text-[#0F4C81]" : ""} />
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Quick Links Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Link href="/merchant/orders" className="p-3.5 rounded-2xl bg-white border border-slate-200 hover:border-[#0F4C81] transition flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="p-2 rounded-xl bg-sky-50 text-[#0F4C81]">
                <ClipboardText size={18} weight="bold" />
              </span>
              <div>
                <p className="text-xs font-bold text-slate-900">Kelola Pesanan Toko</p>
                <p className="text-[11px] text-slate-500">
                  {merchantOrdersByTab.MASUK.length} baru masuk • {merchantOrdersByTab.DIPROSES.length} diproses
                </p>
              </div>
            </div>
            <ArrowRight size={15} className="text-slate-400" />
          </Link>

          <Link href="/merchant/stocks" className="p-3.5 rounded-2xl bg-white border border-slate-200 hover:border-[#0F4C81] transition flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="p-2 rounded-xl bg-amber-50 text-amber-700">
                <Stack size={18} weight="bold" />
              </span>
              <div>
                <p className="text-xs font-bold text-slate-900">Manajemen Stok Batch</p>
                <p className="text-[11px] text-slate-500">
                  {stockStats.criticalCount} varian stok kritis • {stockStats.totalAvailable} unit tersedia
                </p>
              </div>
            </div>
            <ArrowRight size={15} className="text-slate-400" />
          </Link>

          <Link href="/merchant/reports" className="p-3.5 rounded-2xl bg-white border border-slate-200 hover:border-[#0F4C81] transition flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="p-2 rounded-xl bg-emerald-50 text-emerald-700">
                <FileText size={18} weight="bold" />
              </span>
              <div>
                <p className="text-xs font-bold text-slate-900">Laporan Penjualan Lengkap</p>
                <p className="text-[11px] text-slate-500">Harian, bulanan, per produk &amp; unduh CSV</p>
              </div>
            </div>
            <ArrowRight size={15} className="text-slate-400" />
          </Link>
        </div>

        {/* S-Pay Balance Card */}
        <SPayBalanceCard
          balance={merchantSPay ? merchantSPay.available_idr : spaySummary.withdrawableBalance || 0}
          ownerType="MERCHANT"
          organizationName="Toko Suku Cadang Resmi"
          subtitle="Saldo Penjualan & Pencairan Toko"
          detailHref="/merchant/spay"
          isBalanceVisible={isBalanceVisible}
          onToggleVisibility={toggleBalanceVisibility}
        />

        {/* 4 Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">Omzet Periode Grafik</span>
              <span className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                <CurrencyCircleDollar size={18} weight="bold" />
              </span>
            </div>
            <p className="text-2xl font-black text-slate-900 font-mono mt-2">
              Rp {periodTotalSales.toLocaleString("id-ID")}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">{periodOrderCount} pesanan lunas tercatat</p>
          </div>

          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">Unit Terjual &amp; Stok Aktif</span>
              <span className="p-2 rounded-xl bg-sky-50 text-[#0F4C81]">
                <Package size={18} weight="bold" />
              </span>
            </div>
            <p className="text-2xl font-black text-[#0F4C81] font-heading mt-2">
              {stockStats.totalSold} <span className="text-xs font-semibold text-slate-500">Terjual</span>
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Sisa {stockStats.totalAvailable} unit di {products.length} katalog
            </p>
          </div>

          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">Antrean Pesanan Aktif</span>
              <span className="p-2 rounded-xl bg-blue-50 text-blue-600">
                <ClipboardText size={18} weight="bold" />
              </span>
            </div>
            <p className="text-2xl font-black text-slate-900 font-heading mt-2">
              {merchantOrdersByTab.MASUK.length + merchantOrdersByTab.DIPROSES.length}{" "}
              <span className="text-xs font-semibold text-slate-500">Pesanan</span>
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {merchantOrdersByTab.MASUK.length} menunggu konfirmasi toko
            </p>
          </div>

          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">Penilaian Toko &amp; Produk</span>
              <span className="p-2 rounded-xl bg-amber-50 text-amber-600">
                <Star size={18} weight="fill" />
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-2xl font-black text-slate-900 font-heading">
                {storeRating > 0 ? storeRating.toFixed(1) : "-"}
              </span>
              <span className="text-xs font-bold text-slate-500">/ 5.0</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Produk: {productRating > 0 ? productRating.toFixed(1) : "-"} • {reviews.length} total ulasan
            </p>
          </div>
        </div>

        {/* ROW 1: Tren Pendapatan & Volume Pesanan + Proporsi Status Pesanan */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-sky-50 text-[#0F4C81]">
                  <TrendUp size={18} weight="bold" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Tren Pendapatan &amp; Volume Pesanan</h2>
                  <p className="text-[11px] text-slate-500">Perbandingan nilai transaksi dan jumlah pesanan masuk per hari</p>
                </div>
              </div>

              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl shrink-0">
                <button
                  type="button"
                  onClick={() => setSalesTimeframe("7_DAYS")}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    salesTimeframe === "7_DAYS" ? "bg-white text-[#0F4C81] shadow-2xs" : "text-slate-600"
                  }`}
                >
                  7 Hari
                </button>
                <button
                  type="button"
                  onClick={() => setSalesTimeframe("30_DAYS")}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    salesTimeframe === "30_DAYS" ? "bg-white text-[#0F4C81] shadow-2xs" : "text-slate-600"
                  }`}
                >
                  30 Hari
                </button>
              </div>
            </div>

            <RevenueVolumeComboChart
              data={salesChartData}
              revenueLabel="Omzet Penjualan"
              orderLabel="Jumlah Pesanan"
              emptyMessage="Belum ada pesanan lunas pada periode ini."
            />
          </div>

          <div className="lg:col-span-5 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-blue-50 text-blue-700">
                  <ChartPie size={18} weight="duotone" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Proporsi Status Pesanan Toko</h2>
                  <p className="text-[11px] text-slate-500">Sebaran kondisi seluruh pesanan toko saat ini</p>
                </div>
              </div>
              <Link href="/merchant/orders" className="text-xs font-bold text-[#0F4C81] hover:underline shrink-0">
                Detail
              </Link>
            </div>

            <DonutBreakdownChart
              segments={orderStatusSegments}
              totalLabel="Total Pesanan"
              unitLabel="pesanan"
              emptyMessage="Belum ada pesanan masuk yang tercatat."
            />
          </div>
        </div>

        {/* ROW 2: Produk Terlaris vs Sisa Stok + Kesehatan Ketersediaan Stok Varian */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-amber-50 text-amber-700">
                  <Stack size={18} weight="bold" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Produk Terlaris vs Sisa Stok Aktif</h2>
                  <p className="text-[11px] text-slate-500">Perbandingan penjualan dengan ketersediaan batch stok pada varian teratas</p>
                </div>
              </div>
              <Link href="/merchant/stocks" className="text-xs font-bold text-[#0F4C81] hover:underline shrink-0">
                Kelola Stok
              </Link>
            </div>

            <StockComparisonGroupedBarChart items={stockStats.topItems} />
          </div>

          <div className="lg:col-span-5 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-emerald-50 text-emerald-700">
                  <Package size={18} weight="duotone" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Kesehatan Ketersediaan Stok Varian</h2>
                  <p className="text-[11px] text-slate-500">Rasio varian toko berdasarkan tingkat ketersediaan stok</p>
                </div>
              </div>
              <Link href="/merchant/stocks" className="text-xs font-bold text-[#0F4C81] hover:underline shrink-0">
                Isi Batch
              </Link>
            </div>

            <DonutBreakdownChart
              segments={stockStats.healthSegments}
              totalLabel="Varian Stok"
              unitLabel="varian"
              emptyMessage="Belum ada daftar varian stok produk."
            />
          </div>
        </div>

        {/* ROW 3: Segmentasi Pembeli Toko + Distribusi Bintang Ulasan & Penyelesaian Purnajual */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-sky-50 text-[#0F4C81]">
                  <Users size={18} weight="bold" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Segmentasi Pembeli Toko</h2>
                  <p className="text-[11px] text-slate-500">Kontribusi transaksi mitra teknisi dibanding pembeli reguler</p>
                </div>
              </div>
            </div>

            <DonutBreakdownChart
              segments={buyerSplitSegments}
              totalLabel="Pesanan Aktif"
              unitLabel="pesanan"
              emptyMessage="Belum ada segmentasi pembelian yang tercatat."
            />
          </div>

          <div className="lg:col-span-7 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-2xs space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 flex-wrap">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-amber-50 text-amber-600">
                  <Star size={18} weight="fill" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Distribusi Bintang Ulasan &amp; Penyelesaian Purnajual</h2>
                  <p className="text-[11px] text-slate-500">Tingkat kepuasan pembeli dan proporsi penyelesaian retur maupun refund</p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <Link href="/merchant/reviews" className="text-xs font-bold text-[#0F4C81] hover:underline">
                  Ulasan
                </Link>
                <Link href="/merchant/warranty" className="text-xs font-bold text-[#0F4C81] hover:underline">
                  Purnajual
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-800">Sebaran Rating Bintang ({reviews.length} ulasan)</p>
                <StarRatingDistributionBarChart rows={ratingDistribution} heightClass="h-44" />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800 inline-flex items-center gap-1.5">
                    <ShieldCheck size={14} className="text-purple-600" />
                    Penyelesaian Retur &amp; Refund
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-slate-500">
                    {afterSalesStats.total} kasus
                  </span>
                </div>
                <DonutBreakdownChart
                  segments={afterSalesStats.segments}
                  totalLabel="Total Kasus"
                  unitLabel="kasus"
                  emptyMessage="Belum ada pengajuan retur atau pengembalian dana."
                  compact
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {toastMessage && (
        <Toast message={toastMessage} type="success" onClose={() => setToastMessage(null)} />
      )}
    </div>
  );
}
