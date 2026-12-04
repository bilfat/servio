"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Storefront,
  CurrencyCircleDollar,
  ClipboardText,
  Package,
  Star,
  ArrowsClockwise,
  CheckCircle,
  TrendUp,
  ChartBar,
  Users,
  ShieldCheck,
  ArrowRight,
  Stack,
  FileText,
} from "@phosphor-icons/react";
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
      const buckets: { label: string; dateStr: string; amount: number; orders: number }[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        buckets.push({
          label: dayNames[d.getDay()],
          dateStr: d.toISOString().slice(0, 10),
          amount: 0,
          orders: 0,
        });
      }
      merchantOrders.forEach((o) => {
        if (o.status === "CANCELLED" || o.paymentStatus === "PENDING" || o.paymentStatus === "FAILED" || o.paymentStatus === "EXPIRED") return;
        const dt = (o.paidAt || o.createdAt || "").slice(0, 10);
        const match = buckets.find((b) => b.dateStr === dt);
        if (match) {
          match.amount += o.totalAmount || 0;
          match.orders += 1;
        }
      });
      const max = Math.max(...buckets.map((b) => b.amount), 1);
      return buckets.map((b) => ({
        ...b,
        heightPct: b.amount > 0 ? Math.max(8, Math.round((b.amount / max) * 100)) : 4,
        isPeak: b.amount === max && b.amount > 0,
      }));
    }

    const weeks = [
      { label: "Minggu 1", minDays: 21, maxDays: 30, amount: 0, orders: 0 },
      { label: "Minggu 2", minDays: 14, maxDays: 21, amount: 0, orders: 0 },
      { label: "Minggu 3", minDays: 7, maxDays: 14, amount: 0, orders: 0 },
      { label: "Minggu 4", minDays: 0, maxDays: 7, amount: 0, orders: 0 },
    ];
    const nowMs = Date.now();
    merchantOrders.forEach((o) => {
      if (o.status === "CANCELLED" || o.paymentStatus === "PENDING" || o.paymentStatus === "FAILED" || o.paymentStatus === "EXPIRED") return;
      const diffDays = Math.floor((nowMs - new Date(o.paidAt || o.createdAt).getTime()) / (1000 * 60 * 60 * 24));
      const target = weeks.find((w) => diffDays >= w.minDays && diffDays < w.maxDays);
      if (target) {
        target.amount += o.totalAmount || 0;
        target.orders += 1;
      }
    });
    const max = Math.max(...weeks.map((w) => w.amount), 1);
    return weeks.map((w) => ({
      ...w,
      heightPct: w.amount > 0 ? Math.max(8, Math.round((w.amount / max) * 100)) : 4,
      isPeak: w.amount === max && w.amount > 0,
    }));
  }, [merchantOrders, salesTimeframe]);

  const periodTotalSales = salesChartData.reduce((s, b) => s + b.amount, 0);
  const periodOrderCount = salesChartData.reduce((s, b) => s + b.orders, 0);

  // 2. Order Status Funnel Data
  const orderFunnel = useMemo(() => {
    const stages = [
      { label: "Belum Bayar", count: merchantOrdersByTab.BELUM_BAYAR?.length || 0, color: "bg-amber-500" },
      { label: "Masuk (Siap Proses)", count: merchantOrdersByTab.MASUK.length, color: "bg-[#0F4C81]" },
      { label: "Diproses / Dikemas", count: merchantOrdersByTab.DIPROSES.length, color: "bg-blue-500" },
      { label: "Dikirim Kurir", count: merchantOrdersByTab.DIKIRIM.length, color: "bg-purple-500" },
      { label: "Tiba di Tujuan", count: merchantOrdersByTab.TIBA.length, color: "bg-teal-500" },
      { label: "Selesai", count: merchantOrdersByTab.SELESAI.length, color: "bg-emerald-500" },
      { label: "Dibatalkan", count: merchantOrdersByTab.BATAL.length, color: "bg-rose-500" },
    ];
    const maxCount = Math.max(1, ...stages.map((s) => s.count));
    return stages.map((s) => ({
      ...s,
      widthPct: s.count > 0 ? Math.max(6, Math.round((s.count / maxCount) * 100)) : 0,
    }));
  }, [merchantOrdersByTab]);

  // 3. Inventory Sold vs Available Chart & Top Products
  const stockStats = useMemo(() => {
    const totalAvailable = stockSummary.reduce((sum, s) => sum + (s.available_qty || 0), 0);
    const totalSold = stockSummary.reduce((sum, s) => sum + (s.sold_qty || 0), 0);
    const criticalCount = stockSummary.filter((s) => s.available_qty <= 5).length;

    const topItems = [...stockSummary]
      .sort((a, b) => b.sold_qty - a.sold_qty || a.available_qty - b.available_qty)
      .slice(0, 5);
    const maxItemVol = Math.max(1, ...topItems.map((i) => Math.max(i.sold_qty, i.available_qty)));

    return { totalAvailable, totalSold, criticalCount, topItems, maxItemVol };
  }, [stockSummary]);

  // 4. Buyer Segmentation (Mitra Teknisi vs Konsumen Retail)
  const buyerSplit = useMemo(() => {
    let tech = 0;
    let retail = 0;
    merchantOrders.forEach((o) => {
      if (o.status === "CANCELLED") return;
      if (getBuyerType(o) === "TECHNICIAN") tech += 1;
      else retail += 1;
    });
    const total = tech + retail;
    const techPct = total > 0 ? Math.round((tech / total) * 100) : 0;
    return { tech, retail, total, techPct, retailPct: total > 0 ? 100 - techPct : 0 };
  }, [merchantOrders, getBuyerType]);

  // 5. Star Rating Distribution (1-5) & After-Sales Claims Chart
  const ratingDistribution = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    reviews.forEach((r) => {
      const star = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 0)));
      counts[star] = (counts[star] || 0) + 1;
    });
    const total = reviews.length;
    return [5, 4, 3, 2, 1].map((star) => ({
      star,
      count: counts[star] || 0,
      pct: total > 0 ? Math.round(((counts[star] || 0) / total) * 100) : 0,
    }));
  }, [reviews]);

  const afterSalesStats = useMemo(() => {
    const merchantCases = cases.filter((c) => c.organizationType === "MERCHANT");
    const pending = merchantCases.filter((c) => ["SUBMITTED", "UNDER_REVIEW", "AWAITING_RETURN", "IN_RESOLUTION"].includes(c.mainStatus)).length;
    const completed = merchantCases.filter((c) => c.mainStatus === "COMPLETED").length;
    const rejected = merchantCases.filter((c) => c.mainStatus === "REJECTED").length;
    return { total: merchantCases.length, pending, completed, rejected };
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

        {/* ROW 1: Sales Trend Bar Chart + Order Status Funnel Chart */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Panel 1: Sales Trend */}
          <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-sky-50 text-[#0F4C81]">
                  <TrendUp size={18} weight="bold" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Visualisasi Tren Pendapatan Toko</h2>
                  <p className="text-[11px] text-slate-500">Perbandingan omzet dan volume transaksi per periode</p>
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

            <div className="h-52 flex items-end justify-between gap-3 pt-6 pb-2 px-2 border-b border-slate-100">
              {salesChartData.map((bar, idx) => (
                <div key={idx} className="flex-1 flex flex-col items-center justify-end h-full gap-1.5 group">
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity text-center pointer-events-none">
                    <span className="block text-[10px] font-mono font-bold text-[#0F4C81] bg-sky-50 px-1.5 py-0.5 rounded whitespace-nowrap">
                      Rp {bar.amount.toLocaleString("id-ID")}
                    </span>
                    <span className="text-[9px] text-slate-500">{bar.orders} order</span>
                  </div>
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${bar.heightPct}%` }}
                    transition={{ duration: 0.45 }}
                    className={`w-full max-w-[40px] rounded-t-xl ${
                      bar.isPeak ? "bg-[#0F4C81]" : "bg-sky-500/80 hover:bg-[#0F4C81]"
                    }`}
                  />
                  <span className="text-[11px] font-bold text-slate-600">{bar.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Panel 2: Order Funnel */}
          <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-blue-50 text-blue-700">
                  <ChartBar size={18} weight="bold" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Sebaran Status Pesanan</h2>
                  <p className="text-[11px] text-slate-500">Distribusi {merchantOrders.length} pesanan saat ini</p>
                </div>
              </div>
              <Link href="/merchant/orders" className="text-xs font-bold text-[#0F4C81] hover:underline">
                Detail
              </Link>
            </div>

            <div className="space-y-2.5">
              {orderFunnel.map((stage) => (
                <div key={stage.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">{stage.label}</span>
                    <span className="font-mono font-bold text-slate-900">{stage.count}</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      style={{ width: `${stage.widthPct}%` }}
                      className={`h-full rounded-full transition-all duration-500 ${stage.color}`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ROW 2: Top Product Inventory (Sold vs Remaining) + Buyer Segmentation & Rating Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Panel 3: Top Products Sold vs Remaining Stock */}
          <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-amber-50 text-amber-700">
                  <Stack size={18} weight="bold" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Perbandingan Terjual vs Sisa Stok Varian</h2>
                  <p className="text-[11px] text-slate-500">5 varian teratas berdasarkan unit terjual dan sisa batch aktif</p>
                </div>
              </div>
              <Link href="/merchant/stocks" className="text-xs font-bold text-[#0F4C81] hover:underline">
                Kelola Stok
              </Link>
            </div>

            {stockStats.topItems.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500">Belum ada data varian dan batch stok tercatat.</p>
            ) : (
              <div className="space-y-3.5">
                {stockStats.topItems.map((item) => {
                  const soldWidth = item.sold_qty > 0 ? Math.max(4, Math.round((item.sold_qty / stockStats.maxItemVol) * 100)) : 0;
                  const stockWidth = item.available_qty > 0 ? Math.max(4, Math.round((item.available_qty / stockStats.maxItemVol) * 100)) : 0;
                  return (
                    <div key={item.variant_id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-bold text-slate-800 truncate">
                          {item.product_name} ({item.variant_name})
                        </span>
                        <span className="text-[11px] font-mono shrink-0 text-slate-600">
                          Terjual <strong className="text-[#0F4C81]">{item.sold_qty}</strong> • Sisa{" "}
                          <strong className={item.available_qty <= 5 ? "text-amber-700" : "text-emerald-700"}>
                            {item.available_qty}
                          </strong>
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div style={{ width: `${soldWidth}%` }} className="h-full bg-[#0F4C81] rounded-full" />
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            style={{ width: `${stockWidth}%` }}
                            className={`h-full rounded-full ${item.available_qty <= 5 ? "bg-amber-500" : "bg-emerald-500"}`}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div className="flex items-center gap-4 text-[11px] font-semibold text-slate-600 pt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#0F4C81]" /> Unit Terjual
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Sisa Stok Aman
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Stok Menipis
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Panel 4: Buyer Split + Rating Distribution + After-Sales Ratio */}
          <div className="lg:col-span-5 space-y-5">
            {/* Buyer Proportion */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                <span className="p-2 rounded-xl bg-sky-50 text-[#0F4C81]">
                  <Users size={18} weight="bold" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Segmentasi Pembeli</h2>
                  <p className="text-[11px] text-slate-500">Mitra Teknisi dibanding Konsumen Reguler</p>
                </div>
              </div>

              <div className="h-4 w-full rounded-full bg-slate-100 overflow-hidden flex">
                <div style={{ width: `${buyerSplit.techPct}%` }} className="h-full bg-[#0F4C81] transition-all" />
                <div style={{ width: `${buyerSplit.retailPct}%` }} className="h-full bg-emerald-500 transition-all" />
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                <div className="p-2.5 rounded-xl bg-sky-50/70 border border-sky-200">
                  <span className="block text-[10px] font-bold text-[#0F4C81]">Mitra Teknisi</span>
                  <span className="text-base font-black text-slate-900 font-mono">{buyerSplit.techPct}%</span>
                  <span className="block text-[10px] text-slate-500">{buyerSplit.tech} pesanan</span>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                  <span className="block text-[10px] font-bold text-emerald-800">Pembeli Reguler</span>
                  <span className="text-base font-black text-slate-900 font-mono">{buyerSplit.retailPct}%</span>
                  <span className="block text-[10px] text-slate-500">{buyerSplit.retail} pesanan</span>
                </div>
              </div>
            </div>

            {/* Rating Distribution & After-Sales Summary */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="p-2 rounded-xl bg-amber-50 text-amber-600">
                    <Star size={18} weight="fill" />
                  </span>
                  <h2 className="text-sm font-bold text-slate-900">Sebaran Rating &amp; Purnajual</h2>
                </div>
                <Link href="/merchant/reviews" className="text-xs font-bold text-[#0F4C81] hover:underline">
                  Lihat Ulasan
                </Link>
              </div>

              <div className="space-y-1.5">
                {ratingDistribution.map((row) => (
                  <div key={row.star} className="flex items-center gap-2 text-xs">
                    <span className="w-10 font-bold text-slate-700 shrink-0">{row.star} ★</span>
                    <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div style={{ width: `${row.pct}%` }} className="h-full bg-amber-400 rounded-full" />
                    </div>
                    <span className="w-12 text-right font-mono text-[11px] text-slate-600 shrink-0">
                      {row.count}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <ShieldCheck size={14} className="text-purple-600" />
                  Klaim Purnajual: {afterSalesStats.total} kasus
                </span>
                <span className="font-mono font-bold">
                  {afterSalesStats.pending} aktif • {afterSalesStats.completed} selesai
                </span>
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
