"use client";

import React, { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import {
  ShieldCheck,
  Wrench,
  Bank,
  Package,
  ArrowsClockwise,
  ArrowSquareOut,
  MagnifyingGlass,
  Eye,
  Clock,
  CheckCircle,
  Play,
  FilePlus,
  X,
} from "@phosphor-icons/react";
import { useAfterSales } from "@/features/afterSales/useAfterSales";
import { useActiveRole } from "@/context/RoleContext";
import { WarrantyPresetManager } from "@/components/features/afterSales/WarrantyPresetManager";
import { afterSalesApi, OrderWarrantyEntitlement } from "@/lib/afterSalesApi";
import { AfterSalesCase, AfterSalesSolutionType } from "@/types/afterSales";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { Modal } from "@/components/ui/Modal";
import { Toast } from "@/components/feedback/Toast";

type WarrantyTab = "klaim" | "refund" | "warranties" | "opsi";
type WarrantyStateFilter = "all" | "active" | "claimed" | "expired";

function formatShortDateId(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function ProviderWarrantyContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useActiveRole();
  const {
    cases,
    warrantyPresets,
    activeOrgId: contextOrgId,
    isLoading,
    providerApproveWarrantyJob,
    providerRejectClaim,
    merchantProposeAlternative,
    merchantRequestEvidence,
    merchantStartResolution,
    merchantCompleteCase,
    getMainStatusDisplay,
  } = useAfterSales();

  const rawSearch = searchParams.get("search") || searchParams.get("order") || "";

  const resolveTab = (raw: string | null): WarrantyTab => {
    if (raw === "refund" || raw === "refunds") return "refund";
    if (raw === "warranties" || raw === "orders") return "warranties";
    if (raw === "opsi" || raw === "settings") return "opsi";
    return "klaim";
  };

  const [activeTab, setActiveTab] = useState<WarrantyTab>(() =>
    resolveTab(searchParams.get("tab"))
  );

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t === "reviews") {
      router.replace("/provider/reviews");
      return;
    }
    if (t) {
      setActiveTab(resolveTab(t));
    }
  }, [searchParams, router]);

  const activeProviderOrgId =
    user?.activeOrganization?.id ||
    user?.organizationId ||
    contextOrgId ||
    "0740d857-b665-4191-aaf5-d7dd3611dc1d";

  const serviceClaims = useMemo(() => {
    return cases.filter(
      (c) =>
        c.caseType === "claim_service" &&
        (c.organizationId === activeProviderOrgId || c.organizationType === "PROVIDER")
    );
  }, [cases, activeProviderOrgId]);

  const isCaseRefund = (c: AfterSalesCase) => {
    const agreed = c.approvedSolution || c.chosenSolution || (c as any).agreedSolution || (c as any).agreed_solution;
    if (agreed) return agreed === "REFUND";
    return (
      c.customerRequestedSolution === "REFUND" ||
      (c as any).initial_solution === "REFUND" ||
      (c as any).initialSolution === "REFUND"
    );
  };

  const reworkClaims = useMemo(() => serviceClaims.filter((c) => !isCaseRefund(c)), [serviceClaims]);
  const refundClaims = useMemo(() => serviceClaims.filter(isCaseRefund), [serviceClaims]);

  const activePresetsCount = useMemo(() => {
    return warrantyPresets.filter(
      (p) =>
        (p.organizationId === activeProviderOrgId || p.organizationType === "PROVIDER") &&
        p.isActive
    ).length;
  }, [warrantyPresets, activeProviderOrgId]);

  const [searchQuery, setSearchQuery] = useState(rawSearch);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [warrantyStateFilter, setWarrantyStateFilter] = useState<WarrantyStateFilter>("all");
  const [orderWarranties, setOrderWarranties] = useState<OrderWarrantyEntitlement[]>([]);
  const [isLoadingWarranties, setIsLoadingWarranties] = useState(false);
  const [selectedCase, setSelectedCase] = useState<AfterSalesCase | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    if (rawSearch) {
      setSearchQuery(rawSearch);
    }
  }, [rawSearch]);

  const loadOrderWarranties = useCallback(async () => {
    setIsLoadingWarranties(true);
    try {
      const res = await afterSalesApi.business.getWarranties({ per_page: 200 });
      if (res.success && Array.isArray(res.data)) {
        setOrderWarranties(res.data);
      }
    } catch {
      // Resilient fallback
    } finally {
      setIsLoadingWarranties(false);
    }
  }, []);

  useEffect(() => {
    void loadOrderWarranties();
  }, [loadOrderWarranties]);

  // Action Modals
  const [approvingClaim, setApprovingClaim] = useState<AfterSalesCase | null>(null);
  const [workerName, setWorkerName] = useState("Teknisi Senior");
  const [scheduledDate, setScheduledDate] = useState("Besok, 13:00 - 15:00 WIB");
  const [jobNote, setJobNote] = useState("");

  const [altClaim, setAltClaim] = useState<AfterSalesCase | null>(null);
  const [altSolution, setAltSolution] = useState<AfterSalesSolutionType>("REFUND");
  const [altReason, setAltReason] = useState("");

  const [reqEvidenceClaim, setReqEvidenceClaim] = useState<AfterSalesCase | null>(null);
  const [reqEvidenceReason, setReqEvidenceReason] = useState("");

  const [completingClaim, setCompletingClaim] = useState<AfterSalesCase | null>(null);
  const [completionEvidenceRef, setCompletionEvidenceRef] = useState("");

  const [rejectingClaim, setRejectingClaim] = useState<AfterSalesCase | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  const currentDataset = activeTab === "refund" ? refundClaims : reworkClaims;

  const filteredClaims = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return currentDataset.filter((c) => {
      if (statusFilter === "NEED_ACTION") {
        if (!["SUBMITTED", "UNDER_REVIEW", "WAITING_RESPONSE"].includes(c.mainStatus)) return false;
      } else if (statusFilter === "IN_PROGRESS") {
        if (!["IN_RESOLUTION", "APPROVED", "RESOLUTION_ACTIVE"].includes(c.mainStatus)) return false;
      } else if (statusFilter === "DONE") {
        if (!["COMPLETED", "REJECTED", "CANCELLED"].includes(c.mainStatus)) return false;
      }
      if (!q) return true;
      return (
        c.caseNumber.toLowerCase().includes(q) ||
        (c.sourceOrderNumber || "").toLowerCase().includes(q) ||
        c.customerName.toLowerCase().includes(q) ||
        c.itemTitle.toLowerCase().includes(q)
      );
    });
  }, [currentDataset, statusFilter, searchQuery]);

  const findCaseForEntitlement = useCallback(
    (w: OrderWarrantyEntitlement): AfterSalesCase | undefined => {
      const targetOrderNo = (w.order_number || "").trim().toUpperCase();
      const targetOrderId = (w.order_id || w.source_order_id || "").trim();
      return serviceClaims.find(
        (c) =>
          (targetOrderId && c.sourceOrderId === targetOrderId) ||
          (targetOrderNo && (c.sourceOrderNumber || "").trim().toUpperCase() === targetOrderNo)
      );
    },
    [serviceClaims]
  );

  const warrantyCounts = useMemo(() => {
    let active = 0;
    let claimed = 0;
    let expired = 0;
    orderWarranties.forEach((w) => {
      const linked = findCaseForEntitlement(w);
      const hasClaim = Boolean(w.has_active_case || w.latest_case || (w.claimed_quantity ?? 0) > 0 || linked);
      const isAct = Boolean(w.is_active ?? w.status === "ACTIVE");
      if (hasClaim) claimed += 1;
      if (isAct) active += 1;
      else if (!hasClaim) expired += 1;
    });
    return {
      all: orderWarranties.length,
      active,
      claimed,
      expired,
    };
  }, [orderWarranties, findCaseForEntitlement]);

  const filteredWarranties = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orderWarranties.filter((w) => {
      const linked = findCaseForEntitlement(w);
      const hasClaim = Boolean(w.has_active_case || w.latest_case || (w.claimed_quantity ?? 0) > 0 || linked);
      const isAct = Boolean(w.is_active ?? w.status === "ACTIVE");

      if (warrantyStateFilter === "active" && !isAct) return false;
      if (warrantyStateFilter === "claimed" && !hasClaim) return false;
      if (warrantyStateFilter === "expired" && (isAct || hasClaim)) return false;

      if (!q) return true;
      return (
        (w.order_number || "").toLowerCase().includes(q) ||
        (w.order_id || "").toLowerCase().includes(q) ||
        (w.item_title || "").toLowerCase().includes(q) ||
        (w.snapshot_name || "").toLowerCase().includes(q) ||
        (w.customer_name || "").toLowerCase().includes(q) ||
        (w.latest_case?.case_number || "").toLowerCase().includes(q) ||
        (linked?.caseNumber || "").toLowerCase().includes(q)
      );
    });
  }, [orderWarranties, warrantyStateFilter, searchQuery, findCaseForEntitlement]);

  const activeCount = serviceClaims.filter(
    (c) => !["COMPLETED", "REJECTED", "CANCELLED"].includes(c.mainStatus)
  ).length;
  const overdueCount = serviceClaims.filter((c) => c.isNoResponse).length;

  const handleSwitchTab = (tab: WarrantyTab) => {
    setActiveTab(tab);
    setStatusFilter("ALL");
    router.replace(`/provider/warranty?tab=${tab}`);
  };

  const columns: DataTableColumn<AfterSalesCase>[] = [
    {
      key: "caseNo",
      header: "No. Klaim & Pesanan",
      render: (c) => (
        <div>
          <span className="font-mono font-bold text-slate-900 block">#{c.caseNumber}</span>
          {c.sourceOrderNumber ? (
            <Link
              href={`/provider/orders?tab=SELESAI&search=${encodeURIComponent(c.sourceOrderNumber)}`}
              onClick={(e) => e.stopPropagation()}
              className="text-[11px] font-mono text-[#0F4C81] hover:underline inline-flex items-center gap-1"
            >
              <span>Order #{c.sourceOrderNumber}</span>
              <ArrowSquareOut size={10} weight="bold" />
            </Link>
          ) : (
            <span className="text-[11px] font-mono text-slate-400">Order #-</span>
          )}
        </div>
      ),
    },
    {
      key: "customer",
      header: "Pelanggan",
      render: (c) => <span className="font-bold text-slate-800">{c.customerName}</span>,
    },
    {
      key: "service",
      header: "Layanan & Keluhan",
      render: (c) => (
        <div className="max-w-[230px]">
          <p className="font-bold text-slate-900 truncate">{c.itemTitle}</p>
          <p className="text-[11px] text-slate-500 truncate">{c.issueReason || "-"}</p>
        </div>
      ),
    },
    {
      key: "solution",
      header: "Usulan Solusi",
      render: (c) => (
        <span
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
            isCaseRefund(c)
              ? "bg-rose-50 text-rose-700 border-rose-200"
              : "bg-purple-50 text-purple-800 border-purple-200"
          }`}
        >
          {isCaseRefund(c) ? "Pengembalian Dana" : "Perbaikan Ulang Gratis"}
        </span>
      ),
    },
    {
      key: "sla",
      header: "Batas Waktu SLA",
      render: (c) =>
        c.isNoResponse ? (
          <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
            Lewat Batas 72 Jam
          </span>
        ) : c.slaDeadlineAt ? (
          <span className="text-[11px] font-mono font-semibold text-slate-700">
            {new Date(c.slaDeadlineAt).toLocaleDateString("id-ID", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </span>
        ) : (
          "-"
        ),
    },
    {
      key: "status",
      header: "Status",
      render: (c) => {
        const badge = getMainStatusDisplay(c.mainStatus);
        return (
          <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${badge.color}`}>
            {badge.label}
          </span>
        );
      },
    },
    {
      key: "action",
      header: "Aksi",
      align: "right",
      render: (c) => (
        <div
          className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap"
          onClick={(e) => e.stopPropagation()}
        >
          {c.sourceOrderNumber && (
            <Link
              href={`/provider/orders?tab=SELESAI&search=${encodeURIComponent(c.sourceOrderNumber)}`}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#0F4C81] text-[11px] font-bold inline-flex items-center gap-1"
              title="Buka pesanan jasa asal di Pesanan Provider"
            >
              <span>Pesanan</span>
              <ArrowSquareOut size={11} weight="bold" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setSelectedCase(c)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Eye size={13} weight="bold" />
            <span>Tinjau</span>
          </button>
        </div>
      ),
    },
  ];

  const warrantyColumns: DataTableColumn<OrderWarrantyEntitlement>[] = [
    {
      key: "order",
      header: "Pesanan & Pelanggan",
      render: (w) => {
        const orderRef = w.order_number || w.order_id || w.source_order_id;
        return (
          <div className="min-w-[155px]">
            <Link
              href={`/provider/orders?tab=SELESAI&search=${encodeURIComponent(orderRef)}`}
              className="font-mono font-bold text-xs text-[#0F4C81] hover:underline inline-flex items-center gap-1"
            >
              <span>#{orderRef}</span>
              <ArrowSquareOut size={11} weight="bold" />
            </Link>
            <p className="text-[11px] text-slate-600 mt-0.5">
              {w.customer_name || "Pelanggan Servio"}
            </p>
          </div>
        );
      },
    },
    {
      key: "service_warranty",
      header: "Layanan & Paket Garansi",
      render: (w) => (
        <div className="min-w-[200px] max-w-[280px]">
          <p className="font-bold text-xs text-slate-900 line-clamp-1">
            {w.item_title || "Layanan Servis"}
          </p>
          <p className="text-[11px] text-slate-600 mt-0.5">
            {w.snapshot_name || "Garansi Layanan"} ·{" "}
            <span className="font-semibold">{w.snapshot_duration_days || 0} Hari</span>
          </p>
        </div>
      ),
    },
    {
      key: "validity",
      header: "Masa Berlaku Garansi",
      render: (w) => {
        const isAct = w.is_active ?? w.status === "ACTIVE";
        return (
          <div className="min-w-[165px] text-[11px]">
            <p className="text-slate-700 font-medium">
              {formatShortDateId(w.starts_at)} s.d. {formatShortDateId(w.expires_at)}
            </p>
            <p className={`font-bold mt-0.5 ${isAct ? "text-emerald-700" : "text-slate-500"}`}>
              {isAct ? `Sisa ${w.remaining_days ?? 0} Hari` : "Masa Garansi Habis"}
            </p>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status & Pengajuan",
      render: (w) => {
        const linked = findCaseForEntitlement(w);
        const caseNo = linked?.caseNumber || w.latest_case?.case_number;
        const caseStatus = linked?.mainStatus || w.latest_case?.main_status;
        const isClosedCase = caseStatus ? ["COMPLETED", "REJECTED", "CANCELLED"].includes(caseStatus) : false;
        const isAct = w.is_active ?? w.status === "ACTIVE";

        if (caseNo) {
          return (
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${
                isClosedCase
                  ? "bg-slate-100 text-slate-700 border-slate-300"
                  : "bg-amber-100 text-amber-900 border-amber-300"
              }`}
            >
              {isClosedCase ? `Klaim Selesai · #${caseNo}` : `Ada Pengajuan · #${caseNo}`}
            </span>
          );
        }

        return (
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${
              isAct
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-slate-100 text-slate-600 border-slate-200"
            }`}
          >
            {isAct ? "Garansi Aktif" : "Berakhir"}
          </span>
        );
      },
    },
    {
      key: "actions",
      header: "Aksi",
      align: "right",
      render: (w) => {
        const orderRef = w.order_number || w.order_id || w.source_order_id;
        const linked = findCaseForEntitlement(w);
        const hasClaim = Boolean(linked || w.has_active_case || w.latest_case);
        const targetTab: WarrantyTab = linked && isCaseRefund(linked) ? "refund" : "klaim";

        return (
          <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
            <Link
              href={`/provider/orders?tab=SELESAI&search=${encodeURIComponent(orderRef)}`}
              className="h-7 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1"
            >
              <span>Lihat Pesanan</span>
              <ArrowSquareOut size={11} weight="bold" />
            </Link>
            {hasClaim && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery(orderRef);
                  handleSwitchTab(targetTab);
                }}
                className="h-7 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer"
              >
                Proses Klaim
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6 pb-20 font-body text-slate-900">
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#0F4C81] text-white flex items-center justify-center shrink-0">
            <ShieldCheck size={22} weight="duotone" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold font-heading text-slate-900">
              Klaim &amp; Garansi
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Tangani pengajuan perbaikan ulang garansi, permohonan pengembalian dana, dan atur opsi paket garansi layanan bengkel.
            </p>
          </div>
        </div>
      </div>

      {/* 4 Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Klaim Aktif</span>
          <p className="text-2xl font-black text-[#0F4C81] mt-1">{activeCount}</p>
        </div>
        <div className="bg-white rounded-2xl border border-purple-200 bg-purple-50/40 p-4">
          <span className="text-[11px] font-bold text-purple-800 uppercase">Perbaikan Ulang</span>
          <p className="text-2xl font-black text-purple-900 mt-1">{reworkClaims.length}</p>
        </div>
        <div className="bg-white rounded-2xl border border-rose-200 bg-rose-50/40 p-4">
          <span className="text-[11px] font-bold text-rose-700 uppercase">Pengajuan Dana</span>
          <p className="text-2xl font-black text-rose-900 mt-1">{refundClaims.length}</p>
        </div>
        <div className="bg-white rounded-2xl border border-amber-200 bg-amber-50/40 p-4">
          <span className="text-[11px] font-bold text-amber-800 uppercase">Opsi Garansi Aktif</span>
          <p className="text-2xl font-black text-amber-900 mt-1">
            {activePresetsCount}{" "}
            {overdueCount > 0 && (
              <span className="text-xs font-bold text-rose-600 ml-1">({overdueCount} lewat SLA)</span>
            )}
          </p>
        </div>
      </div>

      {/* 4 Clean Indonesian Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto scrollbar-none">
        {(
          [
            { id: "klaim", label: `Klaim Perbaikan (${reworkClaims.length})` },
            { id: "refund", label: `Pengajuan Pengembalian Dana (${refundClaims.length})` },
            { id: "warranties", label: `Daftar Garansi Pesanan (${warrantyCounts.all})` },
            { id: "opsi", label: `Opsi Garansi Bengkel (${activePresetsCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => handleSwitchTab(tab.id)}
            className={`px-4 py-2.5 text-xs font-bold border-b-2 transition whitespace-nowrap cursor-pointer ${
              activeTab === tab.id
                ? "border-[#0F4C81] text-[#0F4C81]"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "opsi" ? (
        <WarrantyPresetManager
          organizationId={activeProviderOrgId}
          organizationType="PROVIDER"
          title="Pengaturan Opsi Garansi Layanan Bengkel"
          subtitle="Daftar pilihan garansi ini dapat dipilih saat Anda membuat atau mengubah penawaran layanan."
        />
      ) : activeTab === "warranties" ? (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-4 rounded-3xl border border-slate-200">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Package size={18} className="text-emerald-600" />
                <span>Daftar Garansi Pesanan Servis</span>
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Garansi otomatis tercatat saat pesanan servis selesai untuk layanan bergaransi. Apabila pelanggan mengajukan klaim, status kasus langsung tertaut di sini dan di halaman Pesanan.
              </p>
            </div>
            <button
              type="button"
              onClick={loadOrderWarranties}
              disabled={isLoadingWarranties}
              className="self-start md:self-auto px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <ArrowsClockwise size={14} className={isLoadingWarranties ? "animate-spin text-emerald-600" : "text-emerald-600"} />
              <span>Muat Ulang</span>
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {[
              { id: "all" as const, label: "Semua Pesanan Bergaransi", count: warrantyCounts.all },
              { id: "active" as const, label: "Garansi Aktif", count: warrantyCounts.active },
              { id: "claimed" as const, label: "Ada Pengajuan Klaim", count: warrantyCounts.claimed },
              { id: "expired" as const, label: "Garansi Berakhir", count: warrantyCounts.expired },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setWarrantyStateFilter(st.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  warrantyStateFilter === st.id
                    ? st.id === "claimed"
                      ? "bg-amber-600 text-white shadow-xs"
                      : "bg-emerald-700 text-white shadow-xs"
                    : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <span>{st.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    warrantyStateFilter === st.id
                      ? "bg-black/20 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {st.count}
                </span>
              </button>
            ))}
          </div>

          <DataTable
            columns={warrantyColumns}
            data={filteredWarranties}
            rowKey={(w) => w.id}
            isLoading={isLoadingWarranties}
            rowClassName={(w) => {
              const linked = findCaseForEntitlement(w);
              if (w.has_active_case || (linked && !["COMPLETED", "REJECTED", "CANCELLED"].includes(linked.mainStatus))) {
                return "bg-amber-50/55";
              }
              if (w.is_active ?? w.status === "ACTIVE") {
                return "bg-emerald-50/25";
              }
              return "";
            }}
            toolbarLeft={
              <div className="flex items-center gap-2">
                <div className="relative w-64">
                  <MagnifyingGlass
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari order, layanan, atau pelanggan..."
                    className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                </div>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="px-2.5 h-9 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            }
            emptyTitle="Belum Ada Garansi Pesanan Tercatat"
            emptyDescription="Garansi pesanan akan tampil otomatis setelah pesanan layanan bergaransi diselesaikan oleh pelanggan."
          />
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={filteredClaims}
          rowKey={(c) => c.id}
          isLoading={isLoading}
          onRowClick={(c) => setSelectedCase(c)}
          toolbarLeft={
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative w-64">
                <MagnifyingGlass
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nomor klaim, pesanan, atau pelanggan..."
                  className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 bg-white text-xs"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <option value="ALL">Semua Status ({currentDataset.length})</option>
                <option value="NEED_ACTION">Perlu Tindakan</option>
                <option value="IN_PROGRESS">Dalam Penanganan</option>
                <option value="DONE">Selesai &amp; Ditolak</option>
              </select>

              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="px-2.5 h-9 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          }
          emptyTitle="Belum ada pengajuan klaim"
          emptyDescription="Pengajuan klaim perbaikan ulang atau pengembalian dana dari pelanggan akan tercatat di tabel ini."
        />
      )}

      {/* Centered Pop-up Modal for Claim Details & Actions */}
      <Modal
        isOpen={Boolean(selectedCase)}
        onClose={() => setSelectedCase(null)}
        size="xl"
        title={selectedCase ? `Klaim #${selectedCase.caseNumber}` : "Rincian Klaim Garansi"}
        description={selectedCase ? `Pesanan #${selectedCase.sourceOrderNumber} • ${selectedCase.itemTitle}` : ""}
        footer={
          selectedCase && (
            <div className="w-full flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSelectedCase(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Tutup
              </button>
              {selectedCase.sourceOrderNumber && (
                <Link
                  href={`/provider/orders?tab=SELESAI&search=${encodeURIComponent(selectedCase.sourceOrderNumber)}`}
                  onClick={() => setSelectedCase(null)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0F4C81] inline-flex items-center gap-1.5"
                >
                  <span>Lihat Pesanan Asal</span>
                  <ArrowSquareOut size={13} weight="bold" />
                </Link>
              )}
            </div>
          )
        }
      >
        {selectedCase && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">Pelanggan: {selectedCase.customerName}</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
                    getMainStatusDisplay(selectedCase.mainStatus).color
                  }`}
                >
                  {getMainStatusDisplay(selectedCase.mainStatus).label}
                </span>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Masalah yang Dilaporkan</p>
                <p className="font-bold text-slate-900">{selectedCase.issueReason || "-"}</p>
              </div>
              {selectedCase.issueDescription && (
                <div>
                  <p className="text-[11px] text-slate-500">Kronologi Pelanggan</p>
                  <p className="p-3 rounded-xl bg-white border border-slate-200 text-slate-700 italic mt-1">
                    {selectedCase.issueDescription}
                  </p>
                </div>
              )}
              {selectedCase.rejectionReason && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800">
                  <strong>Catatan Penolakan:</strong> {selectedCase.rejectionReason}
                </div>
              )}
            </div>

            {selectedCase.evidenceMedia && selectedCase.evidenceMedia.length > 0 && (
              <div className="space-y-2">
                <p className="font-bold text-slate-800">Foto Bukti Pelanggan</p>
                <div className="grid grid-cols-3 gap-2">
                  {selectedCase.evidenceMedia.map((url, idx) => (
                    <a
                      key={idx}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="aspect-square rounded-xl overflow-hidden border border-slate-200 block"
                    >
                      <img src={url} alt={`Bukti ${idx + 1}`} className="w-full h-full object-cover" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Case Action Buttons */}
            {!["COMPLETED", "REJECTED", "CANCELLED"].includes(selectedCase.mainStatus) && (
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <p className="font-bold text-slate-900">Tindakan Bengkel</p>
                <div className="flex flex-wrap gap-2">
                  {!isCaseRefund(selectedCase) &&
                    ["SUBMITTED", "UNDER_REVIEW", "WAITING_RESPONSE"].includes(selectedCase.mainStatus) && (
                      <button
                        type="button"
                        onClick={() => {
                          setApprovingClaim(selectedCase);
                          setSelectedCase(null);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Wrench size={14} weight="bold" />
                        <span>Setujui &amp; Jadwalkan Pengerjaan Ulang</span>
                      </button>
                    )}

                  {["APPROVED", "RESOLUTION_ACTIVE"].includes(selectedCase.mainStatus) && (
                    <button
                      type="button"
                      onClick={() => {
                        merchantStartResolution(selectedCase.id);
                        setToastMsg(`Eksekusi penyelesaian klaim #${selectedCase.caseNumber} dimulai.`);
                        setSelectedCase(null);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play size={14} weight="fill" />
                      <span>Mulai Penanganan</span>
                    </button>
                  )}

                  {["IN_RESOLUTION"].includes(selectedCase.mainStatus) && (
                    <button
                      type="button"
                      onClick={() => {
                        setCompletingClaim(selectedCase);
                        setSelectedCase(null);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle size={14} weight="fill" />
                      <span>Tandai Klaim Selesai</span>
                    </button>
                  )}

                  {["SUBMITTED", "UNDER_REVIEW"].includes(selectedCase.mainStatus) && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setAltClaim(selectedCase);
                          setSelectedCase(null);
                        }}
                        className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Clock size={14} />
                        <span>Tawarkan Solusi Lain</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setReqEvidenceClaim(selectedCase);
                          setSelectedCase(null);
                        }}
                        className="px-3.5 py-2 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FilePlus size={14} />
                        <span>Minta Bukti Tambahan</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setRejectingClaim(selectedCase);
                          setSelectedCase(null);
                        }}
                        className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <X size={14} weight="bold" />
                        <span>Tolak Klaim</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Approve Rework Modal */}
      <Modal
        isOpen={Boolean(approvingClaim)}
        onClose={() => setApprovingClaim(null)}
        title="Jadwalkan Pengerjaan Ulang Garansi"
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!approvingClaim) return;
            providerApproveWarrantyJob(approvingClaim.id, workerName, scheduledDate, jobNote);
            setToastMsg(`Pekerjaan ulang garansi untuk klaim #${approvingClaim.caseNumber} dijadwalkan.`);
            setApprovingClaim(null);
          }}
          className="space-y-4 text-xs"
        >
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">Nama Teknisi Ditugaskan</label>
            <input
              type="text"
              required
              value={workerName}
              onChange={(e) => setWorkerName(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200"
            />
          </div>
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">Jadwal Kunjungan</label>
            <input
              type="text"
              required
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200"
            />
          </div>
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">Instruksi Pengerjaan</label>
            <textarea
              rows={3}
              value={jobNote}
              onChange={(e) => setJobNote(e.target.value)}
              placeholder="Catatan perbaikan untuk teknisi lapangan..."
              className="w-full p-3 rounded-xl border border-slate-200"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setApprovingClaim(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer"
            >
              Konfirmasi Jadwal
            </button>
          </div>
        </form>
      </Modal>

      {/* Propose Alternative Modal */}
      <Modal
        isOpen={Boolean(altClaim)}
        onClose={() => setAltClaim(null)}
        title="Tawarkan Solusi Alternatif"
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!altClaim || !altReason.trim()) return;
            merchantProposeAlternative(altClaim.id, altSolution, altReason.trim());
            setToastMsg(`Solusi alternatif dikirim untuk klaim #${altClaim.caseNumber}.`);
            setAltClaim(null);
            setAltReason("");
          }}
          className="space-y-4 text-xs"
        >
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">Jenis Solusi</label>
            <select
              value={altSolution}
              onChange={(e) => setAltSolution(e.target.value as AfterSalesSolutionType)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200"
            >
              <option value="REWORK">Perbaikan Ulang Gratis</option>
              <option value="REFUND">Pengembalian Dana Sebagian/Penuh</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">Alasan Penawaran</label>
            <textarea
              rows={3}
              required
              value={altReason}
              onChange={(e) => setAltReason(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setAltClaim(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#0F4C81] text-white font-bold cursor-pointer"
            >
              Kirim Penawaran
            </button>
          </div>
        </form>
      </Modal>

      {/* Request Evidence Modal */}
      <Modal
        isOpen={Boolean(reqEvidenceClaim)}
        onClose={() => setReqEvidenceClaim(null)}
        title="Minta Bukti Tambahan ke Pelanggan"
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!reqEvidenceClaim || !reqEvidenceReason.trim()) return;
            merchantRequestEvidence(reqEvidenceClaim.id, reqEvidenceReason.trim());
            setToastMsg(`Permintaan bukti tambahan dikirim untuk klaim #${reqEvidenceClaim.caseNumber}.`);
            setReqEvidenceClaim(null);
            setReqEvidenceReason("");
          }}
          className="space-y-4 text-xs"
        >
          <textarea
            rows={3}
            required
            value={reqEvidenceReason}
            onChange={(e) => setReqEvidenceReason(e.target.value)}
            placeholder="Jelaskan foto atau video tambahan yang dibutuhkan untuk verifikasi..."
            className="w-full p-3 rounded-xl border border-slate-200"
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setReqEvidenceClaim(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-amber-600 text-white font-bold cursor-pointer"
            >
              Kirim Permintaan
            </button>
          </div>
        </form>
      </Modal>

      {/* Complete Case Modal */}
      <Modal
        isOpen={Boolean(completingClaim)}
        onClose={() => setCompletingClaim(null)}
        title="Selesaikan Klaim Garansi"
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!completingClaim || !completionEvidenceRef.trim()) return;
            merchantCompleteCase(completingClaim.id, completionEvidenceRef.trim());
            setToastMsg(`Klaim garansi #${completingClaim.caseNumber} telah diselesaikan.`);
            setCompletingClaim(null);
            setCompletionEvidenceRef("");
          }}
          className="space-y-4 text-xs"
        >
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">Catatan / Tautan Bukti Penyelesaian</label>
            <input
              type="text"
              required
              value={completionEvidenceRef}
              onChange={(e) => setCompletionEvidenceRef(e.target.value)}
              placeholder="Contoh: Pekerjaan ulang selesai, unit berjalan normal"
              className="w-full h-10 px-3 rounded-xl border border-slate-200"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setCompletingClaim(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer"
            >
              Simpan &amp; Selesaikan
            </button>
          </div>
        </form>
      </Modal>

      {/* Reject Claim Modal */}
      <Modal
        isOpen={Boolean(rejectingClaim)}
        onClose={() => setRejectingClaim(null)}
        title="Tolak Pengajuan Klaim"
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!rejectingClaim || !rejectionReason.trim()) return;
            providerRejectClaim(rejectingClaim.id, rejectionReason.trim());
            setToastMsg(`Klaim garansi #${rejectingClaim.caseNumber} telah ditolak.`);
            setRejectingClaim(null);
            setRejectionReason("");
          }}
          className="space-y-4 text-xs"
        >
          <textarea
            rows={3}
            required
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder="Berikan alasan objektif penolakan klaim..."
            className="w-full p-3 rounded-xl border border-slate-200"
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setRejectingClaim(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-rose-600 text-white font-bold cursor-pointer"
            >
              Konfirmasi Penolakan
            </button>
          </div>
        </form>
      </Modal>

      {toastMsg && (
        <Toast message={toastMsg} type="success" onClose={() => setToastMsg(null)} />
      )}
    </div>
  );
}

export default function ProviderWarrantyPage() {
  return (
    <Suspense fallback={null}>
      <ProviderWarrantyContent />
    </Suspense>
  );
}
