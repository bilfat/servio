"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  UserPlus,
  Star,
  CheckCircle,
  MagnifyingGlass,
  UsersThree,
  Certificate,
  Check,
  X,
  Copy,
  CalendarBlank,
  Eye,
  ShieldCheck,
  ArrowsClockwise,
  Warning,
  Prohibit,
  ArrowCounterClockwise,
} from "@phosphor-icons/react";
import { useProviderOperations } from "@/features/provider/useProviderOperations";
import { useDomainRepository } from "@/lib/repository/domainRepository";
import { useActiveRole } from "@/context/RoleContext";
import { useUrlQueryState } from "@/hooks/useUrlQueryState";
import { WorkerTechnician, ProviderMasterService } from "@/types/domain";
import {
  providerApi,
  providerServiceApi,
  ApiWorker,
  ApiProviderMasterService,
} from "@/lib/servioApi";
import { afterSalesApi, WorkerRatingSummary } from "@/lib/afterSalesApi";
import { useOrderJasa } from "@/features/order-jasa/hooks/useOrderJasa";
import { TechnicianRecapItem } from "@/features/order-jasa/types";
import { formatCurrencyIdr } from "@/features/order-jasa/utils/providerMetrics";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/feedback/Toast";

const MONTH_OPTIONS = [
  { value: 1, label: "Januari" },
  { value: 2, label: "Februari" },
  { value: 3, label: "Maret" },
  { value: 4, label: "April" },
  { value: 5, label: "Mei" },
  { value: 6, label: "Juni" },
  { value: 7, label: "Juli" },
  { value: 8, label: "Agustus" },
  { value: 9, label: "September" },
  { value: 10, label: "Oktober" },
  { value: 11, label: "November" },
  { value: 12, label: "Desember" },
];

const YEAR_OPTIONS = [2025, 2026, 2027];

interface UnifiedTechnicianRow {
  id: string;
  userId: string;
  name: string;
  employeeCode: string;
  email: string;
  phone: string;
  status: string;
  isOnline: boolean;
  isSuspended: boolean;
  suspendedUntil: string | null;
  suspensionReason: string | null;
  completedJobs: number;
  customerRating: number;
  reviewCount: number;
  skills: string[];
  capabilities: string[];
  vehicleNumber: string;
  lastLoginAt?: string | null;
  createdAt?: string | null;
  raw: ApiWorker;
}

function formatDateTimeId(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return (
    new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(d) + " WIB"
  );
}

