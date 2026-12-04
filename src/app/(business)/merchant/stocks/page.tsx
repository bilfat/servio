"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  Stack,
  Package,
  Plus,
  MagnifyingGlass,
  ArrowsClockwise,
  ClockCounterClockwise,
  CheckCircle,
  WarningCircle,
  Barcode,
  SlidersHorizontal,
  X,
  ArrowUpRight,
  ArrowDownRight,
} from "@phosphor-icons/react";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Toast } from "@/components/feedback/Toast";
import {
  merchantStockApi,
  MerchantStockSummaryRow,
  MerchantStockBatchRow,
  MerchantStockMovementRow,
  productsApi,
} from "@/lib/servioApi";
import { ApiProduct } from "@/types/domain";

type StockTab = "SUMMARY" | "BATCHES" | "MOVEMENTS";

const REASON_LABELS: Record<string, { label: string; tone: string }> = {
  STOCK_IN_BATCH: { label: "Stok Masuk Batch", tone: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  INITIAL_STOCK: { label: "Stok Awal", tone: "bg-sky-50 text-sky-800 border-sky-200" },
  RESERVED_FOR_ORDER: { label: "Terjual (Otomatis FIFO)", tone: "bg-blue-50 text-blue-800 border-blue-200" },
  RELEASE_RESERVED_ORDER: { label: "Pengembalian Batal", tone: "bg-indigo-50 text-indigo-800 border-indigo-200" },
  DAMAGED: { label: "Barang Rusak", tone: "bg-rose-50 text-rose-800 border-rose-200" },
  EXPIRED: { label: "Kedaluwarsa", tone: "bg-rose-50 text-rose-800 border-rose-200" },
  STOCK_OPNAME_LOSS: { label: "Selisih Hitung Kurang", tone: "bg-amber-50 text-amber-800 border-amber-200" },
  STOCK_OPNAME_GAIN: { label: "Selisih Hitung Tambah", tone: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  SUPPLIER_RETURN: { label: "Retur ke Pemasok", tone: "bg-orange-50 text-orange-800 border-orange-200" },
};

function formatDateTime(value?: string | null): string {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getDefaultLocalDateTimeInput(): string {
  const now = new Date();
  const tzOffset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - tzOffset).toISOString().slice(0, 16);
}

export default function MerchantStocksPage() {
  const [activeTab, setActiveTab] = useState<StockTab>("SUMMARY");
  const [searchQuery, setSearchQuery] = useState("");
  const [stockFilter, setStockFilter] = useState("ALL");
  const [batchFilter, setBatchFilter] = useState("ALL");
  const [reasonFilter, setReasonFilter] = useState("ALL");
  const [variantFocusId, setVariantFocusId] = useState<string>("");

  const [summaryRows, setSummaryRows] = useState<MerchantStockSummaryRow[]>([]);
  const [batchRows, setBatchRows] = useState<MerchantStockBatchRow[]>([]);
  const [movementRows, setMovementRows] = useState<MerchantStockMovementRow[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<ApiProduct[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: "success" | "warning" | "error" } | null>(null);

  // Add Batch Modal State
  const [isAddBatchOpen, setIsAddBatchOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [batchCodeInput, setBatchCodeInput] = useState("");
  const [batchQtyInput, setBatchQtyInput] = useState<number>(10);
  const [batchReceivedAt, setBatchReceivedAt] = useState(getDefaultLocalDateTimeInput());
  const [supplierInput, setSupplierInput] = useState("");
  const [unitCostInput, setUnitCostInput] = useState<string>("");
  const [batchNoteInput, setBatchNoteInput] = useState("");
  const [isSubmittingBatch, setIsSubmittingBatch] = useState(false);
  const [batchFormError, setBatchFormError] = useState<string | null>(null);

  // Adjust Batch Modal State
  const [adjustTargetBatch, setAdjustTargetBatch] = useState<MerchantStockBatchRow | null>(null);
  const [adjustType, setAdjustType] = useState<"DECREASE" | "INCREASE">("DECREASE");
  const [adjustReason, setAdjustReason] = useState<"DAMAGED" | "EXPIRED" | "STOCK_OPNAME_LOSS" | "STOCK_OPNAME_GAIN" | "SUPPLIER_RETURN">("DAMAGED");
  const [adjustQty, setAdjustQty] = useState<number>(1);
  const [adjustNote, setAdjustNote] = useState("");
  const [isSubmittingAdjust, setIsSubmittingAdjust] = useState(false);
  const [adjustError, setAdjustError] = useState<string | null>(null);

  const fetchAllStockData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [sumRes, batRes, movRes, prodRes] = await Promise.allSettled([
        merchantStockApi.summary(),
        merchantStockApi.batches(),
        merchantStockApi.movements(),
        productsApi.list({ scope: "merchant", limit: 100 }),
      ]);

      if (sumRes.status === "fulfilled" && Array.isArray(sumRes.value?.data)) {
        setSummaryRows(sumRes.value.data);
      } else if (sumRes.status === "rejected") {
        setLoadError((sumRes.reason as Error)?.message || "Gagal memuat ringkasan stok dari server.");
      }

      if (batRes.status === "fulfilled" && Array.isArray(batRes.value?.data)) {
        setBatchRows(batRes.value.data);
      }
      if (movRes.status === "fulfilled" && Array.isArray(movRes.value?.data)) {
        setMovementRows(movRes.value.data);
      }
      if (prodRes.status === "fulfilled" && Array.isArray(prodRes.value?.data)) {
        setCatalogProducts(prodRes.value.data);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Terjadi kesalahan saat memuat stok.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllStockData();
  }, [fetchAllStockData]);

  // Distinct product + variant options built from summaryRows (authoritative variants)
  const productVariantGroups = useMemo(() => {
    const map = new Map<string, { productId: string; productName: string; variants: MerchantStockSummaryRow[] }>();
    summaryRows.forEach((row) => {
      const existing = map.get(row.product_id) || {
        productId: row.product_id,
        productName: row.product_name,
        variants: [],
      };
      existing.variants.push(row);
      map.set(row.product_id, existing);
    });
    return Array.from(map.values());
  }, [summaryRows]);

  const availableVariantsForSelectedProduct = useMemo(() => {
    const group = productVariantGroups.find((g) => g.productId === selectedProductId);
    return group?.variants || [];
  }, [productVariantGroups, selectedProductId]);

  const openAddBatchModal = (presetProductId?: string, presetVariantId?: string) => {
    const targetProd = presetProductId || productVariantGroups[0]?.productId || catalogProducts[0]?.productId || "";
    setSelectedProductId(targetProd);
    const matchingGroup = productVariantGroups.find((g) => g.productId === targetProd);
    const targetVar = presetVariantId || matchingGroup?.variants[0]?.variant_id || "";
    setSelectedVariantId(targetVar);
    setBatchCodeInput("");
    setBatchQtyInput(10);
    setBatchReceivedAt(getDefaultLocalDateTimeInput());
    setSupplierInput("");
    setUnitCostInput("");
    setBatchNoteInput("");
    setBatchFormError(null);
    setIsAddBatchOpen(true);
  };

  const handleProductChangeInModal = (nextProductId: string) => {
    setSelectedProductId(nextProductId);
    const group = productVariantGroups.find((g) => g.productId === nextProductId);
    setSelectedVariantId(group?.variants[0]?.variant_id || "");
  };

  const handleSubmitNewBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVariantId) {
      setBatchFormError("Pilih produk dan varian terlebih dahulu.");
      return;
    }
    if (!batchQtyInput || batchQtyInput <= 0) {
      setBatchFormError("Jumlah stok masuk minimal 1 unit.");
      return;
    }

    setIsSubmittingBatch(true);
    setBatchFormError(null);
    try {
      const res = await merchantStockApi.createBatch({
        variant_id: selectedVariantId,
        batch_code: batchCodeInput.trim() || undefined,
        qty: Number(batchQtyInput),
        received_at: batchReceivedAt ? new Date(batchReceivedAt).toISOString() : undefined,
        supplier_name: supplierInput.trim() || undefined,
        unit_cost_idr: unitCostInput ? Number(unitCostInput) : undefined,
        note: batchNoteInput.trim() || undefined,
      });

      setToast({
        message: `Batch ${res.data?.batch_code || "baru"} (+${batchQtyInput} unit) berhasil dicatat dan langsung aktif dalam antrean FIFO.`,
        type: "success",
      });
      setIsAddBatchOpen(false);
      await fetchAllStockData();
    } catch (err: any) {
      setBatchFormError(err?.message || "Gagal mencatat stok masuk.");
    } finally {
      setIsSubmittingBatch(false);
    }
  };

  const openAdjustModal = (batch: MerchantStockBatchRow) => {
    setAdjustTargetBatch(batch);
    setAdjustType("DECREASE");
    setAdjustReason("DAMAGED");
    setAdjustQty(1);
    setAdjustNote("");
    setAdjustError(null);
  };

  const handleSubmitAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTargetBatch) return;
    if (!adjustQty || adjustQty <= 0) {
      setAdjustError("Jumlah penyesuaian harus lebih dari 0.");
      return;
    }

    setIsSubmittingAdjust(true);
    setAdjustError(null);
    try {
      await merchantStockApi.adjustBatch(adjustTargetBatch.id, {
        type: adjustType,
        qty: Number(adjustQty),
        reason_code: adjustReason,
        note: adjustNote.trim() || undefined,
      });

      setToast({
        message: `Stok batch ${adjustTargetBatch.batch_code} berhasil disesuaikan.`,
        type: "success",
      });
      setAdjustTargetBatch(null);
      await fetchAllStockData();
    } catch (err: any) {
      setAdjustError(err?.message || "Gagal menyesuaikan stok batch.");
    } finally {
      setIsSubmittingAdjust(false);
    }
  };

  // KPI Counters
  const kpiStats = useMemo(() => {
    const totalVariants = summaryRows.length;
    const totalAvailable = summaryRows.reduce((sum, r) => sum + (r.available_qty || 0), 0);
    const totalSold = summaryRows.reduce((sum, r) => sum + (r.sold_qty || 0), 0);
    const activeBatches = batchRows.filter((b) => b.remaining_qty > 0).length;
    const criticalVariants = summaryRows.filter((r) => r.available_qty <= 5).length;
    return { totalVariants, totalAvailable, totalSold, activeBatches, criticalVariants };
  }, [summaryRows, batchRows]);

  // Filtered Datasets
  const filteredSummary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return summaryRows.filter((r) => {
      if (stockFilter !== "ALL" && r.stock_state !== stockFilter) return false;
      if (!q) return true;
      return (
        r.product_name.toLowerCase().includes(q) ||
        r.variant_name.toLowerCase().includes(q) ||
        (r.brand_name || "").toLowerCase().includes(q)
      );
    });
  }, [summaryRows, stockFilter, searchQuery]);

  const filteredBatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return batchRows.filter((b) => {
      if (variantFocusId && b.variant_id !== variantFocusId) return false;
      if (batchFilter === "ACTIVE" && b.remaining_qty <= 0) return false;
      if (batchFilter === "DEPLETED" && b.remaining_qty > 0) return false;
      if (!q) return true;
      return (
        b.batch_code.toLowerCase().includes(q) ||
        b.product_name.toLowerCase().includes(q) ||
        b.variant_name.toLowerCase().includes(q) ||
        (b.supplier_name || "").toLowerCase().includes(q)
      );
    });
  }, [batchRows, variantFocusId, batchFilter, searchQuery]);

  const filteredMovements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return movementRows.filter((m) => {
      if (variantFocusId && m.variant_id !== variantFocusId) return false;
      if (reasonFilter !== "ALL" && m.reason_code !== reasonFilter) return false;
      if (!q) return true;
      return (
        m.batch_code.toLowerCase().includes(q) ||
        m.product_name.toLowerCase().includes(q) ||
        m.variant_name.toLowerCase().includes(q) ||
        (m.operation_id || "").toLowerCase().includes(q) ||
        (m.note || "").toLowerCase().includes(q)
      );
    });
  }, [movementRows, variantFocusId, reasonFilter, searchQuery]);

  const summaryColumns: DataTableColumn<MerchantStockSummaryRow>[] = [
    {
      key: "product",
      header: "Produk & Varian",
      render: (r) => (
        <div className="min-w-[200px]">
          <p className="font-bold text-slate-900 text-xs">{r.product_name}</p>
          <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-500">
            <span className="font-semibold text-[#0F4C81]">{r.variant_name}</span>
            {r.brand_name && <span>• {r.brand_name}</span>}
          </div>
        </div>
      ),
    },
    {
      key: "available",
      header: "Stok Tersedia",
      align: "center",
      render: (r) => (
        <span
          className={`font-mono font-bold text-xs ${
            r.available_qty <= 0
              ? "text-rose-600"
              : r.available_qty <= 5
                ? "text-amber-700"
                : "text-emerald-700"
          }`}
        >
          {r.available_qty} unit
        </span>
      ),
    },
    {
      key: "sold",
      header: "Total Terjual",
      align: "center",
      render: (r) => (
        <span className="font-mono font-bold text-xs text-slate-900">
          {r.sold_qty} unit
        </span>
      ),
    },
    {
      key: "batches",
      header: "Batch Aktif / Total",
      align: "center",
      render: (r) => (
        <span className="text-xs font-semibold text-slate-700">
          {r.active_batch_count} / {r.batch_count} batch
        </span>
      ),
    },
    {
      key: "fifo",
      header: "Batch Tertua (Prioritas FIFO)",
      render: (r) => (
        <span className="text-xs text-slate-600">
          {r.oldest_active_received_at ? formatDateTime(r.oldest_active_received_at) : "Tidak ada batch aktif"}
        </span>
      ),
    },
    {
      key: "state",
      header: "Status Stok",
      align: "center",
      render: (r) => {
        if (r.stock_state === "OUT_OF_STOCK") {
          return <Badge variant="danger" size="sm">Habis</Badge>;
        }
        if (r.stock_state === "LOW") {
          return <Badge variant="warning" size="sm">Menipis</Badge>;
        }
        return <Badge variant="success" size="sm">Aman</Badge>;
      },
    },
    {
      key: "actions",
      header: "Aksi",
      align: "right",
      render: (r) => (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openAddBatchModal(r.product_id, r.variant_id)}
            className="h-7 px-2.5 rounded-lg bg-[#0F4C81] text-white text-[11px] font-bold hover:bg-[#0B3B63] transition inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus size={12} weight="bold" />
            <span>Stok Masuk</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setVariantFocusId(r.variant_id);
              setActiveTab("BATCHES");
            }}
            className="h-7 px-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-[11px] font-semibold hover:bg-slate-50 transition cursor-pointer"
          >
            Lihat Batch
          </button>
        </div>
      ),
    },
  ];

  const batchColumns: DataTableColumn<MerchantStockBatchRow>[] = [
    {
      key: "code",
      header: "Kode Batch",
      render: (b) => (
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-slate-100 text-slate-700">
            <Barcode size={14} weight="bold" />
          </span>
          <div>
            <p className="font-mono font-bold text-xs text-slate-900">{b.batch_code}</p>
            <p className="text-[10px] text-slate-500">{b.supplier_name || "Sumber Umum"}</p>
          </div>
        </div>
      ),
    },
    {
      key: "received",
      header: "Tanggal Masuk",
      render: (b) => <span className="text-xs text-slate-700 whitespace-nowrap">{formatDateTime(b.received_at)}</span>,
    },
    {
      key: "item",
      header: "Produk & Varian",
      render: (b) => (
        <div className="min-w-[180px]">
          <p className="font-bold text-xs text-slate-900">{b.product_name}</p>
          <p className="text-[11px] text-[#0F4C81] font-medium">{b.variant_name}</p>
        </div>
      ),
    },
    {
      key: "initial",
      header: "Stok Masuk",
      align: "center",
      render: (b) => <span className="font-mono text-xs font-semibold text-slate-700">{b.initial_qty}</span>,
    },
    {
      key: "sold",
      header: "Terjual (FIFO)",
      align: "center",
      render: (b) => <span className="font-mono text-xs font-bold text-[#0F4C81]">{b.sold_qty}</span>,
    },
    {
      key: "adj",
      header: "Keluar Lain",
      align: "center",
      render: (b) => <span className="font-mono text-xs text-slate-500">{b.adjusted_out_qty}</span>,
    },
    {
      key: "rem",
      header: "Sisa Batch",
      align: "center",
      render: (b) => (
        <span
          className={`font-mono text-xs font-extrabold ${
            b.remaining_qty <= 0 ? "text-slate-400" : b.remaining_qty <= 5 ? "text-amber-700" : "text-emerald-700"
          }`}
        >
          {b.remaining_qty} unit
        </span>
      ),
    },
    {
      key: "status",
      header: "Status Batch",
      align: "center",
      render: (b) =>
        b.status === "DEPLETED" ? (
          <Badge variant="neutral" size="sm">Habis</Badge>
        ) : b.status === "LOW" ? (
          <Badge variant="warning" size="sm">Hampir Habis</Badge>
        ) : (
          <Badge variant="success" size="sm">Tersedia</Badge>
        ),
    },
    {
      key: "actions",
      header: "Aksi",
      align: "right",
      render: (b) => (
        <button
          type="button"
          onClick={() => openAdjustModal(b)}
          className="h-7 px-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-[11px] font-semibold hover:bg-slate-50 hover:text-[#0F4C81] inline-flex items-center gap-1 transition cursor-pointer"
        >
          <SlidersHorizontal size={12} weight="bold" />
          <span>Sesuaikan</span>
        </button>
      ),
    },
  ];

  const movementColumns: DataTableColumn<MerchantStockMovementRow>[] = [
    {
      key: "time",
      header: "Waktu Kejadian",
      render: (m) => <span className="text-xs text-slate-600 whitespace-nowrap">{formatDateTime(m.occurred_at)}</span>,
    },
    {
      key: "batch",
      header: "Kode Batch",
      render: (m) => <span className="font-mono text-xs font-bold text-slate-800">{m.batch_code}</span>,
    },
    {
      key: "product",
      header: "Produk & Varian",
      render: (m) => (
        <div className="min-w-[160px]">
          <p className="font-bold text-xs text-slate-900">{m.product_name}</p>
          <p className="text-[11px] text-slate-500">{m.variant_name}</p>
        </div>
      ),
    },
    {
      key: "reason",
      header: "Jenis Aktivitas",
      render: (m) => {
        const cfg = REASON_LABELS[m.reason_code] || {
          label: m.reason_code,
          tone: "bg-slate-50 text-slate-700 border-slate-200",
        };
        return (
          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${cfg.tone}`}>
            {cfg.label}
          </span>
        );
      },
    },
    {
      key: "delta",
      header: "Perubahan",
      align: "center",
      render: (m) => (
        <span
          className={`inline-flex items-center gap-0.5 font-mono text-xs font-bold ${
            m.delta_qty > 0 ? "text-emerald-700" : "text-rose-700"
          }`}
        >
          {m.delta_qty > 0 ? <ArrowUpRight size={12} weight="bold" /> : <ArrowDownRight size={12} weight="bold" />}
          <span>{m.delta_qty > 0 ? `+${m.delta_qty}` : m.delta_qty}</span>
        </span>
      ),
    },
    {
      key: "balance",
      header: "Stok Varian (Sebelum -> Sesudah)",
      align: "center",
      render: (m) => (
        <span className="font-mono text-xs text-slate-700">
          {m.before_qty} &rarr; <strong className="text-slate-900">{m.after_qty}</strong>
        </span>
      ),
    },
    {
      key: "note",
      header: "Keterangan",
      render: (m) => <span className="text-xs text-slate-600 line-clamp-2 max-w-xs">{m.note || m.operation_id || "-"}</span>,
    },
  ];

  return (
    <div className="space-y-5 font-body pb-16">
      {/* Header */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-sky-50 text-[#0F4C81] border border-sky-200">
              <Stack size={20} weight="bold" />
            </span>
            <h1 className="text-xl font-bold text-slate-900 font-heading">
              Manajemen Stok &amp; Batch Masuk
            </h1>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Pemisahan pencatatan stok masuk per batch dengan katalog produk. Pesanan pembeli otomatis memotong stok batch terlama lebih dahulu (FIFO).
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <Link
            href="/merchant/products"
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <Package size={15} />
            <span>Katalog Produk</span>
          </Link>
          <Button
            variant="secondary"
            size="sm"
            onClick={fetchAllStockData}
            className="inline-flex items-center gap-1.5"
          >
            <ArrowsClockwise size={14} weight="bold" />
            <span>Muat Ulang</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => openAddBatchModal()}
            className="bg-[#0F4C81] text-white inline-flex items-center gap-1.5"
          >
            <Plus size={15} weight="bold" />
            <span>Catat Stok Masuk</span>
          </Button>
        </div>
      </div>

      {/* KPI Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 block">Total Varian Produk</span>
          <p className="text-2xl font-black text-slate-900 mt-1 font-heading">{kpiStats.totalVariants}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 block">Total Stok Tersedia</span>
          <p className="text-2xl font-black text-emerald-700 mt-1 font-heading">{kpiStats.totalAvailable}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 block">Total Unit Terjual</span>
          <p className="text-2xl font-black text-[#0F4C81] mt-1 font-heading">{kpiStats.totalSold}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 block">Batch Stok Aktif</span>
          <p className="text-2xl font-black text-slate-900 mt-1 font-heading">{kpiStats.activeBatches}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-amber-200 bg-amber-50/40 shadow-2xs">
          <span className="text-[11px] font-bold text-amber-800 block">Varian Stok Menipis / Habis</span>
          <p className="text-2xl font-black text-amber-700 mt-1 font-heading">{kpiStats.criticalVariants}</p>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2 overflow-x-auto">
          {[
            { id: "SUMMARY" as const, label: "Ringkasan Stok Varian", count: summaryRows.length },
            { id: "BATCHES" as const, label: "Daftar Batch Stok Masuk", count: batchRows.length },
            { id: "MOVEMENTS" as const, label: "Riwayat Mutasi Stok", count: movementRows.length },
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

        {variantFocusId && (
          <button
            type="button"
            onClick={() => setVariantFocusId("")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 border border-sky-200 text-xs font-bold text-[#0F4C81] hover:bg-sky-100 cursor-pointer"
          >
            <span>Menampilkan 1 varian terpilih</span>
            <X size={13} weight="bold" />
          </button>
        )}
      </div>

      {/* Active Tab DataTable */}
      {activeTab === "SUMMARY" && (
        <DataTable
          columns={summaryColumns}
          data={filteredSummary}
          rowKey={(r) => r.variant_id}
          isLoading={isLoading}
          error={loadError}
          onRetry={fetchAllStockData}
          emptyTitle="Belum Ada Data Varian Produk"
          emptyDescription="Tambahkan produk beserta variannya di menu Katalog Produk terlebih dahulu."
          toolbarLeft={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <MagnifyingGlass size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama produk, varian, merek..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white w-60 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                />
              </div>
              <select
                value={stockFilter}
                onChange={(e) => setStockFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-semibold text-slate-700"
              >
                <option value="ALL">Semua Kondisi Stok</option>
                <option value="AVAILABLE">Stok Aman (&gt; 5)</option>
                <option value="LOW">Stok Menipis (1-5)</option>
                <option value="OUT_OF_STOCK">Stok Habis (0)</option>
              </select>
            </div>
          }
        />
      )}

      {activeTab === "BATCHES" && (
        <DataTable
          columns={batchColumns}
          data={filteredBatches}
          rowKey={(b) => b.id}
          isLoading={isLoading}
          error={loadError}
          onRetry={fetchAllStockData}
          emptyTitle="Belum Ada Batch Stok Masuk"
          emptyDescription="Klik Catat Stok Masuk untuk menambahkan gelombang stok pertama dengan kode batch dan tanggal masuk."
          toolbarLeft={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <MagnifyingGlass size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kode batch, produk, pemasok..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white w-64 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                />
              </div>
              <select
                value={batchFilter}
                onChange={(e) => setBatchFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-semibold text-slate-700"
              >
                <option value="ALL">Semua Batch</option>
                <option value="ACTIVE">Hanya Batch Masih Tersedia</option>
                <option value="DEPLETED">Hanya Batch Habis</option>
              </select>
            </div>
          }
        />
      )}

      {activeTab === "MOVEMENTS" && (
        <DataTable
          columns={movementColumns}
          data={filteredMovements}
          rowKey={(m) => m.id}
          isLoading={isLoading}
          error={loadError}
          onRetry={fetchAllStockData}
          emptyTitle="Belum Ada Riwayat Mutasi Stok"
          emptyDescription="Setiap stok masuk, penjualan FIFO otomatis, dan penyesuaian akan tercatat rapi di sini."
          toolbarLeft={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <MagnifyingGlass size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kode batch, produk, nomor pesanan..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white w-64 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                />
              </div>
              <select
                value={reasonFilter}
                onChange={(e) => setReasonFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-semibold text-slate-700"
              >
                <option value="ALL">Semua Aktivitas</option>
                <option value="STOCK_IN_BATCH">Stok Masuk Batch</option>
                <option value="RESERVED_FOR_ORDER">Terjual (Otomatis FIFO)</option>
                <option value="RELEASE_RESERVED_ORDER">Pengembalian Batal</option>
                <option value="DAMAGED">Barang Rusak</option>
                <option value="EXPIRED">Kedaluwarsa</option>
                <option value="STOCK_OPNAME_LOSS">Selisih Hitung Kurang</option>
              </select>
            </div>
          }
        />
      )}

      {/* Modal: Catat Stok Masuk Baru */}
      <Modal
        isOpen={isAddBatchOpen}
        onClose={() => !isSubmittingBatch && setIsAddBatchOpen(false)}
        title="Catat Stok Masuk Baru (Batch FIFO)"
      >
        <form onSubmit={handleSubmitNewBatch} className="space-y-4 text-xs pt-2">
          {batchFormError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-2 font-medium">
              <WarningCircle size={16} weight="bold" className="shrink-0" />
              <span>{batchFormError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-800 mb-1">Produk Katalog *</label>
              <select
                value={selectedProductId}
                onChange={(e) => handleProductChangeInModal(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium text-slate-800"
                required
              >
                {productVariantGroups.length === 0 ? (
                  <option value="">Belum ada produk</option>
                ) : (
                  productVariantGroups.map((g) => (
                    <option key={g.productId} value={g.productId}>
                      {g.productName}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-800 mb-1">Varian Produk *</label>
              <select
                value={selectedVariantId}
                onChange={(e) => setSelectedVariantId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium text-slate-800"
                required
              >
                {availableVariantsForSelectedProduct.length === 0 ? (
                  <option value="">Pilih produk dahulu</option>
                ) : (
                  availableVariantsForSelectedProduct.map((v) => (
                    <option key={v.variant_id} value={v.variant_id}>
                      {v.variant_name} (Sisa saat ini: {v.available_qty})
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-800 mb-1">
                Kode Batch <span className="text-slate-400 font-normal">(Opsional, otomatis jika kosong)</span>
              </label>
              <input
                type="text"
                value={batchCodeInput}
                onChange={(e) => setBatchCodeInput(e.target.value)}
                placeholder="Contoh: FAKTUR-DES-001"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono text-slate-800"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-800 mb-1">Tanggal &amp; Jam Masuk *</label>
              <input
                type="datetime-local"
                value={batchReceivedAt}
                onChange={(e) => setBatchReceivedAt(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium text-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-800 mb-1">Jumlah Stok Masuk (Unit) *</label>
              <input
                type="number"
                min={1}
                required
                value={batchQtyInput}
                onChange={(e) => setBatchQtyInput(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-800 mb-1">Harga Modal Satuan (Rp, Opsional)</label>
              <input
                type="number"
                min={0}
                value={unitCostInput}
                onChange={(e) => setUnitCostInput(e.target.value)}
                placeholder="Contoh: 45000"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono text-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-800 mb-1">Nama Pemasok / Sumber (Opsional)</label>
            <input
              type="text"
              value={supplierInput}
              onChange={(e) => setSupplierInput(e.target.value)}
              placeholder="Contoh: PT Distributor Suku Cadang Utama"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-800"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-800 mb-1">Catatan Gudang (Opsional)</label>
            <textarea
              rows={2}
              value={batchNoteInput}
              onChange={(e) => setBatchNoteInput(e.target.value)}
              placeholder="Nomor rak penyimpanan atau catatan kondisi barang datang..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-800"
            />
          </div>

          <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-[11px] text-slate-700 leading-relaxed">
            Saat pelanggan berbelanja, sistem otomatis mengurangi stok dari batch dengan tanggal masuk paling lama terlebih dahulu agar stok lama cepat berputar.
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button type="button" variant="secondary" size="sm" onClick={() => setIsAddBatchOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSubmittingBatch}>
              {isSubmittingBatch ? "Menyimpan..." : "Simpan Batch Masuk"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Penyesuaian Manual Batch */}
      {adjustTargetBatch && (
        <Modal
          isOpen={!!adjustTargetBatch}
          onClose={() => !isSubmittingAdjust && setAdjustTargetBatch(null)}
          title={`Penyesuaian Stok Batch: ${adjustTargetBatch.batch_code}`}
        >
          <form onSubmit={handleSubmitAdjustment} className="space-y-4 text-xs pt-2">
            {adjustError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-medium">
                {adjustError}
              </div>
            )}

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <p className="font-bold text-slate-900">
                {adjustTargetBatch.product_name} ({adjustTargetBatch.variant_name})
              </p>
              <p className="text-[11px] text-slate-600">
                Sisa batch saat ini: <strong className="font-mono text-slate-900">{adjustTargetBatch.remaining_qty} unit</strong>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-800 mb-1">Arah Penyesuaian</label>
                <select
                  value={adjustType}
                  onChange={(e) => {
                    const next = e.target.value as "DECREASE" | "INCREASE";
                    setAdjustType(next);
                    setAdjustReason(next === "DECREASE" ? "DAMAGED" : "STOCK_OPNAME_GAIN");
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                >
                  <option value="DECREASE">Kurangi Stok Batch (-)</option>
                  <option value="INCREASE">Tambah Koreksi (+)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-800 mb-1">Jumlah Unit</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-800 mb-1">Alasan Penyesuaian</label>
              <select
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium"
              >
                {adjustType === "DECREASE" ? (
                  <>
                    <option value="DAMAGED">Barang Rusak di Gudang</option>
                    <option value="EXPIRED">Kedaluwarsa / Tidak Layak Jual</option>
                    <option value="STOCK_OPNAME_LOSS">Selisih Hitung Fisik Kurang</option>
                    <option value="SUPPLIER_RETURN">Dikembalikan ke Pemasok</option>
                  </>
                ) : (
                  <option value="STOCK_OPNAME_GAIN">Selisih Hitung Fisik Tambah</option>
                )}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-800 mb-1">Catatan (Opsional)</label>
              <textarea
                rows={2}
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
                placeholder="Alasan koreksi stok fisik pada batch ini..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button type="button" variant="secondary" size="sm" onClick={() => setAdjustTargetBatch(null)}>
                Batal
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={isSubmittingAdjust}>
                {isSubmittingAdjust ? "Menyimpan..." : "Simpan Penyesuaian"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
