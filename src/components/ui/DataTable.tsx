"use client";

import React, { useMemo, useState, useEffect } from "react";
import { CaretLeft, CaretRight, WarningCircle, ArrowClockwise, Tray } from "@phosphor-icons/react";

export interface DataTableColumn<T> {
  key: string;
  header: React.ReactNode;
  align?: "left" | "center" | "right";
  widthClass?: string;
  headerClassName?: string;
  cellClassName?: string;
  render: (row: T, index: number) => React.ReactNode;
}

export interface DataTableServerPagination {
  page: number;
  pageSize: number;
  total: number;
  lastPage: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  rowKey: (row: T, index: number) => string;
  pageSizeOptions?: number[];
  defaultPageSize?: number;
  maxHeightClass?: string;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  rowClassName?: (row: T) => string;
  onRowClick?: (row: T) => void;
  toolbarLeft?: React.ReactNode;
  toolbarRight?: React.ReactNode;
  serverPagination?: DataTableServerPagination;
}

const ALIGN_CLASS: Record<"left" | "center" | "right", string> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};

export function DataTable<T>({
  columns,
  data,
  rowKey,
  pageSizeOptions = [10, 25, 50],
  defaultPageSize = 10,
  maxHeightClass = "max-h-[580px]",
  isLoading = false,
  error = null,
  onRetry,
  emptyTitle = "Belum ada data",
  emptyDescription = "Data akan muncul secara otomatis ketika sudah tersedia.",
  emptyAction,
  rowClassName,
  onRowClick,
  toolbarLeft,
  toolbarRight,
  serverPagination,
}: DataTableProps<T>) {
  const [clientPage, setClientPage] = useState(1);
  const [clientPageSize, setClientPageSize] = useState(defaultPageSize);

  const isServer = Boolean(serverPagination);
  const currentPage = serverPagination?.page ?? clientPage;
  const pageSize = serverPagination?.pageSize ?? clientPageSize;
  const totalItems = serverPagination?.total ?? data.length;
  const totalPages = Math.max(
    1,
    serverPagination?.lastPage ?? Math.ceil(data.length / Math.max(1, pageSize))
  );

  // Reset to page 1 cleanly if dataset shrinks below current offset
  useEffect(() => {
    if (!isServer && clientPage > totalPages) {
      setClientPage(1);
    }
  }, [isServer, clientPage, totalPages]);

  const visibleRows = useMemo(() => {
    if (isServer) return data;
    const start = (currentPage - 1) * pageSize;
    return data.slice(start, start + pageSize);
  }, [isServer, data, currentPage, pageSize]);

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.min(Math.max(1, nextPage), totalPages);
    if (serverPagination) {
      serverPagination.onPageChange(clamped);
    } else {
      setClientPage(clamped);
    }
  };

  const handlePageSizeChange = (nextSize: number) => {
    if (serverPagination) {
      serverPagination.onPageSizeChange?.(nextSize);
    } else {
      setClientPageSize(nextSize);
      setClientPage(1);
    }
  };

  const pageNumbers = useMemo(() => {
    const pages: number[] = [];
    const maxButtons = 5;
    let start = Math.max(1, currentPage - 2);
    const end = Math.min(totalPages, start + maxButtons - 1);
    if (end - start + 1 < maxButtons) {
      start = Math.max(1, end - maxButtons + 1);
    }
    for (let i = start; i <= end; i += 1) {
      pages.push(i);
    }
    return pages;
  }, [currentPage, totalPages]);

  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(totalItems, currentPage * pageSize);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden flex flex-col">
      {(toolbarLeft || toolbarRight || pageSizeOptions.length > 0) && (
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">{toolbarLeft}</div>
          <div className="flex items-center gap-3 flex-wrap justify-between sm:justify-end">
            {toolbarRight}
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
              <span>Tampilkan</span>
              <select
                value={pageSize}
                onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                aria-label="Jumlah baris per halaman"
                className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 cursor-pointer"
              >
                {pageSizeOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt} baris
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}

      {error ? (
        <div className="p-10 text-center space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center mx-auto">
            <WarningCircle size={22} weight="duotone" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <p className="text-sm font-bold text-slate-900">Gagal Memuat Data</p>
            <p className="text-xs text-slate-500">{error}</p>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition cursor-pointer"
            >
              <ArrowClockwise size={14} weight="bold" />
              <span>Muat Ulang</span>
            </button>
          )}
        </div>
      ) : (
        <div className={`overflow-x-auto overflow-y-auto ${maxHeightClass} relative`}>
          <table className="w-full border-collapse text-left min-w-[720px]">
            <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 shadow-[0_1px_0_0_rgba(226,232,240,1)]">
              <tr>
                {columns.map((col) => {
                  const align = ALIGN_CLASS[col.align || "left"];
                  return (
                    <th
                      key={col.key}
                      scope="col"
                      className={`px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap bg-slate-50 ${align} ${col.widthClass || ""} ${col.headerClassName || ""}`}
                    >
                      {col.header}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {isLoading ? (
                Array.from({ length: Math.min(pageSize, 6) }).map((_, rowIdx) => (
                  <tr key={`skeleton-${rowIdx}`} className="animate-pulse">
                    {columns.map((col) => (
                      <td key={`${col.key}-${rowIdx}`} className="px-4 py-3.5">
                        <div className="h-4 bg-slate-100 rounded-md w-4/5" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-6 py-14 text-center">
                    <div className="max-w-sm mx-auto space-y-2.5">
                      <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                        <Tray size={22} weight="duotone" />
                      </div>
                      <p className="text-sm font-bold text-slate-900">{emptyTitle}</p>
                      <p className="text-xs text-slate-500 leading-relaxed">{emptyDescription}</p>
                      {emptyAction && <div className="pt-1">{emptyAction}</div>}
                    </div>
                  </td>
                </tr>
              ) : (
                visibleRows.map((row, index) => {
                  const customClass = rowClassName ? rowClassName(row) : "";
                  const clickableClass = onRowClick ? "cursor-pointer" : "";
                  return (
                    <tr
                      key={rowKey(row, index)}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      className={`transition-colors hover:bg-slate-50/80 ${clickableClass} ${customClass}`}
                    >
                      {columns.map((col) => {
                        const align = ALIGN_CLASS[col.align || "left"];
                        return (
                          <td
                            key={col.key}
                            className={`px-4 py-3 text-xs text-slate-700 align-middle ${align} ${col.widthClass || ""} ${col.cellClassName || ""}`}
                          >
                            {col.render(row, (currentPage - 1) * pageSize + index)}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {!error && !isLoading && (
        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Menampilkan <span className="font-bold text-slate-800">{startItem}</span>
            {" - "}
            <span className="font-bold text-slate-800">{endItem}</span> dari{" "}
            <span className="font-bold text-slate-800">{totalItems}</span> data
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage <= 1}
              aria-label="Halaman sebelumnya"
              className="min-w-[34px] h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <CaretLeft size={14} weight="bold" />
              <span className="hidden sm:inline">Sebelumnya</span>
            </button>

            {pageNumbers.map((pageNo) => {
              const active = pageNo === currentPage;
              return (
                <button
                  key={pageNo}
                  type="button"
                  onClick={() => handlePageChange(pageNo)}
                  aria-current={active ? "page" : undefined}
                  className={`min-w-[34px] h-8 px-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                    active
                      ? "bg-[#0F4C81] text-white border border-[#0F4C81]"
                      : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {pageNo}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage >= totalPages}
              aria-label="Halaman berikutnya"
              className="min-w-[34px] h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <span className="hidden sm:inline">Berikutnya</span>
              <CaretRight size={14} weight="bold" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
