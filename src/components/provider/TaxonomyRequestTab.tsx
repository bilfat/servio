"use client";

import React, { useState, useEffect, useCallback } from "react";
import { PaperPlaneTilt, ArrowsClockwise, CheckCircle, XCircle, HourglassSimple } from "@phosphor-icons/react";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { taxonomyApi, ApiCategoryNode, ApiCategorySuggestion } from "@/lib/servioApi";
import { Toast } from "@/components/feedback/Toast";

export function TaxonomyRequestTab() {
  const [requestType, setRequestType] = useState<"SUBCATEGORY" | "CATEGORY">("SUBCATEGORY");
  const [selectedCatId, setSelectedCatId] = useState("");
  const [reqName, setReqName] = useState("");
  const [reqReason, setReqReason] = useState("");
  const [reqNotes, setReqNotes] = useState("");

  const [apiCategories, setApiCategories] = useState<ApiCategoryNode[]>([]);
  const [myRequests, setMyRequests] = useState<ApiCategorySuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [catsRes, reqsRes] = await Promise.allSettled([
        taxonomyApi.getCategories({ master_code: "JASA", status: "ACTIVE" }),
        taxonomyApi.getRequests({ master_code: "JASA" }),
      ]);
      if (catsRes.status === "fulfilled" && Array.isArray(catsRes.value?.data)) {
        setApiCategories(catsRes.value.data);
        setSelectedCatId((prev) => prev || catsRes.value.data[0]?.id || "");
      }
      if (reqsRes.status === "fulfilled" && Array.isArray(reqsRes.value?.data)) {
        setMyRequests(reqsRes.value.data);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqName.trim() || !reqReason.trim()) {
      setToast({ msg: "Harap lengkapi nama usulan dan alasan pengajuan.", type: "error" });
      return;
    }
    if (requestType === "SUBCATEGORY" && !selectedCatId) {
      setToast({ msg: "Pilih kategori induk untuk usulan subkategori baru.", type: "error" });
      return;
    }
    setIsSubmitting(true);
    try {
      await taxonomyApi.submitRequest({
        master_code: "JASA",
        request_type: requestType,
        suggested_name: reqName.trim(),
        proposed_parent_category_id: requestType === "SUBCATEGORY" ? selectedCatId : null,
        reason: reqReason.trim(),
        business_context: reqNotes.trim() || undefined,
      });
      setReqName("");
      setReqReason("");
      setReqNotes("");
      setToast({ msg: "Usulan kategori baru berhasil dikirim ke Admin Operasi.", type: "success" });
      await loadData();
    } catch (err: any) {
      setToast({ msg: err?.message || "Gagal mengirim usulan kategori.", type: "error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const columns: DataTableColumn<ApiCategorySuggestion>[] = [
    {
      key: "number",
      header: "No. Pengajuan",
      render: (r) => <span className="font-mono font-bold text-slate-900">{r.request_number || r.id}</span>,
    },
    {
      key: "type",
      header: "Jenis",
      render: (r) => (
        <span className="font-semibold text-slate-700">
          {r.request_type === "CATEGORY" ? "Kategori Induk" : "Subkategori"}
        </span>
      ),
    },
    {
      key: "name",
      header: "Nama Usulan",
      render: (r) => (
        <div>
          <p className="font-bold text-slate-900">{r.suggested_name}</p>
          <p className="text-[11px] text-slate-500 truncate max-w-xs">{r.reason}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => {
        if (r.status === "APPROVED") {
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
              <CheckCircle size={12} weight="fill" />
              <span>Disetujui</span>
            </span>
          );
        }
        if (r.status === "REJECTED") {
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold">
              <XCircle size={12} weight="fill" />
              <span>Ditolak</span>
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
            <HourglassSimple size={12} weight="fill" />
            <span>Menunggu Peninjauan</span>
          </span>
        );
      },
    },
    {
      key: "createdAt",
      header: "Tanggal Kirim",
      render: (r) =>
        r.created_at
          ? new Date(r.created_at).toLocaleDateString("id-ID", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          : "-",
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Ajukan Kategori atau Subkategori Jasa</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Gunakan formulir ini bila jenis layanan bengkel Anda belum tersedia pada daftar standar.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: "SUBCATEGORY", label: "Subkategori Baru" },
                { id: "CATEGORY", label: "Kategori Baru" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRequestType(opt.id)}
                className={`py-2 px-3 rounded-xl font-bold border transition cursor-pointer ${
                  requestType === opt.id
                    ? "bg-[#0F4C81] text-white border-[#0F4C81]"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {requestType === "SUBCATEGORY" && (
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Kategori Induk</label>
              <select
                value={selectedCatId}
                onChange={(e) => setSelectedCatId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white font-semibold text-slate-800"
              >
                {apiCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">
              Nama Usulan <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={reqName}
              onChange={(e) => setReqName(e.target.value)}
              placeholder="Contoh: Kalibrasi Radar Kendaraan Listrik"
              required
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">
              Alasan Pengajuan <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              value={reqReason}
              onChange={(e) => setReqReason(e.target.value)}
              placeholder="Jelaskan permintaan pasar atau kebutuhan layanan ini di bengkel Anda..."
              required
              className="w-full p-3 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">Catatan Tambahan (Opsional)</label>
            <input
              type="text"
              value={reqNotes}
              onChange={(e) => setReqNotes(e.target.value)}
              placeholder="Contoh: Estimasi tarif standar atau perlengkapan khusus"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-10 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
          >
            <PaperPlaneTilt size={15} weight="bold" />
            <span>{isSubmitting ? "Mengirim Pengajuan..." : "Kirim Usulan Kategori"}</span>
          </button>
        </form>
      </div>

      <div className="lg:col-span-7">
        <DataTable
          columns={columns}
          data={myRequests}
          rowKey={(r) => r.id}
          isLoading={isLoading}
          toolbarLeft={<span className="text-xs font-bold text-slate-800">Riwayat Usulan Bengkel</span>}
          toolbarRight={
            <button
              type="button"
              onClick={loadData}
              className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowsClockwise size={14} className={isLoading ? "animate-spin" : ""} />
              <span>Segarkan</span>
            </button>
          }
          emptyTitle="Belum ada usulan kategori"
          emptyDescription="Usulan kategori atau subkategori yang Anda kirimkan akan muncul di tabel ini."
        />
      </div>

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
