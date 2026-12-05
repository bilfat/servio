"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Package,
  ShieldCheck,
  CheckCircle,
  Warning,
  Storefront,
  MapPin,
  Star,
  ArrowRight,
  ShoppingCart,
} from "@phosphor-icons/react";
import { ApiProduct, getProductMediaUrl } from "@/types/domain";
import { formatRupiah } from "@/components/data-display/PriceBreakdown";

export interface ProductCardData {
  id: string;
  title: string;
  category: string;
  price: number;
  stock: number;
  compatibilityTags: string[];
  merchantName: string;
  rating?: number;
  reviewCount?: number;
  merchantRating?: number;
  merchantReviewCount?: number;
  thumbnailUrl?: string;
  warrantyMonths?: number;
}

export interface ProductCardProps {
  product: ApiProduct | ProductCardData;
  categoryLabel?: string;
  distanceStr?: string;
  ratingAvg?: number | null;
  ratingTitle?: string;
  reviewCount?: number;
  onSelectMerchant?: (merchant: { id: string; name: string; city: string }) => void;
  onAddToCart?: (id: string) => void;
  className?: string;
}

function isProductCardData(p: ApiProduct | ProductCardData): p is ProductCardData {
  return !("productId" in p);
}

function hasActiveWarranty(product: ApiProduct): boolean {
  let pol: unknown = product.warrantyPolicy ?? (product as unknown as Record<string, unknown>).warranty_policy;
  let guard = 0;
  while (typeof pol === "string" && guard < 3) {
    guard += 1;
    try {
      const parsed = JSON.parse(pol);
      if (parsed === pol) break;
      pol = parsed;
    } catch {
      break;
    }
  }
  if (!pol || typeof pol !== "object") return false;
  const obj = pol as Record<string, unknown>;
  const durationDays = Number(obj.durationDays ?? obj.duration_days ?? 0);
  const durationMonths = Number(obj.durationMonths ?? obj.duration_months ?? 0);
  const days = durationDays > 0 ? durationDays : durationMonths * 30;
  return Boolean(
    days > 0 ||
      obj.presetId ||
      obj.preset_id ||
      (typeof obj.name === "string" && obj.name.trim() !== "" && obj.name !== "Tanpa Garansi")
  );
}

function formatApiPriceRange(product: ApiProduct): string {
  if (product.priceRangeFormatted) return product.priceRangeFormatted;
  if (product.priceDisplay) return product.priceDisplay;
  if (
    product.minPrice !== undefined &&
    product.maxPrice !== undefined &&
    product.minPrice !== product.maxPrice
  ) {
    return `Rp${product.minPrice.toLocaleString("id-ID")} – Rp${product.maxPrice.toLocaleString("id-ID")}`;
  }
  if (product.minPrice !== undefined && product.minPrice > 0) {
    return `Rp${product.minPrice.toLocaleString("id-ID")}`;
  }
  return "Lihat Detail";
}

