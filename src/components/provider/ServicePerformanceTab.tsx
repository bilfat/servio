"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { MagnifyingGlass, ArrowsClockwise, Eye, ShieldCheck, ChartBar } from "@phosphor-icons/react";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { Modal } from "@/components/ui/Modal";
import { orderJasaApi, ServiceAnalyticsItem } from "@/lib/orderJasaApi";
import { useOrderJasa } from "@/features/order-jasa/hooks/useOrderJasa";
import {
  computeServiceFunnelAnalytics,
  formatCurrencyIdr,
} from "@/features/order-jasa/utils/providerMetrics";

interface ServicePerformanceTabProps {
  onSelectServiceName?: (serviceName: string) => void;
}

export function ServicePerformanceTab({ onSelectServiceName }: ServicePerformanceTabProps) {
  const { orders } = useOrderJasa();
  const [period, setPeriod] = useState<"all" | "7d" | "30d" | "90d" | "6m">("all");
  const [search, setSearch] = useState("");
  const [apiItems, setApiItems] = useState<ServiceAnalyticsItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<ServiceAnalyticsItem | null>(null);

  const loadAnalytics = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await orderJasaApi.getServiceAnalytics({ period });
      if (res.success && res.data && Array.isArray(res.data.services)) {
        setApiItems(res.data.services);
      } else {
        setApiItems([]);
      }
    } catch {
      setApiItems([]);
    } finally {
      setIsLoading(false);
    }
  }, [period]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const rows: ServiceAnalyticsItem[] = useMemo(() => {
    const base: ServiceAnalyticsItem[] =
      apiItems.length > 0
        ? apiItems
        : computeServiceFunnelAnalytics(orders).map((it) => ({
            service_id: it.serviceId,
            service_name: it.serviceName,
            total_ordered: it.totalOrdered,
            completed_count: it.completedCount,
            diagnosis_only_count: it.diagnosisOnlyCount,
            in_progress_count: it.inProgressCount,
            cancelled_before_diagnosis_count: it.cancelledBeforeDiagnosisCount,
            active_warranty_count: it.activeWarrantyCount,
            total_revenue_idr: it.totalRevenueIdr,
            completion_rate: it.completionRate,
            diagnosis_conversion_rate: it.diagnosisConversionRate,
          }));

    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter((row) => row.service_name.toLowerCase().includes(q));
  }, [apiItems, orders, search]);

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        totalOrdered: acc.totalOrdered + r.total_ordered,
        completedCount: acc.completedCount + r.completed_count,
        diagnosisOnlyCount: acc.diagnosisOnlyCount + r.diagnosis_only_count,
        activeWarrantyCount: acc.activeWarrantyCount + r.active_warranty_count,
        revenue: acc.revenue + r.total_revenue_idr,
      }),
      { totalOrdered: 0, completedCount: 0, diagnosisOnlyCount: 0, activeWarrantyCount: 0, revenue: 0 }
    );
  }, [rows]);

  const columns: DataTableColumn<ServiceAnalyticsItem>[] = [
    {
      key: "name",
      header: "Nama Layanan",
      render: (row) => (
        <div className="max-w-[220px]">
          <p className="font-bold text-slate-900 truncate">{row.service_name}</p>
          <p className="text-[11px] text-slate-400">
            Sedang berjalan: {row.in_progress_count} • Batal awal: {row.cancelled_before_diagnosis_count}
          </p>
        </div>
      ),
    },
    {
      key: "ordered",
      header: "Total Dipesan",
      align: "center",
      render: (row) => <span className="font-black text-slate-900">{row.total_ordered}</span>,
    },
    {
      key: "completed",
      header: "Selesai Tuntas",
      align: "center",
      render: (row) => (
        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[11px]">
          {row.completed_count}
        </span>
      ),
    },
    {
      key: "diagnosisOnly",
      header: "Hanya Diagnosis",
      align: "center",
      render: (row) => (
        <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[11px]">
          {row.diagnosis_only_count}
        </span>
      ),
    },
    {
      key: "warranty",
      header: "Garansi Aktif",
      align: "center",
      render: (row) =>
        row.active_warranty_count > 0 ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold text-[11px]">
            <ShieldCheck size={12} weight="fill" />
            <span>{row.active_warranty_count}</span>
          </span>
        ) : (
          <span className="text-slate-400 font-medium">0</span>
        ),
    },
    {
      key: "conversion",
      header: "Konversi Selesai",
      align: "right",
      render: (row) => (
        <span className="font-bold text-[#0F4C81]">{row.completion_rate.toFixed(1)}%</span>
      ),
    },
    {
      key: "revenue",
      header: "Total Omzet",
      align: "right",
      render: (row) => (
        <span className="font-bold text-slate-900 whitespace-nowrap">
          {formatCurrencyIdr(row.total_revenue_idr)}
        </span>
      ),
    },
    {
      key: "action",
      header: "Aksi",
      align: "right",
      render: (row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedItem(row);
          }}
          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <Eye size={13} weight="bold" />
          <span>Rincian</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Total Pemesanan</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{totals.totalOrdered}</p>
        </div>
        <div className="bg-white rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
          <span className="text-[11px] font-bold text-emerald-700 uppercase">Selesai Tuntas</span>
          <p className="text-2xl font-black text-emerald-900 mt-1">{totals.completedCount}</p>
        </div>
        <div className="bg-white rounded-2xl border border-amber-200 bg-amber-50/40 p-4">
          <span className="text-[11px] font-bold text-amber-700 uppercase">Hanya Sampai Diagnosis</span>
          <p className="text-2xl font-black text-amber-900 mt-1">{totals.diagnosisOnlyCount}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <span className="text-[11px] font-bold text-[#0F4C81] uppercase">Total Omzet Layanan</span>
          <p className="text-xl font-black text-slate-900 mt-1 truncate">
            {formatCurrencyIdr(totals.revenue)}
          </p>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        rowKey={(r) => r.service_id}
        isLoading={isLoading && rows.length === 0}
        error={error}
        onRetry={loadAnalytics}
        onRowClick={(r) => setSelectedItem(r)}
        toolbarLeft={
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative w-64">
              <MagnifyingGlass size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama layanan..."
                className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
              />
            </div>

            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as any)}
              className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 cursor-pointer"
            >
              <option value="all">Semua Waktu</option>
              <option value="7d">7 Hari Terakhir</option>
              <option value="30d">30 Hari Terakhir</option>
              <option value="90d">90 Hari Terakhir</option>
              <option value="6m">6 Bulan Terakhir</option>
            </select>
          </div>
        }
        toolbarRight={
          <button
            type="button"
            onClick={loadAnalytics}
            className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowsClockwise size={14} className={isLoading ? "animate-spin" : ""} />
            <span>Segarkan</span>
          </button>
        }
        emptyTitle="Belum ada data pemesanan layanan"
        emptyDescription="Statistik berapa kali setiap layanan dipesan atau berhenti di tahap diagnosis akan tampil di sini."
      />

      <Modal
        isOpen={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        size="lg"
        title={selectedItem?.service_name || "Rincian Performa Layanan"}
        description="Analisis konversi pemesanan hingga pengerjaan selesai"
        footer={
          <div className="w-full flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSelectedItem(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
            >
              Tutup
            </button>
            {onSelectServiceName && selectedItem && (
              <button
                type="button"
                onClick={() => {
                  onSelectServiceName(selectedItem.service_name);
                  setSelectedItem(null);
                }}
                className="px-4 py-2 rounded-xl bg-[#0F4C81] text-white text-xs font-bold hover:bg-[#0c3c66] cursor-pointer"
              >
                Lihat di Daftar Layanan
              </button>
            )}
          </div>
        }
      >
        {selectedItem && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <ChartBar size={16} weight="duotone" className="text-[#0F4C81]" />
                <span>Ringkasan Penyelesaian Layanan</span>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="p-3 rounded-xl bg-white border border-slate-200">
                  <span className="text-[11px] text-slate-500 block">Total Dipesan</span>
                  <span className="text-lg font-black text-slate-900">{selectedItem.total_ordered}</span>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <span className="text-[11px] text-emerald-700 block">Selesai Tuntas</span>
                  <span className="text-lg font-black text-emerald-900">{selectedItem.completed_count}</span>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <span className="text-[11px] text-amber-700 block">Hanya Sampai Diagnosis</span>
                  <span className="text-lg font-black text-amber-900">{selectedItem.diagnosis_only_count}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-100 border border-slate-200">
                  <span className="text-[11px] text-slate-600 block">Batal Sebelum Diagnosis</span>
                  <span className="text-lg font-black text-slate-800">{selectedItem.cancelled_before_diagnosis_count}</span>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Sedang Dalam Proses</span>
                <span className="font-bold text-blue-700">{selectedItem.in_progress_count} pesanan</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Garansi Masih Aktif</span>
                <span className="font-bold text-emerald-700">{selectedItem.active_warranty_count} pesanan</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Rasio Penyelesaian Keseluruhan</span>
                <span className="font-bold text-[#0F4C81]">{selectedItem.completion_rate.toFixed(1)}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Konversi Setelah Diagnosis</span>
                <span className="font-bold text-slate-900">{selectedItem.diagnosis_conversion_rate.toFixed(1)}%</span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-sm font-bold">
                <span className="text-slate-900">Akumulasi Omzet</span>
                <span className="text-[#0F4C81]">{formatCurrencyIdr(selectedItem.total_revenue_idr)}</span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
