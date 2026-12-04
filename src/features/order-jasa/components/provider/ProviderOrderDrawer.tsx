"use client";

import React from "react";
import Link from "next/link";
import {
  MapPin,
  User,
  Wrench,
  CalendarBlank,
  ShieldCheck,
  ArrowSquareOut,
  CheckCircle,
  XCircle,
  UserPlus,
  Receipt,
} from "@phosphor-icons/react";
import { Drawer } from "@/components/ui/Drawer";
import { ServiceOrder } from "@/features/order-jasa/types";
import {
  formatCurrencyIdr,
  getServiceOrderWarrantyState,
} from "@/features/order-jasa/utils/providerMetrics";

interface ProviderOrderDrawerProps {
  order: ServiceOrder | null;
  onClose: () => void;
  onAcceptOrder: (order: ServiceOrder) => void;
  onRejectOrder: (order: ServiceOrder) => void;
  onAssignOrder: (order: ServiceOrder) => void;
}

export function ProviderOrderDrawer({
  order,
  onClose,
  onAcceptOrder,
  onRejectOrder,
  onAssignOrder,
}: ProviderOrderDrawerProps) {
  if (!order) return null;

  const warranty = getServiceOrderWarrantyState(order);
  const canAcceptOrReject = order.providerDecisionStatus === "PENDING" && order.status !== "CANCELLED";
  const canAssign =
    order.status !== "COMPLETED" &&
    order.status !== "CANCELLED" &&
    order.providerDecisionStatus !== "PENDING";

  const orderTotal =
    order.paymentSummary?.executionPayment?.amount ||
    order.diagnosis?.costBreakdown?.grandTotal ||
    order.paymentSummary?.diagnosisPayment?.amount ||
    order.serviceSnapshot?.basePrice ||
    order.serviceSnapshot?.diagnosisFee ||
    0;

  return (
    <Drawer
      isOpen={Boolean(order)}
      onClose={onClose}
      position="right"
      size="lg"
      title={`Pesanan #${order.orderNumber}`}
      description={order.serviceSnapshot?.title || "Rincian Pesanan Jasa"}
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <Link
            href={`/provider/orders/${order.id}`}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 transition"
          >
            <ArrowSquareOut size={15} weight="bold" />
            <span>Buka Halaman Penuh</span>
          </Link>

          <div className="flex items-center gap-2 flex-wrap">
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
      }
    >
      <div className="space-y-5 text-xs">
        {warranty.isActive && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-emerald-900">
              <ShieldCheck size={20} weight="fill" className="text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold">Perlindungan Garansi Masih Aktif</p>
                <p className="text-[11px] text-emerald-700">
                  Sisa masa garansi {warranty.remainingDays} hari dari durasi {warranty.warrantyDays} hari.
                </p>
              </div>
            </div>
            {warranty.expiresAt && (
              <span className="px-2.5 py-1 rounded-full bg-white text-emerald-800 border border-emerald-200 text-[11px] font-bold shrink-0">
                Hingga{" "}
                {new Date(warranty.expiresAt).toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </span>
            )}
          </div>
        )}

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
    </Drawer>
  );
}
