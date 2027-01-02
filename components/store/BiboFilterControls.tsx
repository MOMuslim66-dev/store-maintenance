"use client";

import React from "react";

/** ألوان تقريبية لعرض نقطة بجانب اسم اللون داخل فلاتر الإكسسوارات */
const COLOR_SWATCHES: Record<string, string> = {
  black: "#111827",
  white: "#f4f4f5",
  blue: "#3b82f6",
  red: "#ef4444",
  green: "#22c55e",
  gold: "#d4af37",
  silver: "#c0c0c0",
  gray: "#9ca3af",
  purple: "#a855f7",
  pink: "#ec4899",
  yellow: "#eab308",
  orange: "#f97316",
  transparent: "transparent",
  titanium: "#8a8f98",
};

export function biboColorSwatch(color: string): string | undefined {
  return COLOR_SWATCHES[color];
}

export function FilterSection({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-[11px] font-black tracking-wide text-zinc-300">{title}</h4>
        {hint ? <span className="text-[10px] font-bold text-zinc-500">{hint}</span> : null}
      </div>
      {children}
    </section>
  );
}

export interface OptionChipProps {
  label: string;
  count?: number | null;
  selected: boolean;
  disabled?: boolean;
  onToggle: () => void;
  swatch?: string;
}

/** شريحة خيار فلتر مع عداد النتائج — تتعطل تلقائياً عندما العدد = 0 */
export function OptionChip({
  label,
  count,
  selected,
  disabled = false,
  onToggle,
  swatch,
}: OptionChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onToggle}
      className={[
        "inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition",
        selected
          ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-100"
          : disabled
            ? "cursor-not-allowed border-white/5 bg-transparent text-zinc-600"
            : "border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/25 hover:bg-white/[0.07]",
      ].join(" ")}
    >
      {swatch ? (
        <span
          aria-hidden
          className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/25"
          style={{ backgroundColor: swatch }}
        />
      ) : null}
      <span>{label}</span>
      {typeof count === "number" ? (
        <span
          className={[
            "rounded-md px-1.5 py-0.5 text-[10px] font-black tabular-nums",
            selected ? "bg-emerald-400/20 text-emerald-100" : "bg-white/10 text-zinc-400",
          ].join(" ")}
        >
          {count}
        </span>
      ) : null}
    </button>
  );
}

export interface BrandRowProps {
  label: string;
  count?: number | null;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

/** صف اختيار ماركة (قائمة رأسية قابلة للتمرير) */
export function BrandRow({ label, count, selected, disabled = false, onSelect }: BrandRowProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
      className={[
        "flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-right text-xs font-bold transition",
        selected
          ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-100"
          : disabled
            ? "cursor-not-allowed border-white/5 bg-transparent text-zinc-600"
            : "border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/25 hover:bg-white/[0.07]",
      ].join(" ")}
    >
      <span className="truncate">{label}</span>
      {typeof count === "number" ? (
        <span
          className={[
            "shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-black tabular-nums",
            selected ? "bg-emerald-400/20 text-emerald-100" : "bg-white/10 text-zinc-400",
          ].join(" ")}
        >
          {count}
        </span>
      ) : null}
    </button>
  );
}

/** مفتاح تبديل (Switch) RTL */
export function FilterSwitch({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-right transition hover:border-white/25 hover:bg-white/[0.06]"
    >
      <span className="min-w-0">
        <span className="block text-xs font-black text-zinc-100">{label}</span>
        {hint ? <span className="mt-0.5 block text-[10px] font-bold text-zinc-500">{hint}</span> : null}
      </span>
      <span
        aria-hidden
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition ${
          checked ? "bg-emerald-500" : "bg-zinc-700"
        }`}
      >
        <span
          className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${
            checked ? "-translate-x-4" : "translate-x-0"
          }`}
        />
      </span>
    </button>
  );
}
