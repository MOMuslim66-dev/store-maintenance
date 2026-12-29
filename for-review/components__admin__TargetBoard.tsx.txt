"use client";

// لوحة نسبة التارجت — للمدير (السيلز + الفنيين) وبطاقة تحفيز للسيلز.
// الحسابات كلها في lib/targets.ts (لا نعدّل بيانات الإدارة هنا، بنقرأها فقط).

import React, { useEffect, useState } from "react";
import { TargetRow, buildMyTargetRow, buildSalesTargetRows, buildTechnicianTargetRows } from "@/lib/targets";
import { getCurrentMonthKey } from "@/lib/staffSystem";

function monthLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-");
  const names = [
    "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
    "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
  ];
  const idx = Number(m) - 1;
  return idx >= 0 && idx < 12 ? `${names[idx]} ${y}` : monthKey;
}

function Bar({ percent }: { percent: number }) {
  const color = percent >= 100 ? "bg-emerald-500" : percent >= 60 ? "bg-amber-400" : "bg-rose-500";
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
      <div
        className={`h-full rounded-full transition-all ${color}`}
        style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
      />
    </div>
  );
}

function Row({ row }: { row: TargetRow }) {
  return (
    <div className="space-y-2 rounded-xl border border-white/10 bg-[#0b0c10] p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-extrabold text-white">
          {row.name} <span className="text-zinc-500">({row.code})</span>
        </span>
        <span className={row.reached ? "font-black text-emerald-400" : "font-black text-white"}>
          {row.percent}%
        </span>
      </div>
      <Bar percent={row.percent} />
      <div className="flex flex-wrap items-center justify-between gap-2 text-zinc-400">
        <span>
          العدد: <b className="text-white">{row.count}</b> / الهدف: <b className="text-white">{row.target}</b>
        </span>
        <span>{row.reached ? "تم تحقيق الهدف ✅" : `متبقي ${row.remaining}`}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-zinc-400">
        <span>المبيعات: <b className="text-white">{row.amount.toLocaleString("ar-EG")}</b></span>
        <span>العمولة: <b className="text-emerald-300">{row.commission.toLocaleString("ar-EG")}</b></span>
      </div>
    </div>
  );
}

function Group({ title, rows }: { title: string; rows: TargetRow[] }) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-extrabold text-white">{title}</h3>
      {rows.length === 0 ? (
        <p className="rounded-xl border border-white/10 bg-[#0b0c10] p-4 text-center text-xs text-zinc-400">
          لا توجد بيانات لهذا الشهر.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {rows.map((r) => (
            <Row key={`${r.role}-${r.code}`} row={r} />
          ))}
        </div>
      )}
    </div>
  );
}

/** لوحة المدير: نسب التارجت للسيلز والفنيين في شهر محدد. */
export function TargetBoard({ monthKey }: { monthKey?: string }) {
  const [month, setMonth] = useState(monthKey || getCurrentMonthKey());
  const [sales, setSales] = useState<TargetRow[]>([]);
  const [techs, setTechs] = useState<TargetRow[]>([]);

  useEffect(() => {
    const load = () => {
      setSales(buildSalesTargetRows(month));
      setTechs(buildTechnicianTargetRows(month));
    };
    const timer = window.setTimeout(load, 0);
    const events = ["sales-updated", "tickets-updated", "staff-updated", "target-rules-updated"];
    events.forEach((ev) => window.addEventListener(ev, load));
    window.addEventListener("storage", load);
    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, load));
      window.removeEventListener("storage", load);
    };
  }, [month]);

  const totalSales = sales.reduce((s, r) => s + r.count, 0);
  const totalTechs = techs.reduce((s, r) => s + r.count, 0);

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#12141a] p-5">
        <div>
          <h2 className="text-base font-extrabold text-white">نسبة التارجت</h2>
          <p className="mt-1 text-xs text-zinc-400">
            {monthLabel(month)} • مبيعات: {totalSales} • تذاكر فنيين: {totalTechs}
          </p>
        </div>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value || getCurrentMonthKey())}
          className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white"
        />
      </div>

      <Group title="السيلز" rows={sales} />
      <Group title="الفنيين" rows={techs} />
    </section>
  );
}

/** بطاقة تحفيز للموظف: نسبته وعدد القطع الخاصة به. */
export function SalesMotivationCard({
  role,
  code,
  monthKey,
}: {
  role: "sales" | "technicians";
  code: string;
  monthKey?: string;
}) {
  const [row, setRow] = useState<TargetRow | null>(null);

  useEffect(() => {
    const load = () => setRow(buildMyTargetRow(role, code, monthKey || getCurrentMonthKey()));
    const timer = window.setTimeout(load, 0);
    const events = ["sales-updated", "tickets-updated", "staff-updated", "target-rules-updated"];
    events.forEach((ev) => window.addEventListener(ev, load));
    window.addEventListener("storage", load);
    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, load));
      window.removeEventListener("storage", load);
    };
  }, [role, code, monthKey]);

  if (!row) return null;

  return (
    <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#12141a] to-[#0b0c10] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold text-white">
          {role === "sales" ? "نسبتك هذا الشهر" : "إنجازك هذا الشهر"}
        </h3>
        <span className={row.reached ? "text-lg font-black text-emerald-400" : "text-lg font-black text-white"}>
          {row.percent}%
        </span>
      </div>
      <div className="mt-3">
        <Bar percent={row.percent} />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-xl bg-white/5 p-3">
          <p className="text-zinc-400">{role === "sales" ? "عدد القطع" : "عدد التذاكر"}</p>
          <p className="mt-1 text-lg font-black text-white">{row.count}</p>
        </div>
        <div className="rounded-xl bg-white/5 p-3">
          <p className="text-zinc-400">الهدف</p>
          <p className="mt-1 text-lg font-black text-white">{row.target}</p>
        </div>
        <div className="rounded-xl bg-white/5 p-3">
          <p className="text-zinc-400">المتبقي</p>
          <p className="mt-1 text-lg font-black text-white">{row.remaining}</p>
        </div>
      </div>
      <p className="mt-3 text-xs text-zinc-400">
        {row.reached
          ? "مبروك! حققت الهدف 🎉"
          : `فاضل ${row.remaining} بس وتوصل للهدف 💪`}
      </p>
    </div>
  );
}

export default TargetBoard;
