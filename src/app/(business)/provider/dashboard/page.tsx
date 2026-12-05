"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Storefront,
  ShieldCheck,
  Users,
  CheckCircle,
  CurrencyCircleDollar,
  Star,
  ClipboardText,
  ArrowUpRight,
  ArrowsClockwise,
  Wrench,
} from "@phosphor-icons/react";
import { useActiveRole } from "@/context/RoleContext";
import { useProviderOperations } from "@/features/provider/useProviderOperations";
import { useOrderJasa } from "@/features/order-jasa/hooks/useOrderJasa";
import { useSPay } from "@/features/spay/spay.frontend-provider";
import { useAfterSales } from "@/features/afterSales/useAfterSales";
import { ServiceOrder } from "@/features/order-jasa/types";
import { providerApi, ApiWorker } from "@/lib/servioApi";
import { afterSalesApi, ReviewEntry, BusinessReviewSummary } from "@/lib/afterSalesApi";
import { orderJasaApi, ServiceAnalyticsItem } from "@/lib/orderJasaApi";
import {
  computeServiceFunnelAnalytics,
  formatCurrencyIdr,
  getServiceOrderWarrantyState,
} from "@/features/order-jasa/utils/providerMetrics";
import {
  RevenueOrdersComboChart,
  ServiceCompletionBarChart,
  OrderWarrantyDonutChart,
  TechnicianRatingBarChart,
  TechnicianWorkloadDonutChart,
  AfterSalesTrendChart,
} from "@/components/provider/ProviderCharts";
import { Toast } from "@/components/feedback/Toast";

type DashboardTimeframe = "7d" | "30d" | "6m";

function getOrderRevenueValue(order: ServiceOrder): number {
  return (
    order.paymentSummary?.executionPayment?.amount ||
    order.paymentSummary?.diagnosisPayment?.amount ||
    order.diagnosis?.costBreakdown?.grandTotal ||
    order.serviceSnapshot?.basePrice ||
    order.serviceSnapshot?.diagnosisFee ||
    0
  );
}

