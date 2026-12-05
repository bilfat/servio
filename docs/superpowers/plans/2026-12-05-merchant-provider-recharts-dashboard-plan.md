# Merchant & Provider Recharts Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade Merchant and Provider analytics dashboards to interactive Recharts charts (Combo Area-Bar, Donut/Pie, Grouped Bar, Stacked Bar, ReferenceLine Bar) with natural Indonesian titles and complete operational insights.

**Architecture:** Install `recharts`, create shared chart primitives/tooltip helpers (`src/components/charts/ChartPrimitives.tsx`), build `src/components/merchant/MerchantCharts.tsx`, rebuild `src/components/provider/ProviderCharts.tsx` with Recharts (preserving exported symbol compatibility), and integrate seamlessly into `/merchant/dashboard`, `/provider/dashboard`, and `ServicePerformanceTab`.

**Tech Stack:** Next.js 16, React 19, TypeScript, Recharts, Tailwind CSS, Phosphor Icons.

**Spec:** `docs/superpowers/specs/2026-12-05-merchant-provider-recharts-dashboard-design.md`

---

## Global Constraints

- Pure formal Indonesian copy without em dashes (`—`).
- Clean `ChartEmptyState` for empty data; non-overlapping custom Recharts tooltips.
- Do not mention file names, file paths, or extensions in user-facing chat messages.
- Verify `npx tsc --noEmit` and `npm run build` pass with exit code 0 after final edits.

## Tasks

- [ ] **Task 1:** Install `recharts` via npm cleanly and check installed version/compatibility with React 19.
- [ ] **Task 2:** Create `src/components/charts/ChartPrimitives.tsx` holding shared formatters, `ChartEmptyState`, custom Recharts `ChartTooltipCard`, and reusable `DonutBreakdownChart` component (used across Merchant and Provider pie/donut panels so zero donut code is duplicated).
- [ ] **Task 3:** Create `src/components/merchant/MerchantCharts.tsx` (Revenue & Orders Combo Chart, Stock Sold vs Remaining Grouped Bar Chart, Rating Stars Bar Chart) and wire all 6 interactive charts into `src/app/(business)/merchant/dashboard/page.tsx` (plus Warranty Active badge/breakdown in Purnajual card).
- [ ] **Task 4:** Upgrade `src/components/provider/ProviderCharts.tsx` to Recharts (`RevenueOrdersComboChart`, `ServiceCompletionChart` / alias `ServiceFunnelStackedChart`, `OrderWarrantyDonutChart`, `TechnicianRatingBarChart`, `TechnicianWorkloadDonutChart`, `AfterSalesTrendChart`), update `src/app/(business)/provider/dashboard/page.tsx` titles & workload dataset, and rename `"Corong"` labels inside `src/components/provider/ServicePerformanceTab.tsx`.
- [ ] **Task 5:** Run `npx tsc --noEmit` and `npm run build` and verify all routes build with zero errors.

