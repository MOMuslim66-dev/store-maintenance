"use client";

import React from "react";
import {
  BIBO_KIND_LABELS,
  biboColorLabel,
  biboPortTypeLabel,
  biboProductDisplayName,
  biboQualityLabel,
  biboWarrantyLabel,
  biboWithFrameLabel,
  formatBiboNumber,
  formatBiboPrice,
  withAlphaColor,
  type BiboCatalogProduct,
} from "@/lib/storefront/biboCatalog";
import type { DesignerTheme, DesignerTexts } from "@/lib/designerConfig";

export interface ProductCardProps {
  product: BiboCatalogProduct;
  /** اختياري: عند تمريره يظهر زر الإضافة للسلة فعليًا */
  onAddToCart?: (product: BiboCatalogProduct) => void;
  /** اختياري: فتح تفاصيل المنتج */
  onSelect?: (product: BiboCatalogProduct) => void;
  /** اختياري: هل المنتج في المفضلة؟ */
  isFavorite?: boolean;
  /** اختياري: تبديل حالة المفضلة */
  onToggleFavorite?: (product: BiboCatalogProduct) => void;
  className?: string;
  /** إعدادات مظهر البطاقة من استوديو التصميم */
  theme?: Pick<
    DesignerTheme,
    | "cardRadiusPx"
    | "productImageHeightPx"
    | "productImageWidthPct"
    | "imageFit"
    | "themeSurfaceColor"
    | "textColor"
    | "mutedTextColor"
    | "accentColor"
    | "buttonBgColor"
    | "buttonTextColor"
  >;
  /** نصوص واجهة المتجر من استوديو التصميم */
  texts?: Pick<
    DesignerTexts,
    | "addToCartLabel"
    | "unavailableLabel"
    | "outOfStockLabel"
    | "availableLabel"
    | "priceCurrency"
    | "previewBadge"
    | "discountBadge"
  >;
}

/** شرائح مواصفات المنتج حسب النوع (قطع غيار / إكسسوارات) */
export function productSpecChips(product: BiboCatalogProduct): string[] {
  const chips: string[] = [];
  if (product.kind === "spare_part") {
    if (product.quality) chips.push(biboQualityLabel(product.quality));
    if (product.withFrame !== null) chips.push(biboWithFrameLabel(product.withFrame));
    if (product.warrantyMonths !== null) {
      chips.push(`ضمان ${biboWarrantyLabel(product.warrantyMonths)}`);
    }
  } else {
    if (product.portType) chips.push(biboPortTypeLabel(product.portType));
    if (product.wattage !== null) chips.push(`${formatBiboNumber(product.wattage)} واط`);
    if (product.color) chips.push(biboColorLabel(product.color));
  }
  return chips;
}

/** بديل نظيف للصورة عند عدم توفّرها (أيقونة SVG بدل نص «بدون صورة») */
function ProductImagePlaceholder({ kind }: { kind: BiboCatalogProduct["kind"] }) {
  return (
    <div
      aria-hidden="true"
      className="flex h-full w-full items-center justify-center"
      style={{
        background:
          "radial-gradient(120% 90% at 30% 20%, rgba(52,211,153,0.16) 0%, rgba(15,23,42,0.9) 55%, rgba(2,6,23,0.98) 100%)",
      }}
    >
      <svg
        viewBox="0 0 64 64"
        className="h-20 w-20 opacity-60"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ color: "#94a3b8" }}
      >
        {kind === "spare_part" ? (
          <>
            <rect x="18" y="6" width="28" height="52" rx="5" />
            <path d="M24 14h16M24 50h16M26 30h12M26 36h12" />
          </>
        ) : (
          <>
            <path d="M12 30v4a20 20 0 0 0 40 0v-4" />
            <rect x="6" y="24" width="10" height="16" rx="3" />
            <rect x="48" y="24" width="10" height="16" rx="3" />
            <path d="M32 50v8" />
          </>
        )}
      </svg>
    </div>
  );
}

