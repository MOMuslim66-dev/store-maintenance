"use client";

// واجهات المجموعة (3): الإضافات التقنية والتشغيلية — 4 ميزات.

import React, { useState } from "react";
import { SCHEMA_VERSION } from "@/lib/owner/architecture";
import {
  SAAS_MIGRATIONS,
  blockIp,
  checkRateLimit,
  clearTelemetryEvents,
  createDunningInvoice,
  deleteDunningInvoice,
  deleteRateLimitRule,
  getDunningConfig,
  getDunningInvoices,
  getDunningStats,
  getFirewallBlocks,
  getRateLimitEvents,
  getRateLimitRuleList,
  getSaasMigrations,
  getSaasSchemaVersion,
  getTelemetryConfig,
  getTelemetryEvents,
  getTelemetryOverview,
  ingestUiErrors,
  markDunningInvoicePaid,
  resetRateLimitBuckets,
  resetRateLimitRules,
  rollbackLastSaasMigration,
  runDunningCycle,
  runPendingSaasMigrations,
  saveDunningConfig,
  saveRateLimitRule,
  saveTelemetryConfig,
  sendTelemetryTestEvent,
  toggleRateLimitRule,
  unblockIp,
  type DunningInvoice,
  type RateAction,
  type RateLimitDecision,
  type RateScope,
  type TelemetryConfig,
  type TelemetryProvider,
} from "@/lib/owner/saasPlatform";
import {
  BTN,
  BTN_GHOST,
  EmptyState,
  FIELD,
  FeatureCard,
  LABEL,
  MsgLine,
  Pill,
  SMALL_BTN,
  Stat,
  fmtDate,
  fmtDateShort,
  fmtNum,
  useSaasTick,
  type Msg,
  type Tone,
} from "./SaasUi";

/* ============================ 10) Telemetry & Error Tracking ============================ */

const PROVIDERS: { key: TelemetryProvider; label: string; placeholder: string }[] = [
  { key: "sentry", label: "Sentry", placeholder: "https://o123.ingest.sentry.io/api/123/envelope/" },
  { key: "axiom", label: "Axiom", placeholder: "https://api.axiom.co/v1/datasets/bebo/ingest" },
  { key: "datadog", label: "Datadog", placeholder: "https://http-intake.logs.datadoghq.com/api/v2/logs" },
  { key: "custom", label: "Custom Endpoint", placeholder: "https://telemetry.example.com/events" },
];

