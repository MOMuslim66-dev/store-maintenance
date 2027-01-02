"use client";

import React from "react";
import {
  buildBiboActiveChips,
  clearBiboFilters,
  removeBiboActiveChip,
  type BiboBrand,
  type BiboCatalogFilters,
  type BiboFacets,
  type BiboModel,
} from "@/lib/storefront/biboCatalog";

export interface BiboActiveChipsProps {
  value: BiboCatalogFilters;
  facets: BiboFacets;
  brands?: BiboBrand[];
  models?: BiboModel[];
  onChange: (next: BiboCatalogFilters) => void;
  /** تخصيص سلوك "مسح الكل" (افتراضيًا يحتفظ بالترتيب المختار) */
  onClearAll?: () => void;
  hideClearAll?: boolean;
  className?: string;
}

/**
 * شريط الفلاتر النشطة (Active Chips) — كل شريحة قابلة للإزالة بضغطة،
 * مع زر "مسح الكل". يظهر فوق النتائج وعلى الموبايل خارج الـ Drawer.
 */
export default function BiboActiveChips({
  value,
  facets,
  brands,
  models,
  onChange,
  onClearAll,
  hideClearAll = false,
  className = "",
}: BiboActiveChipsProps) {
  const chips = buildBiboActiveChips(value, facets, brands, models);
  if (chips.length === 0) return null;

  return (
    <div
      dir="rtl"
      aria-label="الفلاتر النشطة"
      className={`flex flex-wrap items-center gap-2 ${className}`}
    >
      {chips.map((chip) => (
        <button
          key={chip.id}
          type="button"
          onClick={() => onChange(removeBiboActiveChip(value, chip))}
          aria-label={`إزالة الفلتر: ${chip.label}`}
          title="إزالة الفلتر"
          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-bold text-emerald-100 transition hover:border-rose-400/50 hover:bg-rose-500/10 hover:text-rose-100"
        >
          <span>{chip.label}</span>
          <span aria-hidden className="text-[10px] font-black opacity-80">
            ✕
          </span>
        </button>
      ))}

      {!hideClearAll ? (
        <button
          type="button"
          onClick={() => (onClearAll ? onClearAll() : onChange(clearBiboFilters(value)))}
          className="rounded-full border border-white/10 px-3 py-1.5 text-[11px] font-black text-zinc-300 transition hover:border-rose-400/40 hover:text-rose-200"
        >
          مسح الكل
        </button>
      ) : null}
    </div>
  );
}