export default function ProductCard({
  product,
  onAddToCart,
  onSelect,
  isFavorite = false,
  onToggleFavorite,
  className = "",
  theme,
  texts,
}: ProductCardProps) {
  const inStock = product.stockQty > 0;
  const title = biboProductDisplayName(product);
  const brandModel = [product.brandNameAr, product.modelNameAr].filter(Boolean).join(" • ");
  const specs = productSpecChips(product);

  const radius = Math.max(0, Math.min(160, Number(theme?.cardRadiusPx ?? 16)));
  const imageHeight = Math.max(40, Math.min(1600, Number(theme?.productImageHeightPx ?? 208)));
  const imageWidthPct = Math.max(20, Math.min(100, Number(theme?.productImageWidthPct ?? 100)));
  const imageFit = theme?.imageFit ?? "cover";
  const surface = theme?.themeSurfaceColor ?? "#12141a";
  const textColor = theme?.textColor ?? "#f4f4f5";
  const mutedColor = theme?.mutedTextColor ?? "#a1a1aa";
  const accent = theme?.accentColor ?? "#34d399";
  const btnBg = theme?.buttonBgColor ?? "#ffffff";
  const btnText = theme?.buttonTextColor ?? "#09090b";

  const addLabel = texts?.addToCartLabel ?? "أضف للسلة";
  const unavailableLabel = texts?.unavailableLabel ?? "غير متاح";
  const outOfStockLabel = texts?.outOfStockLabel ?? "نفد المخزون";
  const availableLabel = texts?.availableLabel ?? "متاح";
  const priceCurrency = texts?.priceCurrency ?? "ج.م";

  return (
    <article
      dir="rtl"
      className={`group relative flex h-full flex-col overflow-hidden shadow-lg shadow-black/20 transition hover:-translate-y-0.5 ${className}`}
      style={{
        borderRadius: `${radius}px`,
        backgroundColor: surface,
        border: `1px solid ${withAlphaColor("#ffffff", 0.1)}`,
      }}
    >
      {/* الصورة + الشارات (العرض % من البطاقة والارتفاع px مستقلان تمامًا عن حجم اللوجو) */}
      <div
        className="relative mx-auto overflow-hidden"
        style={{
          width: `${imageWidthPct}%`,
          height: `${imageHeight}px`,
          backgroundColor: "rgba(9, 9, 11, 0.85)",
        }}
      >
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.imageUrl}
            alt={title}
            loading="lazy"
            decoding="async"
            className={`h-full w-full transition duration-500 group-hover:scale-105 ${
              inStock ? "" : "opacity-45 grayscale"
            }`}
            style={{ objectFit: imageFit }}
          />
        ) : (
          <ProductImagePlaceholder kind={product.kind} />
        )}

        {/* نوع المنتج */}
        <span className="absolute top-2.5 right-2.5 rounded-full border border-white/15 bg-zinc-950/80 px-2.5 py-1 text-[10px] font-black text-zinc-100 backdrop-blur">
          {BIBO_KIND_LABELS[product.kind]}
        </span>

        {/* درجة الجودة لقطع الغيار — تظهر أعلى اليسار فقط عند توفرها */}
        {product.kind === "spare_part" && product.quality ? (
          <span className="absolute top-2.5 left-2.5 rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 text-[10px] font-black text-sky-200 backdrop-blur">
            {biboQualityLabel(product.quality)}
          </span>
        ) : null}

        {/* زر المفضلة (Wishlist) */}
        {onToggleFavorite ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(product);
            }}
            aria-pressed={isFavorite}
            aria-label={isFavorite ? `إزالة ${title} من المفضلة` : `إضافة ${title} إلى المفضلة`}
            title={isFavorite ? "إزالة من المفضلة" : "أضف إلى المفضلة"}
            className={`absolute bottom-2.5 left-2.5 flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur transition ${
              isFavorite
                ? "border-rose-400/60 bg-rose-500/25 text-rose-300"
                : "border-white/20 bg-zinc-950/75 text-zinc-200 hover:border-rose-400/50 hover:text-rose-200"
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill={isFavorite ? "currentColor" : "none"}
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          </button>
        ) : null}

        {!inStock ? (
          <div className="absolute inset-x-0 bottom-0 bg-rose-950/85 py-1.5 text-center text-[11px] font-black text-rose-100 backdrop-blur">
            {outOfStockLabel}
          </div>
        ) : product.stockQty <= 3 ? (
          <span className="absolute bottom-2.5 right-2.5 rounded-full bg-amber-500/90 px-2 py-0.5 text-[10px] font-black text-zinc-950">
            باقي {product.stockQty} فقط
          </span>
        ) : null}
      </div>

      {/* المحتوى */}
      <div className="flex flex-1 flex-col gap-2 p-3.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
          <span className="truncate" style={{ color: mutedColor }}>
            {brandModel || product.brandNameAr}
          </span>
          <span
            className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black"
            style={
              inStock
                ? { backgroundColor: "rgba(16,185,129,0.15)", color: "#6ee7b7" }
                : { backgroundColor: "rgba(244,63,94,0.15)", color: "#fda4af" }
            }
          >
            {inStock ? availableLabel : outOfStockLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onSelect?.(product)}
          disabled={!onSelect}
          className="line-clamp-2 text-right text-sm font-black leading-6 transition enabled:hover:opacity-80 disabled:cursor-default"
          style={{ color: textColor }}
          title={title}
        >
          {title}
        </button>

        {product.nameEn ? (
          <p
            dir="ltr"
            className="line-clamp-1 text-right text-[11px] font-semibold"
            style={{ color: mutedColor }}
          >
            {product.nameEn}
          </p>
        ) : null}

        {specs.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5">
            {specs.map((chip) => (
              <li
                key={chip}
                className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-bold text-zinc-300"
              >
                {chip}
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-auto flex items-end justify-between gap-2 border-t border-white/10 pt-3">
          <div>
            <p className="text-[10px] font-bold" style={{ color: mutedColor }}>
              السعر
            </p>
            <p className="text-base font-black" style={{ color: accent }}>
              {formatBiboPrice(product.price)} {priceCurrency}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onAddToCart?.(product)}
            disabled={!inStock}
            aria-label={`أضف ${title} إلى السلة`}
            className="rounded-xl px-3.5 py-2 text-xs font-black transition disabled:cursor-not-allowed"
            style={
              inStock
                ? { backgroundColor: btnBg, color: btnText, border: "1px solid transparent" }
                : {
                    backgroundColor: "#0f172a",
                    color: "#64748b",
                    border: "1px solid #334155",
                  }
            }
          >
            {inStock ? addLabel : unavailableLabel}
          </button>
        </div>
      </div>
    </article>
  );
}
