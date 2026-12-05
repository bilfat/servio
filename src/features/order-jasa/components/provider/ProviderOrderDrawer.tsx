"use client";

import React from "react";
import Link from "next/link";
import {
  MapPin,
  User,
  Wrench,
  CalendarBlank,
  ShieldCheck,
  WarningCircle,
  CheckCircle,
  XCircle,
  UserPlus,
  Receipt,
  ArrowSquareOut,
} from "@phosphor-icons/react";
import { Modal } from "@/components/ui/Modal";
import { ServiceOrder } from "@/features/order-jasa/types";
import { AfterSalesCase } from "@/types/afterSales";
import { OrderWarrantyEntitlement } from "@/lib/afterSalesApi";
import {
  formatCurrencyIdr,
  getServiceOrderWarrantyState,
  isOrderAwaitingProviderDecision,
} from "@/features/order-jasa/utils/providerMetrics";

export interface ProviderOrderModalProps {
  order: ServiceOrder | null;
  onClose: () => void;
  warrantyEntitlements?: OrderWarrantyEntitlement[];
  linkedCases?: AfterSalesCase[];
  onAcceptOrder: (order: ServiceOrder) => void;
  onRejectOrder: (order: ServiceOrder) => void;
  onAssignOrder: (order: ServiceOrder) => void;
}

function resolveProviderCaseTargetTab(cs: AfterSalesCase): "klaim" | "refund" {
  const sol = cs.approvedSolution || cs.chosenSolution || cs.customerRequestedSolution;
  return sol === "REFUND" ? "refund" : "klaim";
}

