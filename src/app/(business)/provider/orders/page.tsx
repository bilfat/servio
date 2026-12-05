"use client";

import React, { useState, useMemo, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Buildings,
  ArrowsClockwise,
  MagnifyingGlass,
  ShieldCheck,
  WarningCircle,
  ArrowSquareOut,
  CheckCircle,
  XCircle,
  UserPlus,
  Eye,
} from "@phosphor-icons/react";
import { useOrderJasa, ORDER_JASA_UPDATED_EVENT } from "@/features/order-jasa/hooks/useOrderJasa";
import { useAfterSales } from "@/features/afterSales/useAfterSales";
import { afterSalesApi, OrderWarrantyEntitlement } from "@/lib/afterSalesApi";
import { AfterSalesCase } from "@/types/afterSales";
import { ServiceOrder } from "@/features/order-jasa/types";
import { ProviderAssignWorkerModal } from "@/features/order-jasa/components/provider/ProviderAssignWorkerModal";
import { ProviderOrderModal } from "@/features/order-jasa/components/provider/ProviderOrderDrawer";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { Toast } from "@/components/feedback/Toast";
import {
  formatCurrencyIdr,
  getServiceOrderWarrantyState,
  isOrderAwaitingProviderDecision,
} from "@/features/order-jasa/utils/providerMetrics";

type OrdersTabKey =
  | "SEMUA"
  | "BOOKING_MASUK"
  | "PENUGASAN"
  | "OTORISASI"
  | "BERLANGSUNG"
  | "SELESAI"
  | "BATAL";

type SelesaiSubFilter = "ALL" | "ACTIVE_WARRANTY" | "HAS_CLAIM";

const VALID_PROVIDER_TABS: OrdersTabKey[] = [
  "SEMUA",
  "BOOKING_MASUK",
  "PENUGASAN",
  "OTORISASI",
  "BERLANGSUNG",
  "SELESAI",
  "BATAL",
];