export default function ProviderDashboardPage() {
  const { user } = useActiveRole();
  const currentOrgName =
    user?.activeOrganization?.name ||
    (user as any)?.businessProfile?.name ||
    user?.name ||
    "Bengkel Mitra Servio";

  const [timeframe, setTimeframe] = useState<DashboardTimeframe>("30d");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { summary: spaySummary } = useSPay();
  const { storeStatus, updateStoreStatus, workers: repoWorkers } = useProviderOperations();
  const { orders, refresh: refreshOrders } = useOrderJasa();
  const { cases, isLoading: casesLoading } = useAfterSales();

  const [apiWorkers, setApiWorkers] = useState<ApiWorker[]>([]);
  const [reviews, setReviews] = useState<ReviewEntry[]>([]);
  const [reviewSummary, setReviewSummary] = useState<BusinessReviewSummary | null>(null);
  const [serviceAnalytics, setServiceAnalytics] = useState<ServiceAnalyticsItem[]>([]);

  const loadAnalyticsData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const [workersRes, reviewsRes, analyticsRes] = await Promise.allSettled([
        providerApi.getWorkers(),
        afterSalesApi.business.getReviews({ per_page: 100 }),
        orderJasaApi.getServiceAnalytics({ period: timeframe }),
      ]);

      if (workersRes.status === "fulfilled" && Array.isArray(workersRes.value?.data)) {
        setApiWorkers(workersRes.value.data);
      }
      if (reviewsRes.status === "fulfilled" && reviewsRes.value?.success) {
        if (Array.isArray(reviewsRes.value.data)) {
          setReviews(reviewsRes.value.data);
        }
        const metaSummary = (reviewsRes.value as any)?.meta?.summary;
        if (metaSummary) {
          setReviewSummary(metaSummary);
        }
      }
      if (analyticsRes.status === "fulfilled" && analyticsRes.value?.success && analyticsRes.value.data) {
        setServiceAnalytics(analyticsRes.value.data.services || []);
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [timeframe]);

  useEffect(() => {
    void loadAnalyticsData();
  }, [loadAnalyticsData]);

  const handleManualRefresh = async () => {
    await Promise.allSettled([
      refreshOrders(true),
      loadAnalyticsData(),
    ]);
    setToastMessage("Data visual analitik bengkel telah diperbarui.");
  };

  const handleStatusChange = (newStatus: "ONLINE_ACCEPTING" | "BUSY_DELAYED" | "TEMPORARY_CLOSED") => {
    updateStoreStatus(newStatus);
    const label =
      newStatus === "ONLINE_ACCEPTING"
        ? "Buka (Menerima Pesanan)"
        : newStatus === "BUSY_DELAYED"
        ? "Sibuk (Kapasitas Terbatas)"
        : "Tutup Sementara";
    setToastMessage(`Status operasional bengkel: ${label}`);
  };

  // Cutoff timestamp for selected period
  const periodStartMs = useMemo(() => {
    const now = new Date();
    if (timeframe === "7d") now.setDate(now.getDate() - 7);
    else if (timeframe === "30d") now.setDate(now.getDate() - 30);
    else now.setMonth(now.getMonth() - 6);
    return now.getTime();
  }, [timeframe]);

  const scopedOrders = useMemo(() => {
    return orders.filter((o) => {
      const ts = new Date(o.createdAt).getTime();
      return Number.isNaN(ts) || ts >= periodStartMs;
    });
  }, [orders, periodStartMs]);

  // KPI metrics
  const kpiStats = useMemo(() => {
    const activeOrdersCount = orders.filter(
      (o) => !["COMPLETED", "CANCELLED"].includes(o.status)
    ).length;
    const activeWarrantyCount = orders.filter(
      (o) => getServiceOrderWarrantyState(o).isActive
    ).length;
    const totalRevenue = scopedOrders
      .filter((o) => o.status === "COMPLETED")
      .reduce((acc, o) => acc + getOrderRevenueValue(o), 0);

    const avgBizRating =
      reviewSummary?.provider_average_rating && reviewSummary.provider_average_rating > 0
        ? reviewSummary.provider_average_rating
        : reviewSummary?.business_average_rating && reviewSummary.business_average_rating > 0
        ? reviewSummary.business_average_rating
        : reviews.length > 0
        ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
        : 0;

    return {
      activeOrdersCount,
      activeWarrantyCount,
      totalRevenue: totalRevenue > 0 ? totalRevenue : Number(spaySummary?.withdrawableBalance ?? 0),
      avgRating: avgBizRating,
      totalReviews: reviewSummary?.total_reviews ?? reviews.length,
    };
  }, [orders, scopedOrders, reviewSummary, reviews, spaySummary]);

  // Chart 1 Data: Revenue & Order Trend
  const revenueTrendData = useMemo(() => {
    const now = new Date();
    if (timeframe === "6m") {
      const buckets: Array<{ key: string; label: string; revenueIdr: number; orderCount: number }> = [];
      for (let i = 5; i >= 0; i -= 1) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        const label = d.toLocaleDateString("id-ID", { month: "short", year: "2-digit" });
        buckets.push({ key, label, revenueIdr: 0, orderCount: 0 });
      }
      for (const order of orders) {
        const d = new Date(order.completedAt || order.createdAt);
        if (Number.isNaN(d.getTime())) continue;
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        const bucket = buckets.find((b) => b.key === key);
        if (bucket) {
          bucket.orderCount += 1;
          if (order.status === "COMPLETED") {
            bucket.revenueIdr += getOrderRevenueValue(order);
          }
        }
      }
      return buckets.map(({ label, revenueIdr, orderCount }) => ({ label, revenueIdr, orderCount }));
    }

    const totalDays = timeframe === "7d" ? 7 : 15;
    const stepDays = timeframe === "7d" ? 1 : 2;
    const buckets: Array<{ startMs: number; endMs: number; label: string; revenueIdr: number; orderCount: number }> = [];

    for (let i = totalDays - 1; i >= 0; i -= 1) {
      const endDate = new Date(now);
      endDate.setDate(endDate.getDate() - i * stepDays);
      endDate.setHours(23, 59, 59, 999);
      const startDate = new Date(endDate);
      startDate.setDate(startDate.getDate() - (stepDays - 1));
      startDate.setHours(0, 0, 0, 0);

      buckets.push({
        startMs: startDate.getTime(),
        endMs: endDate.getTime(),
        label: endDate.toLocaleDateString("id-ID", { day: "numeric", month: "short" }),
        revenueIdr: 0,
        orderCount: 0,
      });
    }

    for (const order of orders) {
      const ts = new Date(order.completedAt || order.createdAt).getTime();
      if (Number.isNaN(ts)) continue;
      const bucket = buckets.find((b) => ts >= b.startMs && ts <= b.endMs);
      if (bucket) {
        bucket.orderCount += 1;
        if (order.status === "COMPLETED") {
          bucket.revenueIdr += getOrderRevenueValue(order);
        }
      }
    }

    return buckets.map(({ label, revenueIdr, orderCount }) => ({ label, revenueIdr, orderCount }));
  }, [orders, timeframe]);

  // Chart 2 Data: Per-Service Funnel Breakdown
  const funnelChartItems = useMemo(() => {
    if (serviceAnalytics.length > 0) {
      return serviceAnalytics.map((item) => ({
        serviceId: item.service_id,
        serviceName: item.service_name,
        totalOrdered: item.total_ordered,
        completedCount: item.completed_count,
        diagnosisOnlyCount: item.diagnosis_only_count,
        inProgressCount: item.in_progress_count,
        cancelledBeforeDiagnosisCount: item.cancelled_before_diagnosis_count,
        completionRate: item.completion_rate,
      }));
    }
    return computeServiceFunnelAnalytics(scopedOrders);
  }, [serviceAnalytics, scopedOrders]);

  // Chart 3 Data: Order & Warranty Status Donut
  const donutSegments = useMemo(() => {
    let completedWarranty = 0;
    let completedNonWarranty = 0;
    let inProgress = 0;
    let cancelled = 0;

    for (const order of scopedOrders) {
      if (order.status === "COMPLETED") {
        if (getServiceOrderWarrantyState(order).isActive) {
          completedWarranty += 1;
        } else {
          completedNonWarranty += 1;
        }
      } else if (order.status === "CANCELLED") {
        cancelled += 1;
      } else {
        inProgress += 1;
      }
    }

    return [
      {
        key: "completed-warranty",
        label: "Selesai (Garansi Aktif)",
        count: completedWarranty,
        color: "#10B981",
      },
      {
        key: "completed-plain",
        label: "Selesai (Non-Garansi)",
        count: completedNonWarranty,
        color: "#0F4C81",
      },
      {
        key: "in-progress",
        label: "Sedang Dikerjakan",
        count: inProgress,
        color: "#3B82F6",
      },
      {
        key: "cancelled",
        label: "Dibatalkan",
        count: cancelled,
        color: "#94A3B8",
      },
    ];
  }, [scopedOrders]);

  // Chart 4 Data: Technician Rating Visuals
  const technicianRatingItems = useMemo(() => {
    const ratingMap = new Map<string, { average: number; total: number; name?: string }>();
    for (const wr of reviewSummary?.worker_ratings ?? []) {
      ratingMap.set(wr.worker_id, {
        average: Number(wr.average_rating || 0),
        total: Number(wr.total_reviews || 0),
        name: wr.worker_name,
      });
    }

    const roster =
      apiWorkers.length > 0
        ? apiWorkers.map((w) => {
            const uid = w.userId || w.user_id || w.id;
            const revStat = ratingMap.get(uid) || ratingMap.get(w.id);
            return {
              workerId: w.id,
              name: w.fullName || w.name || revStat?.name || "Teknisi",
              averageRating: revStat ? revStat.average : Number(w.rating || 0),
              totalReviews: revStat ? revStat.total : 0,
              isSuspended: Boolean(w.is_suspended || w.status === "SUSPENDED"),
            };
          })
        : repoWorkers.map((w) => {
            const revStat = ratingMap.get(w.id);
            return {
              workerId: w.id,
              name: w.name,
              averageRating: revStat ? revStat.average : Number(w.rating || 0),
              totalReviews: revStat ? revStat.total : 0,
              isSuspended: false,
            };
          });

    // Include any worker ratings not present in active roster snapshot
    for (const [workerId, stat] of ratingMap.entries()) {
      const exists = roster.some((item) => item.workerId === workerId);
      if (!exists) {
        roster.push({
          workerId,
          name: stat.name || "Teknisi Bengkel",
          averageRating: stat.average,
          totalReviews: stat.total,
          isSuspended: false,
        });
      }
    }

    return roster.sort((a, b) => a.averageRating - b.averageRating);
  }, [apiWorkers, repoWorkers, reviewSummary]);

  // Chart 4B Data: Technician Workload Distribution Donut
  const technicianWorkloadSegments = useMemo(() => {
    const palette = ["#0F4C81", "#0284C7", "#10B981", "#F59E0B", "#8B5CF6", "#94A3B8"];
    const counts = new Map<string, number>();
    for (const order of scopedOrders) {
      if (order.status === "CANCELLED") continue;
      const workerName = order.assignment?.workerName?.trim() || "Belum Ditugaskan";
      counts.set(workerName, (counts.get(workerName) ?? 0) + 1);
    }

    const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    const top = sorted.slice(0, 5);
    const othersCount = sorted.slice(5).reduce((sum, [, c]) => sum + c, 0);
    const rows = top.map(([label, count], idx) => ({
      key: `wk-${idx}-${label}`,
      label,
      count,
      color: palette[idx % palette.length],
    }));

    if (othersCount > 0) {
      rows.push({
        key: "wk-others",
        label: "Teknisi Lainnya",
        count: othersCount,
        color: palette[5],
      });
    }
    return rows;
  }, [scopedOrders]);

  // Chart 5 Data: Star Distribution & Warranty Claim Stats
  const afterSalesChartStats = useMemo(() => {
    const starCounts = new Map<number, number>([
      [5, 0],
      [4, 0],
      [3, 0],
      [2, 0],
      [1, 0],
    ]);

    for (const rev of reviews) {
      const rounded = Math.min(5, Math.max(1, Math.round(rev.rating || 5)));
      starCounts.set(rounded, (starCounts.get(rounded) ?? 0) + 1);
    }

    const providerCases = cases.filter(
      (c) => c.caseType === "claim_service" || c.organizationType === "PROVIDER"
    );

    let menunggu = 0;
    let diproses = 0;
    let selesai = 0;
    let ditolak = 0;

    for (const c of providerCases) {
      if (["PENDING", "WAITING_PROVIDER", "OPEN", "AWAITING_DECISION"].includes(c.mainStatus)) {
        menunggu += 1;
      } else if (["COMPLETED", "CLOSED", "RESOLVED"].includes(c.mainStatus)) {
        selesai += 1;
      } else if (["REJECTED", "CANCELLED"].includes(c.mainStatus)) {
        ditolak += 1;
      } else {
        diproses += 1;
      }
    }

    return {
      starDistribution: [5, 4, 3, 2, 1].map((star) => ({
        star,
        count: starCounts.get(star) ?? 0,
      })),
      warrantyClaims: { menunggu, diproses, selesai, ditolak },
    };
  }, [reviews, cases]);

  if (storeStatus === "TEMPORARY_CLOSED") {
    return (
      <div className="h-[calc(100vh-64px)] w-full flex flex-col items-center justify-center p-4 sm:p-6 text-center select-none overflow-hidden bg-white">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="w-full max-w-lg flex flex-col items-center my-auto"
        >
          <div className="relative w-full max-w-sm sm:max-w-md rounded-3xl overflow-hidden shadow-2xl border-4 border-slate-900/10 mb-5 shrink-0">
            <img
              src="/images/store_closed.jpg"
              alt="Ilustrasi Bengkel Sedang Tutup"
              className="w-full h-auto max-h-[240px] object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-transparent flex items-end justify-between p-3.5">
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-600/95 text-white text-[11px] font-black uppercase tracking-wider">
                <Storefront size={13} weight="fill" />
                <span>Bengkel Tutup</span>
              </div>
              <span className="text-[10px] text-amber-200 font-semibold px-2.5 py-0.5 rounded-full bg-slate-900/80">
                Tidak Menerima Pesanan
              </span>
            </div>
          </div>

          <div className="space-y-2 mb-5">
            <h1 className="text-2xl sm:text-3xl font-black font-display text-slate-900 tracking-tight">
              Bengkel Anda Sedang Tutup
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
              Saat ini bengkel Anda tidak menerima panggilan teknisi maupun pemesanan baru dari pelanggan.
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleStatusChange("ONLINE_ACCEPTING")}
            className="w-full max-w-xs py-3.5 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <CheckCircle size={18} weight="fill" />
            <span>Buka Bengkel Sekarang</span>
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20 font-body text-slate-900">
      {/* Header & Operational Status Switcher */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F4C81] bg-sky-50 px-2.5 py-0.5 rounded-full border border-sky-200">
              Dasbor Analitik Mitra Bengkel
            </span>
          </div>
          <h1 className="text-2xl font-bold font-heading text-slate-900 tracking-tight">
            {currentOrgName}
          </h1>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
            {(
              [
                { id: "7d", label: "7 Hari" },
                { id: "30d", label: "30 Hari" },
                { id: "6m", label: "6 Bulan" },
              ] as Array<{ id: DashboardTimeframe; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTimeframe(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  timeframe === opt.id
                    ? "bg-white text-[#0F4C81] shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
            {(
              [
                { id: "ONLINE_ACCEPTING", label: "Buka", activeClass: "bg-emerald-600 text-white" },
                { id: "BUSY_DELAYED", label: "Sibuk", activeClass: "bg-amber-500 text-white" },
                { id: "TEMPORARY_CLOSED", label: "Tutup", activeClass: "bg-rose-600 text-white" },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => handleStatusChange(st.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  storeStatus === st.id ? st.activeClass : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isRefreshing || casesLoading}
            className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
          >
            <ArrowsClockwise size={15} className={isRefreshing ? "animate-spin" : ""} />
            <span>Segarkan</span>
          </button>
        </div>
      </div>

      {/* 4 Compact Numeric KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between gap-3 shadow-2xs">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Pesanan Aktif
            </p>
            <p className="text-2xl font-black text-slate-900 mt-1">
              {kpiStats.activeOrdersCount}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-sky-50 text-[#0F4C81] flex items-center justify-center shrink-0">
            <ClipboardText size={22} weight="duotone" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-200 bg-emerald-50/30 p-4 flex items-center justify-between gap-3 shadow-2xs">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Garansi Aktif Berjalan
            </p>
            <p className="text-2xl font-black text-emerald-900 mt-1">
              {kpiStats.activeWarrantyCount}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <ShieldCheck size={22} weight="duotone" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between gap-3 shadow-2xs">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Omzet Periode Ini
            </p>
            <p className="text-xl font-black text-slate-900 mt-1 truncate">
              {formatCurrencyIdr(kpiStats.totalRevenue)}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <CurrencyCircleDollar size={22} weight="duotone" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between gap-3 shadow-2xs">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Reputasi Bengkel
            </p>
            <div className="flex items-baseline gap-1.5 mt-1">
              <p className="text-2xl font-black text-slate-900">
                {kpiStats.avgRating > 0 ? kpiStats.avgRating.toFixed(1) : "0.0"}
              </p>
              <span className="text-xs font-semibold text-slate-400">
                ({kpiStats.totalReviews} ulasan)
              </span>
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Star size={22} weight="fill" />
          </div>
        </div>
      </div>

      {/* Row 1: Tren Pendapatan Servis & Status Pesanan Garansi */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Tren Pendapatan Servis &amp; Volume Pesanan
              </h2>
              <p className="text-[11px] text-slate-500">
                Perkembangan nilai jasa tuntas dibanding jumlah pemesanan masuk
              </p>
            </div>
            <Link
              href="/provider/spay"
              className="text-xs font-bold text-[#0F4C81] hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <span>Dompet Bengkel</span>
              <ArrowUpRight size={14} weight="bold" />
            </Link>
          </div>
          <RevenueOrdersComboChart data={revenueTrendData} />
        </div>

        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Status Pesanan &amp; Perlindungan Garansi
              </h2>
              <p className="text-[11px] text-slate-500">
                Proporsi pesanan aktif, selesai bergaransi berjalan, dan dibatalkan
              </p>
            </div>
            <Link
              href="/provider/orders"
              className="text-xs font-bold text-[#0F4C81] hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <span>Kelola Pesanan</span>
              <ArrowUpRight size={14} weight="bold" />
            </Link>
          </div>
          <OrderWarrantyDonutChart segments={donutSegments} />
        </div>
      </div>

      {/* Row 2: Performa Penyelesaian per Layanan & Beban Kerja / Rating Teknisi */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-sky-50 text-[#0F4C81]">
                <Wrench size={18} weight="duotone" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Performa Penyelesaian per Layanan
                </h2>
                <p className="text-[11px] text-slate-500">
                  Hasil akhir pemesanan dan tingkat penyelesaian di setiap jenis layanan
                </p>
              </div>
            </div>
            <Link
              href="/provider/services?tab=performa"
              className="text-xs font-bold text-[#0F4C81] hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <span>Rincian Layanan</span>
              <ArrowUpRight size={14} weight="bold" />
            </Link>
          </div>
          <ServiceCompletionBarChart items={funnelChartItems} />
        </div>

        <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-sky-50 text-[#0F4C81]">
                <Users size={18} weight="duotone" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Rating &amp; Pembagian Tugas Teknisi
                </h2>
                <p className="text-[11px] text-slate-500">
                  Skor kepuasan pelanggan per teknisi serta porsi penanganan pesanan tiap personel
                </p>
              </div>
            </div>
            <Link
              href="/provider/workers"
              className="text-xs font-bold text-[#0F4C81] hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <span>Kelola Teknisi</span>
              <ArrowUpRight size={14} weight="bold" />
            </Link>
          </div>
          <TechnicianRatingBarChart workers={technicianRatingItems} />
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <p className="text-xs font-bold text-slate-800">Pembagian Beban Tugas Teknisi</p>
            <TechnicianWorkloadDonutChart segments={technicianWorkloadSegments} />
          </div>
        </div>
      </div>

      {/* Row 3: Sebaran Rating Ulasan & Status Klaim Garansi */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap pb-2 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Sebaran Rating Ulasan &amp; Status Klaim Garansi
            </h2>
            <p className="text-[11px] text-slate-500">
              Distribusi penilaian pelanggan bengkel dan progres penyelesaian klaim garansi
            </p>
          </div>
          <div className="flex items-center gap-4">
            <Link
              href="/provider/reviews"
              className="text-xs font-bold text-[#0F4C81] hover:underline inline-flex items-center gap-1"
            >
              <span>Ulasan Pelanggan</span>
              <ArrowUpRight size={14} weight="bold" />
            </Link>
            <Link
              href="/provider/warranty"
              className="text-xs font-bold text-[#0F4C81] hover:underline inline-flex items-center gap-1"
            >
              <span>Klaim Garansi</span>
              <ArrowUpRight size={14} weight="bold" />
            </Link>
          </div>
        </div>
        <AfterSalesTrendChart stats={afterSalesChartStats} />
      </div>

      {toastMessage && (
        <Toast message={toastMessage} type="success" onClose={() => setToastMessage(null)} />
      )}
    </div>
  );
}
