"use client";

// واجهات المجموعة (2): قدرات التجارة الإلكترونية المتقدمة — 4 ميزات.

import React, { useState } from "react";
import {
  API_SCOPES,
  SAAS_WEBHOOK_EVENTS,
  calcRegionalTax,
  convertCurrency,
  createApiKey,
  deleteApiKey,
  deleteIdempotentDelivery,
  getApiKeys,
  getBestSellers,
  getCurrencyTaxConfig,
  getIdempotentDeliveries,
  getMerchSettings,
  getRecommendationsForProduct,
  retryIdempotentDelivery,
  revokeApiKey,
  saveCurrencyTaxConfig,
  saveMerchSettings,
  sendIdempotentWebhook,
  type ApiScope,
  type MerchStrategy,
  type SaasWebhookEvent,
} from "@/lib/owner/saasPlatform";
import { getEffectiveProductPrice, getProducts } from "@/lib/storeStorage";
import {
  BTN,
  BTN_GHOST,
  EmptyState,
  FIELD,
  FeatureCard,
  LABEL,
  Meter,
  MsgLine,
  Pill,
  SMALL_BTN,
  Stat,
  TEXTAREA,
  fmtDate,
  fmtNum,
  useSaasTick,
  type Msg,
} from "./SaasUi";

/* ============================ 6) Webhooks + Idempotency ============================ */

