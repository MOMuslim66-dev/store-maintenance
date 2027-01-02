"use client";

import React, { useId, useMemo } from "react";
import {
  BIBO_KIND_LABELS,
  BIBO_QUALITY_OPTIONS,
  BIBO_SORT_OPTIONS,
  biboColorLabel,
  biboPortTypeLabel,
  biboWarrantyLabel,
  formatBiboNumber,
  normalizeBiboFilters,
  normalizeBiboText,
  toggleBiboListValue,
  withAlphaColor,
  type BiboBrand,
  type BiboCatalogFilters,
  type BiboFacets,
  type BiboFacetOption,
  type BiboKind,
  type BiboModel,
  type BiboQuality,
  type BiboSort,
} from "@/lib/storefront/biboCatalog";
import {
  BrandRow,
  FilterSection,
  FilterSwitch,
  OptionChip,
  biboColorSwatch,
} from "./BiboFilterControls";
import BiboActiveChips from "./BiboActiveChips";
import type { DesignerTheme, DesignerTexts } from "@/lib/designerConfig";

export interface BiboStoreFiltersProps {
  value: BiboCatalogFilters;
  onChange: (next: BiboCatalogFilters) => void;
  facets: BiboFacets;
  brands?: BiboBrand[];
  models?: BiboModel[];
  total?: number;
  loading?: boolean;
  className?: string;
  showSearch?: boolean;
  showSort?: boolean;
  /** شفافية اللوحة (0.2 - 1)، تأتي من استوديو التصميم */
  panelOpacity?: number;
  /** إعدادات مظهر اللوحة من استوديو التصميم */
  theme?: Pick<
    DesignerTheme,
    "themeSurfaceColor" | "textColor" | "mutedTextColor" | "accentColor"
  >;
  /** نصوص واجهة المتجر من استوديو التصميم */
  texts?: Partial<
    Pick<
      DesignerTexts,
      | "searchPlaceholder"
      | "productsCountLabel"
      | "addToCartLabel"
      | "unavailableLabel"
      | "outOfStockLabel"
      | "availableLabel"
      | "priceCurrency"
    >
  >;
}

interface Choice {
  value: string;
  label: string;
  count: number | null;
  swatch?: string;
}

const KIND_TABS: { value: BiboKind | ""; label: string }[] = [
  { value: "", label: "الكل" },
  { value: "spare_part", label: BIBO_KIND_LABELS.spare_part },
  { value: "accessory", label: BIBO_KIND_LABELS.accessory },
];

const INPUT_CLASS =
  "w-full rounded-xl border border-white/10 bg-zinc-950/50 px-3 py-2 text-xs font-bold text-zinc-100 placeholder:text-zinc-600 outline-none transition focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/10";

function countOf(list: BiboFacetOption[], value: string): number {
  return list.find((o) => o.value === value)?.count ?? 0;
}

/** إظهار المجموعة فقط لو فيها خيار متاح (عدده > 0) أو فيه قيمة مختارة */
function shouldShowGroup(options: Choice[], selectedCount: number): boolean {
  return options.length > 0 && (selectedCount > 0 || options.some((o) => (o.count ?? 0) > 0));
}

/** إضافة القيم المختارة غير الموجودة في الـ facets (مثلاً قادمة من رابط قديم) */
function withSelected(
  options: Choice[],
  selected: string[],
  label: (value: string) => string,
): Choice[] {
  const out = [...options];
  for (const v of selected) {
    if (!out.some((o) => o.value === v)) out.push({ value: v, label: label(v), count: 0 });
  }
  return out;
}

/**
 * لوحة فلاتر متجر بيبو مصر (RTL):
 *  - تبديل قطع غيار / إكسسوارات يغيّر الخواص المعروضة تلقائياً
 *  - ماركة ثم موديل معتمد عليها فقط
 *  - عدادات ديناميكية من facets (الخيارات ذات العدد 0 تظهر معطلة، والمجموعات الفارغة تُخفى)
 *  - Active Chips + مسح الكل + المتوفر فقط + نطاق السعر + الترتيب
 */
