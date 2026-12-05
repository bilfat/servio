# Provider Order-Warranty Connection & Modal Pop-up Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Connect Provider completed service orders and warranty claims two-way (matching Merchant Option B with a unified `Selesai` tab) and convert all 5 Provider right-slide drawers to centered pop-up modals.

**Architecture:** Reuse the shared `/api/v1/after-sales/business/warranties` endpoint and existing `Modal` / `DataTable` primitives across `/provider/orders`, `/provider/warranty`, `/provider/workers`, `/provider/reviews`, and `ServicePerformanceTab`. Extract small order-matching helpers cleanly without duplicating state logic.

**Tech Stack:** Laravel 11 / PHPUnit (`after-sales-service`), Next.js 16 (App Router / TypeScript), Tailwind CSS, `Modal` (`@/components/ui/Modal`), `DataTable` (`@/components/ui/DataTable`).

**Spec:** `docs/superpowers/specs/2026-12-05-provider-order-warranty-and-modal-design.md`

## Global Constraints

- Pure formal Indonesian UI copy with zero em dashes (`—`).
- Full borders / subtle surface tints only (no one-sided `border-l-4` bars per `impeccable` craft floor).
- Never mention file names, paths, or extensions in user-facing chat messages.
- Run PHPUnit, `npx tsc --noEmit`, and `npm run build` after the final edit.

## Review Focus

- `ProviderOrderModal` early return guard (`if (!order) return null`) vs `Modal` open animation and hooks.
- Matching orders across UUID `sourceOrderId`, `orderNumber`, and case-insensitive search params (`?tab=SELESAI&search=...`).
- Ensuring `SERVICE_WARRANTY` claims route to `klaim` when `REWORK` vs `refund` when `REFUND`.
- Preserving existing modal/form handlers inside `/provider/workers`, `/provider/reviews`, `/provider/warranty`, and `ServicePerformanceTab` when swapping `Drawer` -> `Modal`.
- Avoiding horizontal overflow or double-scroll traps inside wide centered modals on small viewports (`max-h-[90vh] flex flex-col`).

---

## Tasks

- [ ] **Task 1:** Verify backend Provider coverage in `BusinessWarrantyTrackingTest.php` (`SERVICE` order warranty entitlement + `claim_service` case linkage) and ensure `WarrantyService::syncServiceOrdersCollection` falls back cleanly to `$snap['warranty_config']` when present.
- [ ] **Task 2:** Convert `ProviderOrderDrawer.tsx` from `<Drawer>` to centered `<Modal size="3xl">` (`ProviderOrderModal` with alias export) and add **Status Garansi & Pengajuan Purnajual** block with direct links to `/provider/warranty`.
- [ ] **Task 3:** Upgrade `/provider/orders` (`page.tsx`): unify `Selesai` tab (`SELESAI`) + `Dibatalkan` tab (`BATAL`), add Option B sub-filters (*Semua Selesai*, *Garansi Aktif*, *Ada Pengajuan Klaim*), integrate `afterSalesApi.business.getWarranties` + `useAfterSales()`, add `"Garansi & Pengajuan"` column, remove `border-l-4` in favor of clean tinting, and support `?tab=&search=`.
- [ ] **Task 4:** Upgrade `/provider/warranty` (`page.tsx`): add `Daftar Garansi Pesanan` (`warranties`) tab backed by `DataTable`, status filters, clickable order links & `"Proses Klaim"` buttons, support `?tab=&search=`, add `"Lihat Pesanan"` links on claim/refund rows, and swap claim detail `<Drawer>` -> `<Modal size="xl">`.
- [ ] **Task 5:** Convert the remaining 3 Provider slide-over Drawers (`provider/workers/page.tsx`, `provider/reviews/page.tsx`, `src/components/provider/ServicePerformanceTab.tsx`) to centered `<Modal>` dialogs cleanly.
- [ ] **Task 6:** Execute verification suite (`php artisan test`, `npx tsc --noEmit`, `npm run build`) and verify all checks pass.
