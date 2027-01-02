"use client";

// لوحة المالك (Supabase) — إدارة كتالوج المميزات + صلاحيات كل عميل (Entitlements):
// - جدول features (المفاتيح والأسماء)
// - جدول tenant_entitlements (تفعيل/تعطيل لكل عميل + المصدر: checkout / plan / manual_override)
// - Manual Override يدوي لأي عميل مع تسجيل تلقائي في سجل التدقيق (Trigger في قاعدة البيانات)
// - استقبال تفعيل تلقائي من Webhook الشراء الداخلي (POST /api/internal/entitlements)
// مصدر الحقيقة هنا هو Supabase وليس localStorage.

import React, { useCallback, useEffect, useState } from "react";
import {
  clearOwnerFeatureOverride,
  createFeatureDefinition,
  fetchOwnerFeatureOverview,
  setOwnerFeatureOverride,
} from "@/lib/saas/actions";
import type {
  EntitlementSource,
  FeatureDefinition,
  OwnerFeatureOverview,
  TenantEntitlement,
} from "@/lib/saas/types";
import {
  BTN,
  BTN_GHOST,
  FIELD,
  LABEL,
  MsgLine,
  Pill,
  SMALL_BTN,
  TEXTAREA,
  fmtNum,
  type Msg,
  type Tone,
} from "./SaasUi";

function fmtDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  try {
    return d.toLocaleString("ar-EG", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return d.toLocaleString();
  }
}

function sourceLabel(source: EntitlementSource): string {
  if (source === "checkout") return "شراء (Checkout)";
  if (source === "plan") return "الخطة (Plan)";
  return "Override يدوي";
}

function sourceTone(source: EntitlementSource): Tone {
  if (source === "checkout") return "emerald";
  if (source === "plan") return "sky";
  return "amber";
}

