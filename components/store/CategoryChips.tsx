"use client";

import React from "react";
import { formatBiboNumber, normalizeBiboText } from "@/lib/storefront/biboCatalog";
import type { StoreCategoryNode } from "@/lib/storeStorage";

export interface CategoryChoice {
  value: string;
  label: string;
  count?: number | null;
  subcategories?: string[];
}

export interface CategoryChipsProps {
  choices: CategoryChoice[];
  value: string;
  subcategory?: string;
  onChange: (value: string, subcategory?: string) => void;
  allLabel: string;
  title?: string;
  display?: "bar" | "sidebar";
  textColor?: string;
  mutedColor?: string;
  accentColor?: string;
  className?: string;
}

/** دمج أقسام لوحة الإدارة/الاستوديو (ومتفرعاتها) مع الأقسام المستنتجة من المنتجات */
export function buildCategoryChoices(
  categories: string[] | undefined,
  facet: { value: string; label?: string; count: number }[] | undefined,
  selected: string,
  categoryTree?: StoreCategoryNode[],
): CategoryChoice[] {
  const out: CategoryChoice[] = [];
  const seen = new Set<string>();
  const facetCount = new Map<string, number>();
  const subMap = new Map<string, string[]>();

  for (const node of categoryTree ?? []) {
    const key = normalizeBiboText(node.name);
    if (!key) continue;
    const dedupedSubs: string[] = [];
    const seenSub = new Set<string>();
    for (const s of Array.isArray(node.subcategories) ? node.subcategories : []) {
      const clean = (s || "").trim();
      const subKey = normalizeBiboText(clean);
      if (!clean || !subKey || seenSub.has(subKey)) continue;
      seenSub.add(subKey);
      dedupedSubs.push(clean);
    }
    subMap.set(key, dedupedSubs);
  }
  for (const item of facet ?? []) {
    const key = normalizeBiboText(item.value);
    if (!key) continue;
    facetCount.set(key, (facetCount.get(key) ?? 0) + item.count);
  }
  const push = (raw: string | undefined) => {
    const label = (raw ?? "").trim();
    const key = normalizeBiboText(label);
    if (!label || seen.has(key)) return;
    seen.add(key);
    out.push({
      value: label,
      label,
      count: facetCount.get(key) ?? 0,
      subcategories: subMap.get(key) ?? [],
    });
  };
  for (const node of categoryTree ?? []) push(node.name);
  for (const c of categories ?? []) push(c);
  for (const item of facet ?? []) push(item.value);
  if (selected) push(selected);
  return out;
}

export default function CategoryChips({
  choices,
  value,
  subcategory = "",
  onChange,
  allLabel,
  title,
  display = "bar",
  textColor = "#f4f4f5",
  mutedColor = "#a1a1aa",
  accentColor = "#34d399",
  className = "",
}: CategoryChipsProps) {
  if (choices.length === 0) return null;
  const isSidebar = display === "sidebar";
  const total = choices.reduce((sum, c) => sum + (c.count ?? 0), 0);

  return (
    <nav
      aria-label={title || allLabel}
      className={`space-y-2.5 ${className}`}
    >
      {title ? (
        <h3 className="text-xs font-black tracking-wide" style={{ color: mutedColor }}>
          {title}
        </h3>
      ) : null}
      <div
        className={
          isSidebar
            ? "flex flex-col gap-1.5"
            : "flex flex-wrap items-center gap-1.5"
        }
        role="group"
        aria-label={title || allLabel}
      >
        <button
          type="button"
          aria-pressed={!value}
          onClick={() => onChange("", "")}
          className={`inline-flex items-center justify-center gap-1.5 rounded-2xl border px-3.5 py-2 text-[11px] font-black transition ${
            isSidebar ? "w-full justify-between text-right" : ""
          }`}
          style={
            !value
              ? { backgroundColor: accentColor, borderColor: accentColor, color: "#09090b" }
              : {
                  backgroundColor: "rgba(255,255,255,0.04)",
                  borderColor: "rgba(255,255,255,0.12)",
                  color: textColor,
                }
          }
        >
          <span>{allLabel}</span>
          {total > 0 ? (
            <span className="tabular-nums opacity-70">{formatBiboNumber(total)}</span>
          ) : null}
        </button>

        {choices.map((c) => {
          const active = value === c.value;
          const subs = c.subcategories ?? [];
          return (
            <div key={c.value} className={isSidebar ? "space-y-1" : "inline-flex items-center gap-1"}>
              <button
                type="button"
                aria-pressed={active && !subcategory}
                onClick={() => onChange(active && !subcategory ? "" : c.value, "")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-2xl border px-3.5 py-2 text-[11px] font-black transition ${
                  isSidebar ? "w-full justify-between text-right" : ""
                }`}
                style={
                  active
                    ? { backgroundColor: accentColor, borderColor: accentColor, color: "#09090b" }
                    : {
                        backgroundColor: "rgba(255,255,255,0.04)",
                        borderColor: "rgba(255,255,255,0.12)",
                        color: textColor,
                      }
                }
              >
                <span className="truncate">{c.label}</span>
                {typeof c.count === "number" ? (
                  <span className="shrink-0 tabular-nums opacity-70">
                    {formatBiboNumber(c.count)}
                  </span>
                ) : null}
              </button>

              {isSidebar && active && subs.length > 0 ? (
                <div className="ms-3 flex max-h-64 flex-col gap-1 overflow-y-auto border-s border-white/15 ps-2.5 [scrollbar-width:thin]">
                  {subs.map((sub) => {
                    const subActive = subcategory === sub;
                    return (
                      <button
                        key={sub}
                        type="button"
                        aria-pressed={subActive}
                        onClick={() => onChange(c.value, subActive ? "" : sub)}
                        className="flex w-full items-center justify-between rounded-xl border px-3 py-1.5 text-right text-[11px] font-bold transition"
                        style={
                          subActive
                            ? {
                                backgroundColor: "rgba(255,255,255,0.14)",
                                borderColor: accentColor,
                                color: textColor,
                              }
                            : {
                                backgroundColor: "transparent",
                                borderColor: "rgba(255,255,255,0.08)",
                                color: mutedColor,
                              }
                        }
                      >
                        <span className="truncate">• {sub}</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </nav>
  );
}
