"use client";

import React, { useState } from "react";
import { Star, Warning } from "@phosphor-icons/react";
import { formatCurrencyIdr } from "@/features/order-jasa/utils/providerMetrics";

export interface RevenuePoint {
  label: string;
  revenueIdr: number;
  orderCount: number;
}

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

export interface DonutSegmentItem {
  key: string;
  label: string;
  count: number;
  color: string;
}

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

function ChartEmptyState({ message }: { message: string }) {
  return (
    <div className="h-52 flex items-center justify-center rounded-xl bg-slate-50 border border-dashed border-slate-200 px-4 text-center">
      <p className="text-xs font-medium text-slate-500">{message}</p>
    </div>
  );
}

/**
 * Chart 1: Revenue & Order Volume Trend (SVG dual-layer chart)
 */
export function RevenueOrdersComboChart({ data }: { data: RevenuePoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return <ChartEmptyState message="Belum ada data transaksi pada rentang waktu ini." />;
  }

  const width = 640;
  const height = 220;
  const padLeft = 56;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxRev = Math.max(100000, ...data.map((d) => d.revenueIdr));
  const maxOrd = Math.max(1, ...data.map((d) => d.orderCount));
  const slotW = plotW / Math.max(1, data.length);
  const barW = Math.min(28, Math.max(8, slotW * 0.45));

  const linePoints = data
    .map((d, i) => {
      const x = padLeft + slotW * i + slotW / 2;
      const y = padTop + plotH - (d.orderCount / maxOrd) * (plotH * 0.85);
      return `${x},${y}`;
    })
    .join(" ");

  const activePoint = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-slate-600">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#0F4C81]" />
            Omzet Selesai
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            Volume Pesanan
          </span>
        </div>
        {activePoint && (
          <div className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold">
            {activePoint.label}: {formatCurrencyIdr(activePoint.revenueIdr)} ({activePoint.orderCount} pesanan)
          </div>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-56 min-w-[440px]">
          {[0, 0.25, 0.5, 0.75, 1].map((step) => {
            const y = padTop + plotH * (1 - step);
            const labelVal = Math.round((maxRev * step) / 1000);
            return (
              <g key={step}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray={step === 0 ? undefined : "4 4"}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px]"
                >
                  {labelVal === 0 ? "0" : `${labelVal}rb`}
                </text>
              </g>
            );
          })}

          {data.map((item, i) => {
            const centerX = padLeft + slotW * i + slotW / 2;
            const barH = Math.max(2, (item.revenueIdr / maxRev) * plotH);
            const barY = padTop + plotH - barH;
            const isHovered = hoveredIdx === i;

            return (
              <g
                key={`${item.label}-${i}`}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={centerX - barW / 2}
                  y={barY}
                  width={barW}
                  height={barH}
                  rx={4}
                  fill={isHovered ? "#1D4ED8" : "#0F4C81"}
                  opacity={isHovered ? 1 : 0.88}
                />
                {(data.length <= 12 || i % Math.ceil(data.length / 8) === 0 || i === data.length - 1) && (
                  <text
                    x={centerX}
                    y={height - 10}
                    textAnchor="middle"
                    className="fill-slate-500 text-[10px] font-medium"
                  >
                    {item.label}
                  </text>
                )}
              </g>
            );
          })}

          {data.length > 1 && (
            <polyline
              fill="none"
              stroke="#F59E0B"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              points={linePoints}
            />
          )}

          {data.map((item, i) => {
            const cx = padLeft + slotW * i + slotW / 2;
            const cy = padTop + plotH - (item.orderCount / maxOrd) * (plotH * 0.85);
            return (
              <circle
                key={`dot-${item.label}-${i}`}
                cx={cx}
                cy={cy}
                r={hoveredIdx === i ? 5 : 3.5}
                fill="#F59E0B"
                stroke="#FFFFFF"
                strokeWidth={1.5}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}

/**
 * Chart 2: Per-Service Funnel Breakdown (Total Dipesan vs Selesai vs Hanya Sampai Diagnosis)
 */
export function ServiceFunnelStackedChart({ items }: { items: ServiceFunnelChartItem[] }) {
  if (!items || items.length === 0) {
    return <ChartEmptyState message="Belum ada pesanan layanan untuk dianalisis." />;
  }

  const topItems = items.slice(0, 7);
  const maxOrdered = Math.max(1, ...topItems.map((it) => it.totalOrdered));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
          Selesai Tuntas
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" />
          Hanya Sampai Diagnosis
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-blue-500" />
          Sedang Berjalan
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-slate-300" />
          Batal Awal
        </span>
      </div>

      <div className="space-y-3">
        {topItems.map((item) => {
          const scaleW = (val: number) => `${Math.max(val > 0 ? 4 : 0, (val / maxOrdered) * 100)}%`;
          return (
            <div key={item.serviceId} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-800 truncate">{item.serviceName}</span>
                <div className="flex items-center gap-2 shrink-0 text-[11px]">
                  <span className="font-bold text-slate-900">{item.totalOrdered} dipesan</span>
                  <span className="text-slate-400">|</span>
                  <span className="font-semibold text-emerald-700">{item.completedCount} selesai</span>
                  <span className="text-slate-400">|</span>
                  <span className="font-semibold text-amber-700">{item.diagnosisOnlyCount} diagnosis</span>
                </div>
              </div>

              <div className="h-4 w-full rounded-lg bg-slate-100 overflow-hidden flex gap-0.5 p-0.5">
                {item.completedCount > 0 && (
                  <div
                    style={{ width: scaleW(item.completedCount) }}
                    className="h-full bg-emerald-500 rounded-xs transition-all"
                    title={`Selesai Tuntas: ${item.completedCount}`}
                  />
                )}
                {item.diagnosisOnlyCount > 0 && (
                  <div
                    style={{ width: scaleW(item.diagnosisOnlyCount) }}
                    className="h-full bg-amber-500 rounded-xs transition-all"
                    title={`Hanya Sampai Diagnosis: ${item.diagnosisOnlyCount}`}
                  />
                )}
                {item.inProgressCount > 0 && (
                  <div
                    style={{ width: scaleW(item.inProgressCount) }}
                    className="h-full bg-blue-500 rounded-xs transition-all"
                    title={`Sedang Berjalan: ${item.inProgressCount}`}
                  />
                )}
                {item.cancelledBeforeDiagnosisCount > 0 && (
                  <div
                    style={{ width: scaleW(item.cancelledBeforeDiagnosisCount) }}
                    className="h-full bg-slate-300 rounded-xs transition-all"
                    title={`Batal Sebelum Diagnosis: ${item.cancelledBeforeDiagnosisCount}`}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Chart 3: Order & Active Warranty Protection Donut Chart
 */
export function OrderWarrantyDonutChart({ segments }: { segments: DonutSegmentItem[] }) {
  const total = segments.reduce((sum, s) => sum + s.count, 0);

  if (total === 0) {
    return <ChartEmptyState message="Belum ada sebaran status pesanan yang tercatat." />;
  }

  const radius = 58;
  const stroke = 20;
  const circumference = 2 * Math.PI * radius;

  const computedArcs = segments.reduce<{
    offset: number;
    items: Array<DonutSegmentItem & { dash: number; gap: number; dashOffset: number }>;
  }>(
    (acc, seg) => {
      const ratio = seg.count / total;
      const dash = ratio * circumference;
      const gap = circumference - dash;
      const currentOffset = acc.offset;
      return {
        offset: currentOffset + dash,
        items: [
          ...acc.items,
          {
            ...seg,
            dash,
            gap,
            dashOffset: circumference - currentOffset,
          },
        ],
      };
    },
    { offset: 0, items: [] }
  );

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative w-44 h-44 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke="#F1F5F9"
            strokeWidth={stroke}
          />
          {computedArcs.items.map(
            (arc) =>
              arc.count > 0 && (
                <circle
                  key={arc.key}
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={arc.color}
                  strokeWidth={stroke}
                  strokeDasharray={`${arc.dash} ${arc.gap}`}
                  strokeDashoffset={arc.dashOffset}
                />
              )
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-2xl font-bold text-slate-900">{total}</span>
          <span className="text-[11px] font-semibold text-slate-500">Total Pesanan</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2.5">
        {segments.map((seg) => {
          const pct = Math.round((seg.count / total) * 100);
          return (
            <div key={seg.key} className="flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-3 h-3 rounded-xs shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="font-medium text-slate-700 truncate">{seg.label}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0 font-bold text-slate-900">
                <span>{seg.count}</span>
                <span className="text-[11px] font-medium text-slate-400">({pct}%)</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Chart 4: Technician Customer Rating Comparison Bar Chart (with 3.0 threshold line)
 */
export function TechnicianRatingBarChart({ workers }: { workers: TechnicianRatingChartItem[] }) {
  if (!workers || workers.length === 0) {
    return <ChartEmptyState message="Belum ada rating pelanggan untuk teknisi bengkel." />;
  }

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 flex-wrap">
        <span>Skala penilaian pelanggan 0,0 hingga 5,0 bintang</span>
        <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
          <Warning size={12} weight="fill" />
          Batas evaluasi bengkel: &lt; 3,0 bintang
        </span>
      </div>

      <div className="relative space-y-3 pt-1">
        {/* 3.0 / 5.0 = 60% vertical threshold guide inside bars container */}
        {workers.slice(0, 8).map((worker) => {
          const rating = Math.max(0, Math.min(5, worker.averageRating));
          const pct = (rating / 5) * 100;
          const isLow = worker.totalReviews > 0 && rating < 3.0;
          const isWarn = worker.totalReviews > 0 && rating >= 3.0 && rating < 4.0;
          const barColor =
            worker.totalReviews === 0
              ? "bg-slate-300"
              : isLow
              ? "bg-rose-500"
              : isWarn
              ? "bg-amber-500"
              : "bg-emerald-500";

          return (
            <div key={worker.workerId} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-bold text-slate-800 truncate">{worker.name}</span>
                  {worker.isSuspended && (
                    <span className="px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[10px] font-bold">
                      Ditangguhkan
                    </span>
                  )}
                  {isLow && !worker.isSuspended && (
                    <span className="px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
                      Perlu Evaluasi
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Star size={13} weight="fill" className="text-amber-400" />
                  <span className="font-bold text-slate-900">
                    {worker.totalReviews > 0 ? rating.toFixed(1) : "0.0"}
                  </span>
                  <span className="text-[11px] text-slate-400">({worker.totalReviews} ulasan)</span>
                </div>
              </div>

              <div className="relative h-3.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  style={{ left: "60%" }}
                  title="Batas minimal evaluasi 3,0 bintang"
                  className="absolute inset-y-0 w-0.5 border-l border-dashed border-rose-500 z-10"
                />
                <div
                  style={{ width: `${Math.max(worker.totalReviews > 0 ? 6 : 2, pct)}%` }}
                  className={`h-full rounded-full transition-all ${barColor}`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Chart 5: Review Star Distribution & Warranty Claims Visual Breakdown
 */
export function AfterSalesTrendChart({ stats }: { stats: AfterSalesChartStats }) {
  const totalStars = stats.starDistribution.reduce((s, d) => s + d.count, 0);
  const maxStarCount = Math.max(1, ...stats.starDistribution.map((d) => d.count));

  const claimItems = [
    { label: "Menunggu Tinjauan", count: stats.warrantyClaims.menunggu, color: "bg-amber-500" },
    { label: "Sedang Ditangani", count: stats.warrantyClaims.diproses, color: "bg-blue-500" },
    { label: "Klaim Selesai", count: stats.warrantyClaims.selesai, color: "bg-emerald-500" },
    { label: "Ditolak", count: stats.warrantyClaims.ditolak, color: "bg-rose-500" },
  ];
  const totalClaims = claimItems.reduce((s, c) => s + c.count, 0);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-800">Distribusi Bintang Ulasan</span>
          <span className="text-slate-500 font-semibold">{totalStars} ulasan</span>
        </div>
        <div className="space-y-2.5">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = stats.starDistribution.find((s) => s.star === star)?.count ?? 0;
            const widthPct = totalStars > 0 ? Math.max(count > 0 ? 5 : 0, (count / maxStarCount) * 100) : 0;
            return (
              <div key={star} className="flex items-center gap-2.5 text-xs">
                <span className="w-10 inline-flex items-center gap-1 font-bold text-slate-700 shrink-0">
                  {star}
                  <Star size={12} weight="fill" className="text-amber-400" />
                </span>
                <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    style={{ width: `${widthPct}%` }}
                    className={`h-full rounded-full ${star <= 2 ? "bg-rose-500" : star === 3 ? "bg-amber-500" : "bg-emerald-500"}`}
                  />
                </div>
                <span className="w-8 text-right font-bold text-slate-800">{count}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-800">Status Klaim Garansi</span>
          <span className="text-slate-500 font-semibold">{totalClaims} klaim</span>
        </div>
        {totalClaims === 0 ? (
          <ChartEmptyState message="Belum ada pengajuan klaim garansi dari pelanggan." />
        ) : (
          <div className="space-y-2.5">
            {claimItems.map((item) => {
              const pct = Math.round((item.count / Math.max(1, totalClaims)) * 100);
              return (
                <div key={item.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{item.label}</span>
                    <span className="font-bold text-slate-900">
                      {item.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      style={{ width: `${Math.max(item.count > 0 ? 5 : 0, pct)}%` }}
                      className={`h-full rounded-full ${item.color}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
