"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  Buildings,
  ArrowsClockwise,
  MagnifyingGlass,
  ShieldCheck,
  CheckCircle,
  XCircle,
  UserPlus,
  Eye,
} from "@phosphor-icons/react";
import { useOrderJasa, ORDER_JASA_UPDATED_EVENT } from "@/features/order-jasa/hooks/useOrderJasa";
import { ServiceOrder } from "@/features/order-jasa/types";
import { ProviderAssignWorkerModal } from "@/features/order-jasa/components/provider/ProviderAssignWorkerModal";
import { ProviderOrderDrawer } from "@/features/order-jasa/components/provider/ProviderOrderDrawer";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { Toast } from "@/components/feedback/Toast";
import {
  formatCurrencyIdr,
  getServiceOrderWarrantyState,
} from "@/features/order-jasa/utils/providerMetrics";

type OrdersTabKey =
  | "SEMUA"
  | "BOOKING_MASUK"
  | "PENUGASAN"
  | "OTORISASI"
  | "BERLANGSUNG"
  | "SELESAI_GARANSI"
  | "RIWAYAT";

function getStagePill(order: ServiceOrder): { label: string; className: string } {
  if (order.status === "COMPLETED") {
    const w = getServiceOrderWarrantyState(order);
    if (w.isActive) {
      return {
        label: `Garansi Aktif (Sisa ${w.remainingDays} Hari)`,
        className: "bg-emerald-100 text-emerald-900 border-emerald-300",
      };
    }
    if (w.hasWarranty && w.isExpired) {
      return {
        label: "Selesai (Garansi Berakhir)",
        className: "bg-slate-100 text-slate-700 border-slate-200",
      };
    }
    return { label: "Selesai", className: "bg-slate-100 text-slate-800 border-slate-200" };
  }
  if (order.status === "CANCELLED") {
    return { label: "Dibatalkan", className: "bg-rose-50 text-rose-700 border-rose-200" };
  }
  if (order.providerDecisionStatus === "PENDING") {
    return { label: "Pesanan Masuk", className: "bg-amber-50 text-amber-800 border-amber-200" };
  }
  if (order.subStatus === "WAITING_CUSTOMER_CONSENT") {
    return { label: "Menunggu Persetujuan Biaya", className: "bg-orange-50 text-orange-800 border-orange-200" };
  }
  if (order.subStatus === "WORK_FINISHED" || order.subStatus === "AWAITING_CUSTOMER_CONFIRMATION") {
    return { label: "Verifikasi Hasil", className: "bg-indigo-50 text-indigo-800 border-indigo-200" };
  }
  if (!order.assignment?.workerName) {
    return { label: "Perlu Penugasan", className: "bg-purple-50 text-purple-800 border-purple-200" };
  }
  if (order.subStatus === "WORKER_OTW") {
    return { label: "Teknisi Menuju Lokasi", className: "bg-sky-50 text-sky-800 border-sky-200" };
  }
  if (order.subStatus === "WORKER_ARRIVED" || order.subStatus === "DIAGNOSING") {
    return { label: "Proses Diagnosis", className: "bg-sky-50 text-sky-800 border-sky-200" };
  }
  return { label: "Sedang Dikerjakan", className: "bg-blue-50 text-blue-800 border-blue-200" };
}

function getOrderTotal(order: ServiceOrder): number {
  return (
    order.paymentSummary?.executionPayment?.amount ||
    order.diagnosis?.costBreakdown?.grandTotal ||
    order.paymentSummary?.diagnosisPayment?.amount ||
    order.serviceSnapshot?.basePrice ||
    order.serviceSnapshot?.diagnosisFee ||
    0
  );
}

