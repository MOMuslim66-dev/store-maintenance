"use client";

// واجهات وحدات المالك التشغيلية (1–6):
// نبض اليوم • الخزنة والمصروفات النثرية • رادار الصيانة والضمان •
// ذكاء المخزون وقطع الغيار • CRM مبسّط • أدوات المالك اليومية.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  EXPENSE_CATEGORIES,
  addExpense,
  buildCustomerInsights,
  buildInventoryInsights,
  buildMaintenanceRadar,
  buildShiftReport,
  calcPricing,
  deleteExpense,
  getDailyPulse,
  getExpenses,
  getSensitiveActions,
  lookupWarranty,
  monthlyExpenseReport,
  parseFlexibleDate,
  type DayStats,
} from "@/lib/owner/operations";
import {
  getHiddenOwnerWidgets,
  getOwnerLayout,
  saveOwnerLayout,
  OWNER_WIDGET_DEFS,
  OWNER_ARCH_EVENT,
  type OwnerWidgetId,
} from "@/lib/owner/architecture";

const CARD = "space-y-4 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-6";
const FIELD =
  "mt-1 w-full rounded-xl border border-white/15 bg-[var(--owner-page-bg,#0b0c10)] px-3 py-2.5 text-sm text-white outline-none focus:border-white/40";
const LABEL = "block text-[11px] font-bold text-zinc-400";
const BTN = "rounded-full bg-white px-4 py-2 text-xs font-black text-zinc-950 disabled:opacity-40";
const BTN_GHOST = "rounded-full border border-white/15 px-4 py-2 text-xs font-bold text-white";
const SMALL_BTN = "rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-white/10";

const OPS_WIDGETS: { id: OwnerWidgetId; label: string }[] = [
  { id: "pulse", label: "نبض اليوم" },
  { id: "pettyCash", label: "الخزنة والمصروفات" },
  { id: "maintenance", label: "رادار الصيانة" },
  { id: "inventory", label: "ذكاء المخزون" },
  { id: "crm", label: "CRM العملاء" },
  { id: "tools", label: "أدوات اليوم" },
];

function money(n: number): string {
  return `${Math.round((Number(n) || 0) * 100) / 100} ج.م`;
}

