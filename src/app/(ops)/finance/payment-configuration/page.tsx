"use client";

import React, { useState, useEffect, Suspense, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  CreditCard,
  Vault,
  ShieldCheck,
  CheckCircle,
  Eye,
  EyeSlash,
  Plus,
  FloppyDisk,
  Trash,
  ArrowsClockwise,
  Copy,
  Check,
  Info,
} from "@phosphor-icons/react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { paymentConfigApi } from "@/lib/servioApi";
import { financeServiceApi } from "@/lib/financeServiceApi";
import { notifyFinanceConfigChanged } from "@/hooks/useFinanceSyncRefresh";

type PaymentConfigTab = "methods" | "accounts";

interface OptionBChannelItem {
  code: string;
  name: string;
  category: string;
  gateway_channel: string;
  fee_type: "FIXED" | "PERCENTAGE";
  fee_fixed_idr: number;
  fee_percentage: number;
  is_enabled: boolean;
  status: string;
}

interface GatewayStatusSummary {
  driver: string;
  environment: string;
  qris_acquirer: string;
  has_server_key: boolean;
  server_key_masked?: string | null;
  has_client_key: boolean;
  white_label_mode: boolean;
  payment_expiry_hours?: number;
  webhook_path?: string;
}

interface CollectionAccountItem {
  id: string;
  purpose: string;
  institution: string;
  accountNumber: string;
  accountName: string;
  status: "VERIFIED" | "PENDING";
  currency: string;
}

interface RawConfigRecord {
  code?: string;
  type?: string;
  name?: string;
  category?: string;
  gateway_channel?: string;
  fee_type?: string;
  fee_fixed_idr?: number | string;
  fee_percentage?: number | string;
  is_enabled?: boolean;
  status?: string;
  sort_order?: number;
  configuration?: {
    accounts?: CollectionAccountItem[];
  };
}

function normalizeTabParam(rawTab: string | null): PaymentConfigTab {
  return rawTab === "accounts" ? "accounts" : "methods";
}

function PaymentConfigurationContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const activeTab = normalizeTabParam(searchParams.get("tab"));
  const [showFullAccount, setShowFullAccount] = useState<Record<string, boolean>>({});
  const [webhookCopied, setWebhookCopied] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Tab 1: Active Midtrans Core API Channels & Option B Customer Fees
  const [optionBChannels, setOptionBChannels] = useState<OptionBChannelItem[]>([]);
  const [gatewayStatus, setGatewayStatus] = useState<GatewayStatusSummary | null>(null);
  const [savingChannelCode, setSavingChannelCode] = useState<string | null>(null);
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [connectionProbeMsg, setConnectionProbeMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Tab 2: Internal Corporate Settlement & Reference Accounts
  const [accountsList, setAccountsList] = useState<CollectionAccountItem[]>([
    {
      id: "acc-escrow-bca",
      purpose: "Rekening Utama Penampung Uang (Jasa & Pesanan)",
      institution: "Bank Central Asia (BCA)",
      accountNumber: "883019283742",
      accountName: "PT SERVIO TEKNOLOGI INDONESIA - PENAMPUNG",
      status: "VERIFIED",
      currency: "IDR",
    },
    {
      id: "acc-fee-mandiri",
      purpose: "Rekening Penampung Application & Platform Fee",
      institution: "Bank Mandiri",
      accountNumber: "137009823401",
      accountName: "PT SERVIO TEKNOLOGI INDONESIA - REVENUE",
      status: "VERIFIED",
      currency: "IDR",
    },
  ]);
  const [newAccountModal, setNewAccountModal] = useState(false);
  const [newAccountForm, setNewAccountForm] = useState({
    purpose: "",
    institution: "Bank Central Asia (BCA)",
    accountNumber: "",
    accountName: "",
    currency: "IDR",
  });

  const loadConfigurationData = useCallback(async () => {
    try {
      const res = await paymentConfigApi.getConfigurations();
      const typedRes = res as unknown as {
        data?: Record<string, RawConfigRecord>;
        meta?: { gateway_status?: GatewayStatusSummary };
      };
      const cfgData = typedRes?.data;
      const metaGateway = typedRes?.meta?.gateway_status;
      if (metaGateway) {
        setGatewayStatus(metaGateway);
      }
      if (cfgData) {
        const channelEntries = Object.values(cfgData)
          .filter((item): item is RawConfigRecord => Boolean(item && item.type === "PAYMENT_CHANNEL"))
          .sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99))
          .map((item) => ({
            code: String(item.code || ""),
            name: String(item.name || ""),
            category: item.category || "VA",
            gateway_channel: item.gateway_channel || "",
            fee_type: (item.fee_type === "PERCENTAGE" ? "PERCENTAGE" : "FIXED") as "FIXED" | "PERCENTAGE",
            fee_fixed_idr: Number(item.fee_fixed_idr ?? 0),
            fee_percentage: Number(item.fee_percentage ?? 0),
            is_enabled: Boolean(item.is_enabled ?? item.status === "ACTIVE"),
            status: item.status || "ACTIVE",
          }));
        setOptionBChannels(channelEntries);

        if (cfgData.COLLECTION_ACCOUNTS?.configuration?.accounts) {
          setAccountsList(cfgData.COLLECTION_ACCOUNTS.configuration.accounts);
        }
      }
    } catch (err) {
      console.warn("Payment configuration load warning:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConfigurationData();
  }, [loadConfigurationData]);

  const toggleMask = (id: string) => {
    setShowFullAccount((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleTabChange = (tab: PaymentConfigTab) => {
    router.push(`/finance/payment-configuration?tab=${tab}`);
  };

  const showNotification = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleCopyWebhook = async () => {
    const path = gatewayStatus?.webhook_path || "/api/v1/finance/webhooks/midtrans";
    try {
      await navigator.clipboard.writeText(path);
      setWebhookCopied(true);
      setTimeout(() => setWebhookCopied(false), 2000);
    } catch {
      showNotification(`Endpoint Webhook: ${path}`);
    }
  };

  const handleSaveOptionBChannel = async (ch: OptionBChannelItem) => {
    setSavingChannelCode(ch.code);
    try {
      await paymentConfigApi.saveConfiguration(ch.code, {
        type: "PAYMENT_CHANNEL",
        name: ch.name,
        status: ch.is_enabled ? "ACTIVE" : "INACTIVE",
        configuration: {
          feeType: ch.fee_type,
          feeFixedIdr: Math.max(0, Math.round(ch.fee_fixed_idr)),
          feePercentage: Math.max(0, Number(ch.fee_percentage)),
          isEnabled: ch.is_enabled,
        },
        isDummy: false,
      });
      showNotification(`Kanal ${ch.name} berhasil diperbarui.`);
      notifyFinanceConfigChanged();
      await loadConfigurationData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal menyimpan kanal pembayaran.");
    } finally {
      setSavingChannelCode(null);
    }
  };

  const handleTestGatewayConnection = async () => {
    setIsTestingConnection(true);
    setConnectionProbeMsg(null);
    try {
      const res = await financeServiceApi.ops.testGatewayConnection();
      setConnectionProbeMsg({
        ok: Boolean(res.data?.connected),
        text: res.data?.message || "Pemeriksaan koneksi selesai.",
      });
    } catch (err) {
      setConnectionProbeMsg({
        ok: false,
        text: err instanceof Error ? err.message : "Gagal menguji koneksi layanan pembayaran.",
      });
    } finally {
      setIsTestingConnection(false);
    }
  };

  const handleSaveAccounts = async (newList: CollectionAccountItem[]) => {
    setIsSaving(true);
    try {
      await paymentConfigApi.saveConfiguration("COLLECTION_ACCOUNTS", {
        type: "ACCOUNTS",
        name: "Rekening Settlement Perusahaan",
        configuration: { accounts: newList },
        status: "ACTIVE",
        isDummy: false,
      });
      setAccountsList(newList);
      showNotification("Catatan rekening settlement berhasil disimpan.");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal menyimpan rekening settlement.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddAccount = async () => {
    if (!newAccountForm.purpose.trim() || !newAccountForm.accountNumber.trim() || !newAccountForm.accountName.trim()) {
      alert("Seluruh field rekening wajib diisi.");
      return;
    }
    const newAcc: CollectionAccountItem = {
      id: `acc-${Date.now()}`,
      purpose: newAccountForm.purpose.trim(),
      institution: newAccountForm.institution,
      accountNumber: newAccountForm.accountNumber.trim(),
      accountName: newAccountForm.accountName.trim().toUpperCase(),
      status: "VERIFIED",
      currency: newAccountForm.currency,
    };
    const updated = [...accountsList, newAcc];
    await handleSaveAccounts(updated);
    setNewAccountModal(false);
    setNewAccountForm({
      purpose: "",
      institution: "Bank Central Asia (BCA)",
      accountNumber: "",
      accountName: "",
      currency: "IDR",
    });
  };

  const handleDeleteAccount = async (id: string) => {
    if (!confirm("Hapus catatan rekening ini dari daftar?")) return;
    const updated = accountsList.filter((a) => a.id !== id);
    await handleSaveAccounts(updated);
  };

  const expiryHours = gatewayStatus?.payment_expiry_hours ?? 6;
  const webhookPath = gatewayStatus?.webhook_path || "/api/v1/finance/webhooks/midtrans";
  const activeChannelCount = optionBChannels.filter((c) => c.is_enabled).length;

  return (
    <div className="space-y-6 font-body pb-20">
      <PageHeader
        title="Konfigurasi Pembayaran Platform"
        description="Kelola status kanal checkout, tarif biaya metode pelanggan (Opsi B), dan catatan rekening settlement perusahaan"
        breadcrumbs={[
          { label: "Finance & Ops", href: "/finance/dashboard" },
          { label: "Konfigurasi Pembayaran", href: "/finance/payment-configuration" },
        ]}
      />

      {/* Gateway Status Panel (Read-Only, Server-Managed) */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0F4C81] flex items-center justify-center shrink-0 border border-sky-200">
              <ShieldCheck size={20} weight="bold" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-900">
                  Mode Gerbang Pembayaran:{" "}
                  {gatewayStatus?.driver === "midtrans"
                    ? gatewayStatus.environment === "production"
                      ? "Core API Produksi Aktif"
                      : "Sandbox Core API Aktif"
                    : "Mode Simulasi Lokal"}
                </span>
                <Badge variant={gatewayStatus?.driver === "midtrans" ? "success" : "warning"} className="text-[10px]">
                  {(gatewayStatus?.environment || "SANDBOX").toUpperCase()} • WHITE-LABEL SERVIO
                </Badge>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {gatewayStatus?.has_server_key
                  ? `Kredensial server dikelola aman di environment backend (${gatewayStatus.server_key_masked})`
                  : "Kunci kredensial belum dikonfigurasi pada server layanan keuangan."}
              </p>
              {connectionProbeMsg && (
                <p className={`text-[11px] font-semibold mt-1 ${connectionProbeMsg.ok ? "text-emerald-700" : "text-rose-700"}`}>
                  {connectionProbeMsg.text}
                </p>
              )}
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            disabled={isTestingConnection}
            onClick={handleTestGatewayConnection}
            className="gap-1.5 shrink-0"
          >
            <ArrowsClockwise size={15} className={isTestingConnection ? "animate-spin" : ""} />
            {isTestingConnection ? "Menguji Koneksi..." : "Uji Koneksi Sandbox"}
          </Button>
        </div>

        {/* Read-only operational metadata */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-slate-100 text-xs">
          <div className="rounded-xl bg-slate-50/80 border border-slate-200/70 px-3.5 py-2.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">
              QRIS Acquirer
            </span>
            <span className="font-bold text-slate-900 uppercase mt-0.5 block">
              {gatewayStatus?.qris_acquirer || "gopay"}
            </span>
          </div>

          <div className="rounded-xl bg-slate-50/80 border border-slate-200/70 px-3.5 py-2.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">
              Masa Berlaku Tagihan
            </span>
            <span className="font-bold text-slate-900 mt-0.5 block">
              {expiryHours} Jam (Otoritas Server)
            </span>
          </div>

          <div className="rounded-xl bg-slate-50/80 border border-slate-200/70 px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">
                Endpoint Webhook Notifikasi
              </span>
              <code className="font-mono text-[11px] font-semibold text-[#0F4C81] truncate block mt-0.5">
                {webhookPath}
              </code>
            </div>
            <button
              type="button"
              onClick={handleCopyWebhook}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-[11px] font-semibold flex items-center gap-1 shrink-0 transition"
              title="Salin path endpoint webhook"
            >
              {webhookCopied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
              {webhookCopied ? "Tersalin" : "Salin"}
            </button>
          </div>
        </div>
      </div>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#0F4C81] text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-sky-300 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <CheckCircle size={22} weight="fill" className="text-emerald-400" />
          <span className="text-xs font-bold">{toastMessage}</span>
        </div>
      )}

      {/* 2 Clean Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200/80 pb-2 overflow-x-auto text-xs font-semibold">
        {[
          { key: "methods", label: "Kanal & Tarif Pembayaran", icon: CreditCard },
          { key: "accounts", label: "Rekening Settlement Perusahaan", icon: Vault },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => handleTabChange(tab.key as PaymentConfigTab)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all whitespace-nowrap ${
                isActive
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <Icon size={16} weight={isActive ? "bold" : "regular"} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: CORE API CHANNELS & OPTION B FEES */}
      {activeTab === "methods" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Kanal Pembayaran &amp; Biaya Metode Pelanggan (Opsi B)
              </h3>
              <p className="text-xs text-slate-500">
                Atur sakelar tampil di checkout Servio dan tarif biaya per transaksi untuk setiap bank Virtual Account dan QRIS. Biaya metode ditanggung pelanggan tanpa memotong hak merchant atau provider.
              </p>
            </div>
            <Badge variant="neutral" className="text-[10px] self-start shrink-0">
              {activeChannelCount} dari {optionBChannels.length} Kanal Aktif
            </Badge>
          </div>

          <div className="rounded-xl bg-sky-50/70 border border-sky-200/80 px-4 py-3 text-xs text-slate-700 flex items-start gap-2.5">
            <Info size={16} weight="bold" className="text-[#0F4C81] shrink-0 mt-0.5" />
            <span>
              Daftar kanal di bawah mengikuti integrasi Core API yang aktif. Anda tidak perlu menambah metode secara manual; cukup aktifkan atau nonaktifkan kanal sesuai status layanan bank/QRIS yang berjalan.
            </span>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="p-3.5">Kanal Pembayaran</th>
                    <th className="p-3.5">Tipe Tarif</th>
                    <th className="p-3.5">Nilai Tarif</th>
                    <th className="p-3.5">Simulasi Tagihan Rp 100.000</th>
                    <th className="p-3.5">Status Checkout</th>
                    <th className="p-3.5 text-right">Simpan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {isLoading && optionBChannels.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-slate-500">
                        Memuat konfigurasi kanal pembayaran...
                      </td>
                    </tr>
                  ) : optionBChannels.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-slate-500">
                        Belum ada kanal pembayaran yang dimuat dari server keuangan.
                      </td>
                    </tr>
                  ) : (
                    optionBChannels.map((ch, idx) => {
                      const simFee =
                        ch.fee_type === "PERCENTAGE"
                          ? Math.round(100000 * (ch.fee_percentage / 100))
                          : ch.fee_fixed_idr;
                      return (
                        <tr key={ch.code} className="hover:bg-slate-50/70">
                          <td className="p-3.5">
                            <div className="font-bold text-slate-900">{ch.name}</div>
                            <span className="text-[10px] font-mono text-slate-400">
                              {ch.code} • {ch.category}
                            </span>
                          </td>
                          <td className="p-3.5">
                            <select
                              value={ch.fee_type}
                              onChange={(e) => {
                                const next = [...optionBChannels];
                                next[idx] = { ...next[idx], fee_type: e.target.value as "FIXED" | "PERCENTAGE" };
                                setOptionBChannels(next);
                              }}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                            >
                              <option value="FIXED">Tetap (Rupiah)</option>
                              <option value="PERCENTAGE">Persentase (%)</option>
                            </select>
                          </td>
                          <td className="p-3.5">
                            {ch.fee_type === "FIXED" ? (
                              <input
                                type="number"
                                min={0}
                                value={ch.fee_fixed_idr}
                                onChange={(e) => {
                                  const next = [...optionBChannels];
                                  next[idx] = { ...next[idx], fee_fixed_idr: Number(e.target.value) || 0 };
                                  setOptionBChannels(next);
                                }}
                                className="w-28 px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono text-xs font-semibold tabular-nums"
                              />
                            ) : (
                              <input
                                type="number"
                                min={0}
                                max={25}
                                step={0.01}
                                value={ch.fee_percentage}
                                onChange={(e) => {
                                  const next = [...optionBChannels];
                                  next[idx] = { ...next[idx], fee_percentage: Number(e.target.value) || 0 };
                                  setOptionBChannels(next);
                                }}
                                className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono text-xs font-semibold tabular-nums"
                              />
                            )}
                          </td>
                          <td className="p-3.5 font-mono text-[11px] tabular-nums">
                            <span className="text-slate-600">+Rp {simFee.toLocaleString("id-ID")}</span>
                            <span className="block font-bold text-[#0F4C81]">
                              Rp {(100000 + simFee).toLocaleString("id-ID")}
                            </span>
                          </td>
                          <td className="p-3.5">
                            <button
                              type="button"
                              onClick={() => {
                                const next = [...optionBChannels];
                                next[idx] = { ...next[idx], is_enabled: !next[idx].is_enabled };
                                setOptionBChannels(next);
                              }}
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold border cursor-pointer transition ${
                                ch.is_enabled
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-slate-100 text-slate-600 border-slate-200"
                              }`}
                            >
                              {ch.is_enabled ? "AKTIF" : "NONAKTIF"}
                            </button>
                          </td>
                          <td className="p-3.5 text-right">
                            <Button
                              variant="primary"
                              size="sm"
                              disabled={savingChannelCode === ch.code}
                              onClick={() => handleSaveOptionBChannel(ch)}
                              className="gap-1 text-xs"
                            >
                              <FloppyDisk size={14} weight="bold" />
                              {savingChannelCode === ch.code ? "Menyimpan..." : "Simpan"}
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CORPORATE SETTLEMENT REFERENCE ACCOUNTS */}
      {activeTab === "accounts" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Rekening Settlement Perusahaan</h3>
              <p className="text-xs text-slate-500">
                Arsip referensi internal rekening tujuan pencairan dana settlement dan rekening pendapatan platform PT SERVIO.
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              className="gap-1.5 self-start sm:self-auto"
              onClick={() => setNewAccountModal(true)}
            >
              <Plus size={16} weight="bold" />
              Tambah Rekening Referensi
            </Button>
          </div>

          <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5">
            <Info size={16} weight="bold" className="text-amber-700 shrink-0 mt-0.5" />
            <span>
              Catatan pembukuan internal: penyaluran dana settlement aktual dari transaksi payment gateway tetap mengacu pada rekening bank perusahaan yang didaftarkan di Dashboard penyedia pembayaran.
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {accountsList.map((acc) => {
              const isRevealed = showFullAccount[acc.id];
              const masked =
                acc.accountNumber.length > 4
                  ? acc.accountNumber.slice(0, 4) + "-XXXX-XX" + acc.accountNumber.slice(-2)
                  : acc.accountNumber;

              return (
                <div key={acc.id} className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-3 relative group">
                  <div className="flex items-center justify-between">
                    <Badge variant="neutral" className="text-[10px] font-mono">
                      {acc.institution}
                    </Badge>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="success" className="text-[10px]">
                        {acc.status}
                      </Badge>
                      <button
                        onClick={() => handleDeleteAccount(acc.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                        title="Hapus Rekening"
                      >
                        <Trash size={15} />
                      </button>
                    </div>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">{acc.purpose}</h4>
                  <div className="text-xs text-slate-600 font-semibold">{acc.accountName}</div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/60 font-mono text-xs">
                    <span className="text-slate-800 tracking-wider font-bold">
                      {isRevealed ? acc.accountNumber : masked}
                    </span>
                    <button
                      onClick={() => toggleMask(acc.id)}
                      className="text-slate-400 hover:text-slate-700 p-1"
                      title={isRevealed ? "Sembunyikan nomor" : "Lihat nomor lengkap"}
                    >
                      {isRevealed ? <EyeSlash size={16} /> : <Eye size={16} />}
                    </button>
                  </div>

                  <div className="text-[11px] text-slate-400 flex items-center justify-between">
                    <span>Mata Uang: {acc.currency}</span>
                    <span className="text-emerald-600 font-semibold flex items-center gap-1">
                      <CheckCircle size={14} weight="fill" /> Terverifikasi
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MODAL: Tambah Rekening Settlement Perusahaan */}
      <Modal
        isOpen={newAccountModal}
        onClose={() => setNewAccountModal(false)}
        title="Tambah Rekening Settlement Perusahaan"
        size="md"
      >
        <div className="space-y-4">
          <div className="space-y-1.5 text-xs">
            <label className="font-bold text-slate-700">Tujuan Rekening (Purpose)</label>
            <input
              type="text"
              placeholder="Contoh: Rekening Settlement Operasional"
              value={newAccountForm.purpose}
              onChange={(e) => setNewAccountForm({ ...newAccountForm, purpose: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-[#0F4C81] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5 text-xs">
            <label className="font-bold text-slate-700">Institusi Bank</label>
            <select
              value={newAccountForm.institution}
              onChange={(e) => setNewAccountForm({ ...newAccountForm, institution: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:ring-2 focus:ring-[#0F4C81] focus:outline-none"
            >
              <option value="Bank Central Asia (BCA)">Bank Central Asia (BCA)</option>
              <option value="Bank Mandiri">Bank Mandiri</option>
              <option value="Bank Rakyat Indonesia (BRI)">Bank Rakyat Indonesia (BRI)</option>
              <option value="Bank Negara Indonesia (BNI)">Bank Negara Indonesia (BNI)</option>
              <option value="Bank Syariah Indonesia (BSI)">Bank Syariah Indonesia (BSI)</option>
              <option value="Bank CIMB Niaga">Bank CIMB Niaga</option>
            </select>
          </div>

          <div className="space-y-1.5 text-xs">
            <label className="font-bold text-slate-700">Nomor Rekening</label>
            <input
              type="text"
              placeholder="883019283742"
              value={newAccountForm.accountNumber}
              onChange={(e) => setNewAccountForm({ ...newAccountForm, accountNumber: e.target.value.replace(/[^0-9]/g, "") })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:ring-2 focus:ring-[#0F4C81] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5 text-xs">
            <label className="font-bold text-slate-700">Atas Nama Pemilik Rekening</label>
            <input
              type="text"
              placeholder="PT SERVIO TEKNOLOGI INDONESIA"
              value={newAccountForm.accountName}
              onChange={(e) => setNewAccountForm({ ...newAccountForm, accountName: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold uppercase focus:ring-2 focus:ring-[#0F4C81] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" size="sm" onClick={() => setNewAccountModal(false)}>
              Batal
            </Button>
            <Button variant="primary" size="sm" onClick={handleAddAccount} disabled={isSaving}>
              {isSaving ? "Menyimpan..." : "Simpan ke Database"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default function PaymentConfigurationPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-slate-500">Memuat konfigurasi pembayaran...</div>}>
      <PaymentConfigurationContent />
    </Suspense>
  );
}