export default function ProviderWorkersPage() {
  const repo = useDomainRepository();
  const { user } = useActiveRole();
  const { addWorker, updateWorkerStatus, setWorkerCapabilities } = useProviderOperations();

  const currentProviderId = user?.id || "usr-prov-001";
  const providerName = user?.organizationName || user?.name || "Bengkel Mitra Servio";

  const [rawTab, setRawTab] = useUrlQueryState<"DIRECTORY" | "RECAP">(
    "tab",
    "DIRECTORY"
  );
  const activeTab: "DIRECTORY" | "RECAP" = rawTab === "RECAP" ? "RECAP" : "DIRECTORY";
  const setActiveTab = (tab: "DIRECTORY" | "RECAP") => setRawTab(tab);

  // Technicians & Rating States
  const [apiWorkers, setApiWorkers] = useState<ApiWorker[]>([]);
  const [workerRatingMap, setWorkerRatingMap] = useState<Map<string, WorkerRatingSummary>>(new Map());
  const [isLoadingWorkers, setIsLoadingWorkers] = useState(true);
  const [workersError, setWorkersError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "SUSPENDED" | "DEACTIVATED">("ALL");

  // Master services for competency assignment
  const [apiMasterServices, setApiMasterServices] = useState<ApiProviderMasterService[]>([]);

  // Detail Drawer & Action Modals
  const [selectedWorker, setSelectedWorker] = useState<UnifiedTechnicianRow | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<UnifiedTechnicianRow | null>(null);
  const [suspendDurationMode, setSuspendDurationMode] = useState<"3" | "7" | "14" | "30" | "CUSTOM">("7");
  const [suspendCustomDate, setSuspendCustomDate] = useState("");
  const [suspendReason, setSuspendReason] = useState("");
  const [isSubmittingSuspend, setIsSubmittingSuspend] = useState(false);

  const [managingWorker, setManagingWorker] = useState<UnifiedTechnicianRow | null>(null);
  const [editServiceIds, setEditServiceIds] = useState<string[]>([]);
  const [editCapError, setEditCapError] = useState<string | null>(null);

  // Add Worker Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [workerName, setWorkerName] = useState("");
  const [workerPhone, setWorkerPhone] = useState("");
  const [workerEmail, setWorkerEmail] = useState("");
  const [workerEmployeeId, setWorkerEmployeeId] = useState("");
  const [step1Error, setStep1Error] = useState<string | null>(null);
  const [isSubmittingWorker, setIsSubmittingWorker] = useState(false);

  const [invitationModalData, setInvitationModalData] = useState<{
    workerName: string;
    workerEmail: string;
    invitationUrl: string;
    invitationPath: string;
    copied?: boolean;
  } | null>(null);

  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  // Recap Tab State
  const {
    technicianRecap,
    isRecapLoading,
    recapError,
    fetchTechnicianRecap,
  } = useOrderJasa();
  const [selectedMonth, setSelectedMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());
  const [recapSearch, setRecapSearch] = useState("");
  const [selectedRecapTechnician, setSelectedRecapTechnician] = useState<TechnicianRecapItem | null>(null);

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
  };

  const loadDirectoryData = useCallback(async () => {
    setIsLoadingWorkers(true);
    setWorkersError(null);
    try {
      const [workersRes, reviewsRes, servicesRes] = await Promise.allSettled([
        providerApi.getWorkers(),
        afterSalesApi.business.getReviews({ per_page: 50 }),
        providerServiceApi.list({ status: "ACTIVE" }),
      ]);

      if (workersRes.status === "fulfilled" && Array.isArray(workersRes.value?.data)) {
        setApiWorkers(workersRes.value.data);
      } else if (workersRes.status === "rejected") {
        setWorkersError(workersRes.reason?.message || "Gagal memuat data teknisi.");
      }

      if (reviewsRes.status === "fulfilled" && reviewsRes.value?.success) {
        const list = (reviewsRes.value as any)?.meta?.summary?.worker_ratings;
        if (Array.isArray(list)) {
          const map = new Map<string, WorkerRatingSummary>();
          for (const item of list) {
            map.set(item.worker_id, item);
          }
          setWorkerRatingMap(map);
        }
      }

      if (servicesRes.status === "fulfilled" && servicesRes.value?.data) {
        const raw = servicesRes.value.data as any;
        const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
        setApiMasterServices(list);
      }
    } finally {
      setIsLoadingWorkers(false);
    }
  }, []);

  useEffect(() => {
    void loadDirectoryData();
  }, [loadDirectoryData]);

  useEffect(() => {
    if (activeTab === "RECAP") {
      void fetchTechnicianRecap(selectedMonth, selectedYear, recapSearch);
    }
  }, [activeTab, selectedMonth, selectedYear, recapSearch, fetchTechnicianRecap]);

  const masterServicesList: ProviderMasterService[] = useMemo(() => {
    return (apiMasterServices || []).map((s: any) => ({
      id: s.id || s._id,
      providerId: s.providerId || currentProviderId,
      providerName,
      categoryId: s.categoryId || "",
      categoryName: s.categoryName || "Kategori",
      subcategoryId: s.subcategoryId || "",
      subcategoryName: s.subcategoryName || "Layanan",
      name: s.display_name || s.name || "Layanan",
      description: s.description || "",
      priceMin: Number(s.pricing?.min_price_idr ?? s.priceMin ?? 0),
      priceMax: Number(s.pricing?.max_price_idr ?? s.priceMax ?? 0),
      surveyFee: Number(s.survey?.fee_idr ?? s.surveyFee ?? 0),
      serviceMethods: s.serviceMethods || ["HOME_SERVICE"],
      status: s.status || "ACTIVE",
      warrantyConfig: s.warrantyConfig,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    }));
  }, [apiMasterServices, currentProviderId, providerName]);

  const rows: UnifiedTechnicianRow[] = useMemo(() => {
    return (apiWorkers || []).map((aw) => {
      const uid = aw.userId || aw.user_id || aw.id;
      const ratingStat = workerRatingMap.get(uid) || workerRatingMap.get(aw.id);
      const capIds = (aw.capabilities || [])
        .map((c: any) => (typeof c === "string" ? c : c.masterServiceId || c.id))
        .filter(Boolean);
      const fallbackCaps = repo.getWorkerCapabilities(aw.id).map((c) => c.masterServiceId);
      const combinedCaps = capIds.length > 0 ? capIds : fallbackCaps;
      const isSuspended = Boolean(aw.is_suspended || aw.status === "SUSPENDED");

      return {
        id: aw.id,
        userId: uid,
        name: aw.fullName || aw.name || "Teknisi",
        employeeCode: aw.employeeId || aw.workerCode || "-",
        email: aw.email || "-",
        phone: aw.phone || "-",
        status: isSuspended ? "SUSPENDED" : aw.status || "ACTIVE",
        isOnline: Boolean(aw.isOnline ?? (aw.status === "ACTIVE" && !isSuspended)),
        isSuspended,
        suspendedUntil: aw.suspended_until ?? null,
        suspensionReason: aw.suspension_reason ?? null,
        completedJobs: Number(aw.completedJobs || 0),
        customerRating: ratingStat ? Number(ratingStat.average_rating) : Number(aw.rating || 0),
        reviewCount: ratingStat ? Number(ratingStat.total_reviews) : 0,
        skills: aw.skills && aw.skills.length > 0 ? aw.skills : [aw.position || "Teknisi Lapangan"],
        capabilities: combinedCaps,
        vehicleNumber: aw.vehicleNumber || "-",
        lastLoginAt: aw.lastLoginAt,
        createdAt: aw.createdAt,
        raw: aw,
      };
    });
  }, [apiWorkers, workerRatingMap, repo]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      if (statusFilter === "SUSPENDED" && !row.isSuspended) return false;
      if (statusFilter === "DEACTIVATED" && row.status !== "DEACTIVATED") return false;
      if (statusFilter === "ACTIVE" && (row.isSuspended || row.status !== "ACTIVE")) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.employeeCode.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        row.phone.toLowerCase().includes(q)
      );
    });
  }, [rows, statusFilter, searchQuery]);

  const counts = useMemo(() => {
    const suspended = rows.filter((r) => r.isSuspended).length;
    const deactivated = rows.filter((r) => r.status === "DEACTIVATED").length;
    const active = rows.filter((r) => !r.isSuspended && r.status === "ACTIVE").length;
    const lowRated = rows.filter((r) => r.reviewCount > 0 && r.customerRating < 3.0).length;
    return { total: rows.length, active, suspended, deactivated, lowRated };
  }, [rows]);

  const handleOpenSuspend = (worker: UnifiedTechnicianRow) => {
    setSuspendTarget(worker);
    setSuspendDurationMode("7");
    setSuspendCustomDate("");
    setSuspendReason(
      worker.reviewCount > 0 && worker.customerRating < 3.0
        ? `Evaluasi kinerja: rata-rata rating pelanggan ${worker.customerRating.toFixed(1)} bintang.`
        : ""
    );
  };

  const handleConfirmSuspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendTarget) return;
    if (suspendReason.trim().length < 5) {
      showToast("Alasan penangguhan minimal 5 karakter.", "error");
      return;
    }
    if (suspendDurationMode === "CUSTOM" && !suspendCustomDate) {
      showToast("Pilih tanggal berakhir penangguhan.", "error");
      return;
    }

    setIsSubmittingSuspend(true);
    try {
      const payload =
        suspendDurationMode === "CUSTOM"
          ? {
              suspended_until: new Date(`${suspendCustomDate}T23:59:59`).toISOString(),
              reason: suspendReason.trim(),
            }
          : {
              duration_days: Number(suspendDurationMode),
              reason: suspendReason.trim(),
            };

      await providerApi.suspendWorker(suspendTarget.id, payload);
      showToast(`Akun teknisi ${suspendTarget.name} berhasil ditangguhkan.`);
      setSuspendTarget(null);
      setSelectedWorker(null);
      await loadDirectoryData();
    } catch (err: any) {
      showToast(err?.message || "Gagal menangguhkan akun teknisi.", "error");
    } finally {
      setIsSubmittingSuspend(false);
    }
  };

  const handleReactivateWorker = async (worker: UnifiedTechnicianRow) => {
    try {
      await providerApi.reactivateWorker(worker.id, {
        reason: "Akses teknisi dipulihkan oleh pemilik bengkel.",
      });
      showToast(`Akses teknisi ${worker.name} berhasil dipulihkan.`);
      setSelectedWorker(null);
      await loadDirectoryData();
    } catch (err: any) {
      showToast(err?.message || "Gagal memulihkan akses teknisi.", "error");
    }
  };

  const handleDeactivateWorker = async (worker: UnifiedTechnicianRow) => {
    if (!confirm(`Nonaktifkan permanen teknisi ${worker.name}?`)) return;
    try {
      await providerApi.deactivateWorker(worker.id);
      showToast(`Teknisi ${worker.name} telah dinonaktifkan.`);
      setSelectedWorker(null);
      await loadDirectoryData();
    } catch (err: any) {
      showToast(err?.message || "Gagal menonaktifkan teknisi.", "error");
    }
  };

  const handleCreateWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    setStep1Error(null);
    if (!workerName.trim() || !workerPhone.trim() || !workerEmail.trim()) {
      setStep1Error("Harap lengkapi nama lengkap, nomor telepon, dan alamat email teknisi.");
      return;
    }
    setIsSubmittingWorker(true);
    try {
      const res = await providerApi.createWorker({
        fullName: workerName.trim(),
        email: workerEmail.trim(),
        phone: workerPhone.trim(),
        employeeId: workerEmployeeId.trim() || undefined,
        position: "Teknisi Lapangan",
        skills: ["Teknisi Lapangan"],
        specialization: ["Teknisi Lapangan"],
      });

      addWorker({
        providerId: currentProviderId,
        providerName,
        name: workerName.trim(),
        phone: workerPhone.trim(),
        email: workerEmail.trim(),
        rating: 5.0,
        completedJobs: 0,
        skills: ["Teknisi Lapangan"],
        isOnline: true,
        currentLocation: { lat: -6.2, lng: 106.8, address: "Bengkel Pusat" },
        vehicleNumber: "Operasional",
      });

      const resData = (res as any)?.data || res;
      const rawToken =
        resData?.invite_token ||
        resData?.invitation_token ||
        resData?.invitationToken ||
        "";
      const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
      setInvitationModalData({
        workerName: workerName.trim(),
        workerEmail: workerEmail.trim(),
        invitationUrl: rawToken ? `${origin}/auth/invitation?token=${rawToken}` : `${origin}/auth/invitation`,
        invitationPath: `/auth/invitation?token=${rawToken}`,
      });

      setShowAddModal(false);
      setWorkerName("");
      setWorkerPhone("");
      setWorkerEmail("");
      setWorkerEmployeeId("");
      showToast(`Undangan akun teknisi ${workerName.trim()} berhasil dikirim.`);
      await loadDirectoryData();
    } catch (err: any) {
      setStep1Error(err?.message || "Gagal mengundang teknisi baru.");
    } finally {
      setIsSubmittingWorker(false);
    }
  };

  const handleSaveCompetencies = async () => {
    if (!managingWorker) return;
    if (editServiceIds.length === 0) {
      setEditCapError("Pilih minimal satu layanan kompetensi.");
      return;
    }
    try {
      await providerApi.updateWorker(managingWorker.id, { masterServiceIds: editServiceIds });
      setWorkerCapabilities(managingWorker.id, currentProviderId, editServiceIds);
      showToast(`Kompetensi teknisi ${managingWorker.name} diperbarui.`);
      setManagingWorker(null);
      await loadDirectoryData();
    } catch (err: any) {
      setEditCapError(err?.message || "Gagal menyimpan kompetensi teknisi.");
    }
  };

  const directoryColumns: DataTableColumn<UnifiedTechnicianRow>[] = [
    {
      key: "name",
      header: "Nama & Kode Teknisi",
      render: (w) => (
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-[#0F4C81]/10 text-[#0F4C81] font-black text-xs flex items-center justify-center shrink-0">
            {w.name.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="font-bold text-slate-900 truncate">{w.name}</p>
            <p className="font-mono text-[11px] text-slate-500">{w.employeeCode}</p>
          </div>
        </div>
      ),
    },
    {
      key: "contact",
      header: "Kontak",
      render: (w) => (
        <div className="space-y-0.5">
          <p className="font-medium text-slate-800">{w.phone}</p>
          <p className="text-[11px] text-slate-400 truncate max-w-[160px]">{w.email}</p>
        </div>
      ),
    },
    {
      key: "competency",
      header: "Kompetensi Layanan",
      render: (w) => (
        <div className="flex items-center gap-1.5 flex-wrap max-w-[190px]">
          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
            {w.capabilities.length > 0 ? `${w.capabilities.length} Layanan` : w.skills[0]}
          </span>
        </div>
      ),
    },
    {
      key: "rating",
      header: "Rating Pelanggan",
      render: (w) => {
        const isLow = w.reviewCount > 0 && w.customerRating < 3.0;
        return (
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5">
              <Star size={14} weight="fill" className="text-amber-400" />
              <span className="font-black text-slate-900">
                {w.reviewCount > 0 ? w.customerRating.toFixed(1) : "0.0"}
              </span>
              <span className="text-[11px] text-slate-400">({w.reviewCount} ulasan)</span>
            </div>
            {isLow && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
                <Warning size={11} weight="fill" />
                <span>Di Bawah Standar</span>
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status Akun",
      render: (w) => {
        if (w.isSuspended) {
          return (
            <div className="space-y-0.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 text-[11px] font-bold">
                <Prohibit size={12} weight="fill" />
                <span>Ditangguhkan</span>
              </span>
              {w.suspendedUntil && (
                <p className="text-[10px] text-rose-600 font-medium">
                  Hingga {formatDateTimeId(w.suspendedUntil)}
                </p>
              )}
            </div>
          );
        }
        if (w.status === "DEACTIVATED") {
          return (
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-bold">
              Nonaktif
            </span>
          );
        }
        if (w.status === "INVITED" || w.status === "PENDING_ACTIVATION") {
          return (
            <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
              Menunggu Aktivasi
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
            <CheckCircle size={12} weight="fill" />
            <span>Aktif</span>
          </span>
        );
      },
    },
    {
      key: "actions",
      header: "Aksi",
      align: "right",
      render: (w) => (
        <div className="inline-flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          {w.isSuspended ? (
            <button
              type="button"
              onClick={() => handleReactivateWorker(w)}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowCounterClockwise size={13} weight="bold" />
              <span>Pulihkan</span>
            </button>
          ) : w.status === "ACTIVE" ? (
            <button
              type="button"
              onClick={() => handleOpenSuspend(w)}
              className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Prohibit size={13} weight="bold" />
              <span>Tangguhkan</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setSelectedWorker(w)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Eye size={13} weight="bold" />
            <span>Detail</span>
          </button>
        </div>
      ),
    },
  ];

  const filteredRecap = useMemo(() => {
    const list = technicianRecap?.technicians ?? [];
    const q = recapSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        (t.employee_id && t.employee_id.toLowerCase().includes(q))
    );
  }, [technicianRecap, recapSearch]);

  const recapColumns: DataTableColumn<TechnicianRecapItem>[] = [
    {
      key: "name",
      header: "Nama Teknisi",
      render: (t) => (
        <div>
          <p className="font-bold text-slate-900">{t.name}</p>
          <p className="font-mono text-[11px] text-slate-400">{t.employee_id || "-"}</p>
        </div>
      ),
    },
    {
      key: "completed",
      header: "Pengerjaan Selesai",
      align: "center",
      render: (t) => (
        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-bold text-[11px]">
          {t.completed_count}
        </span>
      ),
    },
    {
      key: "diagOnly",
      header: "Hanya Diagnosis",
      align: "center",
      render: (t) => (
        <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 font-bold text-[11px]">
          {t.diagnosis_only_count}
        </span>
      ),
    },
    {
      key: "totalActivities",
      header: "Total Aktivitas",
      align: "center",
      render: (t) => <span className="font-bold text-slate-900">{t.total_activities}</span>,
    },
    {
      key: "workValue",
      header: "Nilai Pekerjaan",
      align: "right",
      render: (t) => (
        <span className="font-bold text-[#0F4C81]">{formatCurrencyIdr(t.total_work_value)}</span>
      ),
    },
    {
      key: "detail",
      header: "Aksi",
      align: "right",
      render: (t) => (
        <button
          type="button"
          onClick={() => setSelectedRecapTechnician(t)}
          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <Eye size={13} weight="bold" />
          <span>Rincian</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-20 font-body text-slate-900">
      {/* Header & Main Action */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#0F4C81] text-white flex items-center justify-center shrink-0">
            <UsersThree size={22} weight="duotone" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold font-heading text-slate-900">
              Manajemen Teknisi
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau daftar teknisi bengkel, penilaian pelanggan, penangguhan akun sementara, dan rekap pekerjaan bulanan.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadDirectoryData}
            className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowsClockwise size={15} className={isLoadingWorkers ? "animate-spin" : ""} />
            <span>Segarkan</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="h-9 px-4 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus size={15} weight="bold" />
            <span>Undang Teknisi</span>
          </button>
        </div>
      </div>

      {/* 4 Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Total Teknisi</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{counts.total}</p>
        </div>
        <div className="bg-white rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
          <span className="text-[11px] font-bold text-emerald-700 uppercase">Teknisi Aktif</span>
          <p className="text-2xl font-black text-emerald-900 mt-1">{counts.active}</p>
        </div>
        <div className="bg-white rounded-2xl border border-amber-200 bg-amber-50/40 p-4">
          <span className="text-[11px] font-bold text-amber-800 uppercase">Rating &lt; 3,0</span>
          <p className="text-2xl font-black text-amber-900 mt-1">{counts.lowRated}</p>
        </div>
        <div className="bg-white rounded-2xl border border-rose-200 bg-rose-50/40 p-4">
          <span className="text-[11px] font-bold text-rose-700 uppercase">Sedang Ditangguhkan</span>
          <p className="text-2xl font-black text-rose-900 mt-1">{counts.suspended}</p>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab("DIRECTORY")}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer ${
            activeTab === "DIRECTORY"
              ? "border-[#0F4C81] text-[#0F4C81]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Daftar Teknisi ({counts.total})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("RECAP")}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer ${
            activeTab === "RECAP"
              ? "border-[#0F4C81] text-[#0F4C81]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Rekap Pekerjaan Bulanan
        </button>
      </div>

      {activeTab === "DIRECTORY" ? (
        <DataTable
          columns={directoryColumns}
          data={filteredRows}
          rowKey={(r) => r.id}
          isLoading={isLoadingWorkers && rows.length === 0}
          error={workersError}
          onRetry={loadDirectoryData}
          onRowClick={(r) => setSelectedWorker(r)}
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
                  placeholder="Cari nama, kode, atau nomor teknisi..."
                  className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <option value="ALL">Semua Status ({counts.total})</option>
                <option value="ACTIVE">Aktif ({counts.active})</option>
                <option value="SUSPENDED">Ditangguhkan ({counts.suspended})</option>
                <option value="DEACTIVATED">Nonaktif ({counts.deactivated})</option>
              </select>
            </div>
          }
          emptyTitle="Belum ada teknisi terdaftar"
          emptyDescription="Tambahkan dan undang teknisi bengkel Anda agar dapat ditugaskan ke pesanan pelanggan."
        />
      ) : (
        <DataTable
          columns={recapColumns}
          data={filteredRecap}
          rowKey={(t) => t.worker_id}
          isLoading={isRecapLoading}
          error={recapError}
          onRetry={() => fetchTechnicianRecap(selectedMonth, selectedYear, recapSearch)}
          onRowClick={(t) => setSelectedRecapTechnician(t)}
          toolbarLeft={
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative w-56">
                <MagnifyingGlass
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={recapSearch}
                  onChange={(e) => setRecapSearch(e.target.value)}
                  placeholder="Cari nama teknisi..."
                  className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 bg-white text-xs"
                />
              </div>
              <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 h-9">
                <CalendarBlank size={14} className="text-slate-400" />
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
                >
                  {MONTH_OPTIONS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 cursor-pointer"
              >
                {YEAR_OPTIONS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          }
          emptyTitle="Belum ada catatan pekerjaan di periode ini"
          emptyDescription="Aktivitas teknisi yang telah selesai atau mencapai diagnosis akan muncul pada rekap bulanan."
        />
      )}

      {/* Centered Pop-up Modal: Technician Detail & Controls */}
      <Modal
        isOpen={Boolean(selectedWorker)}
        onClose={() => setSelectedWorker(null)}
        size="lg"
        title={selectedWorker?.name || "Detail Teknisi"}
        description={selectedWorker ? `Kode Teknisi: ${selectedWorker.employeeCode}` : ""}
        footer={
          selectedWorker && (
            <div className="w-full flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSelectedWorker(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Tutup
              </button>
              <div className="flex flex-wrap items-center gap-2">
                {selectedWorker.isSuspended ? (
                  <button
                    type="button"
                    onClick={() => handleReactivateWorker(selectedWorker)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Pulihkan Akses Login
                  </button>
                ) : selectedWorker.status !== "DEACTIVATED" ? (
                  <button
                    type="button"
                    onClick={() => handleOpenSuspend(selectedWorker)}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Tangguhkan Akun
                  </button>
                ) : null}

                {selectedWorker.status !== "DEACTIVATED" && (
                  <button
                    type="button"
                    onClick={() => handleDeactivateWorker(selectedWorker)}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    Nonaktifkan Permanen
                  </button>
                )}
              </div>
            </div>
          )
        }
      >
        {selectedWorker && (
          <div className="space-y-4 text-xs">
            {selectedWorker.isSuspended && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-1.5 text-rose-900">
                <p className="font-bold flex items-center gap-1.5">
                  <Prohibit size={16} weight="fill" />
                  <span>Akun Teknisi Sedang Ditangguhkan</span>
                </p>
                <p>Berakhir pada: {formatDateTimeId(selectedWorker.suspendedUntil)}</p>
                <p>Alasan: {selectedWorker.suspensionReason || "-"}</p>
              </div>
            )}

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Rating Pelanggan</span>
                <span className="font-bold text-slate-900 inline-flex items-center gap-1">
                  <Star size={14} weight="fill" className="text-amber-400" />
                  {selectedWorker.reviewCount > 0
                    ? `${selectedWorker.customerRating.toFixed(1)} (${selectedWorker.reviewCount} ulasan)`
                    : "Belum ada ulasan"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Nomor Telepon</span>
                <span className="font-bold text-slate-900">{selectedWorker.phone}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Email Akun</span>
                <span className="font-bold text-slate-900">{selectedWorker.email}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Terakhir Masuk</span>
                <span className="font-semibold text-slate-700">
                  {formatDateTimeId(selectedWorker.lastLoginAt)}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Certificate size={15} weight="duotone" className="text-[#0F4C81]" />
                  <span>Kompetensi Layanan</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setManagingWorker(selectedWorker);
                    setEditServiceIds(selectedWorker.capabilities);
                    setEditCapError(null);
                  }}
                  className="text-[#0F4C81] font-bold hover:underline cursor-pointer"
                >
                  Atur Kompetensi
                </button>
              </div>
              {selectedWorker.capabilities.length === 0 ? (
                <p className="text-slate-500">Mengikuti keahlian umum teknisi bengkel.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {selectedWorker.capabilities.map((id) => {
                    const svc = masterServicesList.find((s) => s.id === id);
                    return (
                      <span
                        key={id}
                        className="px-2.5 py-1 rounded-lg bg-sky-50 text-[#0F4C81] border border-sky-200 font-semibold text-[11px]"
                      >
                        {svc?.name || id}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Centered Pop-up Modal: Monthly Recap Details */}
      <Modal
        isOpen={Boolean(selectedRecapTechnician)}
        onClose={() => setSelectedRecapTechnician(null)}
        size="xl"
        title={selectedRecapTechnician ? `Rincian Kerja ${selectedRecapTechnician.name}` : "Rincian"}
        description={`${MONTH_OPTIONS.find((m) => m.value === selectedMonth)?.label || ""} ${selectedYear}`}
        footer={
          <div className="w-full flex justify-end">
            <button
              type="button"
              onClick={() => setSelectedRecapTechnician(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        }
      >
        {selectedRecapTechnician && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="text-[11px] text-emerald-700 block">Selesai Tuntas</span>
                <span className="text-lg font-black text-emerald-900">
                  {selectedRecapTechnician.completed_count}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <span className="text-[11px] text-amber-700 block">Hanya Diagnosis</span>
                <span className="text-lg font-black text-amber-900">
                  {selectedRecapTechnician.diagnosis_only_count}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-sky-50 border border-sky-200">
                <span className="text-[11px] text-[#0F4C81] block">Nilai Layanan</span>
                <span className="text-sm font-black text-slate-900">
                  {formatCurrencyIdr(selectedRecapTechnician.total_work_value)}
                </span>
              </div>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
              {(selectedRecapTechnician.orders || []).length === 0 ? (
                <p className="p-6 text-center text-slate-500">Belum ada riwayat pesanan pada periode ini.</p>
              ) : (
                selectedRecapTechnician.orders.map((ord) => (
                  <div key={ord.order_id} className="p-3.5 bg-white flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900">
                        #{ord.order_no} • {ord.service_title}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {ord.activity_label} • {ord.completion_date}
                      </p>
                    </div>
                    <span className="font-bold text-slate-900 shrink-0">
                      {formatCurrencyIdr(ord.order_value)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Timed Manual Suspension Modal */}
      <Modal
        isOpen={Boolean(suspendTarget)}
        onClose={() => setSuspendTarget(null)}
        title={`Tangguhkan Akun Teknisi${suspendTarget ? `: ${suspendTarget.name}` : ""}`}
        size="md"
      >
        {suspendTarget && (
          <form onSubmit={handleConfirmSuspend} className="space-y-4 text-xs">
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900">
              Selama masa penangguhan aktif, teknisi tidak dapat masuk ke akun maupun menerima penugasan servis baru.
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Durasi Penangguhan</label>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {(
                  [
                    { id: "3", label: "3 Hari" },
                    { id: "7", label: "7 Hari" },
                    { id: "14", label: "14 Hari" },
                    { id: "30", label: "30 Hari" },
                    { id: "CUSTOM", label: "Tanggal" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSuspendDurationMode(opt.id)}
                    className={`py-2 px-2 rounded-xl border font-bold transition cursor-pointer ${
                      suspendDurationMode === opt.id
                        ? "bg-rose-600 text-white border-rose-600"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {suspendDurationMode === "CUSTOM" && (
              <div className="space-y-1.5">
                <label className="font-bold text-slate-800 block">
                  Berakhir Pada Tanggal <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  min={new Date().toISOString().split("T")[0]}
                  value={suspendCustomDate}
                  onChange={(e) => setSuspendCustomDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-semibold"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">
                Alasan Penangguhan <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                placeholder="Contoh: Rating pelanggan di bawah batas standar bengkel, perlu pembinaan ulang."
                className="w-full p-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <Button variant="outline" size="sm" onClick={() => setSuspendTarget(null)}>
                Batal
              </Button>
              <button
                type="submit"
                disabled={isSubmittingSuspend}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold cursor-pointer"
              >
                {isSubmittingSuspend ? "Memproses..." : "Konfirmasi Penangguhan"}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Competency Modal */}
      <Modal
        isOpen={Boolean(managingWorker)}
        onClose={() => setManagingWorker(null)}
        title={`Atur Kompetensi${managingWorker ? `: ${managingWorker.name}` : ""}`}
        size="md"
      >
        <div className="space-y-4 text-xs">
          {editCapError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
              {editCapError}
            </div>
          )}
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-2xl">
            {masterServicesList.map((svc) => {
              const checked = editServiceIds.includes(svc.id);
              return (
                <label
                  key={svc.id}
                  className="flex items-center justify-between gap-3 p-3 bg-white hover:bg-slate-50 cursor-pointer"
                >
                  <div>
                    <p className="font-bold text-slate-900">{svc.name}</p>
                    <p className="text-[11px] text-slate-400">
                      {svc.categoryName} • {svc.subcategoryName}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setEditServiceIds((prev) => [...prev, svc.id]);
                      } else {
                        setEditServiceIds((prev) => prev.filter((id) => id !== svc.id));
                      }
                    }}
                    className="w-4 h-4 accent-[#0F4C81]"
                  />
                </label>
              );
            })}
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="outline" size="sm" onClick={() => setManagingWorker(null)}>
              Batal
            </Button>
            <Button variant="primary" size="sm" onClick={handleSaveCompetencies}>
              Simpan Kompetensi
            </Button>
          </div>
        </div>
      </Modal>

      {/* Invite Worker Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Undang Teknisi Baru"
        size="md"
      >
        <form onSubmit={handleCreateWorker} className="space-y-4 text-xs">
          {step1Error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-2">
              <X size={14} weight="bold" />
              <span>{step1Error}</span>
            </div>
          )}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">
              Nama Lengkap Teknisi <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={workerName}
              onChange={(e) => setWorkerName(e.target.value)}
              required
              placeholder="Contoh: Budi Santoso"
              className="w-full h-10 px-3 rounded-xl border border-slate-200"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">
                Nomor Telepon <span className="text-rose-500">*</span>
              </label>
              <input
                type="tel"
                value={workerPhone}
                onChange={(e) => setWorkerPhone(e.target.value)}
                required
                placeholder="0812-xxxx-xxxx"
                className="w-full h-10 px-3 rounded-xl border border-slate-200"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">
                Email Teknisi <span className="text-rose-500">*</span>
              </label>
              <input
                type="email"
                value={workerEmail}
                onChange={(e) => setWorkerEmail(e.target.value)}
                required
                placeholder="teknisi@servio.id"
                className="w-full h-10 px-3 rounded-xl border border-slate-200"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">Kode Karyawan (Opsional)</label>
            <input
              type="text"
              value={workerEmployeeId}
              onChange={(e) => setWorkerEmployeeId(e.target.value)}
              placeholder="Otomatis jika dikosongkan"
              className="w-full h-10 px-3 rounded-xl border border-slate-200"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="outline" size="sm" onClick={() => setShowAddModal(false)}>
              Batal
            </Button>
            <button
              type="submit"
              disabled={isSubmittingWorker}
              className="px-4 py-2 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white font-bold cursor-pointer disabled:opacity-50"
            >
              {isSubmittingWorker ? "Mengirim..." : "Kirim Undangan"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Invitation Link Modal */}
      <Modal
        isOpen={Boolean(invitationModalData)}
        onClose={() => setInvitationModalData(null)}
        title="Tautan Undangan Teknisi Siap"
        size="md"
      >
        {invitationModalData && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900">
              Undangan aktivasi untuk <strong>{invitationModalData.workerName}</strong> (
              {invitationModalData.workerEmail}) telah dibuat.
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 font-mono text-[11px] break-all">
              <span>{invitationModalData.invitationUrl}</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(invitationModalData.invitationUrl);
                  setInvitationModalData((p) => (p ? { ...p, copied: true } : null));
                }}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-bold shrink-0 inline-flex items-center gap-1 cursor-pointer"
              >
                {invitationModalData.copied ? (
                  <Check size={13} className="text-emerald-600" />
                ) : (
                  <Copy size={13} />
                )}
                <span>{invitationModalData.copied ? "Disalin" : "Salin"}</span>
              </button>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-amber-800 bg-amber-50 p-3 rounded-xl border border-amber-200">
              <ShieldCheck size={16} weight="fill" className="shrink-0" />
              <span>Teknisi menetapkan kata sandi mandiri melalui tautan aktivasi tersebut.</span>
            </div>
          </div>
        )}
      </Modal>

      {toast && (
        <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />
      )}
    </div>
  );
}