export function ProductCard({
  product,
  categoryLabel,
  distanceStr,
  ratingAvg,
  ratingTitle,
  reviewCount,
  onSelectMerchant,
  onAddToCart,
  className = "",
}: ProductCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const legacy = isProductCardData(product);

  const productId = legacy ? product.id : product.productId;
  const title = legacy ? product.title : product.name;
  const totalStock = legacy
    ? product.stock
    : (product.totalStock ?? product.variants?.reduce((acc, v) => acc + (v.stock || 0), 0) ?? 0);
  const isOutOfStock = totalStock <= 0;
  const isLowStock = legacy && totalStock > 0 && totalStock <= 3;

  const mediaSrc = legacy ? (product.thumbnailUrl || null) : getProductMediaUrl(product.media);
  const warrantyAvailable = legacy
    ? Boolean(
        (product.warrantyMonths && product.warrantyMonths > 0) ||
          ((product as unknown as Record<string, unknown>).warrantyDays &&
            Number((product as unknown as Record<string, unknown>).warrantyDays) > 0)
      )
    : hasActiveWarranty(product);

  const merchantCity = legacy ? "Jakarta Pusat" : (product.merchant?.city || product.merchantCity || "Jakarta Pusat");
  const merchantName = legacy
    ? (product.merchantName || "Toko Mitra Resmi")
    : (product.merchantName || product.merchant?.name || "Toko Mitra Resmi");
  const merchantOrgId = legacy ? undefined : product.merchantOrganizationId;

  const displayCategory = categoryLabel || (legacy ? product.category : product.categoryName) || "Suku Cadang";
  const priceLabel = legacy ? "Harga Resmi" : "Rentang Harga";
  const priceDisplay = legacy ? formatRupiah(product.price) : formatApiPriceRange(product);

  // Resolve combined rating when legacy ProductCardData is passed without explicit ratingAvg
  let resolvedRatingAvg: number | null = ratingAvg ?? null;
  let resolvedReviewCount: number = reviewCount ?? 0;
  let resolvedRatingTitle: string | undefined = ratingTitle;

  if (legacy && ratingAvg === undefined) {
    const hasProdR = Boolean((product.reviewCount ?? 0) > 0 && (product.rating ?? 0) > 0);
    const hasMerchR = Boolean((product.merchantReviewCount ?? 0) > 0 && (product.merchantRating ?? 0) > 0);
    if (hasProdR && hasMerchR) {
      resolvedRatingAvg = ((product.rating ?? 0) + (product.merchantRating ?? 0)) / 2;
      resolvedRatingTitle = `Rating rata-rata: ${resolvedRatingAvg.toFixed(1)} (Produk: ${(product.rating ?? 0).toFixed(1)} & Toko: ${(product.merchantRating ?? 0).toFixed(1)})`;
    } else if (hasProdR) {
      resolvedRatingAvg = product.rating ?? null;
    } else if (hasMerchR) {
      resolvedRatingAvg = product.merchantRating ?? null;
    } else if ((product.rating ?? 0) > 0) {
      resolvedRatingAvg = product.rating ?? null;
    }
    resolvedReviewCount = (product.reviewCount ?? 0) > 0 ? (product.reviewCount ?? 0) : (product.merchantReviewCount ?? 0);
  }

  return (
    <div
      className={`w-full max-w-[340px] mx-auto sm:max-w-none rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs hover:shadow-servio-md hover:border-primary/35 transition-all duration-200 flex flex-col font-body text-left group ${className}`}
    >
      {/* Product Photo Frame (Clean separation: only stock pill inside frame so image & labels never collide) */}
      <Link
        href={`/products/${productId}`}
        prefetch={false}
        className="relative h-44 bg-slate-50/90 border-b border-slate-100 block overflow-hidden shrink-0"
      >
        {mediaSrc && !imageFailed ? (
          <img
            src={mediaSrc}
            alt={title}
            onError={() => setImageFailed(true)}
            className="w-full h-full object-contain p-4 group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center opacity-25 group-hover:scale-105 transition-transform duration-300">
            <Package size={52} weight="duotone" className="text-[#0F4C81]" />
          </div>
        )}

        <div className="absolute top-2.5 right-2.5 z-10">
          {isOutOfStock ? (
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-200/95 text-slate-700 shadow-2xs">
              Habis
            </span>
          ) : isLowStock ? (
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50/95 text-amber-700 border border-amber-200 inline-flex items-center gap-1 shadow-2xs">
              <Warning size={12} weight="fill" />
              <span>Sisa {totalStock}</span>
            </span>
          ) : (
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50/95 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1 shadow-2xs">
              <CheckCircle size={12} weight="fill" />
              <span>Siap</span>
            </span>
          )}
        </div>
      </Link>

      {/* Card Body */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-2">
          {/* Category & Warranty Row (never truncated) */}
          <div className="flex items-center justify-between gap-1.5 flex-wrap">
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-sky-50 text-[#0F4C81] border border-sky-200/80 leading-snug">
              {displayCategory}
            </span>
            {warrantyAvailable && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1 whitespace-nowrap">
                <ShieldCheck size={12} weight="fill" className="text-emerald-600 shrink-0" />
                <span>Tersedia Garansi</span>
              </span>
            )}
          </div>

          {/* Product Name (full title, no ellipsis clipping) */}
          <Link href={`/products/${productId}`} prefetch={false} className="block">
            <h2 className="text-[13px] sm:text-sm font-bold font-display text-slate-900 group-hover:text-[#0F4C81] transition-colors leading-snug break-words">
              {title}
            </h2>
          </Link>

          {/* Store & Distance Row (full store name wraps cleanly instead of clipping) */}
          <div className="flex items-center flex-wrap gap-1.5">
            {onSelectMerchant && merchantOrgId ? (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onSelectMerchant({
                    id: merchantOrgId,
                    name: merchantName,
                    city: merchantCity,
                  });
                }}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0F4C81] hover:text-sky-800 bg-sky-50/80 hover:bg-sky-100 px-2 py-1 rounded-lg border border-sky-100 transition-colors text-left cursor-pointer"
                title={`Lihat toko: ${merchantName} (${merchantCity})`}
              >
                <Storefront size={13} weight="bold" className="shrink-0" />
                <span className="leading-tight break-words">{merchantName}</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0F4C81] bg-sky-50/80 px-2 py-1 rounded-lg border border-sky-100">
                <Storefront size={13} weight="bold" className="shrink-0" />
                <span className="leading-tight break-words">{merchantName}</span>
              </span>
            )}

            {distanceStr && (
              <span
                className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-lg border border-emerald-200 whitespace-nowrap shrink-0"
                title={`Jarak toko: ${distanceStr}`}
              >
                <MapPin size={11} weight="fill" className="text-emerald-600 shrink-0" />
                <span>{distanceStr}</span>
              </span>
            )}
          </div>

          {/* Compatibility tags if legacy data */}
          {legacy && product.compatibilityTags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {product.compatibilityTags.slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-sky-50 text-[#0F4C81] border border-sky-200"
                >
                  Cocok: {tag}
                </span>
              ))}
            </div>
          )}

          {/* Variants / Stock, Brand & Rating Row */}
          <div className="flex items-center justify-between flex-wrap gap-1.5 pt-0.5 text-[11px]">
            <span className="text-slate-500 font-medium">
              {legacy
                ? (totalStock > 0 ? `Stok: ${totalStock}` : "Stok habis")
                : `${product.variantCount || product.variants?.length || 1} Varian \u2022 ${product.brandName || "Universal / OEM"}`}
            </span>

            {resolvedRatingAvg !== null && resolvedRatingAvg > 0 ? (
              <span
                className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 whitespace-nowrap"
                title={resolvedRatingTitle}
              >
                <Star size={11} weight="fill" className="text-amber-400 shrink-0" />
                <span>{resolvedRatingAvg.toFixed(1)}</span>
                <span className="text-slate-500 font-normal">({resolvedReviewCount} penilaian)</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] text-slate-400 whitespace-nowrap">
                <Star size={11} className="text-slate-300 shrink-0" />
                <span>Belum ada penilaian</span>
              </span>
            )}
          </div>
        </div>

        {/* Footer Price & CTA */}
        <div className="pt-3 border-t border-slate-100 flex items-end justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
              {priceLabel}
            </p>
            <p className="text-[13px] sm:text-sm font-bold font-display text-[#0F4C81] tabular-nums leading-snug break-words">
              {priceDisplay}
            </p>
          </div>

          {onAddToCart ? (
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => onAddToCart(productId)}
              className={`p-2.5 rounded-xl transition-all flex items-center justify-center min-w-[38px] min-h-[38px] shrink-0 ${
                isOutOfStock
                  ? "bg-slate-100 text-neutral-disabled cursor-not-allowed"
                  : "bg-primary text-white hover:bg-primary-dark shadow-servio-xs cursor-pointer"
              }`}
              title="Tambah ke Keranjang"
              aria-label="Tambah ke Keranjang"
            >
              <ShoppingCart size={18} weight="bold" />
            </button>
          ) : (
            <Link
              href={`/products/${productId}`}
              prefetch={false}
              className="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 group-hover:bg-[#0F4C81] group-hover:text-white text-[11px] font-bold transition-colors inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
              title="Lihat Detail Produk"
            >
              <span>Detail</span>
              <ArrowRight size={13} weight="bold" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
