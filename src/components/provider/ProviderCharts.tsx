"use client";

import React from "react";
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { Warning } from "@phosphor-icons/react";
import {
  ChartContainer,
  ChartEmptyState,
  DonutBreakdownChart,
  RevenueVolumeComboChart,
  StarRatingDistributionBarChart,
  DonutSegment,
  RevenueVolumePoint,
} from "@/components/charts/ChartPrimitives";

export type RevenuePoint = RevenueVolumePoint;

export interface ServiceFunnelChartItem {
  serviceId: string;
  serviceName: string;
  totalOrdered: number;
  completedCount: number;
  diagnosisOnlyCount: number;
  inProgressCount: number;
  cancelledBeforeDiagnosisCount: number;
  completionRate: number;
}

export type DonutSegmentItem = DonutSegment;

export interface TechnicianRatingChartItem {
  workerId: string;
  name: string;
  averageRating: number;
  totalReviews: number;
  isSuspended?: boolean;
}

export interface AfterSalesChartStats {
  starDistribution: Array<{ star: number; count: number }>;
  warrantyClaims: {
    menunggu: number;
    diproses: number;
    selesai: number;
    ditolak: number;
  };
}

function truncateLabel(text: string, maxLen = 22): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

/**
 * Chart 1: Service Revenue & Booking Volume Combo Chart (Recharts)
 */
export function RevenueOrdersComboChart({ data }: { data: RevenuePoint[] }) {
  return (
    <RevenueVolumeComboChart
      data={data}
      revenueLabel="Pendapatan Servis Selesai"
      orderLabel="Volume Pesanan"
      emptyMessage="Belum ada data transaksi servis pada rentang waktu ini."
      heightClass="h-60"
    />
  );
}

/**
 * Chart 2: Per-Service Completion Outcome Stacked Bar Chart (Recharts)
 */
export function ServiceCompletionBarChart({ items }: { items: ServiceFunnelChartItem[] }) {
  if (!items || items.length === 0) {
    return (
      <ChartEmptyState
        message="Belum ada data pemesanan layanan untuk dianalisis."
        heightClass="h-64"
      />
    );
  }

  const chartData = items.slice(0, 6).map((item) => ({
    ...item,
    shortName: truncateLabel(item.serviceName, 22),
  }));

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 flex-wrap text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" /> Selesai Tuntas
        </span>
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" /> Hanya Diagnosis
        </span>
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span className="w-2.5 h-2.5 rounded-xs bg-blue-500" /> Sedang Berjalan
        </span>
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span className="w-2.5 h-2.5 rounded-xs bg-slate-300" /> Batal Sebelum Diagnosis
        </span>
      </div>

      <ChartContainer heightClass="h-64">
        <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
          <XAxis
            type="number"
            allowDecimals={false}
            tick={{ fontSize: 10, fill: "#64748B", fontWeight: 600 }}
            axisLine={{ stroke: "#CBD5E1" }}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="shortName"
            width={136}
            tick={{ fontSize: 11, fill: "#1E293B", fontWeight: 600 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0]?.payload as (typeof chartData)[number] | undefined;
              if (!d) return null;
              return (
                <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-lg text-xs space-y-1 max-w-xs">
                  <p className="font-bold text-slate-900 border-b border-slate-100 pb-1">
                    {d.serviceName}
                  </p>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-slate-600">Total Dipesan:</span>
                    <span className="font-mono font-bold text-slate-900">{d.totalOrdered} pesanan</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-emerald-700">Selesai Tuntas:</span>
                    <span className="font-mono font-bold text-emerald-700">{d.completedCount}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-amber-700">Hanya Diagnosis:</span>
                    <span className="font-mono font-bold text-amber-700">{d.diagnosisOnlyCount}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-blue-700">Sedang Berjalan:</span>
                    <span className="font-mono font-bold text-blue-700">{d.inProgressCount}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100">
                    <span className="text-slate-600">Rasio Tuntas:</span>
                    <span className="font-mono font-bold text-[#0F4C81]">{d.completionRate.toFixed(1)}%</span>
                  </div>
                </div>
              );
            }}
          />
          <Bar dataKey="completedCount" stackId="svc" fill="#10B981" barSize={18} />
          <Bar dataKey="diagnosisOnlyCount" stackId="svc" fill="#F59E0B" barSize={18} />
          <Bar dataKey="inProgressCount" stackId="svc" fill="#3B82F6" barSize={18} />
          <Bar dataKey="cancelledBeforeDiagnosisCount" stackId="svc" fill="#CBD5E1" radius={[0, 6, 6, 0]} barSize={18} />
        </BarChart>
      </ChartContainer>
    </div>
  );
}

export const ServiceFunnelStackedChart = ServiceCompletionBarChart;

/**
 * Chart 3: Order & Active Warranty Protection Donut Chart (Recharts)
 */