function DeltaBadge({ value }: { value: number | null }) {
  if (value === null) return <span className="text-[11px] text-zinc-500">— لا مقارنة</span>;
  const up = value >= 0;
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[11px] font-black ${
        up ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"
      }`}
    >
      {up ? "▲" : "▼"} {Math.abs(value)}%
    </span>
  );
}

function StatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: React.ReactNode;
  tone?: "default" | "good" | "bad" | "warn";
}) {
  const toneClass =
    tone === "good"
      ? "border-emerald-500/30 bg-emerald-500/[0.06]"
      : tone === "bad"
        ? "border-rose-500/30 bg-rose-500/[0.06]"
        : tone === "warn"
          ? "border-amber-500/30 bg-amber-500/[0.06]"
          : "border-white/10 bg-white/[0.03]";
  return (
    <div className={`rounded-xl border p-3.5 ${toneClass}`}>
      <p className="text-[11px] font-bold text-zinc-400">{label}</p>
      <p className="mt-1 text-lg font-black text-white">{value}</p>
      {hint ? <div className="mt-1 text-[11px] text-zinc-400">{hint}</div> : null}
    </div>
  );
}

function downloadText(filename: string, content: string, mime = "text/plain;charset=utf-8") {
  try {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch {
    // تجاهل
  }
}

/* ------------------------------ 1) نبض اليوم ------------------------------ */

function PulseWidget({ pulse }: { pulse: ReturnType<typeof getDailyPulse> }) {
  const t: DayStats = pulse.today;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="صافي الربح اليوم"
          value={money(t.netProfit)}
          tone={t.netProfit >= 0 ? "good" : "bad"}
          hint={
            <span className="flex flex-wrap items-center gap-1.5">
              <span>أمس:</span>
              <DeltaBadge value={pulse.netDeltaVsYesterday} />
              <span>الأسبوع الماضي:</span>
              <DeltaBadge value={pulse.netDeltaVsLastWeek} />
            </span>
          }
        />
        <StatCard
          label="إجمالي الإيراد (مبيعات + صيانة)"
          value={money(t.revenue)}
          hint={
            <span className="flex flex-wrap items-center gap-1.5">
              <span>أمس:</span>
              <DeltaBadge value={pulse.revenueDeltaVsYesterday} />
              <span>الأسبوع الماضي:</span>
              <DeltaBadge value={pulse.revenueDeltaVsLastWeek} />
            </span>
          }
        />
        <StatCard
          label="الكاش بالخزنة"
          value={money(t.cashInDrawer)}
          tone="warn"
          hint={<span>بعد خصم المصروفات النثرية ({money(t.expenses)})</span>}
        />
        <StatCard
          label="المحافظ والتحويلات"
          value={money(t.wallets)}
          hint={<span>فودافون كاش / إنستاباي / تحويل بنكي</span>}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="مبيعات المتجر + السيلز" value={money(t.sales)} hint={`${t.ordersCount} طلب`} />
        <StatCard label="إيراد الصيانة" value={money(t.maintenance)} hint={`${t.deliveredTickets} تذكرة مسلّمة`} />
        <StatCard label="تكلفة البضاعة/القطع" value={money(t.cogs)} />
        <StatCard label="العمولات" value={money(t.commissions)} />
        <StatCard
          label="المرتجعات"
          value={money(t.returnsValue)}
          hint={`${t.returnsCount} مرتجع مسجّل`}
        />
        <StatCard label="المصروفات النثرية" value={money(t.expenses)} />
      </div>

      <div className="rounded-xl border border-white/10 bg-black/20 p-3.5 text-[11px] leading-relaxed text-zinc-400">
        <p className="font-bold text-zinc-300">معادلة الصافي:</p>
        <p>الصافي = (مبيعات المتجر + سجل المبيعات + الصيانة المسلّمة) − (تكلفة البضاعة/القطع + العمولات + المرتجعات + المصروفات النثرية).</p>
        <p className="mt-1">
          أمس: صافي {money(pulse.yesterday.netProfit)} • نفس اليوم الأسبوع الماضي: صافي {money(pulse.lastWeek.netProfit)}.
        </p>
      </div>
    </div>
  );
}

/* ------------------------------ 2) الخزنة والمصروفات ------------------------------ */

function PettyCashWidget({ onChange }: { onChange: () => void }) {
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");

  const expenses = useMemo(() => getExpenses(), []);
  const thisMonth = useMemo(() => {
    const now = new Date();
    return monthlyExpenseReport(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  }, []);
  const dayRows = useMemo(() => {
    const todayKey = new Date().toLocaleDateString("en-CA");
    return expenses.filter((e) => new Date(e.createdAtMs).toLocaleDateString("en-CA") === todayKey);
  }, [expenses]);
  const todayTotal = dayRows.reduce((s, e) => s + e.amount, 0);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = Math.max(0, Number(amount) || 0);
    if (!label.trim() || value <= 0) {
      setMsg("اكتب وصف المصروف والمبلغ.");
      return;
    }
    addExpense({ label: label.trim(), amount: value, category, note: note.trim() });
    setLabel("");
    setAmount("");
    setNote("");
    setMsg("تم تسجيل المصروف وخصمه من الخزنة.");
    onChange();
    window.setTimeout(() => setMsg(""), 2500);
  };

  const remove = (id: string) => {
    deleteExpense(id);
    onChange();
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard label="مصروفات اليوم" value={money(todayTotal)} hint={`${dayRows.length} عملية`} tone="warn" />
        <StatCard label={`مصروفات شهر ${thisMonth.monthKey}`} value={money(thisMonth.total)} hint={`${thisMonth.count} عملية`} />
        <StatCard
          label="أعلى بند هذا الشهر"
          value={thisMonth.byCategory[0] ? thisMonth.byCategory[0].category : "—"}
          hint={thisMonth.byCategory[0] ? money(thisMonth.byCategory[0].total) : "لا مصروفات"}
        />
      </div>

      <form onSubmit={submit} className="grid grid-cols-1 gap-3 rounded-xl border border-white/10 bg-black/20 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className={LABEL}>
          وصف المصروف
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="مثال: مواصلات مندوب" className={FIELD} />
        </label>
        <label className={LABEL}>
          المبلغ (ج.م)
          <input type="number" min={0} step="0.5" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" className={FIELD} />
        </label>
        <label className={LABEL}>
          التصنيف
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={FIELD}>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          ملاحظة (اختياري)
          <input value={note} onChange={(e) => setNote(e.target.value)} className={FIELD} />
        </label>
        <div className="flex items-end">
          <button type="submit" className={`${BTN} w-full`}>
            تسجيل المصروف
          </button>
        </div>
      </form>
      {msg && <p className="text-xs font-bold text-emerald-300">{msg}</p>}

      {thisMonth.byCategory.length > 0 && (
        <div className="rounded-xl border border-white/10 bg-black/20 p-4">
          <p className="mb-2 text-xs font-extrabold text-zinc-300">تقرير الشهر حسب التصنيف</p>
          <div className="space-y-2">
            {thisMonth.byCategory.map((row) => (
              <div key={row.category} className="flex items-center justify-between gap-3 text-xs">
                <span className="text-zinc-300">{row.category} <span className="text-zinc-500">({row.count})</span></span>
                <div className="flex flex-1 items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-amber-400"
                      style={{ width: `${thisMonth.total > 0 ? Math.round((row.total / thisMonth.total) * 100) : 0}%` }}
                    />
                  </div>
                  <span className="w-24 text-left font-bold text-white">{money(row.total)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="max-h-72 overflow-auto rounded-xl border border-white/10">
        <table className="w-full text-right text-xs">
          <thead className="bg-white/[0.04] text-zinc-400">
            <tr>
              <th className="p-2.5">الوصف</th>
              <th className="p-2.5">التصنيف</th>
              <th className="p-2.5">المبلغ</th>
              <th className="p-2.5">التاريخ</th>
              <th className="p-2.5"></th>
            </tr>
          </thead>
          <tbody>
            {expenses.length === 0 && (
              <tr>
                <td colSpan={5} className="p-4 text-center text-zinc-500">لا توجد مصروفات مسجّلة بعد.</td>
              </tr>
            )}
            {expenses.slice(0, 60).map((e) => (
              <tr key={e.id} className="border-t border-white/5">
                <td className="p-2.5 text-zinc-200">
                  {e.label}
                  {e.note ? <span className="block text-[10px] text-zinc-500">{e.note}</span> : null}
                </td>
                <td className="p-2.5 text-zinc-400">{e.category}</td>
                <td className="p-2.5 font-bold text-amber-300">{money(e.amount)}</td>
                <td className="p-2.5 text-zinc-500">{e.createdAt}</td>
                <td className="p-2.5 text-left">
                  <button type="button" onClick={() => remove(e.id)} className={SMALL_BTN}>حذف</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------ 3) رادار الصيانة والضمان ------------------------------ */

function MaintenanceRadarWidget() {
  const radar = useMemo(() => buildMaintenanceRadar(), []);
  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState(false);
  const [results, setResults] = useState<ReturnType<typeof lookupWarranty>>([]);

  const runSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setResults(lookupWarranty(query));
    setSearched(true);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="تذاكر مفتوحة" value={String(radar.openTicketsCount)} />
        <StatCard label="متأخرة أكثر من 48 ساعة" value={String(radar.lateTickets.length)} tone={radar.lateTickets.length > 0 ? "bad" : "good"} />
        <StatCard label="جاهزة للاستلام" value={String(radar.readyForPickup.length)} tone={radar.readyForPickup.length > 0 ? "warn" : "default"} />
      </div>

      {radar.readyForPickup.length > 0 && (
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.05] p-4">
          <p className="mb-2 text-xs font-extrabold text-amber-200">جاهزة للاستلام — تواصل مع العميل عبر واتساب</p>
          <div className="space-y-2">
            {radar.readyForPickup.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-xs">
                <span className="text-zinc-200">
                  <span className="font-mono font-bold text-white">#{t.id}</span> — {t.device} • {t.branchId} • منذ {t.ageHours} ساعة
                </span>
                <a href={t.whatsappUrl} target="_blank" rel="noreferrer" className="rounded-full bg-emerald-500 px-3 py-1 text-[11px] font-black text-emerald-950">
                  إبلاغ العميل واتساب
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {radar.lateTickets.length > 0 && (
        <div className="rounded-xl border border-rose-500/25 bg-rose-500/[0.05] p-4">
          <p className="mb-2 text-xs font-extrabold text-rose-200">تذاكر متأخرة ({radar.lateTickets.length})</p>
          <div className="max-h-56 space-y-2 overflow-auto">
            {radar.lateTickets.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-xs text-zinc-300">
                <span>
                  <span className="font-mono font-bold text-white">#{t.id}</span> — {t.device} • فني: {t.technicianCode} • الحالة: {t.status}
                </span>
                <span className="font-bold text-rose-300">{t.ageHours} ساعة</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={runSearch} className="rounded-xl border border-white/10 bg-black/20 p-4">
        <p className="mb-2 text-xs font-extrabold text-zinc-300">بحث الضمان (سيريال / IMEI / رقم هاتف / رقم تذكرة)</p>
        <div className="flex flex-wrap gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="مثال: 356789012345678 أو 01012345678 أو REP-1024"
            className={`${FIELD} mt-0 flex-1 min-w-[220px]`}
          />
          <button type="submit" className={BTN}>بحث</button>
        </div>
        {searched && (
          <div className="mt-3 space-y-2">
            {results.length === 0 && <p className="text-xs text-zinc-500">لا توجد نتائج مطابقة.</p>}
            {results.map((r) => (
              <div key={r.ticketId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-xs text-zinc-300">
                <span>
                  <span className="font-mono font-bold text-white">#{r.ticketId}</span> — {r.device}
                  {r.serialOrImei ? <span className="text-zinc-500"> • سيريال {r.serialOrImei}</span> : null}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-black ${
                    r.warrantyStatus === "active"
                      ? "bg-emerald-500/15 text-emerald-300"
                      : r.warrantyStatus === "expired"
                        ? "bg-rose-500/15 text-rose-300"
                        : "bg-white/10 text-zinc-400"
                  }`}
                >
                  {r.warrantyStatus === "active"
                    ? `الضمان ساري — متبقي ${r.remainingDays} يوم`
                    : r.warrantyStatus === "expired"
                      ? `الضمان منتهي منذ ${Math.abs(r.remainingDays ?? 0)} يوم`
                      : "لا يوجد ضمان مسجّل"}
                </span>
              </div>
            ))}
          </div>
        )}
      </form>
    </div>
  );
}

