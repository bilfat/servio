"use client";

import React, { useState, useMemo, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ClipboardText,
  MagnifyingGlass,
  CheckCircle,
  Package,
  Clock,
  User,
  MapPin,
  Eye,
  Sparkle,
  Truck,
  ArrowsClockwise,
  ArrowSquareOut,
  Funnel,
  Buildings,
  Wrench,
  ShieldCheck,
  WarningCircle,
  Info,
  ClockCounterClockwise,
  X,
  ChatCircleDots,
} from "@phosphor-icons/react";
import { useOrderBarang } from "@/features/order-barang/hooks/useOrderBarang";
import { useAfterSales } from "@/features/afterSales/useAfterSales";
import { afterSalesApi, OrderWarrantyEntitlement } from "@/lib/afterSalesApi";
import { AfterSalesCase } from "@/types/afterSales";
import { MockMerchantOrder, DeliveryMethod, DeliveryProvider } from "@/types/order-barang";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import {
  ConfigureDeliveryModal,
  RecordDeliveredModal,
  DeliveryFailedModal,
  RespondCancellationModal,
  OperationalCancelModal,
  MerchantOrderDetailModal,
} from "@/features/order-barang/components/MerchantFulfillmentModals";
import { Toast } from "@/components/feedback/Toast";
import { formatDateTimeIndo, formatRupiah } from "@/features/order-barang/helpers";

type MerchantTab = "BELUM_BAYAR" | "MASUK" | "DIPROSES" | "DIKIRIM" | "TIBA" | "SELESAI" | "BATAL";
type SelesaiSubFilter = "ALL" | "ACTIVE_WARRANTY" | "HAS_CLAIM";

const VALID_MERCHANT_TABS: MerchantTab[] = [
  "BELUM_BAYAR",
  "MASUK",
  "DIPROSES",
  "DIKIRIM",
  "TIBA",
  "SELESAI",
  "BATAL",
];

