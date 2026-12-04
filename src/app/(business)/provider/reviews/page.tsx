"use client";

import React, { useState, useEffect, useCallback, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Star,
  ChatCircleText,
  Wrench,
  ShieldCheck,
  MagnifyingGlass,
  ArrowsClockwise,
  PaperPlaneRight,
  Eye,
  UserCheck,
  Storefront,
  CheckCircle,
} from "@phosphor-icons/react";
import {
  afterSalesApi,
  ReviewEntry,
  BusinessReviewSummary,
} from "@/lib/afterSalesApi";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { Drawer } from "@/components/ui/Drawer";
import { Toast } from "@/components/feedback/Toast";

type ReviewFilterTab = "ALL" | "SERVICE" | "PROVIDER" | "WORKER" | "UNREPLIED";

function formatDateId(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getTargetBadge(entry: ReviewEntry): { label: string; className: string } {
  switch (entry.target_type) {
    case "SERVICE":
      return { label: "Layanan Jasa", className: "bg-sky-50 text-[#0F4C81] border-sky-200" };
    case "PROVIDER":
      return { label: "Reputasi Bengkel", className: "bg-amber-50 text-amber-800 border-amber-200" };
    case "WORKER":
      return { label: "Kinerja Teknisi", className: "bg-teal-50 text-teal-800 border-teal-200" };
    default:
      return { label: entry.target_type, className: "bg-slate-100 text-slate-700 border-slate-200" };
  }
}

function ProviderReviewsContent() {
  const searchParams = useSearchParams();
  const deepLinkReviewId = searchParams.get("reviewId");

  const [reviews, setReviews] = useState<ReviewEntry[]>([]);
  const [summary, setSummary] = useState<BusinessReviewSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalItems, setTotalItems] = useState(0);
  const [lastPage, setLastPage] = useState(1);

  const [activeFilter, setActiveFilter] = useState<ReviewFilterTab>("ALL");
  const [starFilter, setStarFilter] = useState<number | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const [selectedReview, setSelectedReview] = useState<ReviewEntry | null>(null);
  const [replyText, setReplyText] = useState("");
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const targetTypeParam =
        activeFilter === "SERVICE" || activeFilter === "PROVIDER" || activeFilter === "WORKER"
          ? activeFilter
          : undefined;
      const unrepliedParam = activeFilter === "UNREPLIED";

      const res = await afterSalesApi.business.getReviews({
        page,
        per_page: pageSize,
        target_type: targetTypeParam,
        unreplied_only: unrepliedParam,
      });

      const list = Array.isArray(res.data) ? res.data : [];
      setReviews(list);
      if (res.meta?.summary) {
        setSummary(res.meta.summary);
      }
      if (res.meta?.pagination) {
        setTotalItems(res.meta.pagination.total ?? list.length);
        setLastPage(res.meta.pagination.last_page ?? 1);
      } else {
        setTotalItems(list.length);
        setLastPage(1);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Gagal memuat data ulasan pelanggan.");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, activeFilter]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  useEffect(() => {
    if (deepLinkReviewId && reviews.length > 0) {
      const target = reviews.find((r) => String(r.id) === String(deepLinkReviewId));
      if (target) {
        setSelectedReview(target);
        setReplyText(target.reply?.reply_text || target.reply?.text || "");
      }
    }
  }, [deepLinkReviewId, reviews]);

  const filteredReviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reviews.filter((r) => {
      if (starFilter !== "ALL" && Math.round(r.rating) !== starFilter) return false;
      if (!q) return true;
      return (
        (r.customer_display_name || "").toLowerCase().includes(q) ||
        (r.review_text || r.text || "").toLowerCase().includes(q) ||
        (r.worker_name || r.target_name || "").toLowerCase().includes(q) ||
        (r.source_order_id || "").toLowerCase().includes(q)
      );
    });
  }, [reviews, starFilter, searchQuery]);

  const handleOpenDrawer = (rev: ReviewEntry) => {
    setSelectedReview(rev);
    setReplyText(rev.reply?.reply_text || rev.reply?.text || "");
  };

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReview || !replyText.trim()) return;
    setIsSubmittingReply(true);
    try {
      await afterSalesApi.business.replyReview(selectedReview.id, {
        text: replyText.trim(),
      });
      setToast({ msg: "Balasan resmi bengkel berhasil diterbitkan.", type: "success" });
      setSelectedReview(null);
      setReplyText("");
      await loadReviews();
    } catch (err: any) {
      setToast({ msg: err?.message || "Gagal menyimpan balasan ulasan.", type: "error" });
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const columns: DataTableColumn<ReviewEntry>[] = [
    {
      key: "customer",
      header: "Pelanggan & Tanggal",
      render: (r) => (
        <div>
          <p className="font-bold text-slate-900">{r.customer_display_name || "Pelanggan"}</p>
          <p className="text-[11px] text-slate-400">{formatDateId(r.submitted_at)}</p>
        </div>
      ),
    },
    {
      key: "target",
      header: "Kategori Penilaian",
      render: (r) => {
        const badge = getTargetBadge(r);
        return (
          <div className="space-y-1">
            <span className={`inline-block px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${badge.className}`}>
              {badge.label}
            </span>
            {r.target_type === "WORKER" && (r.worker_name || r.target_name) && (
              <p className="text-[11px] font-bold text-slate-800">{r.worker_name || r.target_name}</p>
            )}
          </div>
        );
      },
    },
    {
      key: "rating",
      header: "Bintang",
      render: (r) => (
        <div className="inline-flex items-center gap-1 font-bold text-slate-900">
          <Star size={14} weight="fill" className="text-amber-400" />
          <span>{r.rating}.0</span>
        </div>
      ),
    },
    {
      key: "comment",
      header: "Isi Ulasan",
      render: (r) => (
        <p className="text-slate-700 line-clamp-2 max-w-xs">
          {r.review_text || r.text || "Pelanggan tidak menuliskan ulasan teks."}
        </p>
      ),
    },
    {
      key: "reply",
      header: "Status Balasan",
      render: (r) =>
        r.reply ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
            <CheckCircle size={12} weight="fill" />
            <span>Sudah Dibalas</span>
          </span>
        ) : (
          <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
            Belum Dibalas
          </span>
        ),
    },
    {
      key: "action",
      header: "Aksi",
      align: "right",
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleOpenDrawer(r);
          }}
          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <Eye size={13} weight="bold" />
          <span>{r.reply ? "Lihat" : "Balas"}</span>
        </button>
      ),
    },
  ];

  const filterTabs: Array<{ id: ReviewFilterTab; label: string }> = [
    { id: "ALL", label: "Semua Ulasan" },
    { id: "SERVICE", label: "Layanan Jasa" },
    { id: "PROVIDER", label: "Pelayanan Bengkel" },
    { id: "WORKER", label: "Kinerja Teknisi" },
    { id: "UNREPLIED", label: `Belum Dibalas (${summary?.unreplied_count ?? 0})` },
  ];

  return (
    <div className="space-y-6 pb-20 font-body text-slate-900">
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#0F4C81] text-white flex items-center justify-center shrink-0">
            <ChatCircleText size={22} weight="duotone" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold font-heading text-slate-900">
              Ulasan Pelanggan
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau penilaian pelanggan untuk setiap layanan, pelayanan bengkel, serta kinerja masing-masing teknisi.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadReviews}
          disabled={loading}
          className="h-9 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <ArrowsClockwise size={15} className={loading ? "animate-spin" : ""} />
          <span>Segarkan</span>
        </button>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase">Rating Layanan</span>
            <p className="text-2xl font-black text-slate-900 mt-1">
              {Number(summary?.service_average_rating || 0).toFixed(1)} ★
            </p>
            <span className="text-[11px] text-slate-400">{summary?.service_total_ratings ?? 0} penilaian</span>
          </div>
          <Wrench size={24} weight="duotone" className="text-[#0F4C81]" />
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase">Rating Bengkel</span>
            <p className="text-2xl font-black text-slate-900 mt-1">
              {Number(summary?.provider_average_rating || 0).toFixed(1)} ★
            </p>
            <span className="text-[11px] text-slate-400">{summary?.provider_total_ratings ?? 0} penilaian</span>
          </div>
          <Storefront size={24} weight="duotone" className="text-amber-500" />
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase">Rating Teknisi</span>
            <p className="text-2xl font-black text-slate-900 mt-1">
              {Number(summary?.worker_average_rating || 0).toFixed(1)} ★
            </p>
            <span className="text-[11px] text-slate-400">{summary?.worker_total_ratings ?? 0} penilaian</span>
          </div>
          <UserCheck size={24} weight="duotone" className="text-teal-600" />
        </div>

        <div className="bg-white rounded-2xl border border-amber-200 bg-amber-50/40 p-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-amber-800 uppercase">Belum Dibalas</span>
            <p className="text-2xl font-black text-amber-900 mt-1">{summary?.unreplied_count ?? 0}</p>
            <span className="text-[11px] text-amber-700">Total {summary?.total_reviews ?? totalItems} ulasan</span>
          </div>
          <ShieldCheck size={24} weight="duotone" className="text-amber-600" />
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {filterTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setActiveFilter(t.id);
              setPage(1);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition whitespace-nowrap cursor-pointer ${
              activeFilter === t.id
                ? "bg-[#0F4C81] text-white border-[#0F4C81]"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <DataTable
        columns={columns}
        data={filteredReviews}
        rowKey={(r) => r.id}
        isLoading={loading && reviews.length === 0}
        error={errorMessage}
        onRetry={loadReviews}
        onRowClick={handleOpenDrawer}
        serverPagination={{
          page,
          pageSize,
          total: totalItems,
          lastPage,
          onPageChange: (p) => setPage(p),
          onPageSizeChange: (sz) => {
            setPageSize(sz);
            setPage(1);
          },
        }}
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
                placeholder="Cari pelanggan, teknisi, atau komentar..."
                className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 bg-white text-xs"
              />
            </div>

            <select
              value={starFilter}
              onChange={(e) =>
                setStarFilter(e.target.value === "ALL" ? "ALL" : Number(e.target.value))
              }
              className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <option value="ALL">Semua Bintang</option>
              {[5, 4, 3, 2, 1].map((s) => (
                <option key={s} value={s}>
                  {s} Bintang
                </option>
              ))}
            </select>
          </div>
        }
        emptyTitle="Belum ada ulasan pelanggan"
        emptyDescription="Penilaian bintang dan ulasan dari pesanan yang selesai akan ditampilkan di tabel ini."
      />

      {/* Right Slide-Over Drawer for Reading & Replying */}
      <Drawer
        isOpen={Boolean(selectedReview)}
        onClose={() => setSelectedReview(null)}
        position="right"
        size="md"
        title="Rincian & Tanggapan Ulasan"
        description={
          selectedReview
            ? `${selectedReview.customer_display_name || "Pelanggan"} • ${formatDateId(selectedReview.submitted_at)}`
            : ""
        }
      >
        {selectedReview && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${getTargetBadge(selectedReview).className}`}>
                  {getTargetBadge(selectedReview).label}
                </span>
                <div className="inline-flex items-center gap-1 font-bold text-slate-900">
                  <Star size={14} weight="fill" className="text-amber-400" />
                  <span>{selectedReview.rating}.0 / 5.0</span>
                </div>
              </div>
              {(selectedReview.worker_name || selectedReview.target_name) && (
                <p className="font-bold text-slate-900">
                  Teknisi: {selectedReview.worker_name || selectedReview.target_name}
                </p>
              )}
              <p className="text-slate-700 leading-relaxed pt-1">
                {selectedReview.review_text || selectedReview.text || "Pelanggan hanya memberikan penilaian bintang."}
              </p>
            </div>

            <form onSubmit={handleSubmitReply} className="space-y-3">
              <label className="font-bold text-slate-800 block">
                {selectedReview.reply ? "Perbarui Tanggapan Resmi Bengkel" : "Kirim Tanggapan Resmi Bengkel"}
              </label>
              <textarea
                rows={4}
                required
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Tulis ucapan terima kasih atau penjelasan tindak lanjut secara profesional..."
                className="w-full p-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
              />
              <button
                type="submit"
                disabled={isSubmittingReply || !replyText.trim()}
                className="w-full h-10 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <PaperPlaneRight size={15} weight="bold" />
                <span>{isSubmittingReply ? "Menyimpan..." : "Terbitkan Balasan"}</span>
              </button>
            </form>
          </div>
        )}
      </Drawer>

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}

export default function ProviderReviewsPage() {
  return (
    <Suspense fallback={null}>
      <ProviderReviewsContent />
    </Suspense>
  );
}