/* ------------------------------ 4) ذكاء المخزون ------------------------------ */

function InventoryWidget() {
  const data = useMemo(() => buildInventoryInsights(), []);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="أصناف تحت الحد الأدنى" value={String(data.lowStock.length)} tone={data.lowStock.length > 0 ? "bad" : "good"} />
        <StatCard label="أصناف راكدة (60+ يوم)" value={String(data.deadStock.length)} tone={data.deadStock.length > 0 ? "warn" : "good"} />
        <StatCard label="قيمة المخزون الراكد" value={money(data.deadStockValue)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-black/20 p-4">
          <p className="mb-2 text-xs font-extrabold text-rose-200">تنبيهات الحد الأدنى</p>
          <div className="max-h-64 space-y-1.5 overflow-auto">
            {data.lowStock.length === 0 && <p className="text-xs text-zinc-500">كل الأصناف فوق الحد الأدنى.</p>}
            {data.lowStock.slice(0, 50).map((r, i) => (
              <div key={`${r.source}-${r.name}-${i}`} className="flex items-center justify-between gap-2 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-1.5 text-xs">
                <span className="text-zinc-200">{r.name} <span className="text-zinc-500">• {r.source}</span></span>
                <span className="font-bold text-rose-300">{r.quantity} / حد {r.minStock}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-black/20 p-4">
          <p className="mb-2 text-xs font-extrabold text-amber-200">المخزون الراكد (لم يُبع خلال 60 يومًا)</p>
          <div className="max-h-64 space-y-1.5 overflow-auto">
            {data.deadStock.length === 0 && <p className="text-xs text-zinc-500">لا يوجد مخزون راكد.</p>}
            {data.deadStock.slice(0, 50).map((r) => (
              <div key={r.name} className="flex items-center justify-between gap-2 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-1.5 text-xs">
                <span className="text-zinc-200">
                  {r.name} <span className="text-zinc-500">• كمية {r.quantity}{r.daysIdle !== null ? ` • منذ ${r.daysIdle} يوم` : " • لم تُبع أبدًا"}</span>
                </span>
                <span className="font-bold text-amber-300">{money(r.stockValue)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="text-[11px] text-zinc-500">
        ملاحظة: عند حفظ تذكرة صيانة وكتابة القطع المستخدمة بصيغة «اسم القطعة xالكمية» (مثل: شاشة x1، بطارية x2) يتم خصمها تلقائيًا من مخزون قطع الغيار.
      </p>
    </div>
  );
}

/* ------------------------------ 5) CRM مبسّط ------------------------------ */

function CrmWidget() {
  const data = buildCustomerInsights();
  const [tab, setTab] = useState<"vip" | "lapsed" | "all">("vip");
  const rows = tab === "vip" ? data.vipCustomers : tab === "lapsed" ? data.lapsedCustomers : data.customers;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="عملاء VIP" value={String(data.vipCustomers.length)} tone="good" />
        <StatCard label="عملاء منقطعون (45+ يوم)" value={String(data.lapsedCustomers.length)} tone="warn" />
        <StatCard label="إجمالي العملاء" value={String(data.customers.length)} />
      </div>
      <div className="flex flex-wrap gap-2">
        {([
          ["vip", "VIP (إنفاق/إصلاحات مرتفعة)"],
          ["lapsed", "منقطعون — مرشحون للعروض"],
          ["all", "الكل"],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-full px-4 py-2 text-xs font-bold ${
              tab === key ? "bg-white text-zinc-950" : "border border-white/15 text-zinc-300"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="max-h-72 overflow-auto rounded-xl border border-white/10">
        <table className="w-full text-right text-xs">
          <thead className="bg-white/[0.04] text-zinc-400">
            <tr>
              <th className="p-2.5">العميل</th>
              <th className="p-2.5">الهاتف</th>
              <th className="p-2.5">التصنيف</th>
              <th className="p-2.5">الطلبات</th>
              <th className="p-2.5">إجمالي الإنفاق</th>
              <th className="p-2.5">الإصلاحات</th>
              <th className="p-2.5">آخر نشاط</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="p-4 text-center text-zinc-500">لا يوجد عملاء في هذه القائمة.</td>
              </tr>
            )}
            {rows.slice(0, 80).map((c) => (
              <tr key={c.id} className="border-t border-white/5">
                <td className="p-2.5 font-bold text-zinc-100">{c.name}</td>
                <td className="p-2.5 font-mono text-zinc-400">{c.phone || "—"}</td>
                <td className="p-2.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                      c.tier === "VIP"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : c.tier === "منقطع"
                          ? "bg-amber-500/15 text-amber-300"
                          : "bg-white/10 text-zinc-300"
                    }`}
                  >
                    {c.tier}
                  </span>
                </td>
                <td className="p-2.5 text-zinc-300">{c.ordersCount}</td>
                <td className="p-2.5 font-bold text-white">{money(c.totalSpend)}</td>
                <td className="p-2.5 text-zinc-300">{c.repairsCount}</td>
                <td className="p-2.5 text-zinc-500">
                  {c.daysSinceLastActivity === null ? "—" : `منذ ${c.daysSinceLastActivity} يوم`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------ 6) أدوات المالك اليومية ------------------------------ */

function ToolsWidget() {
  const actions = useMemo(() => getSensitiveActions(40), []);
  const [report, setReport] = useState<ReturnType<typeof buildShiftReport> | null>(null);
  const [copied, setCopied] = useState(false);

  const [wholesale, setWholesale] = useState("");
  const [commissionPct, setCommissionPct] = useState("5");
  const [otherExpenses, setOtherExpenses] = useState("0");
  const [marginPct, setMarginPct] = useState("25");

  const pricing = useMemo(
    () =>
      calcPricing({
        wholesale: Number(wholesale) || 0,
        commissionPct: Number(commissionPct) || 0,
        otherExpenses: Number(otherExpenses) || 0,
        marginPct: Number(marginPct) || 0,
      }),
    [wholesale, commissionPct, otherExpenses, marginPct]
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        {/* حاسبة التسعير */}
        <div className="rounded-xl border border-white/10 bg-black/20 p-4">
          <p className="mb-3 text-xs font-extrabold text-zinc-200">حاسبة التسعير السريعة (جملة + عمولة/مصروفات ← هامش الربح)</p>
          <div className="grid grid-cols-2 gap-3">
            <label className={LABEL}>
              سعر الجملة (ج.م)
              <input type="number" min={0} value={wholesale} onChange={(e) => setWholesale(e.target.value)} placeholder="0" className={FIELD} />
            </label>
            <label className={LABEL}>
              نسبة العمولة %
              <input type="number" min={0} max={95} value={commissionPct} onChange={(e) => setCommissionPct(e.target.value)} className={FIELD} />
            </label>
            <label className={LABEL}>
              مصروفات أخرى (شحن/تشغيل)
              <input type="number" min={0} value={otherExpenses} onChange={(e) => setOtherExpenses(e.target.value)} className={FIELD} />
            </label>
            <label className={LABEL}>
              هامش الربح المطلوب %
              <input type="number" min={0} max={95} value={marginPct} onChange={(e) => setMarginPct(e.target.value)} className={FIELD} />
            </label>
          </div>
          {pricing.valid ? (
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.07] p-2.5">
                <p className="text-[10px] text-zinc-400">سعر البيع المقترح</p>
                <p className="text-base font-black text-emerald-300">{pricing.sellingPrice} ج.م</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
                <p className="text-[10px] text-zinc-400">صافي الربح للوحدة</p>
                <p className="text-base font-black text-white">{pricing.netProfit} ج.م</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
                <p className="text-[10px] text-zinc-400">قيمة العمولة</p>
                <p className="font-bold text-zinc-200">{pricing.commissionAmount} ج.م</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
                <p className="text-[10px] text-zinc-400">أقل سعر للتعادل</p>
                <p className="font-bold text-zinc-200">{pricing.breakEvenPrice} ج.م</p>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-xs text-amber-300">أدخل سعر الجملة وتأكد أن (العمولة + الهامش) أقل من 100%.</p>
          )}
        </div>

        {/* تقرير نهاية الوردية */}
        <div className="rounded-xl border border-white/10 bg-black/20 p-4">
          <p className="mb-3 text-xs font-extrabold text-zinc-200">تقرير نهاية الوردية (قابل للتصدير)</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={BTN}
              onClick={() => {
                const r = buildShiftReport();
                setReport(r);
                setCopied(false);
              }}
            >
              توليد التقرير الآن
            </button>
            <button
              type="button"
              disabled={!report}
              className={BTN_GHOST}
              onClick={() => report && downloadText(`shift-report-${report.dateKey}.txt`, report.text)}
            >
              تنزيل TXT
            </button>
            <button
              type="button"
              disabled={!report}
              className={BTN_GHOST}
              onClick={() => report && downloadText(`shift-report-${report.dateKey}.csv`, report.csv, "text/csv;charset=utf-8")}
            >
              تنزيل CSV (Excel)
            </button>
            <button
              type="button"
              disabled={!report}
              className={BTN_GHOST}
              onClick={() => {
                if (!report) return;
                try {
                  void navigator.clipboard?.writeText(report.text);
                  setCopied(true);
                } catch {
                  // تجاهل
                }
              }}
            >
              {copied ? "تم النسخ ✓" : "نسخ النص"}
            </button>
          </div>
          {report && (
            <pre className="mt-3 max-h-56 overflow-auto rounded-xl border border-white/10 bg-black/40 p-3 text-[11px] leading-relaxed whitespace-pre-wrap text-zinc-300">
              {report.text}
            </pre>
          )}
        </div>
      </div>

      {/* سجل الإجراءات الحساسة */}
      <div className="rounded-xl border border-white/10 bg-black/20 p-4">
        <p className="mb-2 text-xs font-extrabold text-zinc-200">سجل الإجراءات الحساسة (تعديل أسعار/منتجات • حذف • تغيير حالات)</p>
        <div className="max-h-64 overflow-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-white/[0.04] text-zinc-400">
              <tr>
                <th className="p-2">النوع</th>
                <th className="p-2">الإجراء</th>
                <th className="p-2">المستخدم</th>
                <th className="p-2">التاريخ</th>
              </tr>
            </thead>
            <tbody>
              {actions.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-4 text-center text-zinc-500">لا توجد إجراءات حساسة مسجّلة.</td>
                </tr>
              )}
              {actions.map((a) => (
                <tr key={a.id} className="border-t border-white/5">
                  <td className="p-2">
                    <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-black text-rose-300">{a.categoryLabel}</span>
                  </td>
                  <td className="p-2 text-zinc-200">
                    {a.action} <span className="text-zinc-500">— {a.target}</span>
                  </td>
                  <td className="p-2 text-zinc-400">{a.staffName} <span className="font-mono text-zinc-500">({a.employeeCode})</span></td>
                  <td className="p-2 text-zinc-500">
                    {parseFlexibleDate(a.createdAt) ? a.createdAt : a.createdAt}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ الحاوية مع ترتيب الودجات ------------------------------ */

export default function OwnerOperationsPanels() {
  const [, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);
  const [layout, setLayout] = useState<OwnerWidgetId[]>(() => OPS_WIDGETS.map((w) => w.id));
  const [hidden, setHidden] = useState<OwnerWidgetId[]>([]);

  useEffect(() => {
    const loadLayout = () => {
      const full = getOwnerLayout();
      const hid = getHiddenOwnerWidgets();
      setHidden(hid);
      setLayout(full.filter((id) => OPS_WIDGETS.some((w) => w.id === id) && !hid.includes(id)));
    };
    loadLayout();
    window.addEventListener(OWNER_ARCH_EVENT, loadLayout);
    window.addEventListener("storage", loadLayout);
    return () => {
      window.removeEventListener(OWNER_ARCH_EVENT, loadLayout);
      window.removeEventListener("storage", loadLayout);
    };
  }, []);

  // إعادة الحساب عند أي تغيير في بيانات النظام
  useEffect(() => {
    const events = [
      "orders-updated",
      "expenses-updated",
      "tickets-updated",
      "sales-updated",
      "inventory-updated",
      "store-updated",
      "staff-updated",
      "owner-security-updated",
      "customers-updated",
    ];
    const handler = () => refresh();
    for (const ev of events) window.addEventListener(ev, handler);
    window.addEventListener("storage", handler);
    return () => {
      for (const ev of events) window.removeEventListener(ev, handler);
      window.removeEventListener("storage", handler);
    };
  }, [refresh]);

  const pulse = getDailyPulse();

  const move = (id: OwnerWidgetId, dir: -1 | 1) => {
    const idx = layout.indexOf(id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= layout.length) return;
    const next = [...layout];
    [next[idx], next[target]] = [next[target], next[idx]];
    setLayout(next);
    const full = getOwnerLayout();
    const rest = full.filter((x) => !next.includes(x));
    saveOwnerLayout([...next, ...rest]);
  };

  const renderWidget = (id: OwnerWidgetId) => {
    switch (id) {
      case "pulse":
        return <PulseWidget pulse={pulse} />;
      case "pettyCash":
        return <PettyCashWidget onChange={refresh} />;
      case "maintenance":
        return <MaintenanceRadarWidget />;
      case "inventory":
        return <InventoryWidget />;
      case "crm":
        return <CrmWidget />;
      case "tools":
        return <ToolsWidget />;
      default:
        return null;
    }
  };

  const metaOf = (id: OwnerWidgetId) =>
    OPS_WIDGETS.find((w) => w.id === id) ?? { id, label: OWNER_WIDGET_DEFS.find((w) => w.id === id)?.label || id };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] px-5 py-3 text-xs text-zinc-400">
        <span>
          هذا قسم «التشغيل اليومي» داخل لوحة الإدارة (للمدير العام). ترتيب الأدوات وإخفاؤها محفوظان تلقائيًا،
          ويمكن تعديلهما من «مصمم لوحة المالك» في لوحة المالك /owner ← المنصة والحوكمة.
        </span>
        <button type="button" onClick={refresh} className={BTN_GHOST}>
          تحديث البيانات
        </button>
      </div>

      {hidden.length > 0 && (
        <p className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] px-5 py-3 text-xs text-amber-200">
          توجد {hidden.length} ودجة مخفية من إعدادات مصمم لوحة المالك. يمكن إظهارها من /owner ← المنصة والحوكمة ← مصمم لوحة المالك.
        </p>
      )}

      {layout.map((id, idx) => (
        <section key={id} className={CARD}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-white">{metaOf(id).label}</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="تحريك لأعلى"
                disabled={idx === 0}
                onClick={() => move(id, -1)}
                className={`${SMALL_BTN} disabled:opacity-30`}
              >
                ▲
              </button>
              <button
                type="button"
                aria-label="تحريك لأسفل"
                disabled={idx === layout.length - 1}
                onClick={() => move(id, 1)}
                className={`${SMALL_BTN} disabled:opacity-30`}
              >
                ▼
              </button>
            </div>
          </div>
          {renderWidget(id)}
        </section>
      ))}
    </div>
  );
}
