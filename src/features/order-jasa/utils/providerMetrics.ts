import { ServiceOrder } from "../types";

export interface ServiceOrderWarrantyState {
  hasWarranty: boolean;
  warrantyDays: number;
  isActive: boolean;
  isExpired: boolean;
  remainingDays: number;
  expiresAt: string | null;
}

export interface ComputedServiceFunnelRow {
  serviceId: string;
  serviceName: string;
  totalOrdered: number;
  completedCount: number;
  diagnosisOnlyCount: number;
  inProgressCount: number;
  cancelledBeforeDiagnosisCount: number;
  activeWarrantyCount: number;
  totalRevenueIdr: number;
  completionRate: number;
  diagnosisConversionRate: number;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function formatCurrencyIdr(value?: number | null): string {
  const safeVal = Number.isFinite(Number(value)) ? Number(value) : 0;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(safeVal);
}

/**
 * Determine whether a completed service order still has an active warranty period.
 */
export function getServiceOrderWarrantyState(
  order: ServiceOrder,
  nowMs: number = Date.now()
): ServiceOrderWarrantyState {
  const warrantyDays = Number(
    order.serviceSnapshot?.warrantyDurationDays ?? 0
  );

  if (!Number.isFinite(warrantyDays) || warrantyDays <= 0) {
    return {
      hasWarranty: false,
      warrantyDays: 0,
      isActive: false,
      isExpired: false,
      remainingDays: 0,
      expiresAt: null,
    };
  }

  const completedSource = order.completedAt || order.updatedAt;
  if (order.status !== "COMPLETED" || !completedSource) {
    return {
      hasWarranty: true,
      warrantyDays,
      isActive: false,
      isExpired: false,
      remainingDays: warrantyDays,
      expiresAt: null,
    };
  }

  const completedMs = new Date(completedSource).getTime();
  if (Number.isNaN(completedMs)) {
    return {
      hasWarranty: true,
      warrantyDays,
      isActive: false,
      isExpired: false,
      remainingDays: 0,
      expiresAt: null,
    };
  }

  const expiresMs = completedMs + warrantyDays * MS_PER_DAY;
  const remainingDays = Math.ceil((expiresMs - nowMs) / MS_PER_DAY);
  const isActive = remainingDays > 0;

  return {
    hasWarranty: true,
    warrantyDays,
    isActive,
    isExpired: !isActive,
    remainingDays: isActive ? remainingDays : 0,
    expiresAt: new Date(expiresMs).toISOString(),
  };
}

/**
 * Aggregate per-service booking funnel metrics from order list (fallback when service-analytics endpoint is syncing).
 */
export function computeServiceFunnelAnalytics(
  orders: ServiceOrder[],
  nowMs: number = Date.now()
): ComputedServiceFunnelRow[] {
  const map = new Map<string, ComputedServiceFunnelRow>();

  for (const order of orders) {
    const serviceId = order.serviceSnapshot?.id || order.id;
    const serviceName = order.serviceSnapshot?.title || "Layanan Jasa";

    let row = map.get(serviceId);
    if (!row) {
      row = {
        serviceId,
        serviceName,
        totalOrdered: 0,
        completedCount: 0,
        diagnosisOnlyCount: 0,
        inProgressCount: 0,
        cancelledBeforeDiagnosisCount: 0,
        activeWarrantyCount: 0,
        totalRevenueIdr: 0,
        completionRate: 0,
        diagnosisConversionRate: 0,
      };
      map.set(serviceId, row);
    }

    row.totalOrdered += 1;

    const hasDiagnosis =
      Boolean(order.diagnosis) ||
      Boolean(order.cancellation?.diagnosisEligibleForHold) ||
      (order.diagnosisHistory?.length ?? 0) > 0;
    const diagFee = Number(order.serviceSnapshot?.diagnosisFee ?? 0);
    const workTotal = Number(order.diagnosis?.costBreakdown?.workTotal ?? 0);
    const partsTotal = Number(order.diagnosis?.costBreakdown?.sparepartTotal ?? 0);

    if (order.status === "COMPLETED") {
      row.completedCount += 1;
      row.totalRevenueIdr += diagFee + workTotal + partsTotal;
      if (getServiceOrderWarrantyState(order, nowMs).isActive) {
        row.activeWarrantyCount += 1;
      }
    } else if (order.status === "CANCELLED") {
      if (hasDiagnosis) {
        row.diagnosisOnlyCount += 1;
        row.totalRevenueIdr += diagFee;
      } else {
        row.cancelledBeforeDiagnosisCount += 1;
      }
    } else if (order.subStatus === "CANCELLED_PRICE_REJECTED") {
      row.diagnosisOnlyCount += 1;
      row.totalRevenueIdr += diagFee;
    } else {
      row.inProgressCount += 1;
    }
  }

  return Array.from(map.values())
    .map((item) => {
      const total = Math.max(1, item.totalOrdered);
      const diagReached = item.completedCount + item.diagnosisOnlyCount;
      return {
        ...item,
        completionRate: Math.round((item.completedCount / total) * 1000) / 10,
        diagnosisConversionRate:
          diagReached > 0 ? Math.round((item.completedCount / diagReached) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.totalOrdered - a.totalOrdered);
}

/**
 * Guards provider accept/reject actions so terminal, in-progress, or already-assigned
 * orders never render stale decision buttons even if cached state lagged behind.
 */
export function isOrderAwaitingProviderDecision(order?: ServiceOrder | null): boolean {
  if (!order) return false;
  if (order.providerDecisionStatus !== "PENDING") return false;
  if (
    order.status === "COMPLETED" ||
    order.status === "CANCELLED" ||
    order.status === "IN_PROGRESS"
  ) {
    return false;
  }
  if (
    order.subStatus === "EXECUTION_PENDING" ||
    order.subStatus === "PAYMENT_OVERDUE"
  ) {
    return false;
  }
  if (order.assignment?.workerId || order.diagnosis || order.execution) {
    return false;
  }
  return true;
}
