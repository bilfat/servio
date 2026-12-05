"use client";

import React, { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ComposedChart,
  Bar,
  Area,
  Line,
  BarChart,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

export interface DonutSegment {
  key: string;
  label: string;
  count: number;
  color: string;
}

export interface RevenueVolumePoint {
  label: string;
  revenueIdr: number;
  orderCount: number;
}

export interface StarRatingRow {
  star: number;
  count: number;
}

export function formatFullIdr(value?: number | null): string {
  const safe = Number.isFinite(Number(value)) ? Number(value) : 0;
  return `Rp ${Math.round(safe).toLocaleString("id-ID")}`;
}

export function formatCompactIdr(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `Rp ${(value / 1_000_000_000).toFixed(1).replace(".0", "")} M`;
  if (abs >= 1_000_000) return `Rp ${(value / 1_000_000).toFixed(1).replace(".0", "")} jt`;
  if (abs >= 1_000) return `Rp ${Math.round(value / 1_000)} rb`;
  return `Rp ${Math.round(value)}`;
}

export function ChartEmptyState({
  message,
  heightClass = "h-56",
}: {
  message: string;
  heightClass?: string;
}) {
  return (
    <div
      className={`${heightClass} flex items-center justify-center rounded-2xl bg-slate-50/80 border border-dashed border-slate-200 px-5 text-center`}
    >
      <p className="text-xs font-medium text-slate-500 max-w-xs leading-relaxed">{message}</p>
    </div>
  );
}

/**
 * Prevents Recharts ResponsiveContainer SSR dimension warnings on first render.
 */
export function ChartContainer({
  heightClass = "h-60",
  children,
}: {
  heightClass?: string;
  children: React.ReactElement;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <div className={`${heightClass} w-full rounded-xl bg-slate-50/70 animate-pulse`} />;
  }

  return (
    <div className={`${heightClass} w-full min-w-0`}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        {children}
      </ResponsiveContainer>
    </div>
  );
}

export function DonutBreakdownChart({
  segments,
  totalLabel = "Total",
  unitLabel = "data",
  emptyMessage = "Belum ada data untuk ditampilkan.",
  compact = false,
}: {
  segments: DonutSegment[];
  totalLabel?: string;
  unitLabel?: string;
  emptyMessage?: string;
  compact?: boolean;
}) {
  const total = segments.reduce((sum, seg) => sum + seg.count, 0);
  const nonZero = segments.filter((seg) => seg.count > 0);

  if (total === 0) {
    return <ChartEmptyState message={emptyMessage} heightClass={compact ? "h-44" : "h-56"} />;
  }

  return (
    <div className={`flex flex-col ${compact ? "sm:flex-row gap-4" : "sm:flex-row gap-6"} items-center`}>
      <div className={`relative ${compact ? "w-36 h-36" : "w-44 h-44"} shrink-0`}>
        <ChartContainer heightClass="h-full">
          <PieChart>
            <Pie
              data={nonZero}
              dataKey="count"
              nameKey="label"
              cx="50%"
              cy="50%"
              innerRadius={compact ? 38 : 48}
              outerRadius={compact ? 58 : 72}
              paddingAngle={nonZero.length > 1 ? 3 : 0}
              stroke="#FFFFFF"
              strokeWidth={2}
              isAnimationActive
            >
              {nonZero.map((seg) => (
                <Cell key={seg.key} fill={seg.color} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const item = payload[0]?.payload as DonutSegment | undefined;
                if (!item) return null;
                const pct = Math.round((item.count / total) * 100);
                return (
                  <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-lg text-xs text-slate-900">
                    <div className="flex items-center gap-1.5 font-bold">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.label}</span>
                    </div>
                    <p className="mt-1 font-mono font-bold text-slate-800">
                      {item.count.toLocaleString("id-ID")} {unitLabel} ({pct}%)
                    </p>
                  </div>
                );
              }}
            />
          </PieChart>
        </ChartContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
          <span className={`${compact ? "text-lg" : "text-2xl"} font-black text-slate-900 tabular-nums leading-none`}>
            {total.toLocaleString("id-ID")}
          </span>
          <span className="text-[10px] font-semibold text-slate-500 mt-1">{totalLabel}</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2 min-w-0">
        {segments.map((seg) => {
          const pct = total > 0 ? Math.round((seg.count / total) * 100) : 0;
          return (
            <div key={seg.key} className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="font-medium text-slate-700 truncate">{seg.label}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0 font-bold text-slate-900 tabular-nums">
                <span>{seg.count.toLocaleString("id-ID")}</span>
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
 * Shared Combo Chart (Revenue Bar + Order Count Area/Line) used by both Merchant & Provider dashboards.
 */
export function RevenueVolumeComboChart({
  data,
  revenueLabel = "Omzet",
  orderLabel = "Volume Pesanan",
  emptyMessage = "Belum ada data transaksi pada periode ini.",
  heightClass = "h-64",
}: {
  data: RevenueVolumePoint[];
  revenueLabel?: string;
  orderLabel?: string;
  emptyMessage?: string;
  heightClass?: string;
}) {
  if (!data || data.length === 0) {
    return <ChartEmptyState message={emptyMessage} heightClass={heightClass} />;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 flex-wrap text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#0F4C81]" />
          {revenueLabel}
        </span>
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
          {orderLabel}
        </span>
      </div>

      <ChartContainer heightClass={heightClass}>
        <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="servioOrderAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.22} />
              <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: "#64748B", fontWeight: 600 }}
            axisLine={{ stroke: "#CBD5E1" }}
            tickLine={false}
          />
          <YAxis
            yAxisId="rev"
            tickFormatter={(v) => formatCompactIdr(Number(v))}
            tick={{ fontSize: 10, fill: "#64748B", fontWeight: 600 }}
            axisLine={false}
            tickLine={false}
            width={62}
          />
          <YAxis
            yAxisId="ord"
            orientation="right"
            allowDecimals={false}
            tick={{ fontSize: 10, fill: "#D97706", fontWeight: 700 }}
            axisLine={false}
            tickLine={false}
            width={28}
          />
          <Tooltip
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              const row = payload[0]?.payload as RevenueVolumePoint | undefined;
              if (!row) return null;
              return (
                <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-lg text-xs space-y-1">
                  <p className="font-bold text-slate-900 border-b border-slate-100 pb-1">{label}</p>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-slate-600">{revenueLabel}:</span>
                    <span className="font-mono font-bold text-[#0F4C81]">{formatFullIdr(row.revenueIdr)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-slate-600">{orderLabel}:</span>
                    <span className="font-mono font-bold text-amber-700">{row.orderCount} pesanan</span>
                  </div>
                </div>
              );
            }}
          />
          <Bar
            yAxisId="rev"
            dataKey="revenueIdr"
            name={revenueLabel}
            fill="#0F4C81"
            radius={[6, 6, 0, 0]}
            maxBarSize={34}
          />
          <Area
            yAxisId="ord"
            type="monotone"
            dataKey="orderCount"
            stroke="none"
            fill="url(#servioOrderAreaGrad)"
          />
          <Line
            yAxisId="ord"
            type="monotone"
            dataKey="orderCount"
            name={orderLabel}
            stroke="#F59E0B"
            strokeWidth={2.5}
            dot={{ r: 3.5, fill: "#FFFFFF", stroke: "#F59E0B", strokeWidth: 2 }}
            activeDot={{ r: 5, fill: "#F59E0B", stroke: "#FFFFFF", strokeWidth: 2 }}
          />
        </ComposedChart>
      </ChartContainer>
    </div>
  );
}

/**
 * Shared Horizontal Rating Star Bar Chart (5 to 1 stars).
 */
export function StarRatingDistributionBarChart({
  rows,
  heightClass = "h-48",
}: {
  rows: StarRatingRow[];
  heightClass?: string;
}) {
  const total = rows.reduce((s, r) => s + r.count, 0);
  if (total === 0) {
    return (
      <ChartEmptyState
        message="Belum ada ulasan bintang dari pelanggan."
        heightClass={heightClass}
      />
    );
  }

  const chartData = [5, 4, 3, 2, 1].map((star) => {
    const found = rows.find((r) => r.star === star);
    const count = found?.count ?? 0;
    return {
      star,
      label: `${star} Bintang`,
      count,
      pct: total > 0 ? Math.round((count / total) * 100) : 0,
      fill: star <= 2 ? "#E11D48" : star === 3 ? "#F59E0B" : "#10B981",
    };
  });

  return (
    <ChartContainer heightClass={heightClass}>
      <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
        <XAxis type="number" allowDecimals={false} hide />
        <YAxis
          type="category"
          dataKey="label"
          width={68}
          tick={{ fontSize: 11, fill: "#334155", fontWeight: 700 }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const d = payload[0]?.payload as (typeof chartData)[number] | undefined;
            if (!d) return null;
            return (
              <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-lg text-xs">
                <p className="font-bold text-slate-900">{d.label}</p>
                <p className="font-mono font-bold text-slate-700 mt-0.5">
                  {d.count} ulasan ({d.pct}%)
                </p>
              </div>
            );
          }}
        />
        <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={16}>
          {chartData.map((entry) => (
            <Cell key={entry.star} fill={entry.fill} />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}