function normalizeOrderLookupKey(val?: string | null): string {
  return String(val || "").replace(/^#/, "").trim().toUpperCase();
}

function resolveProviderWarrantyTab(cs: AfterSalesCase): "klaim" | "refund" {
  const sol = cs.approvedSolution || cs.chosenSolution || cs.customerRequestedSolution;
  return sol === "REFUND" ? "refund" : "klaim";
}

function resolveRequestedProviderTab(raw: string): OrdersTabKey | null {
  if (!raw) return null;
  if (raw === "SELESAI_GARANSI" || raw === "RIWAYAT") return "SELESAI";
  return VALID_PROVIDER_TABS.includes(raw as OrdersTabKey) ? (raw as OrdersTabKey) : null;
}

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
  if (isOrderAwaitingProviderDecision(order)) {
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

function ProviderOrdersContent() {
  const searchParams = useSearchParams();
  const rawTabParam = (searchParams.get("tab") || "").toUpperCase();
  const rawSearchParam = searchParams.get("search") || searchParams.get("order") || "";

  const {
    orders,
    isLoading,
    providerOrdersByTab,
    acceptOrder,
    rejectOrder,
    assignWorker,
    refresh,
  } = useOrderJasa();

  const { cases: afterSalesCases } = useAfterSales();

  const initialTab: OrdersTabKey =
    resolveRequestedProviderTab(rawTabParam) || (rawSearchParam ? "SELESAI" : "BOOKING_MASUK");

  const [activeTab, setActiveTab] = useState<OrdersTabKey>(initialTab);
  const [selesaiSubFilter, setSelesaiSubFilter] = useState<SelesaiSubFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState(rawSearchParam);
  const [orderWarranties, setOrderWarranties] = useState<OrderWarrantyEntitlement[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<ServiceOrder | null>(null);
  const [assigningOrder, setAssigningOrder] = useState<ServiceOrder | null>(null);
  const [rejectingOrder, setRejectingOrder] = useState<ServiceOrder | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<"success" | "error">("success");
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadOrderWarranties = useCallback(async () => {
    try {
      const res = await afterSalesApi.business.getWarranties({ per_page: 200 });
      if (res.success && Array.isArray(res.data)) {
        setOrderWarranties(res.data);
      }
    } catch {
      // Resilient fallback when after-sales service is temporarily unreachable
    }
  }, []);

  useEffect(() => {
    void loadOrderWarranties();
  }, [loadOrderWarranties]);

  useEffect(() => {
    const resolved = resolveRequestedProviderTab(rawTabParam);
    if (resolved) {
      setActiveTab(resolved);
    }
    if (rawSearchParam) {
      setSearchQuery(rawSearchParam);
      if (!resolved) {
        setActiveTab("SELESAI");
      }
    }
  }, [rawTabParam, rawSearchParam]);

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

  const { warrantiesByOrderKey, casesByOrderKey } = useMemo(() => {
    const wMap = new Map<string, OrderWarrantyEntitlement[]>();
    const addWarranty = (rawKey: string | null | undefined, item: OrderWarrantyEntitlement) => {
      const k = normalizeOrderLookupKey(rawKey);
      if (!k) return;
      const arr = wMap.get(k) || [];
      if (!arr.some((ex) => ex.id === item.id)) {
        arr.push(item);
        wMap.set(k, arr);
      }
    };
    orderWarranties.forEach((w) => {
      addWarranty(w.order_id || w.source_order_id, w);
      addWarranty(w.order_number, w);
    });

    const cMap = new Map<string, AfterSalesCase[]>();
    const addCase = (rawKey: string | null | undefined, cs: AfterSalesCase) => {
      const k = normalizeOrderLookupKey(rawKey);
      if (!k) return;
      const arr = cMap.get(k) || [];
      if (!arr.some((ex) => ex.id === cs.id)) {
        arr.push(cs);
        cMap.set(k, arr);
      }
    };
    afterSalesCases
      .filter((c) => c.caseType === "claim_service")
      .forEach((c) => {
        addCase(c.sourceOrderId, c);
        addCase(c.sourceOrderNumber, c);
      });

    return { warrantiesByOrderKey: wMap, casesByOrderKey: cMap };
  }, [orderWarranties, afterSalesCases]);

  const getOrderWarrantyAndCases = useCallback(
    (ord: ServiceOrder) => {
      const keys = [
        normalizeOrderLookupKey(ord.id),
        normalizeOrderLookupKey(ord.orderNumber),
      ].filter(Boolean);

      const warranties: OrderWarrantyEntitlement[] = [];
      const seenW = new Set<string>();
      const linkedCases: AfterSalesCase[] = [];
      const seenC = new Set<string>();

      keys.forEach((k) => {
        (warrantiesByOrderKey.get(k) || []).forEach((w) => {
          if (!seenW.has(w.id)) {
            seenW.add(w.id);
            warranties.push(w);
          }
        });
        (casesByOrderKey.get(k) || []).forEach((c) => {
          if (!seenC.has(c.id)) {
            seenC.add(c.id);
            linkedCases.push(c);
          }
        });
      });

      const localWarranty = getServiceOrderWarrantyState(ord);
      const apiActiveWarranty = warranties.find((w) => w.is_active ?? w.status === "ACTIVE");
      const hasActiveWarranty = Boolean(apiActiveWarranty) || (ord.status === "COMPLETED" && localWarranty.isActive);
      const activeCase = linkedCases.find(
        (c) => !["COMPLETED", "REJECTED", "CANCELLED"].includes(c.mainStatus)
      );
      const hasClaim = linkedCases.length > 0 || warranties.some((w) => w.has_active_case);

      return {
        warranties,
        linkedCases,
        apiActiveWarranty,
        localWarranty,
        hasActiveWarranty,
        activeCase,
        hasClaim,
      };
    },
    [warrantiesByOrderKey, casesByOrderKey]
  );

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
    const selesai = orders.filter((o) => o.status === "COMPLETED");
    const batal = orders.filter((o) => o.status === "CANCELLED");

    return {
      SEMUA: orders,
      BOOKING_MASUK: bookingMasuk,
      PENUGASAN: penugasan,
      OTORISASI: otorisasi,
      BERLANGSUNG: berlangsung,
      SELESAI: selesai,
      BATAL: batal,
    };
  }, [orders, providerOrdersByTab]);

  const selesaiFilterCounts = useMemo(() => {
    let activeWarranty = 0;
    let hasClaim = 0;
    tabBuckets.SELESAI.forEach((o) => {
      const meta = getOrderWarrantyAndCases(o);
      if (meta.hasActiveWarranty) activeWarranty += 1;
      if (meta.hasClaim) hasClaim += 1;
    });
    return {
      all: tabBuckets.SELESAI.length,
      activeWarranty,
      hasClaim,
    };
  }, [tabBuckets.SELESAI, getOrderWarrantyAndCases]);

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
      key: "SELESAI",
      label: "Selesai",
      count: tabBuckets.SELESAI.length,
      emerald: selesaiFilterCounts.activeWarranty > 0,
    },
    { key: "BATAL", label: "Dibatalkan", count: tabBuckets.BATAL.length },
  ];

  const filteredOrders = useMemo(() => {
    let base = tabBuckets[activeTab] || [];
    if (activeTab === "SELESAI") {
      if (selesaiSubFilter === "ACTIVE_WARRANTY") {
        base = base.filter((o) => getOrderWarrantyAndCases(o).hasActiveWarranty);
      } else if (selesaiSubFilter === "HAS_CLAIM") {
        base = base.filter((o) => getOrderWarrantyAndCases(o).hasClaim);
      }
    }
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
  }, [tabBuckets, activeTab, selesaiSubFilter, searchQuery, getOrderWarrantyAndCases]);

  const handleAcceptOrder = async (order: ServiceOrder) => {
    if (!isOrderAwaitingProviderDecision(order)) {
      setToastType("error");
      setToastMessage("Pesanan ini sudah diproses atau selesai sehingga tidak dapat diterima lagi.");
      return;
    }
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
      setActiveTab("BATAL");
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
      await Promise.all([refresh(true), loadOrderWarranties()]);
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
      header: "Status",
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
    ...(activeTab === "SELESAI"
      ? ([
          {
            key: "warranty_and_claim",
            header: "Garansi & Pengajuan",
            render: (order: ServiceOrder) => {
              const meta = getOrderWarrantyAndCases(order);
              if (meta.linkedCases.length > 0) {
                const latestCase = meta.linkedCases[0];
                const targetTab = resolveProviderWarrantyTab(latestCase);
                const isClosed = ["COMPLETED", "REJECTED", "CANCELLED"].includes(latestCase.mainStatus);
                return (
                  <div className="min-w-[170px] space-y-1" onClick={(e) => e.stopPropagation()}>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${
                        isClosed
                          ? "bg-slate-100 text-slate-700 border-slate-300"
                          : "bg-amber-100 text-amber-900 border-amber-300"
                      }`}
                    >
                      <WarningCircle size={12} weight="bold" />
                      <span>
                        {isClosed ? "Klaim Selesai" : "Ada Pengajuan Klaim"} · #{latestCase.caseNumber}
                      </span>
                    </span>
                    <div>
                      <Link
                        href={`/provider/warranty?tab=${targetTab}&search=${encodeURIComponent(order.orderNumber)}`}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0F4C81] hover:underline"
                      >
                        <span>Lihat di Garansi</span>
                        <ArrowSquareOut size={11} weight="bold" />
                      </Link>
                    </div>
                  </div>
                );
              }

              if (meta.warranties.length > 0 || meta.localWarranty.hasWarranty) {
                const isAct = meta.hasActiveWarranty;
                const remDays =
                  meta.apiActiveWarranty?.remaining_days ?? meta.localWarranty.remainingDays ?? 0;
                return (
                  <div className="min-w-[170px] space-y-1" onClick={(e) => e.stopPropagation()}>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${
                        isAct
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      <ShieldCheck size={12} weight="bold" />
                      <span>{isAct ? `Garansi Aktif (Sisa ${remDays} Hari)` : "Garansi Berakhir"}</span>
                    </span>
                    <div>
                      <Link
                        href={`/provider/warranty?tab=warranties&search=${encodeURIComponent(order.orderNumber)}`}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-600 hover:text-[#0F4C81] hover:underline"
                      >
                        <span>Daftar Garansi</span>
                        <ArrowSquareOut size={11} weight="bold" />
                      </Link>
                    </div>
                  </div>
                );
              }

              return (
                <span className="text-[11px] text-slate-400 font-medium whitespace-nowrap">
                  Tanpa Garansi
                </span>
              );
            },
          },
        ] as DataTableColumn<ServiceOrder>[])
      : []),
    {
      key: "actions",
      header: "Aksi",
      align: "right",
      render: (order) => {
        const isPendingDecision = isOrderAwaitingProviderDecision(order);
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
            <span className="text-lg font-black text-emerald-900">{selesaiFilterCounts.activeWarranty}</span>
          </div>
        </div>
      </div>

      {/* 7 Segmented Status Tabs + Option B Sub-filters on Selesai */}
      <div className="space-y-2.5">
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

        {activeTab === "SELESAI" && (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setSelesaiSubFilter("ALL")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                selesaiSubFilter === "ALL"
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              Semua Selesai ({selesaiFilterCounts.all})
            </button>
            <button
              type="button"
              onClick={() => setSelesaiSubFilter("ACTIVE_WARRANTY")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer ${
                selesaiSubFilter === "ACTIVE_WARRANTY"
                  ? "bg-emerald-700 text-white"
                  : selesaiFilterCounts.activeWarranty > 0
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              <ShieldCheck size={14} weight="bold" />
              <span>Garansi Aktif</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                  selesaiSubFilter === "ACTIVE_WARRANTY"
                    ? "bg-emerald-900 text-white"
                    : "bg-emerald-200 text-emerald-900"
                }`}
              >
                {selesaiFilterCounts.activeWarranty}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSelesaiSubFilter("HAS_CLAIM")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer ${
                selesaiSubFilter === "HAS_CLAIM"
                  ? "bg-amber-600 text-white"
                  : selesaiFilterCounts.hasClaim > 0
                  ? "bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              <WarningCircle size={14} weight="bold" />
              <span>Ada Pengajuan Klaim</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                  selesaiSubFilter === "HAS_CLAIM"
                    ? "bg-amber-800 text-white"
                    : "bg-amber-200 text-amber-900"
                }`}
              >
                {selesaiFilterCounts.hasClaim}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Active Warranty & Claim Highlight Legend + Main DataTable */}
      <DataTable
        columns={columns}
        data={filteredOrders}
        rowKey={(order) => order.id}
        isLoading={isLoading && orders.length === 0}
        onRowClick={(order) => setSelectedOrder(order)}
        rowClassName={(order) => {
          const meta = getOrderWarrantyAndCases(order);
          if (meta.activeCase) return "bg-amber-50/55 hover:bg-amber-50";
          if (meta.hasClaim) return "bg-slate-50/75";
          if (meta.hasActiveWarranty) return "bg-emerald-50/35 hover:bg-emerald-50/60";
          return "";
        }}
        toolbarLeft={
          <div className="flex items-center gap-2 w-full sm:w-auto">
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
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="px-2.5 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-600 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        }
        toolbarRight={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
              <span>Garansi aktif</span>
            </div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-900 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" />
              <span>Ada pengajuan klaim</span>
            </div>
          </div>
        }
        emptyTitle="Belum ada pesanan pada kategori ini"
        emptyDescription="Pesanan baru dari pelanggan atau hasil filter Anda akan tampil di tabel ini."
      />

      <ProviderOrderModal
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        warrantyEntitlements={
          selectedOrder ? getOrderWarrantyAndCases(selectedOrder).warranties : []
        }
        linkedCases={
          selectedOrder ? getOrderWarrantyAndCases(selectedOrder).linkedCases : []
        }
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

export default function ProviderOrdersListPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-400">Memuat Pesanan Jasa...</div>}>
      <ProviderOrdersContent />
    </Suspense>
  );
}