export function OrderWarrantyDonutChart({ segments }: { segments: DonutSegmentItem[] }) {
  return (
    <DonutBreakdownChart
      segments={segments}
      totalLabel="Total Pesanan"
      unitLabel="pesanan"
      emptyMessage="Belum ada sebaran status pesanan yang tercatat."
    />
  );
}

/**
 * Chart 4A: Technician Customer Rating Comparison Bar Chart (with 3.0 threshold line)
 */
export function TechnicianRatingBarChart({ workers }: { workers: TechnicianRatingChartItem[] }) {
  if (!workers || workers.length === 0) {
    return (
      <ChartEmptyState
        message="Belum ada rating pelanggan untuk teknisi bengkel."
        heightClass="h-56"
      />
    );
  }

  const chartData = workers.slice(0, 7).map((worker) => {
    const rating = Number(Math.max(0, Math.min(5, worker.averageRating)).toFixed(2));
    const isLow = worker.totalReviews > 0 && rating < 3.0;
    const isWarn = worker.totalReviews > 0 && rating >= 3.0 && rating < 4.0;
    const fill =
      worker.totalReviews === 0
        ? "#CBD5E1"
        : isLow
        ? "#E11D48"
        : isWarn
        ? "#F59E0B"
        : "#10B981";
    return {
      ...worker,
      shortName: truncateLabel(worker.name, 18),
      rating,
      fill,
    };
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 flex-wrap">
        <span>Skala penilaian pelanggan 0,0 hingga 5,0 bintang</span>
        <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
          <Warning size={12} weight="fill" />
          Batas evaluasi bengkel: &lt; 3,0 bintang
        </span>
      </div>

      <ChartContainer heightClass="h-56">
        <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 20, left: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
          <XAxis
            type="number"
            domain={[0, 5]}
            ticks={[0, 1, 2, 3, 4, 5]}
            tick={{ fontSize: 10, fill: "#64748B", fontWeight: 600 }}
            axisLine={{ stroke: "#CBD5E1" }}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="shortName"
            width={118}
            tick={{ fontSize: 11, fill: "#1E293B", fontWeight: 600 }}
            axisLine={false}
            tickLine={false}
          />
          <ReferenceLine x={3.0} stroke="#E11D48" strokeDasharray="4 4" strokeWidth={1.5} />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0]?.payload as (typeof chartData)[number] | undefined;
              if (!d) return null;
              return (
                <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-lg text-xs space-y-1">
                  <div className="flex items-center gap-1.5">
                    <p className="font-bold text-slate-900">{d.name}</p>
                    {d.isSuspended && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                        Ditangguhkan
                      </span>
                    )}
                  </div>
                  <p className="font-mono font-bold text-slate-800">
                    Skor: {d.totalReviews > 0 ? d.rating.toFixed(1) : "0.0"} / 5.0 ({d.totalReviews} ulasan)
                  </p>
                </div>
              );
            }}
          />
          <Bar dataKey="rating" radius={[0, 6, 6, 0]} barSize={15}>
            {chartData.map((entry) => (
              <Cell key={entry.workerId} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>
    </div>
  );
}

/**
 * Chart 4B: Technician Workload Share Donut Chart (Recharts)
 */
export function TechnicianWorkloadDonutChart({ segments }: { segments: DonutSegmentItem[] }) {
  return (
    <DonutBreakdownChart
      segments={segments}
      totalLabel="Pesanan Servis"
      unitLabel="pesanan"
      emptyMessage="Belum ada pembagian tugas teknisi yang tercatat."
      compact
    />
  );
}

/**
 * Chart 5: Review Star Distribution & Warranty Claims Donut (Recharts)
 */
export function AfterSalesTrendChart({ stats }: { stats: AfterSalesChartStats }) {
  const claimSegments: DonutSegmentItem[] = [
    { key: "waiting", label: "Menunggu Tinjauan", count: stats.warrantyClaims.menunggu, color: "#F59E0B" },
    { key: "processing", label: "Sedang Ditangani", count: stats.warrantyClaims.diproses, color: "#3B82F6" },
    { key: "done", label: "Klaim Selesai", count: stats.warrantyClaims.selesai, color: "#10B981" },
    { key: "rejected", label: "Ditolak", count: stats.warrantyClaims.ditolak, color: "#E11D48" },
  ];

  const totalStars = stats.starDistribution.reduce((s, d) => s + d.count, 0);
  const totalClaims = claimSegments.reduce((s, c) => s + c.count, 0);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-800">Distribusi Bintang Ulasan</span>
          <span className="text-slate-500 font-semibold">{totalStars} ulasan</span>
        </div>
        <StarRatingDistributionBarChart rows={stats.starDistribution} heightClass="h-44" />
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-800">Status Klaim Garansi</span>
          <span className="text-slate-500 font-semibold">{totalClaims} klaim</span>
        </div>
        <DonutBreakdownChart
          segments={claimSegments}
          totalLabel="Total Klaim"
          unitLabel="klaim"
          emptyMessage="Belum ada pengajuan klaim garansi dari pelanggan."
          compact
        />
      </div>
    </div>
  );
}