export default function BiboStoreFilters({
  value,
  onChange,
  facets,
  brands = [],
  models = [],
  total,
  loading = false,
  className = "",
  showSearch = true,
  showSort = true,
  panelOpacity = 0.85,
  theme,
  texts,
}: BiboStoreFiltersProps) {
  const searchId = useId();
  const f = useMemo(() => normalizeBiboFilters(value), [value]);

  // «شفافية اللوحة» من المصمم تُطبَّق كقيمة alpha مباشرة على لون السطح المختار
  // (1 = معتم بالكامل، 0.2 = شفاف). لا نستخدم أصناف Tailwind ديناميكية.
  const surfaceAlpha = Math.max(0.2, Math.min(1, Number(panelOpacity) || 0.85));
  const surface = theme?.themeSurfaceColor ?? "#12141a";
  const textColor = theme?.textColor ?? "#f4f4f5";
  const mutedColor = theme?.mutedTextColor ?? "#a1a1aa";

  const searchPlaceholder = texts?.searchPlaceholder ?? "ابحث: شاشة بفريم، فلاتة، باغة، شاحن سريع...";
  const productsCountLabel = texts?.productsCountLabel ?? "منتج مطابق";

  const commit = (patch: Partial<BiboCatalogFilters>) => {
    onChange(normalizeBiboFilters({ ...f, ...patch, page: 1 }));
  };

  const brandOptions = useMemo<Choice[]>(() => {
    const map = new Map<string, Choice>();
    for (const b of brands) map.set(b.id, { value: b.id, label: b.nameAr || b.nameEn, count: null });
    for (const o of facets.brands) {
      const prev = map.get(o.value);
      map.set(o.value, {
        value: o.value,
        label: o.label || prev?.label || o.labelEn || o.value,
        count: o.count,
      });
    }
    if (f.brandId && !map.has(f.brandId)) {
      map.set(f.brandId, { value: f.brandId, label: "ماركة غير متاحة", count: 0 });
    }
    // إزالة تكرار أسماء الماركات (مثل «شاومي» بمعرّفين) بدمج العدّادات
    const out: Choice[] = [];
    const indexByLabel = new Map<string, number>();
    for (const choice of map.values()) {
      const key = normalizeBiboText(choice.label) || choice.value;
      const idx = indexByLabel.get(key);
      if (idx === undefined) {
        indexByLabel.set(key, out.length);
        out.push({ ...choice });
        continue;
      }
      const prev = out[idx];
      const bothUnknown = prev.count === null && choice.count === null;
      const mergedCount = bothUnknown ? null : (prev.count ?? 0) + (choice.count ?? 0);
      const preferredValue =
        prev.value === f.brandId
          ? prev.value
          : choice.value === f.brandId
            ? choice.value
            : (choice.count ?? 0) > (prev.count ?? 0)
              ? choice.value
              : prev.value;
      out[idx] = { ...prev, count: mergedCount, value: preferredValue };
    }
    return out;
  }, [brands, facets.brands, f.brandId]);

  const modelOptions = useMemo<Choice[]>(() => {
    if (!f.brandId) return [];
    const map = new Map<string, Choice>();
    for (const m of models) {
      if (m.brandId === f.brandId) {
        map.set(m.id, { value: m.id, label: m.nameAr || m.nameEn, count: null });
      }
    }
    for (const o of facets.models) {
      const prev = map.get(o.value);
      map.set(o.value, {
        value: o.value,
        label: o.label || prev?.label || o.labelEn || o.value,
        count: o.count,
      });
    }
    if (f.modelId && !map.has(f.modelId)) {
      map.set(f.modelId, { value: f.modelId, label: "موديل غير متاح", count: 0 });
    }
    const out: Choice[] = [];
    const indexByLabel = new Map<string, number>();
    for (const choice of map.values()) {
      const key = normalizeBiboText(choice.label) || choice.value;
      const idx = indexByLabel.get(key);
      if (idx === undefined) {
        indexByLabel.set(key, out.length);
        out.push({ ...choice });
        continue;
      }
      const prev = out[idx];
      const bothUnknown = prev.count === null && choice.count === null;
      const mergedCount = bothUnknown ? null : (prev.count ?? 0) + (choice.count ?? 0);
      const preferredValue =
        prev.value === f.modelId
          ? prev.value
          : choice.value === f.modelId
            ? choice.value
            : (choice.count ?? 0) > (prev.count ?? 0)
              ? choice.value
              : prev.value;
      out[idx] = { ...prev, count: mergedCount, value: preferredValue };
    }
    return out;
  }, [models, facets.models, f.brandId, f.modelId]);

  const priceBounds =
    facets.price.min !== null && facets.price.max !== null
      ? { min: facets.price.min, max: facets.price.max }
      : null;

  const qualityChoices: Choice[] = BIBO_QUALITY_OPTIONS.map((q) => ({
    value: q.value,
    label: q.label,
    count: facets.quality.length ? countOf(facets.quality, q.value) : null,
  }));
  const frameChoices: Choice[] = [
    {
      value: "true",
      label: "بفريم",
      count: facets.withFrame.length ? countOf(facets.withFrame, "true") : null,
    },
    {
      value: "false",
      label: "بدون فريم",
      count: facets.withFrame.length ? countOf(facets.withFrame, "false") : null,
    },
  ];

  const selectedWarranty = f.warranty.map(String);
  const warrantyChoices = withSelected(
    facets.warranty
      .filter((o) => Number.isFinite(Number(o.value)))
      .map((o) => ({ value: o.value, label: biboWarrantyLabel(Number(o.value)), count: o.count })),
    selectedWarranty,
    (v) => biboWarrantyLabel(Number(v)),
  );

  const portChoices = withSelected(
    facets.portType.map((o) => ({ value: o.value, label: biboPortTypeLabel(o.value), count: o.count })),
    f.portType,
    biboPortTypeLabel,
  );

  const selectedWattages = f.wattage.map(String);
  const wattageChoices = withSelected(
    facets.wattage.map((o) => ({
      value: o.value,
      label: `${formatBiboNumber(Number(o.value))} واط`,
      count: o.count,
    })),
    selectedWattages,
    (v) => `${formatBiboNumber(Number(v))} واط`,
  );

  const colorChoices: Choice[] = withSelected(
    facets.color.map((o) => ({
      value: o.value,
      label: biboColorLabel(o.value),
      count: o.count,
      swatch: biboColorSwatch(o.value),
    })),
    f.color,
    (v) => biboColorLabel(v),
  );

  const submitPrice = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const read = (key: string): number | null => {
      const raw = data.get(key);
      if (typeof raw !== "string" || raw.trim() === "") return null;
      const n = Number(raw);
      return Number.isFinite(n) && n >= 0 ? n : null;
    };
    commit({ minPrice: read("min"), maxPrice: read("max") });
  };

  return (
    <div
      dir="rtl"
      aria-busy={loading}
      className={`space-y-5 rounded-3xl border border-white/10 p-4 shadow-xl shadow-emerald-500/5 backdrop-blur-xl ${className}`}
      style={{ backgroundColor: withAlphaColor(surface, surfaceAlpha) }}
    >
      {/* رأس اللوحة */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-black text-zinc-50" style={{ color: mutedColor }}>
            الفلاتر
          </h3>
          <p className="mt-0.5 text-[11px] font-bold text-zinc-500" style={{ color: mutedColor }}>
            {loading
              ? "جارٍ تحديث النتائج..."
              : typeof total === "number"
                ? `${formatBiboNumber(total)} ${productsCountLabel}`
                : "اختر الماركة والموديل ثم الخواص"}
          </p>
        </div>
        {loading ? (
          <span
            aria-hidden
            className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-400/30 border-t-emerald-400"
          />
        ) : null}
      </div>

      {/* البحث السريع */}
      {showSearch ? (
        <div className="relative">
          <label htmlFor={searchId} className="sr-only">
            بحث سريع
          </label>
          <span
            aria-hidden
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-zinc-500"
          >
            🔍
          </span>
          <input
            id={searchId}
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            dir="auto"
            value={f.search}
            onChange={(e) => commit({ search: e.target.value })}
            placeholder={searchPlaceholder}
            className="w-full rounded-xl border border-white/10 bg-zinc-950/50 py-2.5 pr-9 pl-9 text-xs font-bold text-zinc-100 placeholder:text-zinc-600 outline-none transition focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/10"
            style={{ color: textColor }}
          />
          {f.search ? (
            <button
              type="button"
              onClick={() => commit({ search: "" })}
              aria-label="مسح البحث"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded-md px-1.5 py-0.5 text-xs text-zinc-400 transition hover:bg-white/10 hover:text-zinc-100"
            >
              ✕
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Active Chips */}
      <BiboActiveChips
        value={f}
        facets={facets}
        brands={brands}
        models={models}
        onChange={onChange}
      />

      {/* التبديل بين قطع الغيار والإكسسوارات */}
      <FilterSection title="القسم" hint="الخواص تتغيّر تلقائياً">
        <div
          role="group"
          aria-label="نوع المنتجات"
          className="grid grid-cols-3 gap-1 rounded-2xl border border-white/10 bg-zinc-950/40 p-1"
        >
          {KIND_TABS.map((tab) => {
            const active = f.kind === tab.value;
            return (
              <button
                key={tab.value || "all"}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  commit({
                    kind: tab.value,
                    quality: [],
                    withFrame: null,
                    warranty: [],
                    portType: [],
                    wattage: [],
                    color: [],
                  })
                }
                className={`rounded-xl px-2 py-2 text-[11px] font-black transition ${
                  active
                    ? "bg-emerald-500 text-zinc-950 shadow"
                    : "text-zinc-300 hover:bg-white/5"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </FilterSection>

      {/* الماركة */}
      {brandOptions.length > 0 ? (
        <FilterSection title="الماركة" hint={`${brandOptions.length} ماركة`}>
          <div className="grid max-h-64 gap-1.5 overflow-y-auto pl-1">
            <BrandRow
              label="كل الماركات"
              selected={!f.brandId}
              onSelect={() => commit({ brandId: "", modelId: "" })}
            />
            {brandOptions.map((b) => {
              const selected = f.brandId === b.value;
              return (
                <BrandRow
                  key={b.value}
                  label={b.label}
                  count={b.count}
                  selected={selected}
                  disabled={!selected && b.count === 0}
                  onSelect={() =>
                    commit({ brandId: selected ? "" : b.value, modelId: "" })
                  }
                />
              );
            })}
          </div>
        </FilterSection>
      ) : null}

      {/* الموديل (يعتمد على الماركة المختارة) */}
      <FilterSection
        title="الموديل"
        hint={!f.brandId ? "اختر ماركة أولاً" : `${modelOptions.length} موديل`}
      >
        {!f.brandId ? (
          <p className="rounded-xl border border-dashed border-white/10 px-3 py-2.5 text-[11px] font-bold text-zinc-500" style={{ color: mutedColor }}>
            الموديلات المعتمدة تظهر بعد اختيار الماركة.
          </p>
        ) : modelOptions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 px-3 py-2.5 text-[11px] font-bold text-zinc-500" style={{ color: mutedColor }}>
            لا توجد موديلات مسجلة لهذه الماركة.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            <OptionChip
              label="كل الموديلات"
              selected={!f.modelId}
              onToggle={() => commit({ modelId: "" })}
            />
            {modelOptions.map((m) => {
              const selected = f.modelId === m.value;
              return (
                <OptionChip
                  key={m.value}
                  label={m.label}
                  count={m.count}
                  selected={selected}
                  disabled={!selected && m.count === 0}
                  onToggle={() => commit({ modelId: selected ? "" : m.value })}
                />
              );
            })}
          </div>
        )}
      </FilterSection>

      {/* خواص قطع الغيار: الدرجة / الفريم / الضمان */}
      {shouldShowGroup(qualityChoices, f.quality.length) ? (
        <FilterSection title="الدرجة / الجودة">
          <div className="flex flex-wrap gap-1.5">
            {qualityChoices.map((o) => {
              const selected = f.quality.includes(o.value as BiboQuality);
              return (
                <OptionChip
                  key={o.value}
                  label={o.label}
                  count={o.count}
                  selected={selected}
                  disabled={!selected && o.count === 0}
                  onToggle={() =>
                    commit({ quality: toggleBiboListValue(f.quality, o.value as BiboQuality) })
                  }
                />
              );
            })}
          </div>
        </FilterSection>
      ) : null}

      {shouldShowGroup(frameChoices, f.withFrame === null ? 0 : 1) ? (
        <FilterSection title="الفريم">
          <div className="flex flex-wrap gap-1.5">
            {frameChoices.map((o) => {
              const boolValue = o.value === "true";
              const selected = f.withFrame === boolValue;
              return (
                <OptionChip
                  key={o.value}
                  label={o.label}
                  count={o.count}
                  selected={selected}
                  disabled={!selected && o.count === 0}
                  onToggle={() => commit({ withFrame: selected ? null : boolValue })}
                />
              );
            })}
          </div>
        </FilterSection>
      ) : null}

      {shouldShowGroup(warrantyChoices, f.warranty.length) ? (
        <FilterSection title="الضمان">
          <div className="flex flex-wrap gap-1.5">
            {warrantyChoices.map((o) => {
              const num = Number(o.value);
              const selected = f.warranty.includes(num);
              return (
                <OptionChip
                  key={o.value}
                  label={o.label}
                  count={o.count}
                  selected={selected}
                  disabled={!selected && o.count === 0}
                  onToggle={() => commit({ warranty: toggleBiboListValue(f.warranty, num) })}
                />
              );
            })}
          </div>
        </FilterSection>
      ) : null}

      {/* خواص الإكسسوارات: المنفذ / القدرة / اللون */}
      {shouldShowGroup(portChoices, f.portType.length) ? (
        <FilterSection title="المنفذ / النوع">
          <div className="flex flex-wrap gap-1.5">
            {portChoices.map((o) => {
              const selected = f.portType.includes(o.value);
              return (
                <OptionChip
                  key={o.value}
                  label={o.label}
                  count={o.count}
                  selected={selected}
                  disabled={!selected && o.count === 0}
                  onToggle={() =>
                    commit({ portType: toggleBiboListValue(f.portType, o.value) })
                  }
                />
              );
            })}
          </div>
        </FilterSection>
      ) : null}

      {shouldShowGroup(wattageChoices, f.wattage.length) ? (
        <FilterSection title="القدرة (Wattage)">
          <div className="flex flex-wrap gap-1.5">
            {wattageChoices.map((o) => {
              const num = Number(o.value);
              const selected = f.wattage.includes(num);
              return (
                <OptionChip
                  key={o.value}
                  label={o.label}
                  count={o.count}
                  selected={selected}
                  disabled={!selected && o.count === 0}
                  onToggle={() => commit({ wattage: toggleBiboListValue(f.wattage, num) })}
                />
              );
            })}
          </div>
        </FilterSection>
      ) : null}

      {shouldShowGroup(colorChoices, f.color.length) ? (
        <FilterSection title="اللون">
          <div className="flex flex-wrap gap-1.5">
            {colorChoices.map((o) => {
              const selected = f.color.includes(o.value);
              return (
                <OptionChip
                  key={o.value}
                  label={o.label}
                  count={o.count}
                  swatch={o.swatch}
                  selected={selected}
                  disabled={!selected && o.count === 0}
                  onToggle={() => commit({ color: toggleBiboListValue(f.color, o.value) })}
                />
              );
            })}
          </div>
        </FilterSection>
      ) : null}

      {/* المتوفر فقط */}
      <FilterSection title="التوفر">
        <FilterSwitch
          checked={f.inStock}
          onChange={(next) => commit({ inStock: next })}
          label="المتوفر فقط"
          hint="إخفاء المنتجات التي نفد مخزونها (stock_qty = 0)"
        />
      </FilterSection>

      {/* نطاق السعر */}
      <FilterSection
        title="نطاق السعر"
        hint={
          priceBounds
            ? `المتاح: ${formatBiboNumber(priceBounds.min)} – ${formatBiboNumber(priceBounds.max)} ج.م`
            : "بالجنيه المصري"
        }
      >
        <form
          key={`${f.minPrice ?? ""}:${f.maxPrice ?? ""}`}
          onSubmit={submitPrice}
          className="space-y-2"
        >
          <div className="grid grid-cols-2 gap-2">
            <input
              name="min"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              defaultValue={f.minPrice ?? ""}
              placeholder={priceBounds ? String(Math.floor(priceBounds.min)) : "من"}
              aria-label="أقل سعر"
              className={INPUT_CLASS}
              style={{ color: textColor }}
            />
            <input
              name="max"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              defaultValue={f.maxPrice ?? ""}
              placeholder={priceBounds ? String(Math.ceil(priceBounds.max)) : "إلى"}
              aria-label="أعلى سعر"
              className={INPUT_CLASS}
              style={{ color: textColor }}
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-[11px] font-black text-emerald-200 transition hover:bg-emerald-500/20"
          >
            تطبيق السعر
          </button>
        </form>
      </FilterSection>

      {/* الترتيب */}
      {showSort ? (
        <FilterSection title="الترتيب">
          <select
            value={f.sort}
            onChange={(e) => commit({ sort: e.target.value as BiboSort })}
            aria-label="ترتيب النتائج"
            className={INPUT_CLASS}
            style={{ color: textColor }}
          >
            {BIBO_SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value} className="bg-zinc-950">
                {o.label}
              </option>
            ))}
          </select>
        </FilterSection>
      ) : null}
    </div>
  );
}