export function TelemetryPanel() {
  useSaasTick();
  const [draft, setDraft] = useState<TelemetryConfig>(() => getTelemetryConfig());
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);
  const overview = getTelemetryOverview();
  const events = getTelemetryEvents().slice(0, 6);
  const providerMeta = PROVIDERS.find((p) => p.key === draft.provider) || PROVIDERS[0];

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = saveTelemetryConfig(draft);
    setMsg({ ok: res.ok, text: res.message });
    if (res.ok && res.config) setDraft(res.config);
  };

  const handleTest = async () => {
    setBusy(true);
    const res = await sendTelemetryTestEvent("Owner console connectivity test");
    setBusy(false);
    setMsg({ ok: res.ok, text: res.message });
  };

  return (
    <FeatureCard
      id="telemetry"
      num={10}
      icon="📡"
      title="نظام الملاحظة والقياس — Telemetry & Error Tracking"
      subtitle="ربط Sentry / Axiom / Datadog لرصد الأخطاء وبطء الاستجابة مع سحب أخطاء الواجهة تلقائيًا."
      badge={<Pill tone={overview.config.enabled ? "emerald" : "zinc"}>{overview.config.enabled ? `${providerMeta.label} متصل` : "غير مفعّل"}</Pill>}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="أخطاء الواجهة المرصودة" value={fmtNum(overview.uiErrorCount)} hint="من رادار الأخطاء المحلي" tone={overview.uiErrorCount > 0 ? "amber" : "emerald"} />
        <Stat label="أحداث مُرسلة" value={fmtNum(overview.sentCount)} tone="emerald" hint={overview.lastSentAtMs ? `آخر إرسال ${fmtDate(overview.lastSentAtMs)}` : "لم يُرسل بعد"} />
        <Stat label="أحداث فاشلة" value={fmtNum(overview.failedCount)} tone={overview.failedCount > 0 ? "rose" : "zinc"} />
        <Stat label="نسبة العينات" value={`${draft.sampleRatePct}%`} hint={`البيئة: ${draft.environment}`} tone="sky" />
      </div>

      <form onSubmit={handleSave} className="grid gap-3 rounded-2xl border border-white/10 bg-black/25 p-4 sm:grid-cols-2">
        <label className={LABEL}>
          المزوّد
          <select value={draft.provider} onChange={(e) => setDraft({ ...draft, provider: e.target.value as TelemetryProvider })} className={FIELD}>
            {PROVIDERS.map((p) => (
              <option key={p.key} value={p.key}>{p.label}</option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          البيئة
          <select value={draft.environment} onChange={(e) => setDraft({ ...draft, environment: e.target.value as TelemetryConfig["environment"] })} className={FIELD}>
            <option value="production">Production</option>
            <option value="staging">Staging</option>
            <option value="development">Development</option>
          </select>
        </label>
        <label className={`${LABEL} sm:col-span-2`}>
          Endpoint / DSN (HTTPS)
          <input dir="ltr" value={draft.endpoint} onChange={(e) => setDraft({ ...draft, endpoint: e.target.value })} className={FIELD} placeholder={providerMeta.placeholder} />
        </label>
        <label className={LABEL}>
          نسبة العينات (%)
          <input type="number" min={1} max={100} value={draft.sampleRatePct} onChange={(e) => setDraft({ ...draft, sampleRatePct: Number(e.target.value) || 25 })} className={FIELD} />
        </label>
        <div className="grid grid-cols-3 gap-2 text-[11px]">
          {(
            [
              ["enabled", "تشغيل التليمتري"],
              ["captureErrors", "رصد الأخطاء"],
              ["capturePerformance", "قياس الأداء"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setDraft({ ...draft, [key]: !draft[key] })}
              className={`rounded-xl border px-2 py-2 text-center font-bold leading-tight ${
                draft[key] ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200" : "border-white/10 bg-white/[0.02] text-zinc-400"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
          <button type="submit" className={BTN}>حفظ الإعدادات</button>
          <button
            type="button"
            className={BTN_GHOST}
            onClick={() => {
              const added = ingestUiErrors();
              setMsg({
                ok: added > 0 || !draft.enabled,
                text: !draft.enabled
                  ? "فعّل التليمتري واحفظ الإعدادات أولًا لسحب الأخطاء."
                  : added > 0
                    ? `تم سحب ${added} خطأ جديد من رادار الأخطاء إلى سجل التليمتري.`
                    : "لا توجد أخطاء جديدة لسحبها.",
              });
            }}
          >
            سحب أخطاء الواجهة
          </button>
          <button type="button" className={BTN_GHOST} disabled={busy} onClick={handleTest}>
            {busy ? "جارٍ الإرسال…" : "إرسال حدث تجريبي"}
          </button>
          <button type="button" className={SMALL_BTN} onClick={() => { clearTelemetryEvents(); setMsg({ ok: true, text: "تم تفريغ سجل أحداث التليمتري." }); }}>
            تفريغ السجل
          </button>
        </div>
      </form>

      {events.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold text-zinc-400">آخر الأحداث</p>
          {events.map((ev) => (
            <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.03] px-3 py-2 text-[11px]">
              <span className="flex items-center gap-2">
                <Pill tone={ev.kind === "error" ? "rose" : ev.kind === "test" ? "sky" : "violet"}>{ev.kind}</Pill>
                <span className="font-bold text-zinc-200">{ev.message}</span>
              </span>
              <span className="text-zinc-500">{ev.sent ? `أُرسل (HTTP ${ev.httpStatus ?? "-"})` : "لم يُرسل"} • {fmtDate(ev.atMs)}</span>
            </div>
          ))}
        </div>
      )}
      <MsgLine msg={msg} />
    </FeatureCard>
  );
}

/* ============================ 11) Subscription Dunning ============================ */

const DUNNING_STATUS: Record<DunningInvoice["status"], { label: string; tone: Tone }> = {
  failed: { label: "فشل السحب", tone: "rose" },
  retrying: { label: "إعادة محاولة", tone: "amber" },
  recovered: { label: "تم الاسترجاع", tone: "emerald" },
  paid: { label: "مدفوعة", tone: "emerald" },
  suspended: { label: "معلّق", tone: "rose" },
};

export function DunningPanel() {
  useSaasTick();
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [amount, setAmount] = useState("1299");
  const [cardLast4, setCardLast4] = useState("4242");
  const [msg, setMsg] = useState<Msg>(null);
  const stats = getDunningStats();
  const invoices = getDunningInvoices();
  const config = getDunningConfig();

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createDunningInvoice({ customerName, customerEmail, amount: Number(amount), cardLast4, failed: true });
    setMsg({ ok: res.ok, text: res.message });
    if (res.ok) setCustomerName("");
  };

  const handleRun = (outcome: "alternate" | "always_pay" | "always_fail") => {
    const res = runDunningCycle(Date.now(), outcome, true);
    setMsg({
      ok: res.processed > 0 || res.recovered + res.suspended > 0,
      text:
        res.processed === 0
          ? "لا توجد فواتير فاشلة مستحقة للمعالجة."
          : `تمت معالجة ${res.processed} فاتورة: ${res.recovered} مسترجعة، ${res.stillFailing} ما زالت تفشل، ${res.suspended} معلّقة. ${res.messages[0] || ""}`,
    });
  };

  return (
    <FeatureCard
      id="dunning"
      num={11}
      icon="💳"
      title="إدارة دورة حياة الاشتراك والفوترة — Subscription Dunning"
      subtitle="إشعارات آلية وإعادة محاولة السحب للبطاقات المرفوضة مع جدول تصعيد حتى التعليق أو الاسترجاع."
      badge={<Pill tone={stats.activeFailed > 0 ? "amber" : "emerald"}>{stats.activeFailed} فاتورة تحت التحصيل</Pill>}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="MRR النشط" value={`${fmtNum(stats.mrr)} ج.م`} tone="emerald" />
        <Stat label="قيد التحصيل" value={fmtNum(stats.activeFailed)} tone={stats.activeFailed > 0 ? "amber" : "zinc"} hint={stats.nextRetryAtMs ? `أقرب محاولة ${fmtDate(stats.nextRetryAtMs)}` : undefined} />
        <Stat label="تم استرجاعها" value={fmtNum(stats.recovered)} hint={`${fmtNum(stats.recoveredAmount)} ج.م`} tone="emerald" />
        <Stat label="معلّقة" value={fmtNum(stats.suspended)} tone={stats.suspended > 0 ? "rose" : "zinc"} />
        <Stat label="معدل الاسترجاع" value={`${stats.recoveryRatePct}%`} tone="sky" />
      </div>

      <form onSubmit={handleCreate} className="grid gap-3 rounded-2xl border border-white/10 bg-black/25 p-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <label className={LABEL}>
          اسم العميل / الشركة
          <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} className={FIELD} placeholder="متجر النور" />
        </label>
        <label className={LABEL}>
          البريد الإلكتروني
          <input dir="ltr" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} className={FIELD} placeholder="billing@client.com" />
        </label>
        <label className={LABEL}>
          قيمة الاشتراك (ج.م)
          <input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} className={FIELD} />
        </label>
        <label className={LABEL}>
          آخر 4 أرقام للبطاقة
          <input dir="ltr" maxLength={4} value={cardLast4} onChange={(e) => setCardLast4(e.target.value)} className={FIELD} />
        </label>
        <button type="submit" className={BTN}>تسجيل فاتورة فاشلة</button>
      </form>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/25 p-4">
        <span className="me-auto text-[11px] font-bold text-zinc-400">
          إعدادات التحصيل: حتى {config.maxAttempts} محاولات • جدول الأيام ({config.scheduleDays.join("، ")}) • فترة سماح {config.graceDays} يوم
        </span>
        <button
          type="button"
          className={BTN}
          onClick={() => handleRun("alternate")}
        >
          تشغيل دورة التحصيل (نجاح من المحاولة 2)
        </button>
        <button type="button" className={BTN_GHOST} onClick={() => handleRun("always_fail")}>محاكاة فشل متكرر</button>
        <button
          type="button"
          className={`rounded-full border px-4 py-2 text-xs font-bold ${config.emailReminders ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200" : "border-white/15 text-zinc-400"}`}
          onClick={() => saveDunningConfig({ emailReminders: !config.emailReminders })}
        >
          تذكير بريد: {config.emailReminders ? "مفعّل" : "معطّل"}
        </button>
        <button
          type="button"
          className={`rounded-full border px-4 py-2 text-xs font-bold ${config.whatsappReminders ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200" : "border-white/15 text-zinc-400"}`}
          onClick={() => saveDunningConfig({ whatsappReminders: !config.whatsappReminders })}
        >
          تذكير واتساب: {config.whatsappReminders ? "مفعّل" : "معطّل"}
        </button>
      </div>

      {invoices.length === 0 ? (
        <EmptyState icon="💳" text="لا توجد فواتير اشتراك بعد — سجّل أول فاتورة فاشلة لمحاكاة الدورة." />
      ) : (
        <div className="space-y-2.5">
          {invoices.slice(0, 8).map((inv) => {
            const st = DUNNING_STATUS[inv.status];
            return (
              <div key={inv.id} className="rounded-2xl border border-white/10 bg-black/25 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-black text-white" dir="ltr">{inv.invoiceNumber}</span>
                      <Pill tone={st.tone}>{st.label}</Pill>
                      <span className="text-sm font-black text-emerald-300">{fmtNum(inv.amount)} {inv.currency}</span>
                    </div>
                    <p className="text-[11px] text-zinc-300">
                      {inv.customerName}{inv.customerEmail ? ` • ${inv.customerEmail}` : ""} • بطاقة •••• {inv.cardLast4}
                    </p>
                    <p className="text-[10px] text-zinc-500">
                      المحاولات {inv.attempts}/{inv.maxAttempts}
                      {inv.nextRetryAtMs ? ` • المحاولة القادمة ${fmtDate(inv.nextRetryAtMs)}` : ""}
                      {inv.recoveredAtMs ? ` • تم التحصيل ${fmtDate(inv.recoveredAtMs)}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(inv.status === "failed" || inv.status === "retrying" || inv.status === "suspended") && (
                      <button
                        type="button"
                        className={SMALL_BTN}
                        onClick={() => {
                          const res = markDunningInvoicePaid(inv.id);
                          setMsg({ ok: res.ok, text: res.message });
                        }}
                      >
                        تأكيد الدفع يدويًا
                      </button>
                    )}
                    <button
                      type="button"
                      className="rounded-lg border border-rose-400/25 px-2.5 py-1 text-[11px] font-bold text-rose-300 hover:bg-rose-500/10"
                      onClick={() => deleteDunningInvoice(inv.id)}
                    >
                      حذف
                    </button>
                  </div>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-white/5 pt-2.5">
                  {inv.timeline.slice(-3).map((t, i) => (
                    <span key={i} className="rounded-lg bg-white/[0.04] px-2 py-1 text-[10px] text-zinc-400">
                      {fmtDateShort(t.atMs)} — {t.note}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <MsgLine msg={msg} />
    </FeatureCard>
  );
}

/* ============================ 12) Rate Limiting & Firewall ============================ */

const ACTION_LABEL: Record<RateAction, string> = { throttle: "تقييد", challenge: "تحدي Captcha", block: "حظر" };
const SCOPE_LABEL: Record<RateScope, string> = { ip: "IP", token: "Token", route: "Route" };

export function RateLimitPanel() {
  useSaasTick();
  const [scope, setScope] = useState<RateScope>("ip");
  const [target, setTarget] = useState("*");
  const [limit, setLimit] = useState("60");
  const [windowSec, setWindowSec] = useState("60");
  const [action, setAction] = useState<RateAction>("block");
  const [testScope, setTestScope] = useState<RateScope>("ip");
  const [testTarget, setTestTarget] = useState("197.55.10.20");
  const [decision, setDecision] = useState<RateLimitDecision | null>(null);
  const [ip, setIp] = useState("");
  const [reason, setReason] = useState("");
  const [minutes, setMinutes] = useState("60");
  const [msg, setMsg] = useState<Msg>(null);
  const rules = getRateLimitRuleList();
  const blocks = getFirewallBlocks();
  const events = getRateLimitEvents().slice(0, 6);

  return (
    <FeatureCard
      id="ratelimit"
      num={12}
      icon="🛡️"
      title="حماية المنصة — Rate Limiting & Firewall"
      subtitle="تحديد معدل الطلبات لكل IP / Token / Route بنافذة منزلقة، مع قائمة حظر للجدار الناري."
      badge={<Pill tone="emerald">{rules.filter((r) => r.enabled).length} قاعدة نشطة • {blocks.length} عنوان محظور</Pill>}
    >
      <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-2 rounded-2xl border border-white/10 bg-black/25 p-4">
          <p className="text-xs font-black text-white">قواعد تحديد المعدل</p>
          {rules.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <Pill tone={r.scope === "ip" ? "sky" : r.scope === "token" ? "violet" : "amber"}>{SCOPE_LABEL[r.scope]}</Pill>
                <code className="font-mono font-bold text-zinc-200" dir="ltr">{r.target}</code>
                <span className="text-zinc-400">{r.limit} طلب / {r.windowSec} ث</span>
                <Pill tone={r.action === "block" ? "rose" : r.action === "challenge" ? "amber" : "zinc"}>{ACTION_LABEL[r.action]}</Pill>
                {r.builtIn && <span className="text-[9px] text-zinc-600">افتراضية</span>}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleRateLimitRule(r.id)}
                  className={`rounded-lg border px-2.5 py-1 text-[10px] font-bold ${r.enabled ? "border-emerald-400/30 text-emerald-300" : "border-white/15 text-zinc-500"}`}
                >
                  {r.enabled ? "مفعّلة" : "معطّلة"}
                </button>
                <button
                  type="button"
                  className="rounded-lg border border-rose-400/25 px-2 py-1 text-[10px] font-bold text-rose-300 hover:bg-rose-500/10"
                  onClick={() => { deleteRateLimitRule(r.id); setMsg({ ok: true, text: "تم حذف القاعدة (يمكن استعادة الافتراضية بتصفير القواعد)." }); }}
                >
                  حذف
                </button>
              </div>
            </div>
          ))}
          {rules.length === 0 && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-white/10 p-3 text-[11px] text-zinc-400">
              لا توجد قواعد — أضف قاعدة جديدة أو استعد القواعد الافتراضية.
              <button type="button" className={SMALL_BTN} onClick={() => { resetRateLimitRules(); resetRateLimitBuckets(); setMsg({ ok: true, text: "تمت استعادة القواعد الافتراضية." }); }}>
                استعادة الافتراضية
              </button>
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = saveRateLimitRule({ scope, target, limit: Number(limit), windowSec: Number(windowSec), action });
              setMsg({ ok: res.ok, text: res.message });
            }}
            className="grid gap-2 border-t border-white/10 pt-3 sm:grid-cols-6 sm:items-end"
          >
            <label className={`${LABEL} sm:col-span-1`}>
              النوع
              <select value={scope} onChange={(e) => setScope(e.target.value as RateScope)} className={FIELD}>
                <option value="ip">IP</option>
                <option value="token">Token</option>
                <option value="route">Route</option>
              </select>
            </label>
            <label className={`${LABEL} sm:col-span-2`}>
              الهدف (* لكل القيم)
              <input dir="ltr" value={target} onChange={(e) => setTarget(e.target.value)} className={FIELD} placeholder="* أو /api/orders" />
            </label>
            <label className={LABEL}>
              الحد
              <input type="number" min={1} value={limit} onChange={(e) => setLimit(e.target.value)} className={FIELD} />
            </label>
            <label className={LABEL}>
              النافذة (ث)
              <input type="number" min={1} value={windowSec} onChange={(e) => setWindowSec(e.target.value)} className={FIELD} />
            </label>
            <label className={LABEL}>
              الإجراء
              <select value={action} onChange={(e) => setAction(e.target.value as RateAction)} className={FIELD}>
                <option value="throttle">تقييد</option>
                <option value="challenge">تحدي</option>
                <option value="block">حظر</option>
              </select>
            </label>
            <div className="sm:col-span-6">
              <button type="submit" className={BTN}>إضافة قاعدة</button>
            </div>
          </form>
        </div>

        <div className="space-y-3">
          <div className="space-y-2 rounded-2xl border border-emerald-400/20 bg-emerald-500/[0.04] p-4">
            <p className="text-xs font-black text-emerald-200">محاكي الطلبات المباشر</p>
            <div className="grid grid-cols-2 gap-2">
              <label className={LABEL}>
                النوع
                <select value={testScope} onChange={(e) => setTestScope(e.target.value as RateScope)} className={FIELD}>
                  <option value="ip">IP</option>
                  <option value="token">Token</option>
                  <option value="route">Route</option>
                </select>
              </label>
              <label className={LABEL}>
                القيمة
                <input dir="ltr" value={testTarget} onChange={(e) => setTestTarget(e.target.value)} className={FIELD} placeholder="197.55.10.20 أو /api/checkout" />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={BTN}
                onClick={() => setDecision(checkRateLimit(testScope, testTarget, Date.now()))}
              >
                إرسال طلب
              </button>
              <button
                type="button"
                className={BTN_GHOST}
                onClick={() => { resetRateLimitBuckets(); setDecision(null); setMsg({ ok: true, text: "تم تصفير عدادات النوافذ وسجل الاعتراضات." }); }}
              >
                تصفير العدادات
              </button>
            </div>
            {decision && (
              <div className={`rounded-xl border px-3 py-2 text-[11px] font-bold ${decision.allowed ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200" : "border-rose-400/30 bg-rose-500/10 text-rose-200"}`}>
                {decision.allowed
                  ? `✓ مسموح — ${decision.count}/${decision.matchedRule?.limit ?? "∞"} طلب، متبقي ${decision.remaining === Number.MAX_SAFE_INTEGER ? "∞" : decision.remaining}`
                  : `✕ مرفوض — ${ACTION_LABEL[decision.action || "block"]} بعد ${decision.count} طلب. أعد المحاولة بعد ${decision.retryAfterSec} ثانية.`}
              </div>
            )}
            <p className="text-[10px] leading-relaxed text-zinc-500">
              جرّب إرسال طلبات متتالية على <code className="font-mono" dir="ltr">/api/checkout</code> (الحد الافتراضي 20/دقيقة) أو أضف قاعدة صغيرة لاختبار الحظر فورًا.
            </p>
          </div>

          <div className="space-y-2 rounded-2xl border border-rose-400/20 bg-rose-500/[0.04] p-4">
            <p className="text-xs font-black text-rose-200">الجدار الناري — حظر IP</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const res = blockIp(ip, reason, Number(minutes));
                setMsg({ ok: res.ok, text: res.message });
                if (res.ok) { setIp(""); setReason(""); }
              }}
              className="grid gap-2 sm:grid-cols-2"
            >
              <label className={LABEL}>
                عنوان IP / CIDR
                <input dir="ltr" value={ip} onChange={(e) => setIp(e.target.value)} className={FIELD} placeholder="203.0.113.45" />
              </label>
              <label className={LABEL}>
                المدة (دقيقة، 0 = دائم)
                <input type="number" min={0} value={minutes} onChange={(e) => setMinutes(e.target.value)} className={FIELD} />
              </label>
              <label className={`${LABEL} sm:col-span-2`}>
                السبب
                <input value={reason} onChange={(e) => setReason(e.target.value)} className={FIELD} placeholder="محاولات تسجيل دخول مشبوهة" />
              </label>
              <div className="sm:col-span-2">
                <button type="submit" className="rounded-full bg-rose-500 px-4 py-2 text-xs font-black text-white hover:bg-rose-400">حظر العنوان</button>
              </div>
            </form>
            {blocks.length > 0 && (
              <div className="space-y-1.5 border-t border-white/10 pt-2.5">
                {blocks.slice(0, 6).map((b) => (
                  <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black/25 px-2.5 py-1.5 text-[11px]">
                    <span className="font-mono font-bold text-rose-200" dir="ltr">{b.ip}</span>
                    <span className="flex-1 truncate px-2 text-zinc-500">{b.reason}</span>
                    <span className="text-zinc-500">{b.expiresAtMs ? `حتى ${fmtDateShort(b.expiresAtMs)}` : "دائم"}</span>
                    <button type="button" className="text-[10px] font-bold text-emerald-300 hover:underline" onClick={() => unblockIp(b.id)}>رفع الحظر</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {events.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold text-zinc-400">آخر الطلبات المعترضة</p>
          <div className="flex flex-wrap gap-1.5">
            {events.map((ev, i) => (
              <span key={i} className="rounded-lg border border-rose-400/20 bg-rose-500/[0.06] px-2.5 py-1 text-[10px] text-rose-200">
                {SCOPE_LABEL[ev.scope]} <code className="font-mono" dir="ltr">{ev.target}</code> • {ACTION_LABEL[ev.action]} • {ev.count} طلب • {fmtDate(ev.atMs)}
              </span>
            ))}
          </div>
        </div>
      )}
      <MsgLine msg={msg} />
    </FeatureCard>
  );
}

/* ============================ 13) Migrations & Schema Versioning ============================ */

export function MigrationPanel() {
  useSaasTick();
  const [msg, setMsg] = useState<Msg>(null);
  const migrations = getSaasMigrations();
  const current = getSaasSchemaVersion();
  const pending = migrations.filter((m) => !m.applied).length;
  const appliedCount = migrations.length - pending;

  return (
    <FeatureCard
      id="migrations"
      num={13}
      icon="🧬"
      title="نظام الترحيل وإدارة النسخ — Migration & Schema Versioning"
      subtitle="تحديثات تلقائية لقاعدة البيانات بدون تعطيل الخدمة (Zero-downtime) مع تتبع النسخة وإمكانية التراجع الآمن."
      badge={<Pill tone={pending === 0 ? "emerald" : "amber"}>Schema v{current} • {pending} ترحيل معلّق</Pill>}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="نسخة المخطط الحالية" value={`v${current}`} hint={`أساس التطبيق v${SCHEMA_VERSION}`} tone="emerald" />
        <Stat label="ترحيلات مطبقة" value={`${appliedCount} / ${migrations.length}`} tone="sky" />
        <Stat label="ترحيلات معلّقة" value={fmtNum(pending)} tone={pending > 0 ? "amber" : "zinc"} hint="تُطبق بالترتيب التسلسلي" />
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/25 p-4">
        <button
          type="button"
          className={BTN}
          disabled={pending === 0}
          onClick={() => {
            const res = runPendingSaasMigrations(Date.now());
            setMsg({ ok: res.ok, text: res.message });
          }}
        >
          تشغيل الترحيلات المعلّقة ({pending})
        </button>
        <button
          type="button"
          className={BTN_GHOST}
          disabled={appliedCount === 0}
          onClick={() => {
            const res = rollbackLastSaasMigration();
            setMsg({ ok: res.ok, text: res.message });
          }}
        >
          التراجع عن آخر ترحيل
        </button>
        <span className="text-[11px] text-zinc-500">كل ترحيل يضيف قيدًا في سجل التدقيق غير القابل للتعديل.</span>
      </div>

      <div className="space-y-2">
        {[{ version: SCHEMA_VERSION, key: "base_schema", name: "المخطط الأساسي للمتجر والصيانة", description: "المنتجات، الطلبات، التذاكر، الموظفين، الإعدادات.", zeroDowntime: true, durationMs: 0, applied: true, appliedAtMs: null }, ...migrations].map((m) => (
          <div
            key={m.key}
            className={`flex flex-wrap items-start gap-3 rounded-2xl border p-4 ${
              m.applied ? "border-emerald-400/20 bg-emerald-500/[0.04]" : "border-white/10 bg-black/25"
            }`}
          >
            <span className={`flex h-10 w-12 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-black ${m.applied ? "bg-emerald-500/15 text-emerald-300" : "bg-white/[0.06] text-zinc-400"}`}>
              v{m.version}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-black text-white">{m.name}</span>
                <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400" dir="ltr">{m.key}</code>
                {m.applied ? <Pill tone="emerald">مطبّق</Pill> : <Pill tone="amber">معلّق</Pill>}
                {m.zeroDowntime && <Pill tone="sky">Zero-downtime</Pill>}
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">{m.description}</p>
              <p className="mt-1 text-[10px] text-zinc-500">
                {m.applied
                  ? m.appliedAtMs
                    ? `طُبّق ${fmtDate(m.appliedAtMs)} • المدة ${m.durationMs}ms`
                    : "مطبّق مسبقًا ضمن إصدار التطبيق"
                  : `المدة التقديرية ${m.durationMs}ms • بدون توقف للخدمة`}
              </p>
            </div>
          </div>
        ))}
      </div>
      <p className="text-[10px] text-zinc-500">عدد الترحيلات المعرّفة في النظام: {SAAS_MIGRATIONS.length}. الترحيلات هنا تحاكي حالة المخطط محليًا ضمن نفس فلسفة localStorage.</p>
      <MsgLine msg={msg} />
    </FeatureCard>
  );
}
