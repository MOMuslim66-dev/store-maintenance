"use client";

// لوحة المدير العام للتارجت والعمولات. طريقة حساب العمولة نفسها في app/admin/page.tsx
// (الدالة buildCommissionSummaryBySeller)

import React, { useState } from "react";
import type { StaffUser } from "@/lib/authStorage";

export type CommissionRoleType = "sales" | "technicians";

export interface CommissionRule {
  defaultRate: number;
  minTarget: number;
  overrides: Record<string, { rate?: number; minTarget?: number }>;
}

export interface CommissionRules {
  sales: CommissionRule;
  technicians: CommissionRule;
}

export interface SellerSummaryRow {
  code: string;
  sellerName: string;
  count: number;
  totalSales: number;
  confirmedSales: number;
  confirmedComm: number;
  target: number;
  reachedTarget: boolean;
}

const FIELD =
  "mt-1 w-full rounded-lg border border-white/15 bg-[#12141a] px-3 py-2 text-sm text-white";
const BOX = "rounded-xl border border-white/10 bg-[#0b0c10] p-4 text-xs";
const ROLE_NAMES: Record<CommissionRoleType, string> = {
  sales: "السيلز",
  technicians: "فنيو الصيانة",
};
const TARGET_LABELS: Record<CommissionRoleType, string> = {
  sales: "الحد الأدنى للتارجت (عدد عمليات)",
  technicians: "الحد الأدنى للتارجت (أجهزة/تذاكر)",
};

const ROLE_KEYS: CommissionRoleType[] = ["sales", "technicians"];