export default function SupabaseFeaturesPanel() {
  const [tenantId, setTenantId] = useState("");
  const [overview, setOverview] = useState<OwnerFeatureOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [newKey, setNewKey] = useState("");
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("general");
  const [newDesc, setNewDesc] = useState("");
  const [newDefault, setNewDefault] = useState(false);

  const load = useCallback(async (tid: string) => {
    setLoading(true);
    try {
      const res = await fetchOwnerFeatureOverview(tid.trim());
      setOverview(res);
    } catch {
      setOverview(null);
      setMsg({ ok: false, text: "تعذّر الاتصال بالسيرفر — تحقق من إعداد Supabase." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load("");
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const handleLoad = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setMsg(null);
    await load(tenantId);
  };

  const applyOverride = async (feature: FeatureDefinition, enabled: boolean) => {
    if (!tenantId.trim()) {
      setMsg({ ok: false, text: "أدخل Tenant ID (UUID) أولاً ثم اضغط «تحميل»." });
      return;
    }
    setBusyKey(feature.key);
    setMsg(null);
    try {
      const res = await setOwnerFeatureOverride(tenantId.trim(), feature.key, enabled);
      setMsg({ ok: res.ok, text: res.message });
      await load(tenantId);
    } catch {
      setMsg({ ok: false, text: "تعذّر تنفيذ العملية على السيرفر." });
    } finally {
      setBusyKey(null);
    }
  };

  const clearOverride = async (feature: FeatureDefinition) => {
    if (!tenantId.trim()) return;
    setBusyKey(feature.key);
    setMsg(null);
    try {
      const res = await clearOwnerFeatureOverride(tenantId.trim(), feature.key);
      setMsg({ ok: res.ok, text: res.message });
      await load(tenantId);
    } catch {
      setMsg({ ok: false, text: "تعذّر تنفيذ العملية على السيرفر." });
    } finally {
      setBusyKey(null);
    }
  };

  const createFeature = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey("__create__");
    setMsg(null);
    try {
      const res = await createFeatureDefinition({
        key: newKey.trim().toLowerCase(),
        name: newName.trim(),
        description: newDesc.trim(),
        category: newCategory.trim() || "general",
        defaultEnabled: newDefault,
      });
      setMsg({ ok: res.ok, text: res.message });
      if (res.ok) {
        setNewKey("");
        setNewName("");
        setNewDesc("");
        setNewDefault(false);
        setShowAdd(false);
        await load(tenantId);
      }
    } catch {
      setMsg({ ok: false, text: "تعذّر إنشاء الميزة على السيرفر." });
    } finally {
      setBusyKey(null);
    }
  };

  const canOverride = tenantId.trim().length > 0;
  const entitlementsByKey = new Map<string, TenantEntitlement>();
  for (const ent of overview?.entitlements || []) entitlementsByKey.set(ent.feature_key, ent);

  const configured = overview?.configured ?? true;
  const signedIn = Boolean(overview?.authenticated && overview?.isOwner);

  return (
    <section
      id="saas-supabase-features"
      className="scroll-mt-28 overflow-hidden rounded-3xl border border-sky-400/25 bg-gradient-to-b from-sky-400/[0.06] to-transparent"
    >
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 bg-black/20 px-5 py-4 sm:px-6">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-sky-400/25 bg-sky-500/10 text-xl">
            🗄️
          </span>
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-sky-400">
              Server Truth • Supabase Entitlements
            </p>
            <h3 className="text-base font-extrabold text-white sm:text-lg">
              المميزات والصلاحيات لكل عميل (قاعدة البيانات)
            </h3>
            <p className="mt-0.5 max-w-2xl text-[11px] leading-relaxed text-zinc-400">
              هذه الشاشة تقرأ وتكتب مباشرة في جدولي{" "}
              <code className="font-mono text-[10px] text-sky-300" dir="ltr">features</code> و{" "}
              <code className="font-mono text-[10px] text-sky-300" dir="ltr">tenant_entitlements</code> في Supabase.
              كل تعديل يدوي يُسجَّل تلقائياً في سجل التدقيق (Audit Log) عبر Trigger في قاعدة البيانات، وله الأولوية على
              تفعيل الشراء أو الخطة (Manual Override).
            </p>
          </div>
        </div>
        <Pill tone={signedIn ? "emerald" : "amber"}>
          {signedIn ? "جلسة Owner موثّقة" : configured ? "تحتاج جلسة Supabase" : "Supabase غير مُهيأ"}
        </Pill>
      </header>

      <div className="space-y-4 p-5 sm:p-6">
        {!configured && (
          <div className="rounded-xl border border-amber-400/25 bg-amber-500/[0.06] px-3.5 py-3 text-[11px] leading-relaxed text-amber-200">
            لم يتم ضبط متغيرات بيئة السيرفر بعد. أضف القيم التالية إلى إعدادات المشروع على السيرفر (وليس داخل الواجهة):{" "}
            <code className="font-mono text-[10px]" dir="ltr">NEXT_PUBLIC_SUPABASE_URL</code>،{" "}
            <code className="font-mono text-[10px]" dir="ltr">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>،{" "}
            <code className="font-mono text-[10px]" dir="ltr">SUPABASE_SERVICE_ROLE_KEY</code>،{" "}
            <code className="font-mono text-[10px]" dir="ltr">SAAS_INTERNAL_WEBHOOK_SECRET</code>، ثم نفّذ ملف الترحيل{" "}
            <code className="font-mono text-[10px]" dir="ltr">supabase/migrations/20261231090000_saas_features_and_release_notes.sql</code>.
          </div>
        )}

        {configured && overview?.message && (
          <div className="rounded-xl border border-amber-400/25 bg-amber-500/[0.06] px-3.5 py-2.5 text-xs font-bold text-amber-200">
            {overview.message}
          </div>
        )}

        <MsgLine msg={msg} />

        {/* اختيار العميل (Tenant) */}
        <form onSubmit={handleLoad} className="grid gap-3 rounded-2xl border border-white/10 bg-black/25 p-4 sm:grid-cols-[1fr_auto_auto] sm:items-end">
          <label className="block">
            <span className={LABEL}>Tenant ID (UUID للعميل)</span>
            <input
              type="text"
              dir="ltr"
              value={tenantId}
              onChange={(e) => setTenantId(e.target.value)}
              placeholder="00000000-0000-0000-0000-000000000000"
              className={`${FIELD} font-mono text-xs`}
            />
          </label>
          <button type="submit" disabled={loading} className={BTN}>
            {loading ? "جاري التحميل..." : "تحميل بيانات العميل"}
          </button>
          <button
            type="button"
            disabled={loading || (!tenantId && !overview?.entitlements.length)}
            onClick={() => {
              setTenantId("");
              setMsg(null);
              void load("");
            }}
            className={BTN_GHOST}
          >
            مسح
          </button>
        </form>

        {/* كتالوج المميزات + Override */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-black text-white">
              كتالوج المميزات ({fmtNum(overview?.features.length || 0)})
            </h4>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setShowAdd((v) => !v)} className={SMALL_BTN}>
                {showAdd ? "إغلاق" : "＋ إضافة ميزة جديدة"}
              </button>
              <button type="button" onClick={() => void load(tenantId)} disabled={loading} className={SMALL_BTN}>
                تحديث
              </button>
            </div>
          </div>

          {showAdd && (
            <form onSubmit={createFeature} className="grid gap-3 rounded-2xl border border-white/10 bg-black/25 p-4 sm:grid-cols-2">
              <label className="block">
                <span className={LABEL}>مفتاح الميزة (key)</span>
                <input
                  dir="ltr"
                  value={newKey}
                  onChange={(e) => setNewKey(e.target.value)}
                  placeholder="مثال: custom_reports"
                  className={`${FIELD} font-mono text-xs`}
                />
              </label>
              <label className="block">
                <span className={LABEL}>الاسم الظاهر</span>
                <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="تقرير مخصص" className={FIELD} />
              </label>
              <label className="block">
                <span className={LABEL}>التصنيف</span>
                <input
                  dir="ltr"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="general"
                  className={`${FIELD} font-mono text-xs`}
                />
              </label>
              <label className="flex items-center gap-2 pt-5 text-xs font-bold text-zinc-300">
                <input
                  type="checkbox"
                  checked={newDefault}
                  onChange={(e) => setNewDefault(e.target.checked)}
                  className="h-4 w-4 accent-emerald-500"
                />
                مفعّلة افتراضياً
              </label>
              <label className="block sm:col-span-2">
                <span className={LABEL}>الوصف</span>
                <textarea value={newDesc} onChange={(e) => setNewDesc(e.target.value)} className={TEXTAREA} />
              </label>
              <div className="flex items-center gap-2 sm:col-span-2">
                <button type="submit" disabled={busyKey === "__create__"} className={BTN}>
                  {busyKey === "__create__" ? "جاري الحفظ..." : "حفظ الميزة"}
                </button>
              </div>
            </form>
          )}

          {overview && overview.features.length === 0 && signedIn && (
            <div className="rounded-xl border border-dashed border-white/10 bg-black/20 px-4 py-6 text-center text-xs font-bold text-zinc-400">
              لا توجد مميزات في الجدول بعد — نفّذ SQL Migration لزرع الـ 21 ميزة أو أضف ميزة جديدة.
            </div>
          )}

          {overview && overview.features.length > 0 && (
            <div className="max-h-[560px] space-y-2 overflow-y-auto pe-1">
              {overview.features.map((feature) => {
                const ent = entitlementsByKey.get(feature.key);
                const isEnabled = ent?.enabled === true;
                const isManual = ent?.source === "manual_override";
                const busy = busyKey === feature.key;
                return (
                  <div
                    key={feature.key}
                    className="flex flex-col gap-2 rounded-xl border border-white/10 bg-black/25 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-extrabold text-white">{feature.name}</span>
                        <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-sky-300" dir="ltr">
                          {feature.key}
                        </code>
                        <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] font-bold text-zinc-400">
                          {feature.category}
                        </span>
                        {!feature.is_active && <Pill tone="rose">معطّلة من الكتالوج</Pill>}
                      </div>
                      {ent ? (
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                          <Pill tone={ent.enabled ? "emerald" : "zinc"}>
                            {ent.enabled ? "مفعّلة لهذا العميل" : "معطّلة لهذا العميل"}
                          </Pill>
                          <Pill tone={sourceTone(ent.source)}>{sourceLabel(ent.source)}</Pill>
                          <span className="text-zinc-500">آخر تحديث: {fmtDateTime(ent.updated_at)}</span>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-zinc-500">
                          <Pill tone="zinc">لا يوجد سجل تفعيل</Pill>
                          {!tenantId.trim() && <span>أدخل Tenant ID لعرض/تعديل حالة العميل</span>}
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!canOverride || busy}
                        onClick={() => void applyOverride(feature, !isEnabled)}
                        className={`${SMALL_BTN} ${
                          isEnabled
                            ? "border-rose-400/30 text-rose-300 hover:bg-rose-500/10"
                            : "border-emerald-400/30 text-emerald-300 hover:bg-emerald-500/10"
                        }`}
                      >
                        {busy ? "..." : isEnabled ? "تعطيل يدوي" : "تفعيل يدوي"}
                      </button>
                      {isManual && (
                        <button
                          type="button"
                          disabled={!canOverride || busy}
                          onClick={() => void clearOverride(feature)}
                          className={SMALL_BTN}
                        >
                          إلغاء الـ Override
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Audit Log */}
        <div className="space-y-2">
          <h4 className="text-xs font-black text-white">
            سجل التدقيق لهذا العميل (Audit Log){tenantId.trim() ? "" : " — أدخل Tenant ID"}
          </h4>
          {!tenantId.trim() ? (
            <p className="rounded-xl border border-dashed border-white/10 bg-black/20 px-4 py-4 text-center text-[11px] font-bold text-zinc-500">
              اختر عميلاً بعرض Tenant ID لعرض آخر التعديلات اليدوية والمزامنة.
            </p>
          ) : overview && overview.auditLogs.length === 0 && signedIn ? (
            <p className="rounded-xl border border-dashed border-white/10 bg-black/20 px-4 py-4 text-center text-[11px] font-bold text-zinc-500">
              لا توجد قيود تدقيق لهذا العميل بعد.
            </p>
          ) : (
            <div className="max-h-64 space-y-1.5 overflow-y-auto pe-1">
              {(overview?.auditLogs || []).map((log) => (
                <div key={log.id} className="rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-[10px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-sky-300" dir="ltr">
                      {log.action}
                    </span>
                    <span className="text-zinc-500">{fmtDateTime(log.created_at)}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-zinc-400">
                    <span>
                      العنصر: <span className="font-mono text-zinc-200" dir="ltr">{log.entity_id || "—"}</span>
                    </span>
                    <span>الدور: {log.actor_role || "—"}</span>
                    <span className="font-mono text-zinc-500" dir="ltr">
                      {JSON.stringify(log.details)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <details className="rounded-xl border border-white/10 bg-black/20 px-3.5 py-2.5 text-[11px] text-zinc-400">
          <summary className="cursor-pointer font-bold text-zinc-200">
            تفعيل تلقائي عند إتمام الشراء (Webhook داخلي)
          </summary>
          <div className="mt-2 space-y-1.5 leading-relaxed">
            <p>
              يستدعي نظام المدفوعات/المتجر العنوان التالي عند إتمام الشراء أو تغيير الخطة، ويُحدَّث{" "}
              <code className="font-mono text-[10px] text-sky-300" dir="ltr">tenant_entitlements</code> تلقائياً (Idempotent)
              مع الحفاظ على أي Manual Override يدوي.
            </p>
            <pre className="overflow-x-auto rounded-lg border border-white/10 bg-black/40 p-2.5 font-mono text-[10px] leading-relaxed text-zinc-300" dir="ltr">
{`POST /api/internal/entitlements
x-internal-secret: <SAAS_INTERNAL_WEBHOOK_SECRET>
content-type: application/json

{
  "tenant_id": "<tenant-uuid>",
  "features": ["shipping", "loyalty", "currency"],
  "source": "checkout"   // أو "plan"
}`}
            </pre>
            <p className="text-zinc-500">
              مفاتيح المميزات تطابق وحدات SaaS في /admin (مثل: shipping، loyalty، currency، webhooks...). أي تعديل ينفّذه
              الـ Webhook يُسجَّل أيضاً في سجل التدقيق.
            </p>
          </div>
        </details>
      </div>
    </section>
  );
}
