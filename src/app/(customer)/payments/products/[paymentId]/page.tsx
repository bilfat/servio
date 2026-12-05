"use client";

import React, { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { formatRupiah } from "@/features/order-barang/helpers";
import { Toast } from "@/components/feedback/Toast";
import { Modal } from "@/components/ui/Modal";
import { useFinanceSyncRefresh } from "@/hooks/useFinanceSyncRefresh";
import {
  QrCode,
  Bank,
  Clock,
  CheckCircle,
  XCircle,
  WarningCircle,
  Copy,
  Storefront,
  ArrowLeft,
  ShieldCheck,
  Package,
  Receipt,
  ArrowsClockwise,
  CreditCard,
  CaretRight,
  CircleNotch,
  Info,
  House,
  X,
  Check,
  ArrowsLeftRight,
} from "@phosphor-icons/react";
import {
  orderBarangApi,
  CheckoutCreatedResponse,
  CheckoutCreatedOrder,
  PaymentProjectionResponse,
  PaymentIntentResponse,
} from "@/lib/orderBarangApi";
import { financeServiceApi, FinancePaymentDetail, ActivePaymentChannel } from "@/lib/financeServiceApi";

type BankOption = "BCA" | "BRI" | "MANDIRI" | "BNI" | "PERMATA";

function ProductPaymentContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const from = searchParams.get("from"); // "checkout" | "card" | "detail" | null
  const originOrderId = searchParams.get("orderId");
  const paymentParam = (params?.paymentId as string) || "";

  const [checkoutGroup, setCheckoutGroup] = useState<CheckoutCreatedResponse | null>(null);
  const [paymentProjection, setPaymentProjection] = useState<PaymentProjectionResponse | null>(null);
  const [financePayment, setFinancePayment] = useState<FinancePaymentDetail | null>(null);
  const [paymentIntent, setPaymentIntent] = useState<PaymentIntentResponse | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Method selection
  const [selectedMethod, setSelectedMethod] = useState<"QRIS" | "VA">("QRIS");
  const [selectedBank, setSelectedBank] = useState<BankOption>("BCA");
  const [isSwitchingMethod, setIsSwitchingMethod] = useState(false);
  const [switchingChannelCode, setSwitchingChannelCode] = useState<string | null>(null);
  const [isMethodModalOpen, setIsMethodModalOpen] = useState(false);
  const [activeChannels, setActiveChannels] = useState<ActivePaymentChannel[]>([]);
  const [qrImageError, setQrImageError] = useState(false);

  // Modals & toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  // Load checkout group and payment details
  const fetchPaymentData = useCallback(
    async (isManualRefresh = false) => {
      if (!paymentParam) return;

      if (isManualRefresh) setIsRefreshing(true);
      try {
        // 1. Load checkout group
        const groupRes = await orderBarangApi.customer.getCheckout(paymentParam);
        const group = groupRes.data as CheckoutCreatedResponse;
        if (!group) {
          throw new Error("CheckoutGroup tidak ditemukan.");
        }
        setCheckoutGroup(group);

        // 2. Load payment projection from order-barang
        const projRes = await orderBarangApi.customer.getCheckoutPayment(paymentParam);
        const proj = projRes.data as PaymentProjectionResponse;
        setPaymentProjection(proj);

        // 3. If finance_payment_id is available, load directly from Finance Service
        const finPaymentId = proj?.finance_payment_id || (group as any)?.finance_payment_id;
        if (finPaymentId) {
          try {
            const finRes = await financeServiceApi.customer.getPayment(finPaymentId);
            if (finRes.data) {
              const fd = finRes.data as FinancePaymentDetail;
              setFinancePayment(fd);
              setQrImageError(false);
              if (fd.method === "VA" || fd.channel_code?.startsWith("VA_")) {
                setSelectedMethod("VA");
                const bank = (fd.payment_instruction?.bank_code || fd.channel_code?.replace("VA_", "") || "BCA").toUpperCase();
                if (["BCA", "BRI", "MANDIRI", "BNI", "PERMATA"].includes(bank)) {
                  setSelectedBank(bank as BankOption);
                }
              } else {
                setSelectedMethod("QRIS");
              }
            }
          } catch (e) {
            console.warn("Could not load direct Finance payment:", e);
          }
        } else if (group && ((group as any).orchestration_status === "FINANCE_QUOTED" || group.payment_status_projection === "PENDING")) {
          // Auto-initiate payment intent if not yet created
          try {
            const intentRes = await orderBarangApi.customer.createPaymentIntent(paymentParam, "QRIS");
            if (intentRes.data) {
              const createdIntent = intentRes.data as PaymentIntentResponse;
              setPaymentIntent(createdIntent);
              setQrImageError(false);
              const updatedProj = await orderBarangApi.customer.getCheckoutPayment(paymentParam);
              if (updatedProj.data) setPaymentProjection(updatedProj.data as PaymentProjectionResponse);
              if (createdIntent.payment_id) {
                const finRes = await financeServiceApi.customer.getPayment(createdIntent.payment_id);
                if (finRes.data) {
                  setFinancePayment(finRes.data as FinancePaymentDetail);
                } else {
                  setFinancePayment({
                    payment_id: createdIntent.payment_id,
                    checkout_group_id: createdIntent.checkout_group_id,
                    method: createdIntent.method,
                    channel_code: createdIntent.channel_code,
                    status: "PENDING",
                    amount_idr: createdIntent.amount_idr,
                    base_amount_idr: createdIntent.base_amount_idr,
                    gateway_fee_idr: createdIntent.gateway_fee_idr,
                    currency: createdIntent.currency,
                    expires_at: createdIntent.expires_at,
                    payment_instruction: createdIntent.payment_instruction,
                    is_real_payment: createdIntent.is_real_payment,
                  });
                }
              }
            }
          } catch (e) {
            console.warn("Auto-create payment intent on payment page failed:", e);
          }
        }
      } catch (err: any) {
        setLoadError(err?.message || "Gagal memuat informasi tagihan pembayaran.");
      } finally {
        setIsLoading(false);
        if (isManualRefresh) setIsRefreshing(false);
      }
    },
    [paymentParam]
  );

  useEffect(() => {
    fetchPaymentData();
  }, [fetchPaymentData]);

  const basePayableForChannels =
    financePayment?.base_amount_idr ??
    paymentProjection?.amount_idr ??
    checkoutGroup?.customer_total_idr ??
    0;

  const fetchLiveChannels = useCallback(async () => {
    try {
      const res = await financeServiceApi.customer.getActiveChannels(
        basePayableForChannels > 0 ? basePayableForChannels : undefined
      );
      if (res.data?.channels) {
        setActiveChannels(res.data.channels);
      }
    } catch {
      // Ignore transient network errors on background sync
    }
  }, [basePayableForChannels]);

  useEffect(() => {
    void fetchLiveChannels();
  }, [fetchLiveChannels]);

  useFinanceSyncRefresh(fetchLiveChannels);

  // Switch payment intent cleanly to another channel (QRIS or VA_*) or refresh QRIS
  const switchPaymentMethodByChannel = async (
    channelCode: string,
    displayLabel?: string,
    forceRefresh = false
  ) => {
    if (!checkoutGroup) return;

    const normalized = channelCode.toUpperCase();
    const nextMethod: "QRIS" | "VA" = normalized.startsWith("VA") ? "VA" : "QRIS";
    const nextBank = normalized.startsWith("VA_")
      ? (normalized.replace("VA_", "") as BankOption)
      : selectedBank;

    setIsSwitchingMethod(true);
    setSwitchingChannelCode(normalized);
    try {
      const res = await orderBarangApi.customer.createPaymentIntent(
        checkoutGroup.id,
        normalized as any,
        forceRefresh
      );
      if (res.data) {
        const updatedIntent = res.data as PaymentIntentResponse;
        setPaymentIntent(updatedIntent);
        setQrImageError(false);
        setSelectedMethod(nextMethod);
        if (nextMethod === "VA" && ["BCA", "BRI", "MANDIRI", "BNI", "PERMATA"].includes(nextBank)) {
          setSelectedBank(nextBank);
        }
        if (updatedIntent.payment_id) {
          try {
            const finRes = await financeServiceApi.customer.getPayment(updatedIntent.payment_id);
            if (finRes.data) {
              setFinancePayment(finRes.data as FinancePaymentDetail);
            }
          } catch {
            setFinancePayment({
              payment_id: updatedIntent.payment_id,
              checkout_group_id: updatedIntent.checkout_group_id,
              method: updatedIntent.method,
              channel_code: updatedIntent.channel_code || normalized,
              status: "PENDING",
              amount_idr: updatedIntent.amount_idr,
              base_amount_idr: updatedIntent.base_amount_idr,
              gateway_fee_idr: updatedIntent.gateway_fee_idr,
              currency: updatedIntent.currency,
              expires_at: updatedIntent.expires_at,
              payment_instruction: updatedIntent.payment_instruction,
              is_real_payment: updatedIntent.is_real_payment,
            });
          }
        }
      }
      await fetchPaymentData(false);
      setIsMethodModalOpen(false);
      setToastMessage(
        forceRefresh
          ? "Kode QRIS baru berhasil dibuat."
          : `Metode pembayaran berhasil diganti ke ${displayLabel || normalized}.`
      );
    } catch (err: any) {
      setToastMessage(err?.message || "Gagal memperbarui metode pembayaran.");
    } finally {
      setIsSwitchingMethod(false);
      setSwitchingChannelCode(null);
    }
  };

  // Manual sync check against Core API
  const handleManualCheckStatus = async () => {
    const finId =
      financePayment?.payment_id ||
      paymentProjection?.finance_payment_id ||
      (checkoutGroup as any)?.finance_payment_id;

    setIsRefreshing(true);
    try {
      if (finId) {
        const syncRes = await financeServiceApi.customer.syncPaymentStatus(finId);
        if (syncRes.data) {
          setFinancePayment(syncRes.data as FinancePaymentDetail);
          if (syncRes.data.sync_message) {
            setToastMessage(syncRes.data.sync_message);
          }
        }
      }
      await fetchPaymentData(false);
    } catch (err: any) {
      setToastMessage(err?.message || "Gagal memeriksa status pembayaran.");
    } finally {
      setIsRefreshing(false);
    }
  };

  // Controlled polling: Poll every 6 seconds while PENDING
  useEffect(() => {
    const status = financePayment?.payment_status || paymentProjection?.payment_status || checkoutGroup?.payment_status_projection;
    if (status !== "PENDING" && status !== "UNPAID") return;

    const interval = setInterval(() => {
      fetchPaymentData(false);
    }, 6000);

    return () => clearInterval(interval);
  }, [financePayment, paymentProjection, checkoutGroup, fetchPaymentData]);

  // Countdown timer from authoritative checkout deadline (6 hours) and QRIS code validity
  const expiresAtString =
    financePayment?.checkout_expires_at ||
    (checkoutGroup as any)?.finance_expires_at ||
    paymentProjection?.expires_at ||
    financePayment?.expires_at;

  const qrisExpiresAtString =
    selectedMethod === "QRIS"
      ? financePayment?.expires_at || paymentIntent?.expires_at
      : undefined;

  const [remainingSeconds, setRemainingSeconds] = useState<number>(6 * 3600);
  const [qrisRemainingSeconds, setQrisRemainingSeconds] = useState<number>(3600);

  useEffect(() => {
    if (!expiresAtString) return;

    const updateRemaining = () => {
      const expiry = new Date(expiresAtString).getTime();
      const now = Date.now();
      const diff = Math.max(0, Math.floor((expiry - now) / 1000));
      setRemainingSeconds(diff);
    };

    updateRemaining();
    const timer = setInterval(updateRemaining, 1000);
    return () => clearInterval(timer);
  }, [expiresAtString]);

  useEffect(() => {
    if (!qrisExpiresAtString) return;

    const updateQrisRemaining = () => {
      const expiry = new Date(qrisExpiresAtString).getTime();
      const now = Date.now();
      const diff = Math.max(0, Math.floor((expiry - now) / 1000));
      setQrisRemainingSeconds(diff);
    };

    updateQrisRemaining();
    const timer = setInterval(updateQrisRemaining, 1000);
    return () => clearInterval(timer);
  }, [qrisExpiresAtString]);

  const formatCountdown = (totalSeconds: number, alwaysShowHours: boolean): string => {
    const safeSeconds = Math.max(0, totalSeconds);
    const hours = Math.floor(safeSeconds / 3600);
    const minutes = Math.floor((safeSeconds % 3600) / 60);
    const seconds = safeSeconds % 60;
    const mm = String(minutes).padStart(2, "0");
    const ss = String(seconds).padStart(2, "0");
    if (alwaysShowHours || hours > 0) {
      return `${String(hours).padStart(2, "0")}:${mm}:${ss}`;
    }
    return `${mm}:${ss}`;
  };

  const formattedCountdown = useMemo(
    () => formatCountdown(remainingSeconds, true),
    [remainingSeconds]
  );

  const formattedQrisCountdown = useMemo(
    () => formatCountdown(qrisRemainingSeconds, false),
    [qrisRemainingSeconds]
  );

  // Status flags
  const paymentStatus =
    financePayment?.status || financePayment?.payment_status || paymentProjection?.payment_status || checkoutGroup?.payment_status_projection || "PENDING";
  const isPaid = paymentStatus === "PAID";
  const canRegenerateQr = Boolean(financePayment?.can_regenerate_qr ?? (selectedMethod === "QRIS" && remainingSeconds > 0));
  const isQrisCodeExpired = selectedMethod === "QRIS" && (paymentStatus === "EXPIRED" || qrisRemainingSeconds <= 0) && remainingSeconds > 0;
  const isExpired = remainingSeconds <= 0 || (paymentStatus === "EXPIRED" && !canRegenerateQr);
  const isFailed = paymentStatus === "FAILED";
  const isCancelled = paymentStatus === "REFUNDED";

  // Virtual account / QR / Mandiri E-Channel display
  const instruction = financePayment?.payment_instruction || (paymentIntent as any)?.payment_instruction || {};
  const isMandiriBill = instruction?.type === "SERVIO_MANDIRI_BILL" || (selectedMethod === "VA" && selectedBank === "MANDIRI" && Boolean(instruction?.biller_code));
  const billerCode = instruction?.biller_code || "";
  const billKey = instruction?.bill_key || "";
  const qrUrl = instruction?.qr_url || "";
  const qrString = instruction?.qr_string || financePayment?.qr_code_data || "";

  const vaNumber = useMemo(() => {
    if (instruction?.va_number) return instruction.va_number;
    if (paymentIntent?.virtual_account_number) return paymentIntent.virtual_account_number;
    if (financePayment?.virtual_account_number) return financePayment.virtual_account_number;
    return "";
  }, [instruction, paymentIntent, financePayment]);

  const handleCopyText = (val: string, label: string) => {
    if (!val) return;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(val);
    }
    setIsCopied(true);
    setToastMessage(`${label} berhasil disalin!`);
    setTimeout(() => setIsCopied(false), 2500);
  };

  const handleConfirmCancelUnpaid = async () => {
    if (!checkoutGroup) return;
    setIsCancelling(true);
    try {
      await orderBarangApi.customer.cancelUnpaidCheckout(
        checkoutGroup.id,
        "Dibatalkan pembeli dari halaman pembayaran"
      );
      setIsCancelModalOpen(false);
      setToastMessage("Checkout gabungan berhasil dibatalkan.");
      setTimeout(() => {
        router.push("/orders?tab=cancelled");
      }, 900);
    } catch (err: any) {
      setToastMessage(err?.message || "Gagal membatalkan pesanan belum bayar.");
    } finally {
      setIsCancelling(false);
    }
  };

  const basePayable =
    financePayment?.base_amount_idr ?? paymentProjection?.amount_idr ?? checkoutGroup?.customer_total_idr ?? 0;
  const gatewayFeeIdr = Number(financePayment?.gateway_fee_idr ?? 0);
  const grandTotal =
    Number(financePayment?.amount_idr || financePayment?.total_payable_idr) ||
    Number(basePayable) + gatewayFeeIdr;
  const ordersList: CheckoutCreatedOrder[] = checkoutGroup?.orders || (checkoutGroup as any)?.merchant_orders || [];

  const totalItemsCount = useMemo(() => {
    return ordersList.reduce((acc: number, o: any) => acc + (o.items?.length || 0), 0);
  }, [ordersList]);

  const itemsSubtotal = useMemo(() => {
    return ordersList.reduce((acc: number, o: any) => acc + (Number(o.product_subtotal_idr) || 0), 0);
  }, [ordersList]);

  const shippingSubtotal = useMemo(() => {
    return ordersList.reduce((acc: number, o: any) => acc + (Number(o.shipping_customer_idr) || 0), 0);
  }, [ordersList]);

  const platformFee = useMemo(() => {
    const calculatedFee = Number(basePayable) - (itemsSubtotal + shippingSubtotal);
    return Math.max(0, calculatedFee);
  }, [basePayable, itemsSubtotal, shippingSubtotal]);

  const activeChannelCode = useMemo(() => {
    return (
      financePayment?.channel_code ||
      paymentIntent?.channel_code ||
      (selectedMethod === "QRIS" ? "QRIS" : `VA_${selectedBank}`)
    ).toUpperCase();
  }, [financePayment, paymentIntent, selectedMethod, selectedBank]);

  const methodPickerOptions = useMemo(() => {
    if (activeChannels.length > 0) {
      return activeChannels.map((ch) => {
        const feeIdr =
          ch.estimated_fee_idr > 0
            ? ch.estimated_fee_idr
            : ch.fee_type === "PERCENTAGE"
            ? Math.round((Number(basePayable) * ch.fee_percentage) / 100)
            : ch.fee_fixed_idr;
        return {
          code: ch.code.toUpperCase(),
          name: ch.display_title || ch.name,
          subtitle: ch.subtitle || "Verifikasi otomatis melalui Midtrans.",
          category: ch.category,
          feeType: ch.fee_type,
          feeFixedIdr: ch.fee_fixed_idr,
          feePercentage: ch.fee_percentage,
          estimatedFeeIdr: feeIdr,
        };
      });
    }

    const base = Number(basePayable) || 0;
    return [
      {
        code: "QRIS",
        name: "QRIS Servio",
        subtitle: "Scan dari GoPay, OVO, DANA, ShopeePay, LinkAja, atau Mobile Banking.",
        category: "QRIS",
        feeType: "PERCENTAGE",
        feeFixedIdr: 0,
        feePercentage: 0.78,
        estimatedFeeIdr: Math.round((base * 0.78) / 100),
      },
      {
        code: "VA_BCA",
        name: "BCA Virtual Account",
        subtitle: "Verifikasi otomatis instan melalui m-BCA, myBCA, atau ATM BCA.",
        category: "VA",
        feeType: "FIXED",
        feeFixedIdr: 4440,
        feePercentage: 0,
        estimatedFeeIdr: 4440,
      },
      {
        code: "VA_MANDIRI",
        name: "Mandiri Virtual Account / Bill",
        subtitle: "Gunakan Kode Perusahaan & Kode Bayar di Livin' by Mandiri atau ATM.",
        category: "VA",
        feeType: "FIXED",
        feeFixedIdr: 4440,
        feePercentage: 0,
        estimatedFeeIdr: 4440,
      },
      {
        code: "VA_BRI",
        name: "BRI Virtual Account",
        subtitle: "Bayar melalui BRImo, Internet Banking, atau ATM BRI.",
        category: "VA",
        feeType: "FIXED",
        feeFixedIdr: 4440,
        feePercentage: 0,
        estimatedFeeIdr: 4440,
      },
      {
        code: "VA_BNI",
        name: "BNI Virtual Account",
        subtitle: "Bayar via BNI Mobile Banking, ATM, atau Internet Banking.",
        category: "VA",
        feeType: "FIXED",
        feeFixedIdr: 4440,
        feePercentage: 0,
        estimatedFeeIdr: 4440,
      },
      {
        code: "VA_PERMATA",
        name: "Permata Virtual Account",
        subtitle: "Mendukung PermataMobile X maupun transfer Virtual Account antar bank.",
        category: "VA",
        feeType: "FIXED",
        feeFixedIdr: 4440,
        feePercentage: 0,
        estimatedFeeIdr: 4440,
      },
    ];
  }, [activeChannels, basePayable]);

  const activeChannelMeta = useMemo(() => {
    return (
      methodPickerOptions.find((ch) => ch.code === activeChannelCode) || {
        code: activeChannelCode,
        name:
          selectedMethod === "QRIS"
            ? "QRIS Servio"
            : `${selectedBank} Virtual Account`,
        subtitle:
          selectedMethod === "QRIS"
            ? "Pembayaran instan lintas e-wallet dan mobile banking."
            : `Transfer Virtual Account ${selectedBank}.`,
        category: selectedMethod,
        feeType: "FIXED",
        feeFixedIdr: gatewayFeeIdr,
        feePercentage: 0,
        estimatedFeeIdr: gatewayFeeIdr,
      }
    );
  }, [methodPickerOptions, activeChannelCode, selectedMethod, selectedBank, gatewayFeeIdr]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-4 font-body">
        <CircleNotch size={40} className="animate-spin text-[#0F4C81] mb-3" />
        <h2 className="text-sm font-bold text-slate-800">Menghubungkan ke Finance Service...</h2>
        <p className="text-xs text-slate-500 mt-1">Memuat data tagihan dan proyeksi pembayaran aman.</p>
      </div>
    );
  }

  if (loadError || !checkoutGroup) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-4 font-body">
        <div className="bg-white rounded-3xl border border-slate-200 p-8 max-w-md w-full text-center shadow-sm space-y-4">
          <WarningCircle size={48} className="text-amber-500 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900">Tagihan Tidak Ditemukan</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            {loadError || "Data tagihan CheckoutGroup tidak ditemukan pada sistem."}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 transition cursor-pointer"
            >
              <House size={16} />
              <span>Kembali ke Beranda</span>
            </Link>
            <Link
              href="/orders?domain=PRODUCT&status=BELUM_BAYAR"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F4C81] text-white font-bold text-xs hover:bg-[#0c3c66] transition cursor-pointer"
            >
              <ArrowLeft size={16} />
              <span>Kembali ke Daftar Pesanan</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW: PAYMENT PAID (SUCCESS)
  // =========================================================================
  if (isPaid) {
    return (
      <div className="min-h-screen bg-white py-8 px-4 font-body">
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="bg-white rounded-3xl border border-emerald-200 p-8 text-center shadow-sm">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4">
              <CheckCircle size={36} weight="bold" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200 inline-block mb-2">
              Pembayaran Terverifikasi Finance 06
            </span>
            <h1 className="text-2xl font-bold font-display text-slate-900">
              Pembayaran Berhasil!
            </h1>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Satu pembayaran gabungan berhasil diverifikasi untuk{" "}
              <strong className="text-slate-800">{ordersList.length} toko</strong> sekaligus.
            </p>

            <div className="mt-6 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 pb-2 border-b border-slate-200">
                <span>No. CheckoutGroup:</span>
                <span className="font-mono font-bold text-slate-900">{checkoutGroup.checkout_group_number || checkoutGroup.id}</span>
              </div>
              {gatewayFeeIdr > 0 && (
                <div className="flex items-center justify-between text-xs text-slate-500 pb-2 border-b border-slate-200">
                  <span>Biaya Metode Pembayaran:</span>
                  <span className="font-semibold text-slate-800 tabular-nums">{formatRupiah(gatewayFeeIdr)}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-xs text-slate-500 pb-2 border-b border-slate-200">
                <span>Total Dibayar:</span>
                <span className="font-bold text-[#0F4C81] text-sm tabular-nums">{formatRupiah(grandTotal)}</span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 pb-2 border-b border-slate-200">
                <span>Waktu Pembayaran:</span>
                <span className="font-medium text-slate-700">
                  {financePayment?.paid_at || paymentProjection?.paid_at || "Terkonfirmasi"}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Struk Email Resmi:</span>
                <span className="font-semibold text-emerald-700">
                  {financePayment?.email_receipt_status === "SENT"
                    ? "Terkirim ke email terdaftar Anda"
                    : "Diproses oleh sistem notifikasi Servio"}
                </span>
              </div>
            </div>

            {/* Merchant Orders List */}
            <div className="mt-6 text-left">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                Pesanan Toko Terpisah (Multi-Merchant):
              </h3>
              <div className="space-y-3">
                {ordersList.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-3.5 rounded-2xl border border-slate-200 bg-white flex items-center justify-between hover:border-sky-300 transition"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0F4C81] flex items-center justify-center shrink-0">
                        <Storefront size={20} weight="duotone" />
                      </div>
                      <div>
                        <span className="text-xs font-bold text-slate-900 block font-display">
                          Toko #{ord.merchant_org_id}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400 block">
                          {ord.order_number}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold text-slate-900 block">
                        {formatRupiah(ord.customer_total_idr)}
                      </span>
                      <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 inline-block mt-0.5">
                        Menunggu Diproses Toko
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-8 flex flex-col sm:flex-row items-center gap-3 justify-center">
              <Link
                href="/"
                className="w-full sm:w-auto px-6 py-3 rounded-2xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs transition shadow-2xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <House size={16} weight="bold" />
                <span>Kembali ke Beranda</span>
              </Link>
              <Link
                href="/orders?domain=PRODUCT&status=DIPROSES"
                className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white font-bold text-xs transition shadow-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Package size={16} weight="bold" />
                <span>Lihat Pesanan Saya</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // =========================================================================
  // VIEW: PENDING PAYMENT (QRIS / VA DEMO SIMULATION) - SIDE-BY-SIDE LAYOUT
  // =========================================================================
  return (
    <div className="min-h-screen bg-white py-3 sm:py-4 px-3 sm:px-6 lg:px-8 font-body">
      <div className="max-w-6xl mx-auto space-y-3">
        {/* CONTEXTUAL TOP NAVIGATION */}
        {from === "card" && (
          <div className="flex items-center justify-between pb-0.5">
            <Link
              href="/orders?domain=PRODUCT&status=BELUM_BAYAR"
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition cursor-pointer shadow-2xs group"
            >
              <ArrowLeft size={15} weight="bold" className="group-hover:-translate-x-0.5 transition-transform text-slate-500" />
              <span>Kembali ke Daftar Pesanan</span>
            </Link>
          </div>
        )}

        {from === "detail" && (
          <div className="flex items-center justify-between pb-0.5">
            <Link
              href={originOrderId ? `/orders/products/${originOrderId}` : `/orders?domain=PRODUCT&status=BELUM_BAYAR`}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition cursor-pointer shadow-2xs group"
            >
              <ArrowLeft size={15} weight="bold" className="group-hover:-translate-x-0.5 transition-transform text-slate-500" />
              <span>Kembali ke Detail Pesanan</span>
            </Link>
          </div>
        )}

        {from !== "card" && from !== "detail" && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 pb-0.5">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition cursor-pointer shadow-2xs group"
            >
              <House size={16} weight="bold" className="text-slate-500 group-hover:text-[#0F4C81] transition-colors" />
              <span>Kembali ke Beranda</span>
            </Link>
            <Link
              href="/orders?domain=PRODUCT&status=BELUM_BAYAR"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-50 border border-sky-200 hover:bg-sky-100 text-[#0F4C81] font-bold text-xs transition cursor-pointer shadow-2xs group"
            >
              <Package size={16} weight="bold" />
              <span>Lihat Orderan (Tab Belum Bayar)</span>
              <CaretRight size={14} weight="bold" className="group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        )}

        {/* SIDE-BY-SIDE HORIZONTAL 2-COLUMN LAYOUT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* LEFT COLUMN: 6 / 12 cols (Header, Struk Rincian Pesanan & Total Tagihan) */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs flex flex-col justify-between space-y-3">
            <div className="space-y-3">
              {/* Header & Expiry Countdown */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F4C81] bg-sky-50 px-2.5 py-0.5 rounded-full border border-sky-100">
                    1 Payment Intent Multi-Merchant
                  </span>
                  <h2 className="text-lg font-bold font-display text-slate-900 mt-1">
                    Menunggu Pembayaran
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    CheckoutGroup: <span className="font-mono font-semibold text-slate-600">{checkoutGroup.checkout_group_number || checkoutGroup.id}</span>
                  </p>
                </div>

                <div className="bg-amber-50 border border-amber-200/80 rounded-xl px-3 py-1.5 flex items-center gap-2 shrink-0 self-start sm:self-auto">
                  <Clock size={15} weight="duotone" className="text-amber-600 animate-pulse" />
                  <div>
                    <span className="text-[9px] text-amber-800 font-bold block uppercase tracking-wider leading-none">
                      Batas Waktu (6 Jam)
                    </span>
                    <span className="text-xs font-extrabold font-mono text-amber-900 leading-tight">
                      {isExpired ? "00:00:00 (Kedaluwarsa)" : formattedCountdown}
                    </span>
                  </div>
                </div>
              </div>

              {/* STRUK RINCIAN PESANAN (UI STRUK DI ATAS TOTAL) */}
              <div className="bg-slate-50/70 rounded-xl border border-slate-200/80 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200/80">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-sky-100/80 text-[#0F4C81] flex items-center justify-center shrink-0">
                      <Receipt size={14} weight="duotone" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">Struk Rincian Pesanan</h4>
                      <p className="text-[10px] text-slate-400">
                        Rincian barang belanja dari {ordersList.length} toko
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-sky-800 bg-sky-100/60 px-2 py-0.5 rounded-full border border-sky-200/60">
                    {ordersList.length} Toko
                  </span>
                </div>

                {/* Order Items per Toko */}
                <div className="space-y-2.5 max-h-44 sm:max-h-48 overflow-y-auto pr-1">
                  {ordersList.map((ord) => {
                    const parsedMerchant =
                      typeof ord.merchant_display_snapshot === "string"
                        ? (() => {
                            try {
                              return JSON.parse(ord.merchant_display_snapshot);
                            } catch {
                              return {};
                            }
                          })()
                        : ord.merchant_display_snapshot || {};

                    const merchantName =
                      parsedMerchant?.name ||
                      (ord.merchant_org_id && ord.merchant_org_id.includes("0c1467e7")
                        ? "Sinar AC & Sparepart Glodok"
                        : `Toko #${ord.merchant_org_id?.slice(0, 8) || "Resmi"}`);

                    return (
                      <div key={ord.id} className="space-y-1.5 pb-2 border-b border-dashed border-slate-200 last:border-none last:pb-0">
                        <div className="flex items-center justify-between text-[11px] font-bold text-slate-800">
                          <span className="flex items-center gap-1.5 truncate max-w-[200px]" title={merchantName}>
                            <Storefront size={13} className="text-[#0F4C81]" weight="duotone" />
                            <span>{merchantName}</span>
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">{ord.order_number}</span>
                        </div>

                        {/* Items in order */}
                        <div className="space-y-1 pl-2">
                          {ord.items && ord.items.length > 0 ? (
                            ord.items.map((it: any) => {
                              const parsedProduct =
                                typeof it.product_snapshot === "string"
                                  ? (() => {
                                      try {
                                        return JSON.parse(it.product_snapshot);
                                      } catch {
                                        return {};
                                      }
                                    })()
                                  : it.product_snapshot || {};
                              const parsedVariant =
                                typeof it.variant_snapshot === "string"
                                  ? (() => {
                                      try {
                                        return JSON.parse(it.variant_snapshot);
                                      } catch {
                                        return {};
                                      }
                                    })()
                                  : it.variant_snapshot || {};

                              const itemTitle =
                                parsedProduct?.name ||
                                parsedProduct?.title ||
                                parsedVariant?.name ||
                                `Produk #${it.product_id?.slice(0, 8) || "Barang"}`;
                              const variantName =
                                parsedVariant?.name && parsedVariant.name !== itemTitle
                                  ? parsedVariant.name
                                  : null;
                              const unitPrice = it.unit_price_idr || 0;
                              const qty = it.quantity || 1;
                              const lineTotal = it.line_total_idr || it.line_subtotal_idr || (unitPrice * qty);

                              return (
                                <div key={it.id || it.product_id} className="flex items-start justify-between text-[11px] text-slate-600 gap-2">
                                  <div className="min-w-0 pr-1">
                                    <span className="font-medium text-slate-800 block truncate max-w-[220px]" title={itemTitle}>
                                      {itemTitle}
                                    </span>
                                    {variantName && (
                                      <span className="text-[10px] text-slate-400 block truncate">{variantName}</span>
                                    )}
                                    <span className="text-[10px] text-slate-400">
                                      {qty} x {formatRupiah(unitPrice)}
                                    </span>
                                  </div>
                                  <span className="font-semibold text-slate-800 shrink-0">{formatRupiah(lineTotal)}</span>
                                </div>
                              );
                            })
                          ) : (
                            <div className="flex items-center justify-between text-[11px] text-slate-600">
                              <span>Subtotal Barang Toko</span>
                              <span className="font-semibold text-slate-800">{formatRupiah(ord.product_subtotal_idr)}</span>
                            </div>
                          )}

                          {/* Ongkir Toko */}
                          <div className="flex items-center justify-between text-[10px] text-slate-500 pt-0.5 border-t border-slate-100">
                            <span>Ongkos Kirim Toko</span>
                            <span className="font-medium text-slate-700">
                              {Number(ord.shipping_customer_idr) === 0 ? "Gratis (Rp 0)" : formatRupiah(ord.shipping_customer_idr)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Subtotals & Platform Fee */}
                <div className="pt-2 border-t border-slate-200/80 space-y-1 text-[11px]">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Subtotal Produk ({totalItemsCount} Barang)</span>
                    <span className="font-semibold text-slate-800">{formatRupiah(itemsSubtotal)}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Total Ongkos Kirim</span>
                    <span className="font-semibold text-slate-800">{formatRupiah(shippingSubtotal)}</span>
                  </div>
                  {platformFee > 0 && (
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Biaya Kebijakan Layanan Platform</span>
                      <span className="font-semibold text-slate-800 tabular-nums">{formatRupiah(platformFee)}</span>
                    </div>
                  )}
                  {gatewayFeeIdr > 0 && (
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Biaya Metode Pembayaran</span>
                      <span className="font-semibold text-slate-800 tabular-nums">{formatRupiah(gatewayFeeIdr)}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* AMOUNT DISPLAY (TEPAT DI BAWAH STRUK) */}
            <div className="bg-slate-50/90 rounded-xl p-3 border border-slate-200/80 flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-500 block">Total Tagihan Gabungan:</span>
                <span className="text-2xl font-bold font-display text-[#0F4C81]">
                  {formatRupiah(grandTotal)}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[11px] font-semibold text-slate-600 bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs">
                  {ordersList.length} Toko Terpisah
                </span>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: 6 / 12 cols (Instrumen Pembayaran QR / VA & Action Buttons) */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs flex flex-col justify-between space-y-3">
            <div className="space-y-3">
              {/* Right Header */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-sky-50 text-[#0F4C81] flex items-center justify-center shrink-0">
                    <CreditCard size={15} weight="duotone" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900">Instruksi Pembayaran</h3>
                    <p className="text-[10px] text-slate-400">Pilih mode atau selesaikan pembayaran</p>
                  </div>
                </div>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  Pembayaran Otomatis Servio
                </span>
              </div>

              {/* Active Payment Method Summary + Ganti Metode Pembayaran */}
              <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#0F4C81] text-white flex items-center justify-center shrink-0 shadow-2xs">
                    {selectedMethod === "QRIS" ? (
                      <QrCode size={18} weight="bold" />
                    ) : (
                      <Bank size={18} weight="bold" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-slate-900 truncate">
                        {activeChannelMeta.name}
                      </span>
                      <span className="text-[10px] font-bold text-sky-800 bg-sky-100/80 px-2 py-0.5 rounded-full border border-sky-200/80">
                        {gatewayFeeIdr > 0
                          ? `Biaya ${formatRupiah(gatewayFeeIdr)}`
                          : activeChannelMeta.estimatedFeeIdr > 0
                          ? `Biaya ${formatRupiah(activeChannelMeta.estimatedFeeIdr)}`
                          : "Gratis Biaya"}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 truncate mt-0.5">
                      {activeChannelMeta.subtitle}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsMethodModalOpen(true)}
                  disabled={isSwitchingMethod}
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#0F4C81]/30 bg-white hover:bg-sky-50 text-[#0F4C81] text-[11px] font-bold transition cursor-pointer shadow-2xs disabled:opacity-60"
                >
                  {isSwitchingMethod ? (
                    <CircleNotch size={14} className="animate-spin" />
                  ) : (
                    <ArrowsLeftRight size={14} weight="bold" />
                  )}
                  <span>Ganti Metode Pembayaran</span>
                </button>
              </div>

              {/* QRIS Container */}
              {selectedMethod === "QRIS" && (
                <div className="bg-slate-50/60 rounded-xl border border-slate-200/80 p-4 text-center space-y-2.5">
                  <div className="w-48 h-48 mx-auto bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs flex flex-col items-center justify-center overflow-hidden">
                    {qrUrl && !qrImageError ? (
                      <img
                        src={qrUrl}
                        alt="Kode QRIS Resmi Midtrans Servio"
                        onError={() => setQrImageError(true)}
                        className="w-full h-full object-contain"
                      />
                    ) : qrString ? (
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(qrString)}`}
                        alt="Kode QR Pembayaran Servio"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-slate-400 gap-1.5">
                        <QrCode size={92} weight="duotone" className="text-slate-700" />
                        <span className="text-[10px] font-medium text-slate-500">
                          Menunggu QRIS Midtrans...
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-center gap-2 flex-wrap">
                    <span className="text-[9px] font-bold text-slate-600 uppercase tracking-wider">
                      {financePayment?.is_real_payment
                        ? "QRIS RESMI MIDTRANS SANDBOX"
                        : "QRIS PEMBAYARAN SERVIO"}
                    </span>
                    {qrisExpiresAtString && (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border tabular-nums ${
                          isQrisCodeExpired
                            ? "bg-amber-50 text-amber-800 border-amber-200"
                            : "bg-sky-50 text-[#0F4C81] border-sky-200"
                        }`}
                      >
                        {isQrisCodeExpired
                          ? "QRIS Kedaluwarsa"
                          : `Berlaku ${formattedQrisCountdown}`}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1">
                    {isQrisCodeExpired ? (
                      <p className="text-xs font-bold text-amber-700">
                        Kode QRIS ini telah kedaluwarsa. Klik tombol di bawah untuk membuat QRIS baru.
                      </p>
                    ) : (
                      <p className="text-xs font-bold text-slate-800">
                        Scan kode QRIS di atas dengan aplikasi e-Wallet atau Mobile Banking
                      </p>
                    )}
                    <p className="text-[11px] text-slate-500">
                      Nominal pas: <strong className="text-slate-900 tabular-nums">{formatRupiah(grandTotal)}</strong>
                    </p>
                  </div>
                  {canRegenerateQr && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => switchPaymentMethodByChannel("QRIS", "QRIS Servio", true)}
                        disabled={isSwitchingMethod}
                        className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-[11px] font-bold transition cursor-pointer disabled:opacity-60 ${
                          isQrisCodeExpired
                            ? "bg-amber-600 hover:bg-amber-700 text-white shadow-xs"
                            : "border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-2xs"
                        }`}
                      >
                        <ArrowsClockwise
                          size={13}
                          weight="bold"
                          className={switchingChannelCode === "QRIS" ? "animate-spin" : ""}
                        />
                        <span>
                          {switchingChannelCode === "QRIS"
                            ? "Membuat Kode QRIS Baru..."
                            : "Buat Kode QR Baru"}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* VA Container */}
              {selectedMethod === "VA" && (
                <div className="space-y-2.5">

                  {isMandiriBill ? (
                    <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>Mandiri Bill Payment:</span>
                        <span className="text-[10px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded border border-sky-200">
                          {financePayment?.is_real_payment ? "Sandbox Aktif" : "Simulasi"}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                          <span className="text-[10px] text-slate-400 block">Kode Perusahaan</span>
                          <div className="flex items-center justify-between gap-2 mt-0.5">
                            <span className="text-sm font-bold font-mono text-slate-900">{billerCode || "-"}</span>
                            <button
                              type="button"
                              onClick={() => handleCopyText(billerCode, "Kode Perusahaan")}
                              className="text-[11px] font-bold text-[#0F4C81] hover:underline cursor-pointer"
                            >
                              Salin
                            </button>
                          </div>
                        </div>
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                          <span className="text-[10px] text-slate-400 block">Kode Bayar</span>
                          <div className="flex items-center justify-between gap-2 mt-0.5">
                            <span className="text-sm font-bold font-mono text-slate-900">{billKey || "-"}</span>
                            <button
                              type="button"
                              onClick={() => handleCopyText(billKey, "Kode Bayar")}
                              className="text-[11px] font-bold text-[#0F4C81] hover:underline cursor-pointer"
                            >
                              Salin
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-200 space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>Nomor Virtual Account ({selectedBank}):</span>
                        <span className="text-[10px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded border border-sky-200">
                          {financePayment?.is_real_payment ? "Sandbox Aktif" : "Simulasi"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3 bg-white p-2.5 rounded-xl border border-slate-200">
                        <span className="text-base sm:text-lg font-bold font-mono text-slate-900 tracking-wider">
                          {vaNumber || "Memuat nomor VA..."}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyText(vaNumber.replace(/\s+/g, ""), "Nomor Virtual Account")}
                          className="px-3 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#0F4C81] font-bold text-xs transition flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <Copy size={13} weight="bold" />
                          <span>{isCopied ? "Tersalin!" : "Salin"}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Action Buttons & Note */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="flex flex-col sm:flex-row items-center gap-2">
                <button
                  type="button"
                  onClick={handleManualCheckStatus}
                  disabled={isRefreshing}
                  className="w-full sm:flex-1 py-2.5 px-4 rounded-xl bg-[#0F4C81] text-white text-xs font-bold hover:bg-[#0c3c66] transition shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ArrowsClockwise size={15} weight="bold" className={isRefreshing ? "animate-spin" : ""} />
                  <span>{isRefreshing ? "Memeriksa Status..." : "Cek Status Pembayaran"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsCancelModalOpen(true)}
                  className="w-full sm:w-auto py-2.5 px-4 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold transition cursor-pointer"
                >
                  Batalkan Pesanan
                </button>
              </div>

              {/* Contextual navigation buttons */}
              {from === "card" && (
                <Link
                  href="/orders?domain=PRODUCT&status=BELUM_BAYAR"
                  className="w-full py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ArrowLeft size={14} weight="bold" />
                  <span>Kembali ke Daftar Pesanan</span>
                </Link>
              )}

              {from === "detail" && (
                <Link
                  href={originOrderId ? `/orders/products/${originOrderId}` : `/orders?domain=PRODUCT&status=BELUM_BAYAR`}
                  className="w-full py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ArrowLeft size={14} weight="bold" />
                  <span>Kembali ke Detail Pesanan</span>
                </Link>
              )}

              {from !== "card" && from !== "detail" && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Link
                    href="/"
                    className="py-2.5 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer text-center"
                  >
                    <House size={14} weight="bold" />
                    <span>Kembali ke Beranda</span>
                  </Link>
                  <Link
                    href="/orders?domain=PRODUCT&status=BELUM_BAYAR"
                    className="py-2.5 px-3 rounded-xl bg-sky-50 border border-sky-200 hover:bg-sky-100 text-[#0F4C81] text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer text-center"
                  >
                    <Package size={14} weight="bold" />
                    <span>Lihat Orderan</span>
                  </Link>
                </div>
              )}

              <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-400 text-center">
                <ShieldCheck size={14} className="text-emerald-600 shrink-0" weight="fill" />
                <span>Dana diamankan oleh Sistem Pembayaran Finance SERVIO (Polling otomatis terintegrasi)</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* PAYMENT METHOD SWITCHER MODAL (OPSI 1) */}
      {isMethodModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isSwitchingMethod && setIsMethodModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-xl border border-slate-200 space-y-4 max-h-[88vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold font-display text-slate-900">
                  Ganti Metode Pembayaran
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  Pilih kanal baru di bawah untuk memperbarui instruksi QR/VA Midtrans dan biaya metodenya.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsMethodModalOpen(false)}
                disabled={isSwitchingMethod}
                className="w-8 h-8 rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50 flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-50"
                aria-label="Tutup modal ganti metode"
              >
                <X size={16} weight="bold" />
              </button>
            </div>

            <div className="space-y-2 overflow-y-auto pr-1 flex-1">
              {methodPickerOptions.map((ch) => {
                const isCurrent = ch.code === activeChannelCode;
                const isUpdatingThis = switchingChannelCode === ch.code;
                const estimatedTotal = Number(basePayable) + ch.estimatedFeeIdr;
                return (
                  <button
                    key={ch.code}
                    type="button"
                    disabled={isSwitchingMethod || isCurrent}
                    onClick={() => switchPaymentMethodByChannel(ch.code, ch.name)}
                    className={`w-full text-left p-3.5 rounded-2xl border transition flex items-center justify-between gap-3 ${
                      isCurrent
                        ? "border-[#0F4C81] bg-sky-50/70 ring-1 ring-[#0F4C81]/30 cursor-default"
                        : "border-slate-200 hover:border-[#0F4C81]/60 hover:bg-slate-50/80 bg-white cursor-pointer"
                    } disabled:opacity-75`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          isCurrent
                            ? "bg-[#0F4C81] text-white"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {ch.category === "QRIS" ? (
                          <QrCode size={18} weight="bold" />
                        ) : (
                          <Bank size={18} weight="bold" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-slate-900">
                            {ch.name}
                          </span>
                          {isCurrent && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0F4C81] bg-white px-2 py-0.5 rounded-full border border-[#0F4C81]/30">
                              <Check size={10} weight="bold" />
                              Aktif
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {ch.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-0.5">
                      {isUpdatingThis ? (
                        <div className="flex items-center gap-1 text-[11px] font-bold text-[#0F4C81]">
                          <CircleNotch size={14} className="animate-spin" />
                          <span>Memproses...</span>
                        </div>
                      ) : (
                        <>
                          <span className="text-xs font-bold text-slate-800 block tabular-nums">
                            {ch.estimatedFeeIdr > 0
                              ? ch.feeType === "PERCENTAGE"
                                ? `${formatRupiah(ch.estimatedFeeIdr)} (${ch.feePercentage}%)`
                                : formatRupiah(ch.estimatedFeeIdr)
                              : "Gratis"}
                          </span>
                          {basePayable > 0 && (
                            <span className="text-[10px] text-slate-400 block tabular-nums">
                              Total {formatRupiah(estimatedTotal)}
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* CANCEL MODAL */}
      {isCancelModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <WarningCircle size={28} weight="bold" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-slate-900">Batalkan Tagihan Belum Bayar?</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Membatalkan tagihan ini akan membatalkan seluruh pesanan toko di dalam CheckoutGroup ini ({ordersList.length} pesanan). Tindakan ini tidak dapat dibatalkan.
              </p>
            </div>
            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCancelModalOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              >
                Kembali
              </button>
              <button
                type="button"
                onClick={handleConfirmCancelUnpaid}
                disabled={isCancelling}
                className="px-5 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition cursor-pointer flex items-center gap-1.5"
              >
                {isCancelling ? <CircleNotch size={14} className="animate-spin" /> : null}
                <span>Ya, Batalkan Semua</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMessage && (
        <Toast
          message={toastMessage}
          type="info"
          onClose={() => setToastMessage(null)}
        />
      )}
    </div>
  );
}

export default function ProductPaymentPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white flex flex-col items-center justify-center p-4 font-body">
          <CircleNotch size={40} className="animate-spin text-[#0F4C81] mb-3" />
          <h2 className="text-sm font-bold text-slate-800">Menghubungkan ke Finance Service...</h2>
          <p className="text-xs text-slate-500 mt-1">Memuat data tagihan dan proyeksi pembayaran aman.</p>
        </div>
      }
    >
      <ProductPaymentContent />
    </Suspense>
  );
}