export function WebhookIdempotencyPanel() {
  useSaasTick();
  const [endpoint, setEndpoint] = useState("https://example.com/webhooks/bebo");
  const [event, setEvent] = useState<SaasWebhookEvent>("order.created");
  const [payload, setPayload] = useState('{\n  "orderId": "ORD-1042",\n  "total": 1500\n}');
  const [idemKey, setIdemKey] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const deliveries = getIdempotentDeliveries();
  const delivered = deliveries.filter((d) => d.status === "delivered").length;
  const failed = deliveries.filter((d) => d.status === "failed").length;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    let parsed: Record<string, unknown> = {};
    try {
      const raw: unknown = JSON.parse(payload || "{}");
      parsed = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : { value: raw };
    } catch {
      setMsg({ ok: false, text: "الـ Payload ليس JSON صالحًا." });
      return;
    }
    setBusy(true);
    setMsg(null);
    const res = await sendIdempotentWebhook({ endpoint, event, payload: parsed, idempotencyKey: idemKey });
    setBusy(false);
    setMsg({ ok: res.ok, text: res.message });
    if (res.ok && !res.duplicate) setIdemKey("");
  };

  return (
    <FeatureCard
      id="webhooks"
      num={6}
      icon="🔁"
      title="نظام الـ Webhooks مع Idempotency"
      subtitle="إشعارات آمنة للأنظمة الخارجية بمفتاح عدم تكرار (Idempotency Key) وسجل إعادة محاولة كامل."
      badge={<Pill tone={failed > 0 ? "amber" : "emerald"}>{delivered} ناجح • {failed} فاشل</Pill>}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="إجمالي التسليمات" value={fmtNum(deliveries.length)} tone="sky" />
        <Stat label="تم تسليمها" value={fmtNum(delivered)} tone="emerald" />
        <Stat label="تحتاج إعادة محاولة" value={fmtNum(failed)} tone={failed > 0 ? "amber" : "zinc"} />
      </div>
      <form onSubmit={handleSend} className="grid gap-3 rounded-2xl border border-white/10 bg-black/25 p-4 sm:grid-cols-2">
        <label className={LABEL}>
          Endpoint (https فقط)
          <input dir="ltr" value={endpoint} onChange={(e) => setEndpoint(e.target.value)} className={FIELD} placeholder="https://customer.app/webhooks" />
        </label>
        <label className={LABEL}>
          الحدث
          <select value={event} onChange={(e) => setEvent(e.target.value as SaasWebhookEvent)} className={FIELD}>
            {SAAS_WEBHOOK_EVENTS.map((ev) => (
              <option key={ev} value={ev}>{ev}</option>
            ))}
          </select>
        </label>
        <label className={`${LABEL} sm:col-span-2`}>
          Payload (JSON)
          <textarea dir="ltr" value={payload} onChange={(e) => setPayload(e.target.value)} className={`${TEXTAREA} font-mono text-xs`} rows={4} />
        </label>
        <label className={LABEL}>
          Idempotency Key (اتركه فارغًا للتوليد التلقائي — كرر نفس المفتاح لاختبار منع التكرار)
          <input dir="ltr" value={idemKey} onChange={(e) => setIdemKey(e.target.value)} className={FIELD} placeholder="order-1042-created" />
        </label>
        <div className="flex items-end">
          <button type="submit" disabled={busy} className={`${BTN} w-full`}>{busy ? "جارٍ الإرسال…" : "إرسال الـ Webhook"}</button>
        </div>
      </form>

      {deliveries.length === 0 ? (
        <EmptyState icon="🔁" text="لا توجد تسليمات بعد — أرسل أول Webhook بالأعلى." />
      ) : (
        <div className="space-y-2.5">
          {deliveries.slice(0, 8).map((d) => (
            <div key={d.id} className="rounded-2xl border border-white/10 bg-black/25 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-violet-500/15 px-2 py-0.5 font-mono text-[10px] font-black text-violet-200">{d.event}</span>
                    <Pill tone={d.status === "delivered" ? "emerald" : d.status === "pending" ? "sky" : "rose"}>
                      {d.status === "delivered" ? "تم التسليم" : d.status === "pending" ? "قيد الانتظار" : "فشل"}
                    </Pill>
                    <span className="font-mono text-[10px] text-zinc-500" dir="ltr">{d.idempotencyKey}</span>
                  </div>
                  <p className="truncate font-mono text-[11px] text-zinc-300" dir="ltr">{d.endpoint}</p>
                  <p className="text-[10px] text-zinc-500">
                    المحاولات {d.attempts}/{d.maxAttempts}
                    {d.lastStatus ? ` • آخر استجابة HTTP ${d.lastStatus}` : ""}
                    {d.lastError ? ` • ${d.lastError}` : ""} • {fmtDate(d.createdAtMs)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={d.status === "delivered" || d.attempts >= d.maxAttempts || retryingId === d.id}
                    className={SMALL_BTN}
                    onClick={async () => {
                      setRetryingId(d.id);
                      const res = await retryIdempotentDelivery(d.id);
                      setRetryingId(null);
                      setMsg({ ok: res.ok, text: res.message });
                    }}
                  >
                    {retryingId === d.id ? "…" : "إعادة محاولة"}
                  </button>
                  <button
                    type="button"
                    className="rounded-lg border border-rose-400/25 px-2.5 py-1 text-[11px] font-bold text-rose-300 hover:bg-rose-500/10"
                    onClick={() => deleteIdempotentDelivery(d.id)}
                  >
                    حذف
                  </button>
                </div>
              </div>
              {d.retryLog.length > 1 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-white/5 pt-2.5">
                  {d.retryLog.map((r, i) => (
                    <span key={i} className="rounded-md bg-white/[0.05] px-2 py-0.5 text-[10px] text-zinc-400">
                      #{i + 1} {r.status ? `HTTP ${r.status}` : r.error || "فشل"}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <MsgLine msg={msg} />
    </FeatureCard>
  );
}

/* ============================ 7) Customer API Keys ============================ */

export function ApiKeysPanel() {
  useSaasTick();
  const [label, setLabel] = useState("");
  const [scopes, setScopes] = useState<ApiScope[]>(["orders:read", "products:read"]);
  const [msg, setMsg] = useState<Msg>(null);
  const [plainKey, setPlainKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const keys = getApiKeys();
  const activeCount = keys.filter((k) => k.active).length;

  const toggleScope = (key: ApiScope) => {
    setScopes((prev) => (prev.includes(key) ? prev.filter((s) => s !== key) : [...prev, key]));
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createApiKey(label, scopes);
    setMsg({ ok: res.ok, text: res.message });
    if (res.ok && res.plainKey) {
      setPlainKey(res.plainKey);
      setLabel("");
      setCopied(false);
    }
  };

  const handleCopy = async () => {
    if (!plainKey) return;
    try {
      await navigator.clipboard.writeText(plainKey);
      setCopied(true);
    } catch {
      setCopied(false);
      setMsg({ ok: false, text: "تعذّر النسخ التلقائي — انسخ المفتاح يدويًا." });
    }
  };

  return (
    <FeatureCard
      id="apikeys"
      num={7}
      icon="🔑"
      title="إدارة الـ API Keys للعملاء بصلاحيات محددة"
      subtitle="مفاتيح برمجية لكل عميل بصلاحيات دقيقة (Scope) — يظهر المفتاح مرة واحدة ويُخزن كبصمة فقط."
      badge={<Pill tone={activeCount > 0 ? "emerald" : "zinc"}>{activeCount} مفتاح نشط من {keys.length}</Pill>}
    >
      {plainKey && (
        <div className="space-y-2 rounded-2xl border border-amber-400/40 bg-amber-500/[0.08] p-4">
          <p className="text-xs font-black text-amber-200">⚠️ انسخ المفتاح الآن — لن يظهر كاملًا مرة أخرى:</p>
          <div className="flex flex-wrap items-center gap-2">
            <code dir="ltr" className="flex-1 break-all rounded-lg bg-black/50 px-3 py-2 font-mono text-xs text-amber-100">{plainKey}</code>
            <button type="button" onClick={handleCopy} className={BTN_GHOST}>{copied ? "تم النسخ ✓" : "نسخ"}</button>
            <button type="button" onClick={() => setPlainKey(null)} className={SMALL_BTN}>إخفاء</button>
          </div>
        </div>
      )}

      <form onSubmit={handleCreate} className="space-y-3 rounded-2xl border border-white/10 bg-black/25 p-4">
        <label className={LABEL}>
          اسم المفتاح / التطبيق
          <input value={label} onChange={(e) => setLabel(e.target.value)} className={FIELD} placeholder="مثال: ربط متجر ووردبريس / تطبيق الجوال" />
        </label>
        <div>
          <p className="mb-1.5 text-[11px] font-bold text-zinc-400">الصلاحيات (Scopes)</p>
          <div className="flex flex-wrap gap-1.5">
            {API_SCOPES.map((s) => {
              const on = scopes.includes(s.key);
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => toggleScope(s.key)}
                  className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                    on
                      ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                      : "border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white"
                  }`}
                >
                  {on ? "✓ " : ""}{s.label}
                  <span className="ms-1 font-mono text-[9px] opacity-60" dir="ltr">{s.key}</span>
                </button>
              );
            })}
          </div>
        </div>
        <button type="submit" className={BTN}>إنشاء مفتاح API</button>
      </form>

      {keys.length === 0 ? (
        <EmptyState icon="🔑" text="لا توجد مفاتيح API بعد." />
      ) : (
        <div className="space-y-2.5">
          {keys.map((k) => (
            <div key={k.id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-white/10 bg-black/25 p-4">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-black text-white">{k.label}</span>
                  <Pill tone={k.active ? "emerald" : "rose"}>{k.active ? "نشط" : "ملغي"}</Pill>
                </div>
                <code dir="ltr" className="block font-mono text-[11px] text-zinc-300">{k.preview}</code>
                <div className="flex flex-wrap gap-1">
                  {k.scopes.map((s) => (
                    <span key={s} className="rounded-md bg-sky-500/10 px-1.5 py-0.5 font-mono text-[10px] text-sky-300" dir="ltr">{s}</span>
                  ))}
                </div>
                <p className="text-[10px] text-zinc-500">
                  أُنشئ {fmtDate(k.createdAtMs)} • آخر استخدام {k.lastUsedAtMs ? fmtDate(k.lastUsedAtMs) : "لم يُستخدم بعد"}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {k.active && (
                  <button
                    type="button"
                    className="rounded-lg border border-amber-400/30 px-2.5 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-500/10"
                    onClick={() => {
                      const res = revokeApiKey(k.id);
                      setMsg({ ok: res.ok, text: res.message });
                    }}
                  >
                    إلغاء المفتاح
                  </button>
                )}
                <button
                  type="button"
                  className="rounded-lg border border-rose-400/25 px-2.5 py-1 text-[11px] font-bold text-rose-300 hover:bg-rose-500/10"
                  onClick={() => {
                    deleteApiKey(k.id);
                    setMsg({ ok: true, text: "تم حذف سجل المفتاح." });
                  }}
                >
                  حذف
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <MsgLine msg={msg} />
    </FeatureCard>
  );
}

/* ============================ 8) Multi-Currency & Local Taxes ============================ */

export function CurrencyTaxPanel() {
  useSaasTick();
  const [msg, setMsg] = useState<Msg>(null);
  const [amountEgp, setAmountEgp] = useState("1000");
  const [taxAmount, setTaxAmount] = useState("1000");
  const [regionCode, setRegionCode] = useState("EG");
  const config = getCurrencyTaxConfig();
  const enabledCurrencies = config.currencies.filter((c) => c.enabled);
  const baseAmount = Math.max(0, Number(amountEgp) || 0);
  const taxBase = Math.max(0, Number(taxAmount) || 0);
  const taxPreview = calcRegionalTax(taxBase, regionCode, config);

  const save = (patch: Parameters<typeof saveCurrencyTaxConfig>[0]) => {
    const res = saveCurrencyTaxConfig(patch);
    setMsg({ ok: res.ok, text: res.message });
  };

  return (
    <FeatureCard
      id="currency"
      num={8}
      icon="💱"
      title="العملات المتعددة والضرائب الإقليمية"
      subtitle="تسعير ديناميكي بأسعار صرف قابلة للتعديل واحتساب الضريبة (VAT) حسب موقع العميل."
      badge={<Pill tone="emerald">{enabledCurrencies.length} عملة مفعّلة • {config.regions.filter((r) => r.enabled).length} منطقة ضريبية</Pill>}
    >
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="space-y-2 rounded-2xl border border-white/10 bg-black/25 p-4">
          <p className="text-xs font-black text-white">العملات (الأساس: {config.baseCurrency})</p>
          {config.currencies.map((c) => (
            <div key={c.code} className="flex flex-wrap items-center gap-2 rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2">
              <button
                type="button"
                onClick={() => save({ currencies: config.currencies.map((x) => (x.code === c.code ? { ...x, enabled: !x.enabled } : x)) })}
                className={`h-5 w-9 shrink-0 rounded-full px-0.5 text-start transition ${c.enabled ? "bg-emerald-500" : "bg-white/15"}`}
                aria-label={`تفعيل ${c.code}`}
              >
                <span className={`block h-4 w-4 rounded-full bg-white transition ${c.enabled ? "translate-x-0" : "-translate-x-4"}`} />
              </button>
              <span className="w-12 font-mono text-xs font-black text-white" dir="ltr">{c.code}</span>
              <span className="flex-1 text-[11px] text-zinc-400">{c.name} ({c.symbol})</span>
              <label className="flex items-center gap-1 text-[10px] text-zinc-500">
                1 {c.code} =
                <input
                  type="number"
                  step="0.0001"
                  min="0.0001"
                  disabled={c.code === "EGP"}
                  defaultValue={c.rateToEgp}
                  key={`${c.code}-${c.rateToEgp}`}
                  onBlur={(e) => {
                    const v = Number(e.target.value);
                    if (v > 0 && v !== c.rateToEgp) {
                      save({ currencies: config.currencies.map((x) => (x.code === c.code ? { ...x, rateToEgp: v } : x)) });
                    }
                  }}
                  className="w-20 rounded-lg border border-white/15 bg-[#0b0c10] px-2 py-1 text-center font-mono text-[11px] text-white"
                />
                ج.م
              </label>
            </div>
          ))}
          <div className="grid gap-2 pt-1 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => save({ pricesIncludeTax: !config.pricesIncludeTax })}
              className={`rounded-xl border px-3 py-2 text-[11px] font-bold ${config.pricesIncludeTax ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200" : "border-white/10 text-zinc-400"}`}
            >
              الأسعار شاملة الضريبة: {config.pricesIncludeTax ? "نعم" : "لا"}
            </button>
            <button
              type="button"
              onClick={() => save({ autoDetectByLocation: !config.autoDetectByLocation })}
              className={`rounded-xl border px-3 py-2 text-[11px] font-bold ${config.autoDetectByLocation ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200" : "border-white/10 text-zinc-400"}`}
            >
              تحديد تلقائي حسب الموقع: {config.autoDetectByLocation ? "مفعّل" : "معطّل"}
            </button>
          </div>
        </div>

        <div className="space-y-2 rounded-2xl border border-white/10 bg-black/25 p-4">
          <p className="text-xs font-black text-white">المناطق الضريبية</p>
          {config.regions.map((r) => (
            <div key={r.code} className="flex flex-wrap items-center gap-2 rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2">
              <button
                type="button"
                onClick={() => save({ regions: config.regions.map((x) => (x.code === r.code ? { ...x, enabled: !x.enabled } : x)) })}
                className={`h-5 w-9 shrink-0 rounded-full px-0.5 text-start transition ${r.enabled ? "bg-emerald-500" : "bg-white/15"}`}
                aria-label={`تفعيل ${r.name}`}
              >
                <span className={`block h-4 w-4 rounded-full bg-white transition ${r.enabled ? "translate-x-0" : "-translate-x-4"}`} />
              </button>
              <span className="w-9 font-mono text-xs font-black text-white" dir="ltr">{r.code}</span>
              <span className="flex-1 text-[11px] text-zinc-400">{r.name}</span>
              <label className="flex items-center gap-1 text-[10px] text-zinc-500">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  defaultValue={r.ratePct}
                  key={`${r.code}-${r.ratePct}`}
                  onBlur={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v) && v >= 0 && v !== r.ratePct) {
                      save({ regions: config.regions.map((x) => (x.code === r.code ? { ...x, ratePct: v } : x)) });
                    }
                  }}
                  className="w-16 rounded-lg border border-white/15 bg-[#0b0c10] px-2 py-1 text-center font-mono text-[11px] text-white"
                />
                %
              </label>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2 rounded-2xl border border-sky-400/20 bg-sky-500/[0.04] p-4">
          <p className="text-xs font-black text-sky-200">معاينة التحويل الفوري</p>
          <label className={LABEL}>
            المبلغ بالجنيه المصري
            <input type="number" min="0" value={amountEgp} onChange={(e) => setAmountEgp(e.target.value)} className={FIELD} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            {enabledCurrencies.map((c) => (
              <div key={c.code} className="flex items-center justify-between rounded-lg bg-black/30 px-2.5 py-1.5 text-[11px]">
                <span className="font-mono font-bold text-zinc-300" dir="ltr">{c.code}</span>
                <span className="font-black text-white">{fmtNum(convertCurrency(baseAmount, c.code, config) || 0, 2)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-2 rounded-2xl border border-amber-400/20 bg-amber-500/[0.04] p-4">
          <p className="text-xs font-black text-amber-200">حاسبة الضريبة الإقليمية</p>
          <div className="grid grid-cols-2 gap-2">
            <label className={LABEL}>
              المبلغ (ج.م)
              <input type="number" min="0" value={taxAmount} onChange={(e) => setTaxAmount(e.target.value)} className={FIELD} />
            </label>
            <label className={LABEL}>
              المنطقة
              <select value={regionCode} onChange={(e) => setRegionCode(e.target.value)} className={FIELD}>
                {config.regions.map((r) => (
                  <option key={r.code} value={r.code}>{r.name} — {r.ratePct}%</option>
                ))}
              </select>
            </label>
          </div>
          {taxPreview && (
            <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
              <div className="rounded-lg bg-black/30 px-2 py-1.5">
                <p className="text-zinc-500">صافي</p>
                <p className="font-black text-white">{fmtNum(taxPreview.net, 2)}</p>
              </div>
              <div className="rounded-lg bg-black/30 px-2 py-1.5">
                <p className="text-zinc-500">الضريبة ({taxPreview.region.ratePct}%)</p>
                <p className="font-black text-amber-200">{fmtNum(taxPreview.taxAmount, 2)}</p>
              </div>
              <div className="rounded-lg bg-black/30 px-2 py-1.5">
                <p className="text-zinc-500">الإجمالي</p>
                <p className="font-black text-emerald-200">{fmtNum(taxPreview.total, 2)}</p>
              </div>
            </div>
          )}
        </div>
      </div>
      <MsgLine msg={msg} />
    </FeatureCard>
  );
}

/* ============================ 9) AI Merchandising ============================ */

const SOURCE_LABEL: Record<string, { label: string; tone: "emerald" | "sky" | "violet" }> = {
  complementary: { label: "تكاملي", tone: "emerald" },
  similar: { label: "مشابه", tone: "sky" },
  bestseller: { label: "الأكثر طلبًا", tone: "violet" },
};

export function MerchPanel() {
  useSaasTick();
  const settings = getMerchSettings();
  const products = getProducts();
  const [selectedId, setSelectedId] = useState<number>(() => products[0]?.id ?? 0);
  const productId = products.some((p) => p.id === selectedId) ? selectedId : products[0]?.id ?? 0;
  const recs = productId ? getRecommendationsForProduct(productId) : [];
  const best = getBestSellers(5);

  return (
    <FeatureCard
      id="merch"
      num={9}
      icon="🤖"
      title="محرك التوصيات الذكي — AI Merchandising"
      subtitle="اقتراح منتجات تكاملية أو مشابهة وترتيب الأكثر طلبًا بناءً على تحليل الطلبات الفعلية."
      badge={<Pill tone={settings.enabled ? "emerald" : "zinc"}>{settings.enabled ? "المحرك مفعّل" : "المحرك معطّل"}</Pill>}
    >
      <div className="grid gap-3 rounded-2xl border border-white/10 bg-black/25 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className={LABEL}>
          الاستراتيجية
          <select
            value={settings.strategy}
            onChange={(e) => saveMerchSettings({ strategy: e.target.value as MerchStrategy })}
            className={FIELD}
          >
            <option value="hybrid">هجين (تكاملي + مشابه + الأكثر طلبًا)</option>
            <option value="complementary">تكاملي فقط (يُشترى معه)</option>
            <option value="similar">مشابه فقط (نفس القسم)</option>
            <option value="bestsellers">الأكثر طلبًا فقط</option>
          </select>
        </label>
        <label className={LABEL}>
          أقصى عدد توصيات
          <input
            type="number"
            min={1}
            max={8}
            value={settings.maxItems}
            onChange={(e) => saveMerchSettings({ maxItems: Number(e.target.value) || 4 })}
            className={FIELD}
          />
        </label>
        <label className={LABEL}>
          الحد الأدنى للثقة (%)
          <input
            type="number"
            min={0}
            max={100}
            value={settings.minConfidence}
            onChange={(e) => saveMerchSettings({ minConfidence: Number(e.target.value) || 0 })}
            className={FIELD}
          />
        </label>
        <div className="flex flex-col justify-end gap-2">
          <button
            type="button"
            onClick={() => saveMerchSettings({ enabled: !settings.enabled })}
            className={`rounded-xl border px-3 py-2 text-[11px] font-bold ${settings.enabled ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200" : "border-white/10 text-zinc-400"}`}
          >
            {settings.enabled ? "تشغيل المحرك: مفعّل" : "تشغيل المحرك: معطّل"}
          </button>
          <button
            type="button"
            onClick={() => saveMerchSettings({ showReasons: !settings.showReasons })}
            className={`rounded-xl border px-3 py-2 text-[11px] font-bold ${settings.showReasons ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200" : "border-white/10 text-zinc-400"}`}
          >
            إظهار سبب التوصية: {settings.showReasons ? "نعم" : "لا"}
          </button>
        </div>
      </div>

      {products.length === 0 ? (
        <EmptyState icon="📦" text="أضف منتجات للمتجر أولًا لتشغيل محرك التوصيات." />
      ) : (
        <div className="grid gap-3 lg:grid-cols-[1.3fr_1fr]">
          <div className="space-y-3 rounded-2xl border border-white/10 bg-black/25 p-4">
            <label className={LABEL}>
              اختر منتجًا لعرض التوصيات المقترحة بجانبه
              <select value={productId} onChange={(e) => setSelectedId(Number(e.target.value))} className={FIELD}>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} — {fmtNum(getEffectiveProductPrice(p))} ج.م ({p.category})</option>
                ))}
              </select>
            </label>
            {recs.length === 0 ? (
              <EmptyState icon="🤖" text="لا توجد توصيات مطابقة للحد الأدنى للثقة — أضف طلبات تحتوي منتجات مشتركة أو خفّض الحد الأدنى." />
            ) : (
              <div className="space-y-2">
                {recs.map((r) => {
                  const src = SOURCE_LABEL[r.source];
                  return (
                    <div key={r.productId} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-black text-white">{r.productName}</span>
                        <span className="flex items-center gap-1.5">
                          <Pill tone={src.tone}>{src.label}</Pill>
                          <span className="text-[11px] font-black text-emerald-300">{fmtNum(r.price)} ج.م</span>
                        </span>
                      </div>
                      {settings.showReasons && <p className="mt-1 text-[11px] text-zinc-400">{r.reason}</p>}
                      <div className="mt-2 flex items-center gap-2">
                        <div className="flex-1"><Meter percent={r.confidence} tone="emerald" /></div>
                        <span className="text-[10px] font-bold text-zinc-400">{r.confidence}% ثقة</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <div className="space-y-2 rounded-2xl border border-white/10 bg-black/25 p-4">
            <p className="text-xs font-black text-white">الأكثر مبيعًا (Best Sellers)</p>
            {best.length === 0 ? (
              <EmptyState icon="🏆" text="لا توجد مبيعات بعد — التوصيات ستعتمد على التشابه بين المنتجات فقط." />
            ) : (
              best.map((b, i) => (
                <div key={b.productId} className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-3 py-2 text-[11px]">
                  <span className="flex items-center gap-2 truncate">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500/15 font-black text-amber-300">{i + 1}</span>
                    <span className="truncate font-bold text-zinc-200">{b.name}</span>
                  </span>
                  <span className="shrink-0 font-mono text-zinc-400">{fmtNum(b.qty)} قطعة • {fmtNum(b.revenue)} ج.م</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </FeatureCard>
  );
}
