"use client";

import { useEffect, useRef } from "react";

const FINANCE_SYNC_CHANNEL = "servio-finance-config-sync";
const FINANCE_SYNC_STORAGE_KEY = "servio:finance-config-updated";

/**
 * Broadcasts that payment channel configuration or platform fee policies changed
 * so open checkout/payment tabs re-fetch authoritative rates immediately.
 */
export function notifyFinanceConfigChanged(): void {
  if (typeof window === "undefined") return;

  try {
    if ("BroadcastChannel" in window) {
      const ch = new BroadcastChannel(FINANCE_SYNC_CHANNEL);
      ch.postMessage({ updatedAt: Date.now() });
      ch.close();
    }
  } catch {
    // Ignore unsupported BroadcastChannel contexts
  }

  try {
    window.localStorage.setItem(FINANCE_SYNC_STORAGE_KEY, String(Date.now()));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

interface UseFinanceSyncRefreshOptions {
  enabled?: boolean;
  minIntervalMs?: number;
}

/**
 * Re-runs `onRefresh` when the browser tab regains focus or when another tab
 * notifies that Finance fees/policies were updated.
 */
export function useFinanceSyncRefresh(
  onRefresh: () => void,
  options: UseFinanceSyncRefreshOptions = {}
): void {
  const { enabled = true, minIntervalMs = 2000 } = options;
  const callbackRef = useRef(onRefresh);
  const lastRunRef = useRef(0);

  useEffect(() => {
    callbackRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    const triggerRefresh = (force: boolean) => {
      const now = Date.now();
      if (!force && now - lastRunRef.current < minIntervalMs) {
        return;
      }
      lastRunRef.current = now;
      callbackRef.current();
    };

    const handleFocus = () => triggerRefresh(false);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        triggerRefresh(false);
      }
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === FINANCE_SYNC_STORAGE_KEY) {
        triggerRefresh(true);
      }
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("storage", handleStorage);

    let channel: BroadcastChannel | null = null;
    try {
      if ("BroadcastChannel" in window) {
        channel = new BroadcastChannel(FINANCE_SYNC_CHANNEL);
        channel.onmessage = () => triggerRefresh(true);
      }
    } catch {
      channel = null;
    }

    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("storage", handleStorage);
      if (channel) {
        channel.close();
      }
    };
  }, [enabled, minIntervalMs]);
}