function clampNumber(value: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function formatNumber(value: unknown): string {
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString("ar-EG") : "0";
}

interface Props {
  rules: CommissionRules;
  staff: StaffUser[];
  summary: SellerSummaryRow[];
  monthKey: string;
  onMonthChange: (month: string) => void;
  onDefaultsChange: (type: CommissionRoleType, patch: Partial<CommissionRule>) => void;
  onSave: () => void;
  onApplyOverride: (
    type: CommissionRoleType,
    code: string,
    rate: number,
    minTarget: number
  ) => void;
  onRemoveOverride: (type: CommissionRoleType, code: string) => void;
}

export default function CommissionControl({
  rules,
  staff,
  summary,
  monthKey,
  onMonthChange,
  onDefaultsChange,
  onSave,
  onApplyOverride,
  onRemoveOverride,
}: Props) {
  const [code, setCode] = useState("");
  const [type, setType] = useState<CommissionRoleType>("sales");
  const [rate, setRate] = useState("");
  const [target, setTarget] = useState("");

  const trimmedCode = code.trim().toUpperCase();
  const parsedRate = Number(rate);
  const parsedTarget = Number(target);
  const canApply =
    trimmedCode !== "" &&
    rate.trim() !== "" &&
    target.trim() !== "" &&
    Number.isFinite(parsedRate) &&
    Number.isFinite(parsedTarget);

  const nameOf = (c: string) => {
    const upper = String(c || "").trim().toUpperCase();
    return staff.find((u) => u.employeeCode.toUpperCase() === upper)?.name ?? "—";
  };

  const overrides = ROLE_KEYS.flatMap((t) =>
    Object.entries(rules[t]?.overrides ?? {}).map(([c, v]) => ({
      type: t,
      code: c.toUpperCase(),
      rate: v?.rate,
      minTarget: v?.minTarget,
    }))
  );

  const apply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canApply) return;
    const existing = rules[type]?.overrides?.[trimmedCode];
    if (existing && !window.confirm("الموظف ده ليه استثناء بالفعل. تستبدله؟")) {
      return;
    }
    const safeRate = clampNumber(parsedRate, 0, 100, 0);
    const safeTarget = Math.round(clampNumber(parsedTarget, 0, 100_000, 0));
    onApplyOverride(type, trimmedCode, safeRate, safeTarget);
    setCode("");
    setRate("");
    setTarget("");
  };

  return (
    <div className="space-y-5 rounded-2xl border border-white/10 bg-[#12141a] p-6">
      <h2 className="text-lg font-extrabold text-white">
        إعدادات التارجت والعمولات (سيلز + فنيين الصيانة)
      </h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {ROLE_KEYS.map((t) => (
          <div key={t} className={`${BOX} space-y-2`}>
            <p className="font-black text-white">{ROLE_NAMES[t]} (الافتراضي)</p>
            <label className="block text-zinc-400">
              نسبة العمولة %
              <input
                type="number"
                min={0}
                max={100}
                value={rules[t].defaultRate}
                onChange={(e) =>
                  onDefaultsChange(t, {
                    defaultRate: clampNumber(e.target.value, 0, 100, 0),
                  })
                }
                className={FIELD}
              />
            </label>
            <label className="block text-zinc-400">
              {TARGET_LABELS[t]}
              <input
                type="number"
                min={0}
                max={100000}
                value={rules[t].minTarget}
                onChange={(e) =>
                  onDefaultsChange(t, {
                    minTarget: Math.round(clampNumber(e.target.value, 0, 100_000, 0)),
                  })
                }
                className={FIELD}
              />
            </label>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onSave}
        className="rounded-xl bg-white px-5 py-2 text-xs font-black text-zinc-950"
      >
        حفظ الافتراضي
      </button>
      <p className="text-xs text-zinc-500">
        إضافة أو إزالة استثناء بتحفظ القيم الافتراضية المعروضة كمان.
      </p>

      <form
        onSubmit={apply}
        className={`${BOX} grid grid-cols-1 gap-3 text-zinc-400 sm:grid-cols-5`}
      >
        <p className="font-black text-white sm:col-span-5">استثناء لموظف معين</p>
        <label>
          الموظف
          <select
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className={FIELD}
          >
            <option value="">اختر موظف</option>
            {staff
              .filter((u) => u.active)
              .map((u) => (
                <option key={u.id} value={u.employeeCode}>
                  {u.name} ({u.employeeCode})
                </option>
              ))}
          </select>
        </label>
        <label>
          الفئة
          <select
            value={type}
            onChange={(e) => setType(e.target.value as CommissionRoleType)}
            className={FIELD}
          >
            <option value="sales">سيلز</option>
            <option value="technicians">صيانة</option>
          </select>
        </label>
        <label>
          نسبة %
          <input
            type="number"
            min={0}
            max={100}
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            className={FIELD}
          />
        </label>
        <label>
          تارجت
          <input
            type="number"
            min={0}
            max={100000}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className={FIELD}
          />
        </label>
        <button
          type="submit"
          disabled={!canApply}
          className="self-end rounded-xl border border-white/20 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-40"
        >
          تخصيص ليوزر
        </button>
      </form>

      {overrides.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-black text-white">الاستثناءات الحالية</p>
          {overrides.map((o) => (
            <div
              key={`${o.type}-${o.code}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b0c10] p-3 text-xs"
            >
              <p className="text-zinc-300">
                <span className="font-bold text-white">
                  {nameOf(o.code)} ({o.code})
                </span>{" "}
                • {ROLE_NAMES[o.type]} • نسبة{" "}
                {o.rate ?? rules[o.type].defaultRate}% • تارجت{" "}
                {o.minTarget ?? rules[o.type].minTarget}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`إزالة استثناء ${nameOf(o.code)}؟`)) {
                    onRemoveOverride(o.type, o.code);
                  }
                }}
                className="rounded-lg border border-rose-500/35 px-3 py-1.5 text-rose-300"
              >
                إزالة
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-black text-white">متابعة تارجت السيلز خلال الشهر</p>
          <input
            type="month"
            value={monthKey}
            onChange={(e) => onMonthChange(e.target.value)}
            className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white"
          />
        </div>
        {summary.length === 0 && (
          <p className={`${BOX} text-center text-zinc-400`}>
            لا توجد مبيعات في هذا الشهر.
          </p>
        )}
        {summary.map((row) => {
          const safeTarget = Math.max(0, Number(row.target) || 0);
          const safeCount = Math.max(0, Number(row.count) || 0);
          const percent =
            safeTarget > 0
              ? Math.min(100, Math.max(0, Math.round((safeCount / safeTarget) * 100)))
              : 100;
          const remaining = Math.max(0, safeTarget - safeCount);
          return (
            <div key={row.code} className={`${BOX} space-y-2`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-white">
                  {row.sellerName} ({row.code})
                </p>
                <p
                  className={`font-black ${
                    row.reachedTarget ? "text-emerald-300" : "text-amber-300"
                  }`}
                >
                  {row.reachedTarget
                    ? `العمولة: ${formatNumber(row.confirmedComm)} ج.م`
                    : `باقي ${formatNumber(remaining)} عملية للتارجت`}
                </p>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full ${
                    row.reachedTarget ? "bg-emerald-400" : "bg-amber-400"
                  }`}
                  style={{ width: `${percent}%` }}
                />
              </div>
              <p className="text-zinc-400">
                العمليات: {formatNumber(safeCount)} من {formatNumber(safeTarget)} • إجمالي
                المبيعات: {formatNumber(row.totalSales)} ج.م • المؤكد:{" "}
                {formatNumber(row.confirmedSales)} ج.م
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
