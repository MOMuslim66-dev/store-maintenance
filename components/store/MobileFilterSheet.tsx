"use client";

import React, { useEffect, useId, useRef } from "react";
import { formatBiboNumber } from "@/lib/storefront/biboCatalog";

export interface MobileFilterSheetProps {
  open: boolean;
  /** يُفضّل تمرير دالة ثابتة (useCallback) */
  onClose: () => void;
  /** عدد المنتجات المطابقة للفلاتر الحالية */
  resultCount: number;
  loading?: boolean;
  title?: string;
  /** محتوى الفلاتر (عادةً <BiboStoreFilters ... />) */
  children: React.ReactNode;
}

/**
 * Drawer سفلي للموبايل يعرض الفلاتر مع عدد النتائج المطابقة:
 *  - خلفية معتمة قابلة للنقر للإغلاق
 *  - إغلاق بمفتاح Escape + قفل تمرير الصفحة + إعادة التركيز
 *  - زر سفلي ثابت "عرض N منتج" يغلق اللوحة ويطبّق الفلاتر (الفلاتر تُطبَّق لحظيًا)
 */
export default function MobileFilterSheet({
  open,
  onClose,
  resultCount,
  loading = false,
  title = "الفلاتر",
  children,
}: MobileFilterSheetProps) {
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused =
      typeof document !== "undefined" ? (document.activeElement as HTMLElement | null) : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtnRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  const countLabel = `${formatBiboNumber(resultCount)} منتج`;

  return (
    <div dir="rtl" className="fixed inset-0 z-[95]">
      {/* الخلفية */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="إغلاق الفلاتر"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default bg-black/70 backdrop-blur-sm"
      />

      {/* اللوحة السفلية */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border-t border-white/10 bg-[#101218] shadow-2xl shadow-black/60"
      >
        <div className="flex justify-center pt-2.5">
          <span aria-hidden className="h-1 w-10 rounded-full bg-white/20" />
        </div>

        <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-2">
          <div>
            <h2 id={titleId} className="text-sm font-black text-zinc-50">
              {title}
            </h2>
            <p className="mt-0.5 text-[11px] font-bold text-zinc-500">
              {loading ? "جارٍ تحديث النتائج..." : `${countLabel} مطابق`}
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة الفلاتر"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 text-sm font-black text-zinc-300 transition hover:bg-white/10 hover:text-zinc-50"
          >
            ✕
          </button>
        </div>

        {/* محتوى الفلاتر القابل للتمرير */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-white/10 px-4 py-4">
          {children}
        </div>

        {/* زر العرض / العدد المطابق */}
        <div className="border-t border-white/10 bg-[#0c0e13] p-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-black text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-wait disabled:opacity-60"
          >
            {loading ? (
              "جارٍ تحديث النتائج..."
            ) : (
              <>
                <span>عرض النتائج</span>
                <span className="rounded-full bg-zinc-950/15 px-2 py-0.5 text-xs font-black tabular-nums">
                  {countLabel}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
