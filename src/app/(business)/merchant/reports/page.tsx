"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  FileText,
  DownloadSimple,
  ArrowsClockwise,
  CurrencyCircleDollar,
  ShoppingBag,
  TrendUp,
  Package,
} from "@phosphor-icons/react";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { Button } from "@/components/ui/Button";
import { useOrderBarang } from "@/features/order-barang/hooks/useOrderBarang";
import { merchantStockApi, MerchantStockSummaryRow } from "@/lib/servioApi";

type ReportTab = "DAILY" | "MONTHLY" | "PRODUCT";

interface DailyReportRow {
  dateKey: string;
  dateLabel: string;
  orderCount: number;
  unitSold: number;
  grossSales: number;
  shippingTotal: number;
  platformFee: number;
  netRevenue: number;
}

interface MonthlyReportRow {
  monthKey: string;
  monthLabel: string;
  orderCount: number;
  unitSold: number;
  grossSales: number;
  cancelledCount: number;
  netRevenue: number;
}

interface ProductPerformanceRow {
  productId: string;
  title: string;
  unitSoldFromOrders: number;
  totalSoldAllTime: number;
  stockRemaining: number;
  grossRevenue: number;
  orderFrequency: number;
}

const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString("id-ID")}`;
}

export default function MerchantSalesReportPage() {
  const { merchantOrders, syncBackendOrders, isLoadingBackend } = useOrderBarang();
  const [stockSummary, setStockSummary] = useState<MerchantStockSummaryRow[]>([]);

  const now = useMemo(() => new Date(), []);
  const [activeTab, setActiveTab] = useState<ReportTab>("DAILY");
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1); // 1-12
  const [statusScope, setStatusScope] = useState<"COMPLETED_ONLY" | "ALL_PAID">("ALL_PAID");

  const loadSupportingData = useCallback(async () => {
    try {
      const [_, stockRes] = await Promise.allSettled([
        syncBackendOrders(),
        merchantStockApi.summary(),
      ]);
      if (stockRes.status === "fulfilled" && Array.isArray(stockRes.value?.data)) {
        setStockSummary(stockRes.value.data);
      }
    } catch {
      // ignore fallback gracefully
    }
  }, [syncBackendOrders]);

  useEffect(() => {
    loadSupportingData();
  }, [loadSupportingData]);

  // Orders participating in sales calculation
  const eligibleOrders = useMemo(() => {
    return merchantOrders.filter((o) => {
      if (o.status === "CANCELLED" || o.paymentStatus === "PENDING" || o.paymentStatus === "FAILED" || o.paymentStatus === "EXPIRED") return false;
      if (statusScope === "COMPLETED_ONLY" && o.status !== "COMPLETED") return false;
      return true;
    });
  }, [merchantOrders, statusScope]);

  // Available years present in dataset + current year
  const availableYears = useMemo(() => {
    const set = new Set<number>([now.getFullYear(), 2026]);
    merchantOrders.forEach((o) => {
      const d = new Date(o.createdAt);
      if (!Number.isNaN(d.getTime())) set.add(d.getFullYear());
    });
    return Array.from(set).sort((a, b) => b - a);
  }, [merchantOrders, now]);

  // Daily breakdown for selectedYear + selectedMonth
  const dailyRows: DailyReportRow[] = useMemo(() => {
    const map = new Map<string, DailyReportRow>();
    eligibleOrders.forEach((o) => {
      const d = new Date(o.createdAt);
      if (Number.isNaN(d.getTime())) return;
      if (d.getFullYear() !== selectedYear || d.getMonth() + 1 !== selectedMonth) return;

      const day = String(d.getDate()).padStart(2, "0");
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const key = `${d.getFullYear()}-${m}-${day}`;
      const label = d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });

      const units = (o.items || []).reduce((acc, it) => acc + (Number(it.quantity) || 1), 0);
      const shipping = Number(o.shippingFee ?? o.pricing?.shippingFee ?? 0);
      const grossItems = Math.max(0, Number(o.totalAmount || 0) - shipping);
      const fee = Math.round(grossItems * 0.05);
      const net = grossItems - fee;

      const cur = map.get(key) || {
        dateKey: key,
        dateLabel: label,
        orderCount: 0,
        unitSold: 0,
        grossSales: 0,
        shippingTotal: 0,
        platformFee: 0,
        netRevenue: 0,
      };
      cur.orderCount += 1;
      cur.unitSold += units;
      cur.grossSales += grossItems;
      cur.shippingTotal += shipping;
      cur.platformFee += fee;
      cur.netRevenue += net;
      map.set(key, cur);
    });

    return Array.from(map.values()).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [eligibleOrders, selectedYear, selectedMonth]);

  // Monthly breakdown for selectedYear (Jan-Dec)
  const monthlyRows: MonthlyReportRow[] = useMemo(() => {
    const base: MonthlyReportRow[] = MONTH_NAMES.map((name, idx) => ({
      monthKey: `${selectedYear}-${String(idx + 1).padStart(2, "0")}`,
      monthLabel: `${name} ${selectedYear}`,
      orderCount: 0,
      unitSold: 0,
      grossSales: 0,
      cancelledCount: 0,
      netRevenue: 0,
    }));

    merchantOrders.forEach((o) => {
      const d = new Date(o.createdAt);
      if (Number.isNaN(d.getTime()) || d.getFullYear() !== selectedYear) return;
      const idx = d.getMonth();
      if (!base[idx]) return;

      if (o.status === "CANCELLED") {
        base[idx].cancelledCount += 1;
        return;
      }
      if (o.paymentStatus === "PENDING" || o.paymentStatus === "FAILED" || o.paymentStatus === "EXPIRED") return;
      if (statusScope === "COMPLETED_ONLY" && o.status !== "COMPLETED") return;

      const units = (o.items || []).reduce((acc, it) => acc + (Number(it.quantity) || 1), 0);
      const shipping = Number(o.shippingFee ?? o.pricing?.shippingFee ?? 0);
      const grossItems = Math.max(0, Number(o.totalAmount || 0) - shipping);
      const fee = Math.round(grossItems * 0.05);

      base[idx].orderCount += 1;
      base[idx].unitSold += units;
      base[idx].grossSales += grossItems;
      base[idx].netRevenue += grossItems - fee;
    });

    return base;
  }, [merchantOrders, selectedYear, statusScope]);

  // Product breakdown combining live order sales & authoritative FIFO sold counts
  const productRows: ProductPerformanceRow[] = useMemo(() => {
    const stockByProd = new Map<string, { title: string; sold: number; remaining: number }>();
    stockSummary.forEach((s) => {
      const cur = stockByProd.get(s.product_id) || {
        title: s.product_name,
        sold: 0,
        remaining: 0,
      };
      cur.sold += s.sold_qty || 0;
      cur.remaining += s.available_qty || 0;
      stockByProd.set(s.product_id, cur);
    });

    const prodMap = new Map<string, ProductPerformanceRow>();
    stockByProd.forEach((val, prodId) => {
      prodMap.set(prodId, {
        productId: prodId,
        title: val.title,
        unitSoldFromOrders: 0,
        totalSoldAllTime: val.sold,
        stockRemaining: val.remaining,
        grossRevenue: 0,
        orderFrequency: 0,
      });
    });

    eligibleOrders.forEach((o) => {
      const d = new Date(o.createdAt);
      if (!Number.isNaN(d.getTime()) && d.getFullYear() !== selectedYear) return;

      const seenOrderProd = new Set<string>();
      (o.items || []).forEach((it) => {
        const key = it.productId || it.title;
        const cur = prodMap.get(key) || {
          productId: key,
          title: it.title,
          unitSoldFromOrders: 0,
          totalSoldAllTime: stockByProd.get(key)?.sold || 0,
          stockRemaining: stockByProd.get(key)?.remaining || 0,
          grossRevenue: 0,
          orderFrequency: 0,
        };
        const qty = Number(it.quantity) || 1;
        cur.unitSoldFromOrders += qty;
        cur.grossRevenue += Number(it.subtotal || (it.unitPrice || 0) * qty);
        if (!seenOrderProd.has(key)) {
          cur.orderFrequency += 1;
          seenOrderProd.add(key);
        }
        prodMap.set(key, cur);
      });
    });

    return Array.from(prodMap.values()).sort((a, b) => b.grossRevenue - a.grossRevenue || b.totalSoldAllTime - a.totalSoldAllTime);
  }, [eligibleOrders, stockSummary, selectedYear]);

  // Period KPI totals
  const summaryMetrics = useMemo(() => {
    const activeSet = activeTab === "DAILY" ? dailyRows : monthlyRows;
    const totalGross = activeSet.reduce((s, r) => s + r.grossSales, 0);
    const totalNet = activeSet.reduce((s, r) => s + r.netRevenue, 0);
    const totalOrders = activeSet.reduce((s, r) => s + r.orderCount, 0);
    const totalUnits = activeSet.reduce((s, r) => s + r.unitSold, 0);
    return { totalGross, totalNet, totalOrders, totalUnits };
  }, [activeTab, dailyRows, monthlyRows]);

  const maxChartValue = useMemo(() => {
    if (activeTab === "MONTHLY") {
      return Math.max(1, ...monthlyRows.map((m) => m.grossSales));
    }
    return Math.max(1, ...dailyRows.map((d) => d.grossSales));
  }, [activeTab, dailyRows, monthlyRows]);

  const handleExportCsv = () => {
    let csv = "";
    if (activeTab === "DAILY") {
      csv = "Tanggal,Jumlah Pesanan,Unit Terjual,Penjualan Kotor,Ongkos Kirim,Biaya Layanan,Pendapatan Bersih\n";
      dailyRows.forEach((r) => {
        csv += `"${r.dateLabel}",${r.orderCount},${r.unitSold},${r.grossSales},${r.shippingTotal},${r.platformFee},${r.netRevenue}\n`;
      });
    } else if (activeTab === "MONTHLY") {
      csv = "Bulan,Jumlah Pesanan,Unit Terjual,Penjualan Kotor,Pesanan Batal,Pendapatan Bersih\n";
      monthlyRows.forEach((r) => {
        csv += `"${r.monthLabel}",${r.orderCount},${r.unitSold},${r.grossSales},${r.cancelledCount},${r.netRevenue}\n`;
      });
    } else {
      csv = "Produk,Frekuensi Pesanan,Terjual Periode,Total Terjual Sepanjang Waktu,Sisa Stok,Omzet Produk\n";
      productRows.forEach((r) => {
        csv += `"${r.title.replace(/"/g, '""')}",${r.orderFrequency},${r.unitSoldFromOrders},${r.totalSoldAllTime},${r.stockRemaining},${r.grossRevenue}\n`;
      });
    }

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `laporan-penjualan-${activeTab.toLowerCase()}-${selectedYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const dailyColumns: DataTableColumn<DailyReportRow>[] = [
    { key: "date", header: "Tanggal", render: (r) => <span className="font-bold text-xs text-slate-900">{r.dateLabel}</span> },
    { key: "orders", header: "Jumlah Pesanan", align: "center", render: (r) => <span className="font-mono text-xs font-bold">{r.orderCount}</span> },
    { key: "units", header: "Unit Terjual", align: "center", render: (r) => <span className="font-mono text-xs font-bold text-[#0F4C81]">{r.unitSold} unit</span> },
    { key: "gross", header: "Penjualan Kotor", align: "right", render: (r) => <span className="font-mono text-xs text-slate-800">{formatRupiah(r.grossSales)}</span> },
    { key: "shipping", header: "Ongkos Kirim", align: "right", render: (r) => <span className="font-mono text-xs text-slate-500">{formatRupiah(r.shippingTotal)}</span> },
    { key: "fee", header: "Biaya Platform (5%)", align: "right", render: (r) => <span className="font-mono text-xs text-rose-600">-{formatRupiah(r.platformFee)}</span> },
    { key: "net", header: "Pendapatan Bersih", align: "right", render: (r) => <span className="font-mono text-xs font-extrabold text-emerald-700">{formatRupiah(r.netRevenue)}</span> },
  ];

  const monthlyColumns: DataTableColumn<MonthlyReportRow>[] = [
    { key: "month", header: "Bulan", render: (r) => <span className="font-bold text-xs text-slate-900">{r.monthLabel}</span> },
    { key: "orders", header: "Pesanan Berhasil", align: "center", render: (r) => <span className="font-mono text-xs font-bold">{r.orderCount}</span> },
    { key: "units", header: "Unit Terjual", align: "center", render: (r) => <span className="font-mono text-xs font-bold text-[#0F4C81]">{r.unitSold} unit</span> },
    { key: "cancel", header: "Pesanan Batal", align: "center", render: (r) => <span className="font-mono text-xs text-rose-600">{r.cancelledCount}</span> },
    { key: "gross", header: "Omzet Kotor", align: "right", render: (r) => <span className="font-mono text-xs text-slate-800">{formatRupiah(r.grossSales)}</span> },
    { key: "net", header: "Pendapatan Bersih", align: "right", render: (r) => <span className="font-mono text-xs font-extrabold text-emerald-700">{formatRupiah(r.netRevenue)}</span> },
  ];

  const productColumns: DataTableColumn<ProductPerformanceRow>[] = [
    { key: "title", header: "Nama Produk", render: (r) => <span className="font-bold text-xs text-slate-900">{r.title}</span> },
    { key: "freq", header: "Jumlah Transaksi", align: "center", render: (r) => <span className="font-mono text-xs">{r.orderFrequency}</span> },
    { key: "periodSold", header: `Terjual (${selectedYear})`, align: "center", render: (r) => <span className="font-mono text-xs font-bold text-[#0F4C81]">{r.unitSoldFromOrders} unit</span> },
    { key: "allSold", header: "Total Terjual (Batch)", align: "center", render: (r) => <span className="font-mono text-xs font-semibold text-slate-700">{r.totalSoldAllTime} unit</span> },
    {
      key: "stock",
      header: "Sisa Stok Aktif",
      align: "center",
      render: (r) => (
        <span className={`font-mono text-xs font-bold ${r.stockRemaining <= 5 ? "text-amber-700" : "text-emerald-700"}`}>
          {r.stockRemaining} unit
        </span>
      ),
    },
    { key: "rev", header: "Omzet Penjualan", align: "right", render: (r) => <span className="font-mono text-xs font-extrabold text-slate-900">{formatRupiah(r.grossRevenue)}</span> },
  ];

  return (
    <div className="space-y-5 font-body pb-16">
      {/* Header & Controls */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-sky-50 text-[#0F4C81] border border-sky-200">
              <FileText size={20} weight="bold" />
            </span>
            <h1 className="text-xl font-bold text-slate-900 font-heading">Laporan Penjualan Toko</h1>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Rekapitulasi penjualan harian, bulanan, dan performa per produk untuk pembukuan dan evaluasi bisnis toko.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            disabled={activeTab === "MONTHLY"}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:bg-slate-100"
          >
            {MONTH_NAMES.map((mName, idx) => (
              <option key={mName} value={idx + 1}>{mName}</option>
            ))}
          </select>

          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
          >
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>{yr}</option>
            ))}
          </select>

          <select
            value={statusScope}
            onChange={(e) => setStatusScope(e.target.value as any)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
          >
            <option value="ALL_PAID">Semua Pesanan Lunas</option>
            <option value="COMPLETED_ONLY">Hanya Pesanan Selesai</option>
          </select>

          <Button variant="secondary" size="sm" onClick={loadSupportingData} className="inline-flex items-center gap-1.5">
            <ArrowsClockwise size={14} weight="bold" className={isLoadingBackend ? "animate-spin" : ""} />
            <span>Sinkronkan</span>
          </Button>

          <Button variant="primary" size="sm" onClick={handleExportCsv} className="bg-[#0F4C81] text-white inline-flex items-center gap-1.5">
            <DownloadSimple size={14} weight="bold" />
            <span>Unduh CSV</span>
          </Button>
        </div>
      </div>

      {/* 4 Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>Omzet Penjualan Kotor</span>
            <CurrencyCircleDollar size={18} className="text-[#0F4C81]" />
          </div>
          <p className="text-xl font-black text-slate-900 font-mono mt-1.5">{formatRupiah(summaryMetrics.totalGross)}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>Pendapatan Bersih Toko</span>
            <TrendUp size={18} className="text-emerald-600" />
          </div>
          <p className="text-xl font-black text-emerald-700 font-mono mt-1.5">{formatRupiah(summaryMetrics.totalNet)}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>Total Transaksi</span>
            <ShoppingBag size={18} className="text-blue-600" />
          </div>
          <p className="text-xl font-black text-slate-900 font-mono mt-1.5">{summaryMetrics.totalOrders} pesanan</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>Total Unit Terjual</span>
            <Package size={18} className="text-amber-600" />
          </div>
          <p className="text-xl font-black text-slate-900 font-mono mt-1.5">{summaryMetrics.totalUnits} unit</p>
        </div>
      </div>

      {/* Visual Chart Section */}
      {activeTab !== "PRODUCT" && (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              {activeTab === "DAILY"
                ? `Grafik Penjualan Harian (${MONTH_NAMES[selectedMonth - 1]} ${selectedYear})`
                : `Grafik Perbandingan Penjualan Bulanan (${selectedYear})`}
            </h2>
            <span className="text-[11px] font-semibold text-slate-500">Dalam Rupiah (IDR)</span>
          </div>

          {activeTab === "MONTHLY" ? (
            <div className="h-44 flex items-end justify-between gap-2 pt-4 pb-1 px-2 border-b border-slate-100">
              {monthlyRows.map((m, idx) => {
                const heightPct = Math.max(4, Math.round((m.grossSales / maxChartValue) * 100));
                return (
                  <div key={m.monthKey} className="flex-1 flex flex-col items-center justify-end h-full gap-1.5 group">
                    <span className="opacity-0 group-hover:opacity-100 text-[10px] font-mono font-bold text-[#0F4C81] whitespace-nowrap transition-opacity">
                      {formatRupiah(m.grossSales)}
                    </span>
                    <div
                      style={{ height: `${m.grossSales > 0 ? heightPct : 3}%` }}
                      className={`w-full max-w-[36px] rounded-t-lg transition-all ${
                        m.grossSales > 0 ? "bg-[#0F4C81] hover:bg-sky-600" : "bg-slate-200"
                      }`}
                    />
                    <span className="text-[10px] font-bold text-slate-600">{MONTH_NAMES[idx].slice(0, 3)}</span>
                  </div>
                );
              })}
            </div>
          ) : dailyRows.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Belum ada transaksi pada bulan {MONTH_NAMES[selectedMonth - 1]} {selectedYear}.
            </div>
          ) : (
            <div className="h-44 flex items-end justify-start gap-2 overflow-x-auto pt-4 pb-1 px-2 border-b border-slate-100">
              {[...dailyRows].reverse().map((d) => {
                const heightPct = Math.max(8, Math.round((d.grossSales / maxChartValue) * 100));
                return (
                  <div key={d.dateKey} className="min-w-[38px] flex-1 max-w-[54px] flex flex-col items-center justify-end h-full gap-1.5 group">
                    <span className="opacity-0 group-hover:opacity-100 text-[10px] font-mono font-bold text-[#0F4C81] whitespace-nowrap transition-opacity">
                      {formatRupiah(d.grossSales)}
                    </span>
                    <div
                      style={{ height: `${heightPct}%` }}
                      className="w-full max-w-[32px] rounded-t-lg bg-[#0F4C81] hover:bg-sky-600 transition-all"
                    />
                    <span className="text-[10px] font-mono font-bold text-slate-600">{d.dateKey.slice(8)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Report Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto">
        {[
          { id: "DAILY" as const, label: "Laporan Harian", count: dailyRows.length },
          { id: "MONTHLY" as const, label: "Laporan Bulanan", count: monthlyRows.length },
          { id: "PRODUCT" as const, label: "Performa Per Produk", count: productRows.length },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === tab.id
                ? "bg-[#0F4C81] text-white shadow-xs"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                activeTab === tab.id ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Report DataTable */}
      {activeTab === "DAILY" && (
        <DataTable
          columns={dailyColumns}
          data={dailyRows}
          rowKey={(r) => r.dateKey}
          isLoading={isLoadingBackend}
          emptyTitle="Belum Ada Penjualan pada Bulan Ini"
          emptyDescription={`Belum terdapat pesanan pada periode ${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}.`}
        />
      )}

      {activeTab === "MONTHLY" && (
        <DataTable
          columns={monthlyColumns}
          data={monthlyRows}
          rowKey={(r) => r.monthKey}
          defaultPageSize={12}
          pageSizeOptions={[12, 24]}
          isLoading={isLoadingBackend}
        />
      )}

      {activeTab === "PRODUCT" && (
        <DataTable
          columns={productColumns}
          data={productRows}
          rowKey={(r) => r.productId}
          isLoading={isLoadingBackend}
          emptyTitle="Belum Ada Data Penjualan Produk"
          emptyDescription="Data penjualan per produk akan tampil setelah ada produk dan transaksi."
        />
      )}
    </div>
  );
}