function normalizeOrderLookupKey(val?: string | null): string {
  return String(val || "").replace(/^#/, "").trim().toUpperCase();
}

function resolveWarrantyTargetTab(cs: AfterSalesCase): "refunds" | "returns" {
  const sol = cs.approvedSolution || cs.chosenSolution || cs.customerRequestedSolution;
  return sol === "REFUND" ? "refunds" : "returns";
}

function MerchantOrdersContent() {
  const searchParams = useSearchParams();
  const rawTabParam = searchParams.get("tab")?.toUpperCase() || "";
  const rawSearchParam = searchParams.get("search") || searchParams.get("order") || "";

  const {
    merchantOrders,
    merchantOrdersByTab,
    merchantProcessOrder,
    merchantPackOrder,
    merchantSetupDelivery,
    merchantStartDelivery,
    merchantMarkDeliveryFailed,
    merchantRetryDelivery,
    merchantConfirmDelivered,
    respondCancellation,
    cancelOperationalMerchantOrder,
    currentTime,
    isLoadingBackend,
    hasLoadedBackend,
    syncBackendOrders,
  } = useOrderBarang();

  const { cases: afterSalesCases } = useAfterSales();

  const initialTab: MerchantTab = VALID_MERCHANT_TABS.includes(rawTabParam as MerchantTab)
    ? (rawTabParam as MerchantTab)
    : rawSearchParam
    ? "SELESAI"
    : "MASUK";

  const [activeTab, setActiveTab] = useState<MerchantTab>(initialTab);
  const [diprosesSubFilter, setDiprosesSubFilter] = useState<"ALL" | "PENDING_DECISION">("ALL");
  const [selesaiSubFilter, setSelesaiSubFilter] = useState<SelesaiSubFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState(rawSearchParam);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [initialLoading, setInitialLoading] = useState(false);
  const [orderWarranties, setOrderWarranties] = useState<OrderWarrantyEntitlement[]>([]);

  const loadOrderWarranties = useCallback(async () => {
    try {
      const res = await afterSalesApi.business.getWarranties({ per_page: 200 });
      if (res.success && Array.isArray(res.data)) {
        setOrderWarranties(res.data);
      }
    } catch {
      // Warranty tracking remains resilient if after-sales endpoint is temporarily unavailable
    }
  }, []);

  useEffect(() => {
    loadOrderWarranties();
  }, [loadOrderWarranties]);

  useEffect(() => {
    if (rawTabParam && VALID_MERCHANT_TABS.includes(rawTabParam as MerchantTab)) {
      setActiveTab(rawTabParam as MerchantTab);
    }
    if (rawSearchParam) {
      setSearchQuery(rawSearchParam);
      if (!rawTabParam) {
        setActiveTab("SELESAI");
      }
    }
  }, [rawTabParam, rawSearchParam]);

  React.useEffect(() => {
    if (merchantOrders.length === 0 && !hasLoadedBackend) {
      setInitialLoading(true);
      const timer = setTimeout(() => {
        setInitialLoading(false);
      }, 150);
      return () => clearTimeout(timer);
    } else {
      setInitialLoading(false);
    }
  }, [merchantOrders.length, hasLoadedBackend]);

  const handleTabChange = (tabId: MerchantTab) => {
    if (tabId === activeTab) return;
    setActiveTab(tabId);
  };

  const handleRefreshData = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([syncBackendOrders(), loadOrderWarranties()]);
      setToastMessage("Data pesanan berhasil dimuat ulang.");
      setToastType("success");
    } catch {
      setToastMessage("Gagal memuat ulang data pesanan.");
      setToastType("error");
    } finally {
      setIsRefreshing(false);
    }
  };

  // Modals state
  const [selectedOrderForDetail, setSelectedOrderForDetail] = useState<MockMerchantOrder | null>(null);
  const [selectedOrderForDelivery, setSelectedOrderForDelivery] = useState<MockMerchantOrder | null>(null);
  const [selectedOrderForRecordDelivered, setSelectedOrderForRecordDelivered] = useState<MockMerchantOrder | null>(null);
  const [selectedOrderForFailed, setSelectedOrderForFailed] = useState<MockMerchantOrder | null>(null);
  const [selectedOrderForCancellation, setSelectedOrderForCancellation] = useState<MockMerchantOrder | null>(null);
  const [selectedOrderForOperationalCancel, setSelectedOrderForOperationalCancel] = useState<MockMerchantOrder | null>(null);
  const [selectedOrderForProof, setSelectedOrderForProof] = useState<MockMerchantOrder | null>(null);
  const [previewProofPhoto, setPreviewProofPhoto] = useState<string | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<"success" | "error" | "warning">("success");

  // Tab configurations
  const tabs: { id: MerchantTab; label: string; count: number; alert?: boolean }[] = [
    {
      id: "BELUM_BAYAR",
      label: "Belum Bayar",
      count: merchantOrdersByTab.BELUM_BAYAR?.length || 0,
      alert: false,
    },
    {
      id: "MASUK",
      label: "Masuk",
      count: merchantOrdersByTab.MASUK.length,
      alert: merchantOrdersByTab.MASUK.length > 0,
    },
    {
      id: "DIPROSES",
      label: "Diproses",
      count: merchantOrdersByTab.DIPROSES.length,
      alert: merchantOrdersByTab.DIPROSES.some((o) => o.cancellationRequest?.status === "PENDING"),
    },
    {
      id: "DIKIRIM",
      label: "Dikirim",
      count: merchantOrdersByTab.DIKIRIM.length,
      alert: merchantOrdersByTab.DIKIRIM.some((o) => o.delivery.deliveryStatus === "FAILED"),
    },
    {
      id: "TIBA",
      label: "Tiba di Tujuan",
      count: merchantOrdersByTab.TIBA.length,
      alert: merchantOrdersByTab.TIBA.length > 0,
    },
    {
      id: "SELESAI",
      label: "Selesai",
      count: merchantOrdersByTab.SELESAI.length,
    },
    {
      id: "BATAL",
      label: "Batal",
      count: merchantOrdersByTab.BATAL.length,
    },
  ];

  const pendingCancellationCount = useMemo(() => {
    return merchantOrdersByTab.DIPROSES.filter((o) => o.cancellationRequest?.status === "PENDING").length;
  }, [merchantOrdersByTab.DIPROSES]);

  const { warrantiesByOrderKey, casesByOrderKey } = useMemo(() => {
    const wMap = new Map<string, OrderWarrantyEntitlement[]>();
    const addWarranty = (rawKey: string | null | undefined, item: OrderWarrantyEntitlement) => {
      const k = normalizeOrderLookupKey(rawKey);
      if (!k) return;
      const arr = wMap.get(k) || [];
      if (!arr.some((existing) => existing.id === item.id)) {
        arr.push(item);
        wMap.set(k, arr);
      }
    };
    orderWarranties.forEach((w) => {
      addWarranty(w.order_id || w.source_order_id, w);
      addWarranty(w.order_number, w);
      addWarranty(w.merchant_order_id || w.source_merchant_order_id, w);
    });

    const cMap = new Map<string, AfterSalesCase[]>();
    const addCase = (rawKey: string | null | undefined, cs: AfterSalesCase) => {
      const k = normalizeOrderLookupKey(rawKey);
      if (!k) return;
      const arr = cMap.get(k) || [];
      if (!arr.some((existing) => existing.id === cs.id)) {
        arr.push(cs);
        cMap.set(k, arr);
      }
    };
    afterSalesCases
      .filter((c) => c.caseType === "claim_product" || c.caseType === "return_product")
      .forEach((c) => {
        addCase(c.sourceOrderId, c);
        addCase(c.sourceOrderNumber, c);
      });

    return { warrantiesByOrderKey: wMap, casesByOrderKey: cMap };
  }, [orderWarranties, afterSalesCases]);

  const getOrderWarrantyAndCases = useCallback(
    (ord: MockMerchantOrder) => {
      const keys = [
        normalizeOrderLookupKey(ord.id),
        normalizeOrderLookupKey(ord.orderNumber),
        normalizeOrderLookupKey((ord as any).parentOrderId),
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

      const activeWarranty = warranties.find((w) => w.is_active ?? w.status === "ACTIVE");
      const activeCase = linkedCases.find((c) =>
        ["SUBMITTED", "UNDER_REVIEW", "IN_RESOLUTION", "AWAITING_RETURN"].includes(c.mainStatus)
      );
      const hasClaim = linkedCases.length > 0 || warranties.some((w) => w.has_active_case);

      return {
        warranties,
        linkedCases,
        activeWarranty,
        activeCase,
        hasClaim,
      };
    },
    [warrantiesByOrderKey, casesByOrderKey]
  );

  const selesaiFilterCounts = useMemo(() => {
    const list = merchantOrdersByTab.SELESAI || [];
    let activeWarrantyCount = 0;
    let hasClaimCount = 0;
    list.forEach((o) => {
      const meta = getOrderWarrantyAndCases(o);
      if (meta.activeWarranty) activeWarrantyCount += 1;
      if (meta.hasClaim) hasClaimCount += 1;
    });
    return {
      all: list.length,
      activeWarranty: activeWarrantyCount,
      hasClaim: hasClaimCount,
    };
  }, [merchantOrdersByTab.SELESAI, getOrderWarrantyAndCases]);

  // Filtered orders for current active tab
  const currentOrders = useMemo(() => {
    let list = merchantOrdersByTab[activeTab] || [];
    if (activeTab === "DIPROSES" && diprosesSubFilter === "PENDING_DECISION") {
      list = list.filter((o) => o.cancellationRequest?.status === "PENDING");
    }
    if (activeTab === "SELESAI") {
      if (selesaiSubFilter === "ACTIVE_WARRANTY") {
        list = list.filter((o) => Boolean(getOrderWarrantyAndCases(o).activeWarranty));
      } else if (selesaiSubFilter === "HAS_CLAIM") {
        list = list.filter((o) => getOrderWarrantyAndCases(o).hasClaim);
      }
    }
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.shippingAddressSnapshot.recipientName.toLowerCase().includes(q) ||
        (o.delivery.trackingNumber || "").toLowerCase().includes(q) ||
        o.items.some((it) => it.title.toLowerCase().includes(q))
    );
  }, [
    merchantOrdersByTab,
    activeTab,
    diprosesSubFilter,
    selesaiSubFilter,
    searchQuery,
    getOrderWarrantyAndCases,
  ]);

  return (
    <div className="w-full pb-16 font-body space-y-3.5">
      {/* Top Header */}
      <div className="w-full bg-white border-b border-slate-200/80 px-4 sm:px-6 pt-3 pb-0">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600 border border-blue-200">
                <ClipboardText size={18} weight="bold" />
              </span>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 font-heading">
                Pesanan Toko
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Kelola pemenuhan pesanan toko, konfirmasi pesanan lunas, pengemasan, dan pilihan kurir pengiriman.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleRefreshData}
              disabled={isLoadingBackend || isRefreshing}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition flex items-center gap-2 shadow-2xs shrink-0 cursor-pointer disabled:opacity-60"
              title="Muat ulang data pesanan toko dari server"
            >
              <ArrowsClockwise
                size={15}
                className={`text-blue-600 ${(isLoadingBackend || isRefreshing) ? "animate-spin" : ""}`}
              />
              <span>{(isLoadingBackend || isRefreshing) ? "Memuat Data..." : "Muat Data"}</span>
            </button>
            <Link
              href="/merchant/shipping-settings"
              className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 transition flex items-center gap-1.5 shadow-2xs shrink-0 cursor-pointer"
            >
              <Truck size={15} className="text-blue-600" />
              <span>Pengaturan Ongkir</span>
            </Link>
          </div>
        </div>

        {/* 5 CANONICAL MERCHANT TABS */}
        <div className="flex items-center gap-1.5 -mb-px overflow-x-auto pb-1.5 scrollbar-none">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 border cursor-pointer ${
                  isActive
                    ? tab.alert
                      ? "bg-amber-50 text-amber-800 border-amber-300 shadow-2xs font-extrabold"
                      : "bg-blue-50 text-blue-700 border-blue-300 shadow-2xs font-extrabold"
                    : "bg-white text-slate-600 border-slate-200/80 hover:bg-slate-50 hover:text-slate-800"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                    isActive
                      ? tab.alert
                        ? "bg-amber-200/80 text-amber-900"
                        : "bg-blue-100 text-blue-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Subtabs for DIPROSES: Menunggu Keputusan Pembatalan */}
        {activeTab === "DIPROSES" && (
          <div className="flex items-center gap-2 pt-2 pb-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setDiprosesSubFilter("ALL")}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                diprosesSubFilter === "ALL"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Semua Diproses ({merchantOrdersByTab.DIPROSES.length})
            </button>
            <button
              type="button"
              onClick={() => setDiprosesSubFilter("PENDING_DECISION")}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                diprosesSubFilter === "PENDING_DECISION"
                  ? "bg-amber-600 text-white"
                  : pendingCancellationCount > 0
                  ? "bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <WarningCircle size={14} weight="bold" />
              <span>Menunggu Keputusan Pembatalan</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                diprosesSubFilter === "PENDING_DECISION" ? "bg-amber-800 text-white" : "bg-amber-200 text-amber-900"
              }`}>
                {pendingCancellationCount}
              </span>
            </button>
          </div>
        )}

        {/* Option B Sub-filters for SELESAI: Order to Warranty Connection */}
        {activeTab === "SELESAI" && (
          <div className="flex items-center gap-2 pt-2 pb-2 border-t border-slate-100 flex-wrap">
            <button
              type="button"
              onClick={() => setSelesaiSubFilter("ALL")}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                selesaiSubFilter === "ALL"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Semua Selesai ({selesaiFilterCounts.all})
            </button>
            <button
              type="button"
              onClick={() => setSelesaiSubFilter("ACTIVE_WARRANTY")}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                selesaiSubFilter === "ACTIVE_WARRANTY"
                  ? "bg-emerald-700 text-white"
                  : selesaiFilterCounts.activeWarranty > 0
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <ShieldCheck size={14} weight="bold" />
              <span>Garansi Aktif</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                selesaiSubFilter === "ACTIVE_WARRANTY" ? "bg-emerald-900 text-white" : "bg-emerald-200 text-emerald-900"
              }`}>
                {selesaiFilterCounts.activeWarranty}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSelesaiSubFilter("HAS_CLAIM")}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                selesaiSubFilter === "HAS_CLAIM"
                  ? "bg-amber-600 text-white"
                  : selesaiFilterCounts.hasClaim > 0
                  ? "bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <WarningCircle size={14} weight="bold" />
              <span>Ada Pengajuan Klaim</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                selesaiSubFilter === "HAS_CLAIM" ? "bg-amber-800 text-white" : "bg-amber-200 text-amber-900"
              }`}>
                {selesaiFilterCounts.hasClaim}
              </span>
            </button>
          </div>
        )}
      </div>

      <div className="w-full px-4 sm:px-6 py-3 space-y-3">
        {/* Search Bar */}
        <div className="bg-white rounded-xl p-2.5 sm:p-3 border border-slate-200/80 shadow-2xs flex items-center justify-between gap-3">
          <div className="flex-1 relative">
            <MagnifyingGlass
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Cari ID order (#ORD-MC-...), nama penerima, suku cadang, atau nomor resi..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold transition cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>

        {/* Professional Orders DataTable (Sticky Header, Row Limit, Pagination) */}
        <DataTable<MockMerchantOrder>
          data={currentOrders}
          rowKey={(o) => o.id}
          isLoading={initialLoading || (isLoadingBackend && !hasLoadedBackend) || isRefreshing}
          emptyTitle="Tidak Ada Pesanan pada Tab Ini"
          emptyDescription={
            searchQuery
              ? "Tidak ditemukan pesanan yang sesuai dengan kata kunci pencarian Anda."
              : activeTab === "BELUM_BAYAR"
              ? "Belum ada pesanan yang sedang menunggu pembayaran pembeli."
              : activeTab === "MASUK"
              ? "Belum ada pesanan lunas baru yang menunggu diproses."
              : activeTab === "DIPROSES"
              ? "Tidak ada pesanan yang sedang dipersiapkan atau menunggu pengiriman."
              : activeTab === "DIKIRIM"
              ? "Tidak ada pesanan yang sedang berada dalam perjalanan kurir."
              : activeTab === "TIBA"
              ? "Belum ada pesanan yang tiba di tujuan dan menunggu konfirmasi penerimaan pelanggan."
              : activeTab === "SELESAI"
              ? "Belum ada riwayat pesanan yang telah selesai diserahterimakan."
              : activeTab === "BATAL"
              ? "Tidak ada pesanan toko yang dibatalkan."
              : "Belum ada pesanan masuk untuk toko ini."
          }
          emptyAction={
            <button
              type="button"
              onClick={handleRefreshData}
              disabled={isLoadingBackend || isRefreshing}
              className="px-4 py-2 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 text-xs font-bold transition flex items-center gap-2 cursor-pointer"
            >
              <ArrowsClockwise size={14} className={isLoadingBackend || isRefreshing ? "animate-spin" : ""} />
              <span>Muat Ulang Data</span>
            </button>
          }
          rowClassName={(ord) => {
            if (activeTab !== "SELESAI") return "";
            const meta = getOrderWarrantyAndCases(ord);
            if (meta.activeCase) return "bg-amber-50/55 hover:bg-amber-50";
            if (meta.hasClaim) return "bg-slate-50/75";
            if (meta.activeWarranty) return "bg-emerald-50/35 hover:bg-emerald-50/60";
            return "";
          }}
          onRowClick={(ord) => setSelectedOrderForDetail(ord)}
          columns={[
            {
              key: "order",
              header: "Nomor & Tanggal",
              render: (ord) => (
                <div className="min-w-[140px]">
                  <p className="font-mono text-xs font-bold text-slate-900">#{ord.orderNumber}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{formatDateTimeIndo(ord.createdAt)}</p>
                </div>
              ),
            },
            {
              key: "buyer",
              header: "Pembeli & Tujuan",
              render: (ord) => {
                const isTech =
                  ord.customerName?.toLowerCase().includes("teknisi") ||
                  ord.customerName?.toLowerCase().includes("bengkel") ||
                  ord.items.some((it) => it.quantity >= 3);
                return (
                  <div className="min-w-[160px] space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-xs text-slate-900">
                        {ord.shippingAddressSnapshot?.recipientName || ord.customerName}
                      </span>
                      <span
                        className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${
                          isTech
                            ? "bg-sky-50 text-[#0F4C81] border-sky-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                        }`}
                      >
                        {isTech ? "Teknisi" : "Reguler"}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 line-clamp-1">
                      {ord.shippingAddressSnapshot?.city || ord.shippingAddressSnapshot?.fullAddress || "-"}
                    </p>
                  </div>
                );
              },
            },
            {
              key: "items",
              header: "Daftar Barang",
              render: (ord) => (
                <div className="min-w-[200px] max-w-[260px]">
                  <p className="font-semibold text-xs text-slate-800 line-clamp-1">
                    {ord.items[0]?.title || "Suku Cadang"} ({ord.items[0]?.quantity || 1}x)
                    {ord.items.length > 1 ? ` +${ord.items.length - 1} lainnya` : ""}
                  </p>
                  <p className="text-[10px] text-slate-500 truncate">
                    {ord.items[0]?.variantName || "Varian Standar"}
                  </p>
                </div>
              ),
            },
            {
              key: "shipping",
              header: "Pengiriman & Resi",
              render: (ord) => (
                <div className="min-w-[140px]">
                  <p className="text-xs font-semibold text-slate-800">
                    {ord.delivery?.courierName || ord.delivery?.provider || "Armada Toko"}
                  </p>
                  <p className="font-mono text-[10px] text-slate-500">
                    {ord.delivery?.trackingNumber ? `Resi: ${ord.delivery.trackingNumber}` : "Belum diatur"}
                  </p>
                </div>
              ),
            },
            {
              key: "total",
              header: "Total",
              align: "right",
              render: (ord) => (
                <div className="whitespace-nowrap">
                  <p className="font-mono font-bold text-xs text-slate-900">
                    {formatRupiah(ord.pricing?.merchantOrderTotal ?? ord.totalAmount ?? 0)}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    Ongkir {formatRupiah(ord.pricing?.shippingFee ?? 0)}
                  </p>
                </div>
              ),
            },
            {
              key: "status",
              header: "Status",
              align: "center",
              render: (ord) => {
                const isCancelPending = ord.cancellationRequest?.status === "PENDING";
                const isFailed = ord.delivery?.deliveryStatus === "FAILED";
                const isUnpaid = ord.status === "PAYMENT_PENDING" || ord.status === "CREATED";
                const expired = isUnpaid && (new Date(ord.createdAt).getTime() + 6 * 3600 * 1000) <= (currentTime?.getTime() || Date.now());
                const effective = ord.status === "CANCELLED" || expired ? "CANCELLED" : ord.status;

                const tone =
                  effective === "CONFIRMED"
                    ? "bg-sky-50 text-[#0F4C81] border-sky-200"
                    : effective === "PROCESSING" && isCancelPending
                    ? "bg-orange-50 text-orange-800 border-orange-200"
                    : effective === "PROCESSING" || effective === "PACKED"
                    ? "bg-blue-50 text-blue-700 border-blue-200"
                    : effective === "DELIVERING" && isFailed
                    ? "bg-rose-50 text-rose-700 border-rose-200"
                    : effective === "DELIVERING"
                    ? "bg-purple-50 text-purple-700 border-purple-200"
                    : effective === "DELIVERED"
                    ? "bg-teal-50 text-teal-800 border-teal-200"
                    : effective === "COMPLETED"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : effective === "CANCELLED"
                    ? "bg-rose-50 text-rose-700 border-rose-200"
                    : "bg-amber-50 text-amber-800 border-amber-200";

                const label =
                  effective === "CONFIRMED"
                    ? "Pesanan Masuk"
                    : effective === "PROCESSING" && isCancelPending
                    ? "Pengajuan Batal"
                    : effective === "PROCESSING"
                    ? "Diproses"
                    : effective === "PACKED"
                    ? "Siap Kirim"
                    : effective === "DELIVERING" && isFailed
                    ? "Kirim Gagal"
                    : effective === "DELIVERING"
                    ? "Dikirim"
                    : effective === "DELIVERED"
                    ? "Tiba di Tujuan"
                    : effective === "COMPLETED"
                    ? "Selesai"
                    : effective === "CANCELLED"
                    ? "Dibatalkan"
                    : "Belum Bayar";

                return (
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${tone}`}>
                    {label}
                  </span>
                );
              },
            },
            ...(activeTab === "SELESAI"
              ? ([
                  {
                    key: "warranty_and_claim",
                    header: "Garansi & Pengajuan",
                    render: (ord: MockMerchantOrder) => {
                      const meta = getOrderWarrantyAndCases(ord);
                      if (meta.linkedCases.length > 0) {
                        const latestCase = meta.linkedCases[0];
                        const targetTab = resolveWarrantyTargetTab(latestCase);
                        const isClosed = ["COMPLETED", "REJECTED", "CANCELLED"].includes(latestCase.mainStatus);
                        return (
                          <div className="min-w-[165px] space-y-1" onClick={(e) => e.stopPropagation()}>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${
                                isClosed
                                  ? "bg-slate-100 text-slate-700 border-slate-300"
                                  : "bg-amber-100 text-amber-900 border-amber-300"
                              }`}
                            >
                              <WarningCircle size={12} weight="bold" />
                              <span>
                                {isClosed ? "Klaim Selesai" : "Ada Klaim/Retur"} · #{latestCase.caseNumber}
                              </span>
                            </span>
                            <div>
                              <Link
                                href={`/merchant/warranty?tab=${targetTab}&search=${encodeURIComponent(ord.orderNumber)}`}
                                className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0F4C81] hover:underline"
                              >
                                <span>Lihat di Garansi</span>
                                <ArrowSquareOut size={11} weight="bold" />
                              </Link>
                            </div>
                          </div>
                        );
                      }

                      if (meta.warranties.length > 0) {
                        const primary = meta.activeWarranty || meta.warranties[0];
                        const isActive = primary.is_active ?? primary.status === "ACTIVE";
                        return (
                          <div className="min-w-[165px] space-y-1" onClick={(e) => e.stopPropagation()}>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${
                                isActive
                                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                  : "bg-slate-100 text-slate-600 border-slate-200"
                              }`}
                            >
                              <ShieldCheck size={12} weight="bold" />
                              <span>
                                {isActive
                                  ? `Garansi Aktif (Sisa ${primary.remaining_days ?? 0} Hari)`
                                  : "Garansi Berakhir"}
                              </span>
                            </span>
                            <div>
                              <Link
                                href={`/merchant/warranty?tab=warranties&search=${encodeURIComponent(ord.orderNumber)}`}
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
                ] as DataTableColumn<MockMerchantOrder>[])
              : []),
            {
              key: "actions",
              header: "Aksi",
              align: "right",
              render: (ord) => {
                const isCancelPending = ord.cancellationRequest?.status === "PENDING";
                const isFailed = ord.delivery?.deliveryStatus === "FAILED";
                return (
                  <div
                    className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {ord.status === "CONFIRMED" && (
                      <>
                        <button
                          type="button"
                          onClick={() => setSelectedOrderForOperationalCancel(ord)}
                          className="h-7 px-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-[11px] font-bold cursor-pointer"
                        >
                          Tolak
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            merchantProcessOrder(ord.id);
                            setActiveTab("DIPROSES");
                            setToastMessage(`Pesanan #${ord.orderNumber} mulai diproses.`);
                            setToastType("success");
                          }}
                          className="h-7 px-2.5 rounded-lg bg-[#0F4C81] text-white hover:bg-[#0B3B63] text-[11px] font-bold cursor-pointer"
                        >
                          Proses
                        </button>
                      </>
                    )}
                    {ord.status === "PROCESSING" &&
                      (isCancelPending ? (
                        <button
                          type="button"
                          onClick={() => setSelectedOrderForCancellation(ord)}
                          className="h-7 px-2.5 rounded-lg bg-amber-600 text-white hover:bg-amber-700 text-[11px] font-bold cursor-pointer"
                        >
                          Respon Batal
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            merchantPackOrder(ord.id);
                            setToastMessage(`Pesanan #${ord.orderNumber} selesai dikemas.`);
                            setToastType("success");
                          }}
                          className="h-7 px-2.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 text-[11px] font-bold cursor-pointer"
                        >
                          Selesai Kemas
                        </button>
                      ))}
                    {ord.status === "PACKED" && (
                      <button
                        type="button"
                        onClick={() => setSelectedOrderForDelivery(ord)}
                        className="h-7 px-2.5 rounded-lg bg-purple-600 text-white hover:bg-purple-700 text-[11px] font-bold cursor-pointer"
                      >
                        Atur Kurir
                      </button>
                    )}
                    {ord.status === "DELIVERING" &&
                      (isFailed ? (
                        <button
                          type="button"
                          onClick={() => {
                            merchantRetryDelivery(ord.id);
                            setToastMessage(`Pengiriman ulang dijadwalkan untuk #${ord.orderNumber}.`);
                            setToastType("success");
                          }}
                          className="h-7 px-2.5 rounded-lg bg-rose-600 text-white hover:bg-rose-700 text-[11px] font-bold cursor-pointer"
                        >
                          Kirim Ulang
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setSelectedOrderForFailed(ord)}
                            className="h-7 px-2 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-[11px] font-bold cursor-pointer"
                          >
                            Gagal
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedOrderForRecordDelivered(ord)}
                            className="h-7 px-2.5 rounded-lg bg-teal-600 text-white hover:bg-teal-700 text-[11px] font-bold cursor-pointer"
                          >
                            Diterima
                          </button>
                        </>
                      ))}
                    {ord.status === "DELIVERED" && (
                      <button
                        type="button"
                        onClick={() => setSelectedOrderForProof(ord)}
                        className="h-7 px-2.5 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 hover:bg-teal-100 text-[11px] font-bold cursor-pointer"
                      >
                        Bukti
                      </button>
                    )}
                    <Link
                      href={`/merchant/chat?partner_id=${encodeURIComponent(ord.customerId || "")}&partner_type=customer&partner_name=${encodeURIComponent(ord.customerName || "Pembeli")}&ctx_type=order_barang&ctx_id=${encodeURIComponent(ord.orderNumber || ord.id)}`}
                      className="h-7 px-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 inline-flex items-center"
                      title="Pesan Pembeli"
                    >
                      <ChatCircleDots size={13} weight="bold" className="text-emerald-600" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setSelectedOrderForDetail(ord)}
                      className="h-7 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Eye size={12} weight="bold" />
                      <span>Detail</span>
                    </button>
                  </div>
                );
              },
            },
          ] as DataTableColumn<MockMerchantOrder>[]}
        />
      </div>

      {/* MODALS */}
      <ConfigureDeliveryModal
        order={selectedOrderForDelivery}
        isOpen={!!selectedOrderForDelivery}
        onClose={() => setSelectedOrderForDelivery(null)}
        onStartDelivery={(
          orderId,
          courierMethod,
          courierProvider,
          courierName,
          courierPhone,
          trackingNumber,
          trackingUrl,
          deliveryNotes
        ) => {
          merchantSetupDelivery(orderId, {
            courierMethod,
            provider: courierProvider,
            courierName,
            courierPhone,
            trackingReference: trackingNumber,
            trackingUrl: trackingUrl,
            deliveryNotes,
          });
          merchantStartDelivery(orderId);
          setSelectedOrderForDelivery(null);
          setActiveTab("DIKIRIM");
          setToastMessage("Pengiriman telah dimulai! Pesanan kini berada di tab Dikirim.");
          setToastType("success");
        }}
      />

      <RecordDeliveredModal
        order={selectedOrderForRecordDelivered}
        isOpen={!!selectedOrderForRecordDelivered}
        onClose={() => setSelectedOrderForRecordDelivered(null)}
        onConfirm={(orderId, receivedBy, proofType, notes, photoUrl) => {
          merchantConfirmDelivered(orderId, receivedBy, proofType, notes, photoUrl);
          setSelectedOrderForRecordDelivered(null);
          setActiveTab("TIBA");
          setToastMessage("Penerimaan barang berhasil dicatat! Pesanan berpindah ke tab 'Tiba di Tujuan' menunggu konfirmasi pelanggan.");
          setToastType("success");
        }}
      />

      <DeliveryFailedModal
        order={selectedOrderForFailed}
        isOpen={!!selectedOrderForFailed}
        onClose={() => setSelectedOrderForFailed(null)}
        onConfirm={(orderId, failureReason) => {
          merchantMarkDeliveryFailed(orderId, failureReason);
          setSelectedOrderForFailed(null);
          setToastMessage("Status kendala pengiriman telah dicatat.");
          setToastType("warning");
        }}
      />

      <RespondCancellationModal
        order={selectedOrderForCancellation}
        isOpen={!!selectedOrderForCancellation}
        onClose={() => setSelectedOrderForCancellation(null)}
        onDecision={(orderId, approved, rejectionReason) => {
          respondCancellation(orderId, approved ? "APPROVED" : "REJECTED", rejectionReason);
          setSelectedOrderForCancellation(null);
          if (approved) {
            setActiveTab("BATAL");
            setToastMessage("Pengajuan pembatalan disetujui. Pesanan dibatalkan & refund 100% diproses.");
            setToastType("success");
          } else {
            setToastMessage("Pengajuan pembatalan ditolak. Anda dapat melanjutkan proses pengemasan.");
            setToastType("warning");
          }
        }}
      />

      <OperationalCancelModal
        order={selectedOrderForOperationalCancel}
        isOpen={!!selectedOrderForOperationalCancel}
        onClose={() => setSelectedOrderForOperationalCancel(null)}
        onConfirm={(orderId, reason) => {
          cancelOperationalMerchantOrder(orderId, reason);
          setSelectedOrderForOperationalCancel(null);
          setActiveTab("BATAL");
          setToastMessage("Pesanan berhasil dibatalkan. Pelanggan akan menerima refund penuh 100%.");
          setToastType("success");
        }}
      />

      <MerchantOrderDetailModal
        order={selectedOrderForDetail}
        isOpen={!!selectedOrderForDetail}
        onClose={() => setSelectedOrderForDetail(null)}
        currentTime={currentTime}
        warrantyEntitlements={
          selectedOrderForDetail ? getOrderWarrantyAndCases(selectedOrderForDetail).warranties : []
        }
        linkedCases={
          selectedOrderForDetail ? getOrderWarrantyAndCases(selectedOrderForDetail).linkedCases : []
        }
        onStartProcessing={(o) => {
          merchantProcessOrder(o.id);
          setActiveTab("DIPROSES");
          setToastMessage(`Pesanan #${o.orderNumber} sedang diproses.`);
          setToastType("success");
        }}
        onCancelOperational={(o) => setSelectedOrderForOperationalCancel(o)}
        onPackOrder={(o) => {
          merchantPackOrder(o.id);
          setToastMessage(`Pesanan #${o.orderNumber} selesai dikemas. Siap kirim!`);
          setToastType("success");
        }}
        onConfigureDelivery={(o) => setSelectedOrderForDelivery(o)}
        onRespondCancellation={(o) => setSelectedOrderForCancellation(o)}
        onRecordDelivered={(o) => setSelectedOrderForRecordDelivered(o)}
        onMarkDeliveryFailed={(o) => setSelectedOrderForFailed(o)}
        onRetryDelivery={(o) => setSelectedOrderForDelivery(o)}
        onViewProof={(o) => setSelectedOrderForProof(o)}
      />

      {/* Proof of Delivery Summary Modal (4 Items Saved & Displayed) */}
      {selectedOrderForProof && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/85 backdrop-blur-md animate-fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200/90 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
                  <CheckCircle size={24} weight="bold" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-slate-900">
                    Bukti Serah Terima Paket (POD)
                  </h3>
                  <p className="text-xs text-slate-500">#{selectedOrderForProof.orderNumber} • 4 Item Tersimpan di Database</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedOrderForProof(null)}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
              {/* Item 1: Nama Penerima */}
              <div className="flex justify-between items-center">
                <span className="text-slate-500">1. Nama Penerima Barang:</span>
                <span className="font-bold text-slate-900 text-sm">
                  {selectedOrderForProof.delivery.recipientReceivedBy || selectedOrderForProof.delivery.deliveredToName || selectedOrderForProof.shippingAddressSnapshot.recipientName}
                </span>
              </div>

              {/* Item 2: Hubungan / Jenis Bukti */}
              <div className="flex justify-between items-center">
                <span className="text-slate-500">2. Hubungan / Jenis Bukti:</span>
                <span className="font-semibold text-slate-800 bg-teal-50 px-2 py-0.5 rounded text-[11px] text-teal-800 border border-teal-200">
                  {selectedOrderForProof.delivery.proofType || "Foto Serah Terima Paket"}
                </span>
              </div>

              {/* Waktu Penyerahan */}
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Waktu Penyerahan:</span>
                <span className="font-mono text-slate-700">
                  {selectedOrderForProof.delivery.deliveredAt
                    ? formatDateTimeIndo(selectedOrderForProof.delivery.deliveredAt)
                    : "Baru saja"}
                </span>
              </div>

              {/* Item 3: Catatan Penyerahan */}
              {selectedOrderForProof.delivery.deliveredNotes && (
                <div className="pt-2 border-t border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block mb-0.5">3. Catatan Penyerahan:</span>
                  <p className="text-slate-800 italic bg-white p-2.5 rounded-xl border border-slate-200/80">
                    &ldquo;{selectedOrderForProof.delivery.deliveredNotes}&rdquo;
                  </p>
                </div>
              )}

              {/* Item 4: Foto Bukti Paket */}
              <div className="pt-2 border-t border-slate-200 space-y-1.5">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">4. Foto Bukti Paket Sampai:</span>
                {selectedOrderForProof.delivery.proofPhotoUrl ? (
                  <div className="space-y-1.5">
                    <div
                      onClick={() => setPreviewProofPhoto(selectedOrderForProof.delivery.proofPhotoUrl || null)}
                      className="group relative rounded-2xl overflow-hidden border border-slate-200 bg-white cursor-pointer hover:border-teal-400 transition"
                      title="Klik untuk memperbesar foto bukti"
                    >
                      <img
                        src={selectedOrderForProof.delivery.proofPhotoUrl}
                        alt="Bukti Serah Terima"
                        className="w-full h-44 object-cover group-hover:scale-102 transition duration-300"
                      />
                      <div className="absolute inset-0 bg-slate-900/30 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white text-xs font-bold gap-1.5 backdrop-blur-[1px]">
                        <Eye size={18} weight="bold" />
                        <span>Klik untuk Perbesar Gambar</span>
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-500 italic">
                      * Klik foto di atas untuk membuka popup gambar berukuran penuh.
                    </p>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] flex items-center gap-1.5">
                    <Info size={14} weight="bold" className="text-amber-700 shrink-0" />
                    <span>Foto bukti fisik tidak dilampirkan oleh kurir saat konfirmasi.</span>
                  </div>
                )}
              </div>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              Catatan: Ke-4 item di atas tersimpan dalam database pesanan dan ditampilkan langsung kepada pelanggan di halaman detail pesanan. Pesanan akan otomatis selesai (COMPLETED) setelah 48 jam jika tidak ada komplain.
            </p>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedOrderForProof(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition cursor-pointer"
              >
                Tutup Bukti Penyerahan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Popup: Perbesar Gambar Bukti Paket Sampai */}
      {previewProofPhoto && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-white/90 backdrop-blur-md animate-fade-in"
          onClick={() => setPreviewProofPhoto(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-2xl w-full p-4 sm:p-5 shadow-2xl border border-slate-200/90 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <CheckCircle size={18} weight="bold" className="text-teal-600" />
                <span className="font-bold text-slate-900 text-xs">
                  Foto Bukti Serah Terima Paket (Proof of Delivery / POD)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewProofPhoto(null)}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden bg-slate-50 border border-slate-200 flex items-center justify-center max-h-[75vh]">
              <img
                src={previewProofPhoto}
                alt="Foto Bukti Paket Sampai"
                className="w-full h-auto max-h-[75vh] object-contain"
              />
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setPreviewProofPhoto(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition cursor-pointer"
              >
                Tutup Gambar
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMessage && (
        <Toast
          message={toastMessage}
          type={toastType as any}
          onClose={() => setToastMessage(null)}
        />
      )}
    </div>
  );
}

export default function MerchantOrdersPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-400">Memuat Pesanan Toko...</div>}>
      <MerchantOrdersContent />
    </Suspense>
  );
}