export default function ProviderOrdersListPage() {
  const {
    orders,
    isLoading,
    providerOrdersByTab,
    acceptOrder,
    rejectOrder,
    assignWorker,
    refresh,
  } = useOrderJasa();

  const [activeTab, setActiveTab] = useState<OrdersTabKey>("BOOKING_MASUK");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<ServiceOrder | null>(null);
  const [assigningOrder, setAssigningOrder] = useState<ServiceOrder | null>(null);
  const [rejectingOrder, setRejectingOrder] = useState<ServiceOrder | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<"success" | "error">("success");
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    const syncAll = () => {
      void refresh(true);
    };
    window.addEventListener(ORDER_JASA_UPDATED_EVENT, syncAll);
    let channel: BroadcastChannel | null = null;
    try {
      if ("BroadcastChannel" in window) {
        channel = new BroadcastChannel("servio_order_jasa_channel");
        channel.onmessage = syncAll;
      }
    } catch {}
    return () => {
      window.removeEventListener(ORDER_JASA_UPDATED_EVENT, syncAll);
      channel?.close();
    };
  }, [refresh]);

  const tabBuckets = useMemo(() => {
    const bookingMasuk = providerOrdersByTab.BOOKING_MASUK || [];
    const penugasan = providerOrdersByTab.PENUGASAN || [];
    const otorisasi = orders.filter(
      (o) =>
        o.status !== "COMPLETED" &&
        o.status !== "CANCELLED" &&
        (o.subStatus === "WAITING_CUSTOMER_CONSENT" ||
          o.subStatus === "WORK_FINISHED" ||
          o.subStatus === "AWAITING_CUSTOMER_CONFIRMATION" ||
          o.diagnosis?.status === "SUBMITTED")
    );
    const berlangsung = (providerOrdersByTab.BERLANGSUNG || []).filter(
      (o) =>
        o.subStatus !== "WAITING_CUSTOMER_CONSENT" &&
        o.subStatus !== "WORK_FINISHED" &&
        o.subStatus !== "AWAITING_CUSTOMER_CONFIRMATION"
    );
    const selesaiGaransi = orders.filter(
      (o) => o.status === "COMPLETED" && getServiceOrderWarrantyState(o).isActive
    );
    const riwayat = orders.filter(
      (o) =>
        o.status === "CANCELLED" ||
        (o.status === "COMPLETED" && !getServiceOrderWarrantyState(o).isActive)
    );

    return {
      SEMUA: orders,
      BOOKING_MASUK: bookingMasuk,
      PENUGASAN: penugasan,
      OTORISASI: otorisasi,
      BERLANGSUNG: berlangsung,
      SELESAI_GARANSI: selesaiGaransi,
      RIWAYAT: riwayat,
    };
  }, [orders, providerOrdersByTab]);

  const tabItems: Array<{ key: OrdersTabKey; label: string; count: number; alert?: boolean; emerald?: boolean }> = [
    { key: "SEMUA", label: "Semua Pesanan", count: tabBuckets.SEMUA.length },
    {
      key: "BOOKING_MASUK",
      label: "Pesanan Masuk",
      count: tabBuckets.BOOKING_MASUK.length,
      alert: tabBuckets.BOOKING_MASUK.length > 0,
    },
    { key: "PENUGASAN", label: "Perlu Penugasan", count: tabBuckets.PENUGASAN.length },
    { key: "OTORISASI", label: "Otorisasi & Verifikasi", count: tabBuckets.OTORISASI.length },
    { key: "BERLANGSUNG", label: "Sedang Dikerjakan", count: tabBuckets.BERLANGSUNG.length },
    {
      key: "SELESAI_GARANSI",
      label: "Selesai (Garansi Aktif)",
      count: tabBuckets.SELESAI_GARANSI.length,
      emerald: true,
    },
    { key: "RIWAYAT", label: "Riwayat Selesai & Batal", count: tabBuckets.RIWAYAT.length },
  ];

  const filteredOrders = useMemo(() => {
    const base = tabBuckets[activeTab] || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        (o.serviceSnapshot?.title || "").toLowerCase().includes(q) ||
        (o.assignment?.workerName || "").toLowerCase().includes(q) ||
        (o.addressSnapshot?.city || "").toLowerCase().includes(q)
    );
  }, [tabBuckets, activeTab, searchQuery]);

  const handleAcceptOrder = async (order: ServiceOrder) => {
    try {
      await acceptOrder(order.id);
      setToastType("success");
      setToastMessage(`Pesanan #${order.orderNumber} diterima. Silakan pilih teknisi pelaksana.`);
      setSelectedOrder(null);
      setAssigningOrder(order);
    } catch (err: any) {
      setToastType("error");
      setToastMessage(err?.message || "Gagal menerima pesanan.");
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingOrder || rejectReason.trim().length < 5) {
      setToastType("error");
      setToastMessage("Sertakan alasan penolakan minimal 5 karakter.");
      return;
    }
    setIsRejecting(true);
    try {
      await rejectOrder(rejectingOrder.id, rejectReason.trim());
      setToastType("success");
      setToastMessage(`Pesanan #${rejectingOrder.orderNumber} berhasil ditolak.`);
      setRejectingOrder(null);
      setSelectedOrder(null);
      setRejectReason("");
      setActiveTab("RIWAYAT");
      await refresh(true);
    } catch (err: any) {
      setToastType("error");
      setToastMessage(err?.message || "Gagal menolak pesanan.");
    } finally {
      setIsRejecting(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refresh(true);
      setToastType("success");
      setToastMessage("Daftar pesanan berhasil disegarkan.");
    } finally {
      setIsRefreshing(false);
    }
  };

  const columns: DataTableColumn<ServiceOrder>[] = [
    {
      key: "orderNumber",
      header: "No. Pesanan",
      render: (order) => (
        <div className="space-y-0.5">
          <span className="font-mono font-bold text-slate-900 block">
            #{order.orderNumber}
          </span>
          <span className="text-[11px] text-slate-400">
            {new Date(order.createdAt).toLocaleDateString("id-ID", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </span>
        </div>
      ),
    },
    {
      key: "customer",
      header: "Pelanggan & Lokasi",
      render: (order) => (
        <div className="space-y-0.5 max-w-[200px]">
          <p className="font-bold text-slate-900 truncate">{order.customerName}</p>
          <p className="text-[11px] text-slate-500 truncate">
            {order.addressSnapshot?.district ? `${order.addressSnapshot.district}, ` : ""}
            {order.addressSnapshot?.city || "-"}
          </p>
        </div>
      ),
    },
    {
      key: "service",
      header: "Layanan",
      render: (order) => (
        <div className="space-y-0.5 max-w-[210px]">
          <p className="font-bold text-slate-800 truncate">{order.serviceSnapshot?.title || "-"}</p>
          <p className="text-[11px] text-slate-400 truncate">
            {order.serviceSnapshot?.warrantyDurationDays
              ? `Garansi ${order.serviceSnapshot.warrantyDurationDays} hari`
              : "Tanpa garansi tambahan"}
          </p>
        </div>
      ),
    },
    {
      key: "schedule",
      header: "Jadwal",
      render: (order) => (
        <div className="space-y-0.5 whitespace-nowrap">
          <p className="font-semibold text-slate-800">{order.schedule?.date || "-"}</p>
          <p className="text-[11px] text-slate-500">{order.schedule?.timeSlot || "-"}</p>
        </div>
      ),
    },
    {
      key: "worker",
      header: "Teknisi",
      render: (order) =>
        order.assignment?.workerName ? (
          <span className="font-semibold text-slate-800">{order.assignment.workerName}</span>
        ) : (
          <span className="text-[11px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200">
            Belum Ditugaskan
          </span>
        ),
    },
    {
      key: "amount",
      header: "Nilai Servis",
      align: "right",
      render: (order) => (
        <span className="font-bold text-slate-900 whitespace-nowrap">
          {formatCurrencyIdr(getOrderTotal(order))}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status & Garansi",
      render: (order) => {
        const badge = getStagePill(order);
        const warranty = getServiceOrderWarrantyState(order);
        return (
          <div className="flex flex-col gap-1 items-start">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold whitespace-nowrap ${badge.className}`}
            >
              {warranty.isActive && <ShieldCheck size={13} weight="fill" />}
              <span>{badge.label}</span>
            </span>
          </div>
        );
      },
    },
    {
      key: "actions",
      header: "Aksi",
      align: "right",
      render: (order) => {
        const isPendingDecision =
          order.providerDecisionStatus === "PENDING" && order.status !== "CANCELLED";
        const needsAssignment =
          !isPendingDecision &&
          order.status !== "COMPLETED" &&
          order.status !== "CANCELLED" &&
          !order.assignment?.workerName;

        return (
          <div
            className="inline-flex items-center justify-end gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            {isPendingDecision && (
              <>
                <button
                  type="button"
                  onClick={() => handleAcceptOrder(order)}
                  title="Terima pesanan"
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <CheckCircle size={13} weight="bold" />
                  <span>Terima</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRejectingOrder(order)}
                  title="Tolak pesanan"
                  className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <XCircle size={13} weight="bold" />
                  <span>Tolak</span>
                </button>
              </>
            )}

            {needsAssignment && (
              <button
                type="button"
                onClick={() => setAssigningOrder(order)}
                className="px-2.5 py-1.5 rounded-lg bg-[#0F4C81] hover:bg-[#0c3c66] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <UserPlus size={13} weight="bold" />
                <span>Tugaskan</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSelectedOrder(order)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Eye size={13} weight="bold" />
              <span>Detail</span>
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6 pb-20 font-body text-slate-900">
      {/* Header & Summary Strip */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#0F4C81] text-white flex items-center justify-center shrink-0">
              <Buildings size={22} weight="duotone" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold font-heading text-slate-900">
                Pesanan &amp; Penugasan
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Kelola pesanan masuk, penugasan teknisi, otorisasi biaya, dan pesanan selesai dengan masa garansi aktif.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="self-start sm:self-auto px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
          >
            <ArrowsClockwise size={15} className={isRefreshing ? "animate-spin" : ""} />
            <span>Segarkan Data</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-slate-100">
          <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200/70">
            <span className="text-[11px] font-semibold text-amber-800 block">Pesanan Masuk</span>
            <span className="text-lg font-black text-amber-900">{tabBuckets.BOOKING_MASUK.length}</span>
          </div>
          <div className="p-3 rounded-2xl bg-purple-50/70 border border-purple-200/70">
            <span className="text-[11px] font-semibold text-purple-800 block">Perlu Penugasan</span>
            <span className="text-lg font-black text-purple-900">{tabBuckets.PENUGASAN.length}</span>
          </div>
          <div className="p-3 rounded-2xl bg-sky-50/70 border border-sky-200/70">
            <span className="text-[11px] font-semibold text-sky-800 block">Sedang Dikerjakan</span>
            <span className="text-lg font-black text-[#0F4C81]">{tabBuckets.BERLANGSUNG.length}</span>
          </div>
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
            <span className="text-[11px] font-semibold text-emerald-800 block">Selesai (Garansi Aktif)</span>
            <span className="text-lg font-black text-emerald-900">{tabBuckets.SELESAI_GARANSI.length}</span>
          </div>
        </div>
      </div>

      {/* 7 Segmented Status Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none text-xs font-bold">
        {tabItems.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-3.5 py-2 rounded-xl whitespace-nowrap transition inline-flex items-center gap-2 shrink-0 cursor-pointer border ${
                active
                  ? tab.emerald
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                    : tab.alert
                    ? "bg-amber-500 text-white border-amber-500 shadow-2xs"
                    : "bg-[#0F4C81] text-white border-[#0F4C81] shadow-2xs"
                  : tab.emerald
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold ${
                  active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Warranty Highlight Legend + Main DataTable */}
      <DataTable
        columns={columns}
        data={filteredOrders}
        rowKey={(order) => order.id}
        isLoading={isLoading && orders.length === 0}
        onRowClick={(order) => setSelectedOrder(order)}
        rowClassName={(order) =>
          getServiceOrderWarrantyState(order).isActive
            ? "bg-emerald-50/75 hover:bg-emerald-100/70 [&_td:first-child]:border-l-4 [&_td:first-child]:border-l-emerald-500"
            : ""
        }
        toolbarLeft={
          <div className="relative w-full sm:w-80">
            <MagnifyingGlass
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nomor pesanan, pelanggan, layanan, atau teknisi..."
              className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
            />
          </div>
        }
        toolbarRight={
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
            <span>Baris hijau: pesanan selesai dengan garansi masih aktif</span>
          </div>
        }
        emptyTitle="Belum ada pesanan pada kategori ini"
        emptyDescription="Pesanan baru dari pelanggan atau hasil filter Anda akan tampil di tabel ini."
      />

      <ProviderOrderDrawer
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        onAcceptOrder={handleAcceptOrder}
        onRejectOrder={(ord) => {
          setSelectedOrder(null);
          setRejectingOrder(ord);
        }}
        onAssignOrder={(ord) => {
          setSelectedOrder(null);
          setAssigningOrder(ord);
        }}
      />

      {rejectingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Tolak Pesanan #{rejectingOrder.orderNumber}
              </h3>
              <button
                type="button"
                onClick={() => setRejectingOrder(null)}
                className="text-slate-400 hover:text-slate-700 font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmReject} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800 block">
                  Alasan Penolakan <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Tuliskan alasan penolakan minimal 5 karakter..."
                  className="w-full text-xs p-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isRejecting}
                  onClick={() => setRejectingOrder(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isRejecting || rejectReason.trim().length < 5}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                >
                  {isRejecting ? "Memproses..." : "Konfirmasi Tolak"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {assigningOrder && (
        <ProviderAssignWorkerModal
          isOpen={!!assigningOrder}
          onClose={() => setAssigningOrder(null)}
          order={assigningOrder}
          onConfirmAssign={async (workerId, workerName, workerPhone) => {
            try {
              await assignWorker(assigningOrder.id, workerId, workerName, workerPhone);
              setToastType("success");
              setToastMessage(`Teknisi ${workerName} berhasil ditugaskan.`);
              setActiveTab("PENUGASAN");
              await refresh(true);
            } catch (err: any) {
              setToastType("error");
              setToastMessage(err?.message || "Gagal menugaskan teknisi.");
            } finally {
              setAssigningOrder(null);
            }
          }}
        />
      )}

      {toastMessage && (
        <Toast message={toastMessage} type={toastType} onClose={() => setToastMessage(null)} />
      )}
    </div>
  );
}
