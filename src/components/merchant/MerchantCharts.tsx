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
} from "recharts";
import {
  ChartContainer,
  ChartEmptyState,
  DonutBreakdownChart,
  RevenueVolumeComboChart,
  StarRatingDistributionBarChart,
  DonutSegment,
  RevenueVolumePoint,
  StarRatingRow,
} from "@/components/charts/ChartPrimitives";
import { MerchantStockSummaryRow } from "@/lib/servioApi";

export {
  DonutBreakdownChart,
  RevenueVolumeComboChart,
  StarRatingDistributionBarChart,
};
export type { DonutSegment, RevenueVolumePoint, StarRatingRow };

function truncateLabel(text: string, maxLen = 22): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

/**
 * Grouped Horizontal Bar Chart comparing Units Sold vs Remaining Batch Stock per variant.
 */
export function StockComparisonGroupedBarChart({
  items,
}: {
  items: MerchantStockSummaryRow[];
}) {
  if (!items || items.length === 0) {
    return (
      <ChartEmptyState
        message="Belum ada data varian dan batch stok yang tercatat."
        heightClass="h-64"
      />
    );
  }

  const chartData = items.slice(0, 6).map((item) => {
    const fullName = `${item.product_name} (${item.variant_name})`;
    return {
      variantId: item.variant_id,
      fullName,
      shortName: truncateLabel(fullName, 22),
      soldQty: Number(item.sold_qty || 0),
      availableQty: Number(item.available_qty || 0),
    };
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 flex-wrap text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#0F4C81]" />
          Unit Terjual
        </span>
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
          Sisa Stok Aman (&gt; 5)
        </span>
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" />
          Sisa Stok Menipis (&le; 5)
        </span>
      </div>

      <ChartContainer heightClass="h-64">
        <BarChart
          data={chartData}
          layout="vertical"
          margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
          barGap={3}
        >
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
            width={138}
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
                    {d.fullName}
                  </p>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-slate-600">Unit Terjual:</span>
                    <span className="font-mono font-bold text-[#0F4C81]">{d.soldQty} unit</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-slate-600">Sisa Stok Aktif:</span>
                    <span
                      className={`font-mono font-bold ${
                        d.availableQty <= 5 ? "text-amber-700" : "text-emerald-700"
                      }`}
                    >
                      {d.availableQty} unit
                    </span>
                  </div>
                </div>
              );
            }}
          />
          <Bar
            dataKey="soldQty"
            name="Unit Terjual"
            fill="#0F4C81"
            radius={[0, 5, 5, 0]}
            barSize={11}
          />
          <Bar
            dataKey="availableQty"
            name="Sisa Stok"
            radius={[0, 5, 5, 0]}
            barSize={11}
          >
            {chartData.map((entry) => (
              <Cell
                key={entry.variantId}
                fill={entry.availableQty <= 5 ? "#F59E0B" : "#10B981"}
              />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>
    </div>
  );
}

