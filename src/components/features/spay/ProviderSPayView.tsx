"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Bank,
  ArrowsClockwise,
  ShieldCheck,
  CheckCircle,
  Plus,
  Clock,
  ArrowDownLeft,
  ArrowUpRight,
  Eye,
  EyeSlash,
  Lock,
  Receipt,
  Hourglass,
  Scales,
  CircleNotch,
} from "@phosphor-icons/react";
import { formatRupiah, formatDateTimeIndo } from "@/features/order-barang/helpers";
import { useActiveRole } from "@/context/RoleContext";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { Modal } from "@/components/ui/Modal";
import { Toast } from "@/components/feedback/Toast";
import {
  financeServiceApi,
  MerchantSPayAccount,
  HeldFundEntity,
  SPayMovementEntity,
  BankDestinationEntity,
  WithdrawalQuoteResponse,
  WithdrawalRequestEntity,
} from "@/lib/financeServiceApi";

type FinanceTab = "HELD_FUNDS" | "MOVEMENTS" | "BANKS" | "WITHDRAWALS";

export function ProviderSPayView() {
  const { user } = useActiveRole();
  const currentOrgId =
    user?.activeOrganization?.id ||
    user?.organizationId ||
    "0740d857-b665-4191-aaf5-d7dd3611dc1d";
  const orgDisplayName =
    user?.activeOrganization?.name ||
    user?.organizationName ||
    user?.name ||
    "Bengkel Mitra Servio";

  const [account, setAccount] = useState<MerchantSPayAccount | null>(null);
  const [heldFunds, setHeldFunds] = useState<HeldFundEntity[]>([]);
  const [movements, setMovements] = useState<SPayMovementEntity[]>([]);
  const [bankDestinations, setBankDestinations] = useState<BankDestinationEntity[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequestEntity[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isBalanceVisible, setIsBalanceVisible] = useState(true);
  const [activeTab, setActiveTab] = useState<FinanceTab>("HELD_FUNDS");

  // Add Bank Modal
  const [isAddBankModalOpen, setIsAddBankModalOpen] = useState(false);
  const [bankName, setBankName] = useState("BCA");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolderName, setAccountHolderName] = useState(orgDisplayName);
  const [isSubmittingBank, setIsSubmittingBank] = useState(false);

  // Withdraw Modal
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState<string>("20000");
  const [selectedBankId, setSelectedBankId] = useState<string>("");
  const [quote, setQuote] = useState<WithdrawalQuoteResponse | null>(null);
  const [isLoadingQuote, setIsLoadingQuote] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [isSubmittingWithdrawal, setIsSubmittingWithdrawal] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<"success" | "warning">("success");

  useEffect(() => {
    setAccountHolderName(orgDisplayName);
  }, [orgDisplayName]);

  const loadData = useCallback(
    async (isManual = false) => {
      if (isManual) setIsRefreshing(true);
      try {
        const [accRes, heldRes, movRes, bankRes, withRes] = await Promise.allSettled([
          financeServiceApi.merchant.getSpay(currentOrgId),
          financeServiceApi.merchant.getHeldFunds(currentOrgId),
          financeServiceApi.merchant.getSpayMovements(currentOrgId),
          financeServiceApi.banking.getBankDestinations("MERCHANT_ORGANIZATION", currentOrgId),
          financeServiceApi.banking.getWithdrawals({ per_page: 50 }),
        ]);

        if (accRes.status === "fulfilled" && accRes.value.data) {
          setAccount(accRes.value.data as MerchantSPayAccount);
        }
        if (heldRes.status === "fulfilled" && heldRes.value.data) {
          const d = heldRes.value.data as any;
          setHeldFunds(Array.isArray(d?.data) ? d.data : Array.isArray(d) ? d : []);
        }
        if (movRes.status === "fulfilled" && movRes.value.data) {
          const d = movRes.value.data as any;
          setMovements(Array.isArray(d?.data) ? d.data : Array.isArray(d) ? d : []);
        }
        if (bankRes.status === "fulfilled" && bankRes.value.data) {
          const banks = Array.isArray(bankRes.value.data) ? bankRes.value.data : [];
          setBankDestinations(banks);
          if (banks.length > 0) {
            const verified = banks.find((b) => b.verification_status === "VERIFIED");
            setSelectedBankId(verified?.id || banks[0].id);
          } else {
            setSelectedBankId("");
          }
        }
        if (withRes.status === "fulfilled" && withRes.value.data) {
          const d = withRes.value.data as any;
          const list = Array.isArray(d?.data) ? d.data : Array.isArray(d) ? d : [];
          const filtered = list.filter(
            (w: any) =>
              w.spay_account?.owner_external_id === currentOrgId ||
              w.bank_destination?.owner_external_id === currentOrgId
          );
          setWithdrawals(filtered.length > 0 ? filtered : list);
        }
      } catch (e) {
        console.warn("Gagal memuat data Dompet Bengkel:", e);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [currentOrgId]
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!isWithdrawModalOpen || !selectedBankId) return;
    const num = parseInt(withdrawAmount, 10);
    if (isNaN(num) || num < 20000) {
      setQuote(null);
      setQuoteError("Nominal pencairan minimal Rp 20.000.");
      return;
    }
    const available = account?.available_idr || 0;
    if (num > available) {
      setQuote(null);
      setQuoteError("Nominal melebihi saldo tersedia.");
      return;
    }

    let active = true;
    setIsLoadingQuote(true);
    setQuoteError(null);

    financeServiceApi.banking
      .quoteWithdrawal({
        amount_idr: num,
        bank_destination_id: selectedBankId,
        owner_type: "MERCHANT_ORGANIZATION",
        owner_id: currentOrgId,
      })
      .then((res) => {
        if (!active) return;
        if (res.data) {
          setQuote(res.data);
          setQuoteError(null);
        } else {
          setQuote(null);
          setQuoteError(res.message || "Gagal memuat estimasi biaya transfer.");
        }
      })
      .catch((err) => {
        if (!active) return;
        setQuote(null);
        setQuoteError(err instanceof Error ? err.message : "Gagal menghubungi layanan keuangan.");
      })
      .finally(() => {
        if (active) setIsLoadingQuote(false);
      });

    return () => {
      active = false;
    };
  }, [isWithdrawModalOpen, withdrawAmount, selectedBankId, account?.available_idr, currentOrgId]);

  const handleAddBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountNumber.trim() || !accountHolderName.trim()) return;
    try {
      setIsSubmittingBank(true);
      const res = await financeServiceApi.banking.addBankDestination({
        bank_name: bankName,
        account_number: accountNumber.trim(),
        account_holder_name: accountHolderName.trim(),
        owner_type: "MERCHANT_ORGANIZATION",
        owner_id: currentOrgId,
      });
      if (res.data) {
        setToastType("success");
        setToastMessage("Rekening bank berhasil ditambahkan dan menunggu verifikasi.");
        setIsAddBankModalOpen(false);
        setAccountNumber("");
        await loadData(true);
      } else {
        setToastType("warning");
        setToastMessage(res.message || "Gagal menambahkan rekening bank.");
      }
    } catch (err: unknown) {
      setToastType("warning");
      setToastMessage(err instanceof Error ? err.message : "Terjadi kesalahan saat menyimpan rekening.");
    } finally {
      setIsSubmittingBank(false);
    }
  };

  const handleSubmitWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quote || !selectedBankId || isSubmittingWithdrawal) return;
    try {
      setIsSubmittingWithdrawal(true);
      const res = await financeServiceApi.banking.requestWithdrawal({
        quote_id: quote.quote_id,
        bank_destination_id: selectedBankId,
        step_up_reference: "DEMO_STEP_UP_VERIFIED",
        bank_details_confirmed: true,
      });
      if (res && res.data) {
        setToastType("success");
        setToastMessage("Permintaan pencairan saldo berhasil diajukan ke antrean transfer.");
        setIsWithdrawModalOpen(false);
        setWithdrawAmount("20000");
        setQuote(null);
        await loadData(true);
      } else {
        setToastType("warning");
        setToastMessage(res?.message || "Gagal mengajukan pencairan dana.");
      }
    } catch (err: unknown) {
      setToastType("warning");
      setToastMessage(err instanceof Error ? err.message : "Gagal memproses pengajuan pencairan.");
    } finally {
      setIsSubmittingWithdrawal(false);
    }
  };

  const availableBalance = account?.available_idr || 0;
  const heldBalance = account?.pending_held_idr || 0;
  const lockedBalance = account?.withdrawal_locked_idr || 0;
  const canWithdraw = availableBalance >= 20000;

  const heldColumns: DataTableColumn<HeldFundEntity>[] = [
    {
      key: "order",
      header: "Referensi Pesanan",
      render: (hf) => {
        const orderId = hf.merchant_order_id || hf.allocation?.merchant_order_id || hf.id || "";
        return <span className="font-mono font-bold text-slate-900">#{orderId.slice(0, 18)}</span>;
      },
    },
    {
      key: "purpose",
      header: "Jenis Tagihan",
      render: (hf) => {
        const orderId = hf.merchant_order_id || "";
        const purpose =
          (hf.allocation as any)?.fee_snapshot?.purpose ||
          (orderId.includes("diagnosis") ? "Biaya Diagnosis" : "Jasa Pengerjaan");
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
            {purpose}
          </span>
        );
      },
    },
    {
      key: "completedAt",
      header: "Waktu Selesai",
      render: (hf) => {
        const dt = hf.order_completed_at || (hf as any).completed_at || hf.created_at;
        return dt ? formatDateTimeIndo(dt) : "-";
      },
    },
    {
      key: "releaseAt",
      header: "Estimasi Pelepasan",
      render: (hf) => (
        <span className="font-mono text-slate-700">
          {hf.eligible_release_at ? formatDateTimeIndo(hf.eligible_release_at) : "Menunggu Kliring"}
        </span>
      ),
    },
    {
      key: "gross",
      header: "Nilai Bruto",
      align: "right",
      render: (hf) => (
        <span className="font-mono text-slate-700">
          {formatRupiah(
            (hf as any).gross_held_idr ??
              (hf.allocation as any)?.product_subtotal_idr ??
              hf.merchant_entitlement_idr ??
              0
          )}
        </span>
      ),
    },
    {
      key: "fee",
      header: "Biaya Platform",
      align: "right",
      render: (hf) => {
        const fee = (hf.allocation as any)?.merchant_commission_idr ?? 0;
        return <span className="font-mono text-rose-600">{fee > 0 ? `-${formatRupiah(fee)}` : "Rp 0"}</span>;
      },
    },
    {
      key: "net",
      header: "Hak Bersih Bengkel",
      align: "right",
      render: (hf) => (
        <span className="font-mono font-bold text-emerald-700">
          {formatRupiah(hf.merchant_entitlement_idr || 0)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (hf) => {
        const released = hf.status === "RELEASED_TO_SPAY";
        const held = hf.status === "HELD";
        return (
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
              released
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : held
                ? "bg-amber-50 text-amber-800 border-amber-200"
                : "bg-slate-100 text-slate-700 border-slate-200"
            }`}
          >
            {released ? "Sudah Dilepaskan" : held ? "Tertahan (120 Jam)" : hf.status}
          </span>
        );
      },
    },
  ];

  const movementColumns: DataTableColumn<SPayMovementEntity>[] = [
    {
      key: "type",
      header: "Jenis Mutasi",
      render: (mov) => {
        const isCredit = (mov as any).direction === "CREDIT" || mov.direction === "IN";
        const isLock = (mov as any).direction === "LOCK";
        const movType = (mov as any).movement_type;
        const label =
          movType === "MERCHANT_RELEASE"
            ? "Pelepasan Dana Pesanan Jasa"
            : movType === "WITHDRAWAL_LOCK"
            ? "Penahanan Saldo untuk Pencairan Bank"
            : movType === "WITHDRAWAL_SETTLEMENT" || movType === "WITHDRAWAL_SETTLED"
            ? "Pencairan Selesai ke Rekening Bank"
            : mov.description || movType;
        return (
          <div className="flex items-center gap-2.5">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                isCredit
                  ? "bg-emerald-50 text-emerald-600"
                  : isLock
                  ? "bg-amber-50 text-amber-600"
                  : "bg-rose-50 text-rose-600"
              }`}
            >
              {isCredit ? (
                <ArrowDownLeft size={16} weight="bold" />
              ) : isLock ? (
                <Lock size={16} weight="bold" />
              ) : (
                <ArrowUpRight size={16} weight="bold" />
              )}
            </div>
            <div>
              <p className="font-bold text-slate-900">{label}</p>
              <p className="text-[11px] font-mono text-slate-400">
                #{(mov as any).source_id?.slice(0, 14) || mov.reference_id || mov.id.slice(0, 12)}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      key: "created",
      header: "Waktu Transaksi",
      render: (mov) => formatDateTimeIndo(mov.created_at),
    },
    {
      key: "amount",
      header: "Nominal",
      align: "right",
      render: (mov) => {
        const isCredit = (mov as any).direction === "CREDIT" || mov.direction === "IN";
        const isLock = (mov as any).direction === "LOCK";
        return (
          <span
            className={`font-mono font-bold ${
              isCredit ? "text-emerald-700" : isLock ? "text-amber-700" : "text-rose-700"
            }`}
          >
            {isCredit ? "+" : "-"}
            {formatRupiah(mov.amount_idr)}
          </span>
        );
      },
    },
    {
      key: "balanceAfter",
      header: "Saldo Setelah Mutasi",
      align: "right",
      render: (mov) => (
        <span className="font-mono text-slate-700">
          {formatRupiah((mov as any).available_after_idr ?? (mov as any).balance_after_idr ?? 0)}
        </span>
      ),
    },
  ];

  const bankColumns: DataTableColumn<BankDestinationEntity>[] = [
    {
      key: "bank",
      header: "Nama Bank",
      render: (b) => (
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-900">{b.bank_name || b.bank_code}</span>
          {b.is_default && (
            <span className="px-2 py-0.5 rounded-full bg-sky-50 text-[#0F4C81] border border-sky-200 text-[10px] font-bold">
              Utama
            </span>
          )}
        </div>
      ),
    },
    {
      key: "accountNumber",
      header: "Nomor Rekening",
      render: (b) => (
        <span className="font-mono font-bold text-slate-800">
          {(b as any).account_number_masked ||
            (b as any).masked_account_number ||
            b.account_number ||
            (b.account_last4 ? `•••• ${b.account_last4}` : "-")}
        </span>
      ),
    },
    {
      key: "holder",
      header: "Pemilik Rekening",
      render: (b) => b.account_holder_name_masked || b.account_holder_name || "-",
    },
    {
      key: "status",
      header: "Status Verifikasi",
      align: "center",
      render: (b) => {
        const verified = b.verification_status === "VERIFIED";
        return (
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
              verified
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-amber-50 text-amber-800 border-amber-200"
            }`}
          >
            {verified ? "Terverifikasi" : "Menunggu Verifikasi"}
          </span>
        );
      },
    },
  ];

  const withdrawalColumns: DataTableColumn<WithdrawalRequestEntity>[] = [
    {
      key: "id",
      header: "No. Pencairan",
      render: (w) => (
        <span className="font-mono font-bold text-slate-900">
          #{(w.id || w.withdrawal_id).slice(0, 14)}
        </span>
      ),
    },
    {
      key: "date",
      header: "Waktu Pengajuan",
      render: (w) => formatDateTimeIndo((w as any).initiated_at || w.created_at),
    },
    {
      key: "bank",
      header: "Rekening Tujuan",
      render: (w) => {
        const bankMasked = (w as any).bank_snapshot_masked?.account_last4
          ? `•••• ${(w as any).bank_snapshot_masked.account_last4}`
          : (w.bank_destination as any)?.account_number_masked ||
            w.bank_destination?.account_number ||
            "-";
        return (
          <span>
            <strong>{(w as any).bank_snapshot_masked?.bank_code || w.bank_destination?.bank_name || "Bank"}</strong>{" "}
            <span className="font-mono text-slate-500">{bankMasked}</span>
          </span>
        );
      },
    },
    {
      key: "requested",
      header: "Nominal Pengajuan",
      align: "right",
      render: (w) => <span className="font-mono">{formatRupiah(w.requested_amount_idr)}</span>,
    },
    {
      key: "fee",
      header: "Biaya Transfer",
      align: "right",
      render: (w) => (
        <span className="font-mono text-slate-500">{formatRupiah(w.transfer_fee_idr || 2500)}</span>
      ),
    },
    {
      key: "net",
      header: "Dana Diterima",
      align: "right",
      render: (w) => (
        <span className="font-mono font-bold text-emerald-700">
          {formatRupiah(w.net_to_bank_idr)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status Pencairan",
      align: "center",
      render: (w) => {
        const success = w.status === "SUCCEEDED";
        const processing = w.status === "PROCESSING";
        const pending = (w.status as any) === "PENDING" || (w.status as any) === "REQUESTED";
        return (
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
              success
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : processing
                ? "bg-sky-50 text-sky-800 border-sky-200"
                : pending
                ? "bg-amber-50 text-amber-800 border-amber-200"
                : "bg-rose-50 text-rose-800 border-rose-200"
            }`}
          >
            {success
              ? "Berhasil Ditransfer"
              : processing
              ? "Sedang Diproses"
              : pending
              ? "Menunggu Antrean"
              : w.status}
          </span>
        );
      },
    },
  ];

  return (
    <div className="w-full space-y-6 pb-20 font-body text-slate-900">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#0F4C81] text-white flex items-center justify-center shrink-0">
            <Bank size={22} weight="duotone" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold font-heading text-slate-900">
              Keuangan &amp; Dompet
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau saldo siap tarik, dana tertahan selama masa jaminan 120 jam, riwayat mutasi, dan pencairan ke rekening bank {orgDisplayName}.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={isRefreshing || isLoading}
            className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <ArrowsClockwise size={14} className={isRefreshing ? "animate-spin" : ""} />
            <span>Segarkan</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!canWithdraw) {
                setToastType("warning");
                setToastMessage(
                  `Saldo tersedia (${formatRupiah(availableBalance)}) belum mencapai batas minimum pencairan Rp 20.000.`
                );
                return;
              }
              setIsWithdrawModalOpen(true);
            }}
            className={`h-9 px-4 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              canWithdraw ? "bg-[#0F4C81] hover:bg-[#0c3c66]" : "bg-slate-400"
            }`}
          >
            <Bank size={15} weight="bold" />
            <span>Cairkan Saldo</span>
          </button>
        </div>
      </div>

      {/* Policy Banner */}
      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-start gap-2.5">
        <ShieldCheck size={18} weight="fill" className="text-emerald-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Pendapatan pesanan jasa diamankan dalam status <strong>Dana Tertahan</strong> selama <strong>120 jam setelah pengerjaan selesai</strong> untuk melindungi kepuasan pelanggan, sebelum otomatis masuk ke <strong>Saldo Tersedia</strong>.
        </p>
      </div>

      {/* 5 Balance Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-gradient-to-br from-[#0F4C81] to-[#0A3358] text-white rounded-2xl p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-100 flex items-center gap-1">
                <CheckCircle size={13} weight="fill" />
                <span>Saldo Tersedia</span>
              </span>
              <button
                type="button"
                onClick={() => setIsBalanceVisible((v) => !v)}
                className="p-1 rounded-md hover:bg-white/10 text-sky-200 cursor-pointer"
              >
                {isBalanceVisible ? <EyeSlash size={14} /> : <Eye size={14} />}
              </button>
            </div>
            <p className="text-xl font-extrabold font-mono mt-1">
              {isLoading ? "Memuat..." : isBalanceVisible ? formatRupiah(availableBalance) : "••••••••"}
            </p>
          </div>
          <span className="text-[10px] text-sky-100 pt-2 border-t border-white/20">
            Siap dicairkan (Min. Rp 20.000)
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 flex items-center gap-1">
              <Hourglass size={13} weight="bold" />
              <span>Dana Tertahan</span>
            </span>
            <p className="text-xl font-extrabold font-mono text-slate-900 mt-1">
              {isLoading ? "Memuat..." : isBalanceVisible ? formatRupiah(heldBalance) : "••••••••"}
            </p>
          </div>
          <span className="text-[10px] text-slate-500 pt-2 border-t border-slate-100">
            Masa jaminan 120 jam ({heldFunds.length} pesanan)
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1">
              <Clock size={13} weight="bold" />
              <span>Proses Pencairan</span>
            </span>
            <p className="text-xl font-extrabold font-mono text-slate-900 mt-1">
              {isLoading ? "Memuat..." : isBalanceVisible ? formatRupiah(lockedBalance) : "••••••••"}
            </p>
          </div>
          <span className="text-[10px] text-slate-500 pt-2 border-t border-slate-100">
            Menunggu transfer bank
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 flex items-center gap-1">
              <Lock size={13} weight="bold" />
              <span>Penahanan Keamanan</span>
            </span>
            <p className="text-xl font-extrabold font-mono text-slate-900 mt-1">
              {isBalanceVisible ? formatRupiah(0) : "••••••••"}
            </p>
          </div>
          <span className="text-[10px] text-emerald-700 font-semibold pt-2 border-t border-slate-100">
            Tidak ada kendala
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1">
              <Scales size={13} weight="bold" />
              <span>Kewajiban Bengkel</span>
            </span>
            <p className="text-xl font-extrabold font-mono text-slate-900 mt-1">
              {isBalanceVisible ? formatRupiah(0) : "••••••••"}
            </p>
          </div>
          <span className="text-[10px] text-slate-500 pt-2 border-t border-slate-100">
            Tidak ada tunggakan
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto scrollbar-none">
        {(
          [
            { id: "HELD_FUNDS", label: `Dana Tertahan (${heldFunds.length})` },
            { id: "MOVEMENTS", label: `Mutasi Saldo (${movements.length})` },
            { id: "BANKS", label: `Rekening Bank (${bankDestinations.length})` },
            { id: "WITHDRAWALS", label: `Riwayat Pencairan (${withdrawals.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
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

      {activeTab === "HELD_FUNDS" && (
        <DataTable
          columns={heldColumns}
          data={heldFunds}
          rowKey={(hf) => hf.id}
          isLoading={isLoading}
          emptyTitle="Tidak ada dana tertahan"
          emptyDescription="Dana pesanan jasa yang berada dalam masa kliring 120 jam akan tampil di tabel ini."
        />
      )}

      {activeTab === "MOVEMENTS" && (
        <DataTable
          columns={movementColumns}
          data={movements}
          rowKey={(m) => m.id}
          isLoading={isLoading}
          emptyTitle="Belum ada mutasi saldo"
          emptyDescription="Riwayat pemasukan dan pencairan dana akan dicatat pada tabel ini."
        />
      )}

      {activeTab === "BANKS" && (
        <DataTable
          columns={bankColumns}
          data={bankDestinations}
          rowKey={(b) => b.id}
          isLoading={isLoading}
          toolbarRight={
            <button
              type="button"
              onClick={() => setIsAddBankModalOpen(true)}
              className="h-8 px-3 rounded-lg bg-[#0F4C81] hover:bg-[#0c3c66] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus size={13} weight="bold" />
              <span>Tambah Rekening Bank</span>
            </button>
          }
          emptyTitle="Belum ada rekening bank terdaftar"
          emptyDescription="Daftarkan rekening resmi bengkel Anda untuk melakukan pencairan dana."
        />
      )}

      {activeTab === "WITHDRAWALS" && (
        <DataTable
          columns={withdrawalColumns}
          data={withdrawals}
          rowKey={(w) => w.id || w.withdrawal_id}
          isLoading={isLoading}
          emptyTitle="Belum ada riwayat pencairan"
          emptyDescription="Pengajuan pencairan dana ke rekening bank bengkel akan tercatat di tabel ini."
        />
      )}

      {/* Add Bank Modal */}
      <Modal
        isOpen={isAddBankModalOpen}
        onClose={() => setIsAddBankModalOpen(false)}
        title="Tambah Rekening Bank Bengkel"
        size="md"
      >
        <form onSubmit={handleAddBank} className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">Nama Bank</label>
            <select
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white font-semibold"
            >
              <option value="BCA">Bank Central Asia (BCA)</option>
              <option value="MANDIRI">Bank Mandiri</option>
              <option value="BRI">Bank Rakyat Indonesia (BRI)</option>
              <option value="BNI">Bank Negara Indonesia (BNI)</option>
              <option value="CIMB">CIMB Niaga</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">Nomor Rekening</label>
            <input
              type="text"
              required
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value.replace(/[^0-9]/g, ""))}
              placeholder="Contoh: 1234567890"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 font-mono"
            />
          </div>
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">Nama Pemilik Rekening</label>
            <input
              type="text"
              required
              value={accountHolderName}
              onChange={(e) => setAccountHolderName(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsAddBankModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmittingBank}
              className="px-4 py-2 rounded-xl bg-[#0F4C81] text-white font-bold cursor-pointer disabled:opacity-50"
            >
              {isSubmittingBank ? "Menyimpan..." : "Simpan Rekening"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Withdraw Modal */}
      <Modal
        isOpen={isWithdrawModalOpen}
        onClose={() => setIsWithdrawModalOpen(false)}
        title="Ajukan Pencairan Saldo"
        size="md"
      >
        <form onSubmit={handleSubmitWithdrawal} className="space-y-4 text-xs">
          <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-between">
            <span className="text-slate-600 font-medium">Saldo Tersedia</span>
            <span className="font-mono font-bold text-[#0F4C81] text-sm">
              {formatRupiah(availableBalance)}
            </span>
          </div>

          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">Rekening Tujuan</label>
            {bankDestinations.length === 0 ? (
              <p className="text-rose-600 font-semibold">
                Belum ada rekening bank terdaftar. Tambahkan rekening pada tab Rekening Bank terlebih dahulu.
              </p>
            ) : (
              <select
                value={selectedBankId}
                onChange={(e) => setSelectedBankId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white font-semibold"
              >
                {bankDestinations.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.bank_name || b.bank_code} -{" "}
                    {(b as any).account_number_masked || b.account_number || b.account_last4}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">Nominal Penarikan (Rp)</label>
            <input
              type="number"
              min={20000}
              max={availableBalance}
              value={withdrawAmount}
              onChange={(e) => setWithdrawAmount(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 font-mono font-bold"
            />
          </div>

          {isLoadingQuote && (
            <div className="flex items-center gap-2 text-slate-500">
              <CircleNotch size={14} className="animate-spin" />
              <span>Menghitung biaya transfer...</span>
            </div>
          )}

          {quoteError && (
            <p className="text-rose-600 font-semibold">{quoteError}</p>
          )}

          {quote && !isLoadingQuote && (
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-600">Biaya Transfer Bank</span>
                <span className="font-mono font-semibold">{formatRupiah(quote.transfer_fee_idr)}</span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-slate-200 font-bold text-slate-900">
                <span>Dana Diterima Bersih</span>
                <span className="font-mono text-emerald-700">{formatRupiah(quote.net_disbursement_idr)}</span>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsWithdrawModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={!quote || Boolean(quoteError) || isSubmittingWithdrawal}
              className="px-4 py-2 rounded-xl bg-[#0F4C81] text-white font-bold cursor-pointer disabled:opacity-50"
            >
              {isSubmittingWithdrawal ? "Mengirim..." : "Konfirmasi Pencairan"}
            </button>
          </div>
        </form>
      </Modal>

      {toastMessage && (
        <Toast message={toastMessage} type={toastType} onClose={() => setToastMessage(null)} />
      )}
    </div>
  );
}