export function ProviderOrderModal({
  order,
  onClose,
  warrantyEntitlements = [],
  linkedCases = [],
  onAcceptOrder,
  onRejectOrder,
  onAssignOrder,
}: ProviderOrderModalProps) {
  const warranty = order ? getServiceOrderWarrantyState(order) : null;
  const canAcceptOrReject = isOrderAwaitingProviderDecision(order);
  const canAssign = Boolean(
    order &&
      !canAcceptOrReject &&
      order.status !== "COMPLETED" &&
      order.status !== "CANCELLED"
  );

  const orderTotal = order
    ? order.paymentSummary?.executionPayment?.amount ||
      order.diagnosis?.costBreakdown?.grandTotal ||
      order.paymentSummary?.diagnosisPayment?.amount ||
      order.serviceSnapshot?.basePrice ||
      order.serviceSnapshot?.diagnosisFee ||
      0
    : 0;

  const defaultWarrantyTab =
    linkedCases.length > 0 ? resolveProviderCaseTargetTab(linkedCases[0]) : "warranties";

  return (
    <Modal
      isOpen={Boolean(order)}
      onClose={onClose}
      size="3xl"
      title={order ? `Detail Pesanan #${order.orderNumber}` : "Rincian Pesanan Jasa"}
      description={order?.serviceSnapshot?.title || "Rincian Lengkap Pesanan Jasa Bengkel"}
      footer={
        order && (
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition cursor-pointer"
            >
              Tutup
            </button>

            <div className="flex items-center gap-2 flex-wrap">
              {(order.status === "COMPLETED" || warrantyEntitlements.length > 0 || linkedCases.length > 0) && (
                <Link
                  href={`/provider/warranty?tab=${defaultWarrantyTab}&search=${encodeURIComponent(order.orderNumber)}`}
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-emerald-800 inline-flex items-center gap-1.5 transition"
                >
                  <ShieldCheck size={15} weight="bold" />
                  <span>Buka di Garansi Bengkel</span>
                  <ArrowSquareOut size={13} weight="bold" />
                </Link>
              )}

              {canAcceptOrReject && (
                <>
                  <button
                    type="button"
                    onClick={() => onRejectOrder(order)}
                    className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-700 inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <XCircle size={15} weight="bold" />
                    <span>Tolak</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAcceptOrder(order)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <CheckCircle size={15} weight="bold" />
                    <span>Terima &amp; Tugaskan</span>
                  </button>
                </>
              )}

              {canAssign && (
                <button
                  type="button"
                  onClick={() => onAssignOrder(order)}
                  className="px-4 py-2 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-xs font-bold text-white inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  <UserPlus size={15} weight="bold" />
                  <span>{order.assignment?.workerName ? "Ubah Teknisi" : "Tugaskan Teknisi"}</span>
                </button>
              )}
            </div>
          </div>
        )
      }
    >
      {order && (
        <div className="space-y-4 text-xs">
          {/* Status Garansi & Pengajuan Purnajual */}
          {(order.status === "COMPLETED" ||
            warrantyEntitlements.length > 0 ||
            linkedCases.length > 0 ||
            warranty?.isActive) && (
            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/80 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck size={16} weight="duotone" className="text-emerald-600" />
                  <span>Status Garansi &amp; Pengajuan Purnajual</span>
                </span>
                <Link
                  href={`/provider/warranty?tab=${defaultWarrantyTab}&search=${encodeURIComponent(order.orderNumber)}`}
                  onClick={onClose}
                  className="text-[11px] font-bold text-[#0F4C81] hover:underline shrink-0"
                >
                  Kelola Garansi
                </Link>
              </div>

              {linkedCases.length > 0 && (
                <div className="space-y-1.5">
                  {linkedCases.map((cs) => {
                    const targetTab = resolveProviderCaseTargetTab(cs);
                    const typeLabel =
                      targetTab === "refund" ? "Pengajuan Pengembalian Dana" : "Klaim Perbaikan Ulang";
                    return (
                      <div
                        key={cs.id}
                        className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex items-start gap-2">
                          <WarningCircle size={16} weight="bold" className="text-amber-700 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="font-bold text-amber-950 text-[11px]">
                              #{cs.caseNumber} · {typeLabel}
                            </p>
                            <p className="text-[10px] text-amber-800 truncate">
                              Status kasus: {cs.mainStatus}
                            </p>
                          </div>
                        </div>
                        <Link
                          href={`/provider/warranty?tab=${targetTab}&search=${encodeURIComponent(order.orderNumber)}`}
                          onClick={onClose}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold shrink-0 transition"
                        >
                          Proses Klaim
                        </Link>
                      </div>
                    );
                  })}
                </div>
              )}

              {warrantyEntitlements.length > 0 ? (
                <div className="space-y-1.5">
                  {warrantyEntitlements.map((ent) => {
                    const isAct = ent.is_active ?? ent.status === "ACTIVE";
                    return (
                      <div
                        key={ent.id}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                          isAct
                            ? "bg-emerald-50/75 border-emerald-200 text-emerald-950"
                            : "bg-white border-slate-200 text-slate-700"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[11px] truncate">
                            {ent.snapshot_name || "Garansi Layanan Bengkel"}
                          </p>
                          <p className="text-[10px] opacity-80 truncate">
                            {ent.item_title || order.serviceSnapshot?.title}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                            isAct
                              ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          }`}
                        >
                          {isAct ? `Aktif (Sisa ${ent.remaining_days ?? 0} Hari)` : "Garansi Berakhir"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : warranty?.hasWarranty ? (
                <div
                  className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                    warranty.isActive
                      ? "bg-emerald-50/75 border-emerald-200 text-emerald-950"
                      : "bg-white border-slate-200 text-slate-700"
                  }`}
                >
                  <div>
                    <p className="font-bold text-[11px]">
                      {warranty.isActive
                        ? `Garansi Servis Aktif (${warranty.warrantyDays} Hari)`
                        : `Garansi Servis Berakhir (${warranty.warrantyDays} Hari)`}
                    </p>
                    {warranty.expiresAt && (
                      <p className="text-[10px] opacity-80">
                        Berlaku hingga{" "}
                        {new Date(warranty.expiresAt).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    )}
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                      warranty.isActive
                        ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                        : "bg-slate-100 text-slate-600 border-slate-200"
                    }`}
                  >
                    {warranty.isActive ? `Sisa ${warranty.remainingDays} Hari` : "Berakhir"}
                  </span>
                </div>
              ) : linkedCases.length === 0 ? (
                <p className="text-[11px] text-slate-500">
                  Pesanan selesai ini tidak memiliki masa garansi tambahan maupun pengajuan klaim aktif.
                </p>
              ) : null}
            </div>
          )}

          {/* 2-Column Content Layout inside Centered Pop-up */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <User size={16} weight="duotone" className="text-[#0F4C81]" />
                  <span>Data Pelanggan &amp; Lokasi Kunjungan</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-700">
                  <div>
                    <p className="text-[11px] text-slate-500">Nama Pelanggan</p>
                    <p className="font-bold text-slate-900">{order.customerName}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Nomor Telepon</p>
                    <p className="font-semibold text-slate-800">{order.customerPhone || "-"}</p>
                  </div>
                </div>
                <div className="pt-1 flex items-start gap-2 text-slate-600">
                  <MapPin size={15} className="shrink-0 mt-0.5 text-slate-400" />
                  <span>
                    {order.addressSnapshot?.fullAddress || "-"},{" "}
                    {order.addressSnapshot?.district ? `${order.addressSnapshot.district}, ` : ""}
                    {order.addressSnapshot?.city}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2.5">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <CalendarBlank size={16} weight="duotone" className="text-[#0F4C81]" />
                  <span>Jadwal &amp; Teknisi Pelaksana</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[11px] text-slate-500">Jadwal Kedatangan</p>
                    <p className="font-bold text-slate-900">
                      {order.schedule?.date || "-"} ({order.schedule?.timeSlot || "-"})
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Teknisi Bertugas</p>
                    <p className="font-bold text-slate-900">
                      {order.assignment?.workerName || "Belum Ditugaskan"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <Wrench size={16} weight="duotone" className="text-[#0F4C81]" />
                  <span>Keluhan &amp; Catatan Diagnosis</span>
                </div>
                <p className="text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
                  {order.complaint?.description || "Tidak ada catatan keluhan tambahan."}
                </p>
                {order.diagnosis && (
                  <div className="pt-2 space-y-1">
                    <p className="text-[11px] font-bold text-slate-500 uppercase">Temuan Diagnosis Teknisi</p>
                    <p className="text-slate-800 font-medium">{order.diagnosis.findings}</p>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <Receipt size={16} weight="duotone" className="text-[#0F4C81]" />
                  <span>Ringkasan Biaya Servis</span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-slate-600">Biaya Diagnosis</span>
                  <span className="font-semibold text-slate-900">
                    {formatCurrencyIdr(order.serviceSnapshot?.diagnosisFee ?? 0)}
                  </span>
                </div>
                {order.diagnosis?.costBreakdown && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">Jasa Pengerjaan</span>
                      <span className="font-semibold text-slate-900">
                        {formatCurrencyIdr(order.diagnosis.costBreakdown.workTotal)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">Suku Cadang</span>
                      <span className="font-semibold text-slate-900">
                        {formatCurrencyIdr(order.diagnosis.costBreakdown.sparepartTotal)}
                      </span>
                    </div>
                  </>
                )}
                <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-sm font-bold text-slate-900">
                  <span>Total Nilai Servis</span>
                  <span className="text-[#0F4C81]">{formatCurrencyIdr(orderTotal)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

export const ProviderOrderDrawer = ProviderOrderModal;
