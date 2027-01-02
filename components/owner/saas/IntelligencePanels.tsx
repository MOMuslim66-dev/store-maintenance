"use client";

// واجهات المجموعة (5): الذكاء الاصطناعي والبنية المحلية — 3 ميزات.

import React, { useMemo, useState } from "react";
import {
  EINVOICE_AUTHORITIES,
  clearMediaAssets,
  createEInvoice,
  deleteEInvoice,
  getCdnConfig,
  getCdnStats,
  getEInvoiceConfig,
  getEInvoiceRecords,
  getEInvoiceStats,
  getMediaAssets,
  getSearchSuggestions,
  isValidTaxRegistration,
  optimizeStoreMedia,
  saveCdnConfig,
  saveEInvoiceConfig,
  semanticSearch,
  submitEInvoice,
  type CdnProvider,
  type EInvoiceAuthority,
  type EInvoiceConfig,
  type EInvoiceItem,
} from "@/lib/owner/saasPlatform";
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
  fmtDate,
  fmtNum,
  useSaasTick,
  type Msg,
  type Tone,
} from "./SaasUi";

/* ============================ 19) Semantic Search ============================ */

export function SemanticSearchPanel() {
  useSaasTick();
  const [query, setQuery] = useState("");
  const hits = useMemo(() => semanticSearch(query, 8), [query]);
  const suggestions = useMemo(() => getSearchSuggestions(query, 6), [query]);
  const showResults = query.trim().length >= 2;

  return (
    <FeatureCard
      id="semantic"
      num={19}
      icon="🧠"
      title="البحث الدلالي الذكي — Semantic Search"
      subtitle="يفهم نية العميل رغم الأخطاء الإملائية واختلاف الصياغة (شاحن / charger / محول) ويوسّع البحث بالمرادفات عربية وإنجليزية."
      badge={<Pill tone="violet">تطبيع عربي + مرادفات + ترتيب بالثقة</Pill>}
    >
      <div className="space-y-3 rounded-2xl border border-violet-400/20 bg-violet-500/[0.04] p-4">
        <label className={LABEL}>
          جرّب البحث في منتجات المتجر
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={`${FIELD} text-base`}
            placeholder="مثال: سماعه بلوتوث / charger / كفر موبايل"
          />
        </label>
        {suggestions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold text-zinc-500">اقتراحات:</span>
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setQuery(s)}
                className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-bold text-violet-200 transition hover:border-violet-400/40"
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      {!showResults ? (
        <EmptyState icon="🔍" text="اكتب حرفين على الأقل لبدء البحث الذكي في منتجات المتجر." />
      ) : hits.length === 0 ? (
        <EmptyState icon="🤔" text={`لا توجد نتائج مطابقة لـ «${query}» — جرّب كلمة أخرى أو وسّع المرادفات.`} />
      ) : (
        <div className="space-y-2">
          {hits.map((h, i) => (
            <div key={h.product.id} className="rounded-2xl border border-white/10 bg-black/25 p-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-xs font-black text-violet-300">
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-white">{h.product.name}</p>
                    <p className="text-[10px] text-zinc-500">{h.product.category} • درجة المطابقة {fmtNum(h.score, 1)}</p>
                  </div>
                </div>
                <span className="text-sm font-black text-emerald-300">{fmtNum(h.price)} ج.م</span>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {h.reasons.map((r) => (
                  <span key={r} className="rounded-md bg-violet-500/10 px-2 py-0.5 text-[10px] font-bold text-violet-200">
                    {r}
                  </span>
                ))}
                <span className="ms-auto flex items-center gap-2">
                  <span className="w-24"><Meter percent={h.confidence} tone="violet" /></span>
                  <span className="text-[10px] font-black text-zinc-400">{h.confidence}% ثقة</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </FeatureCard>
  );
}

/* ============================ 20) Media Optimization CDN ============================ */

const CDN_PROVIDERS: { key: CdnProvider; label: string }[] = [
  { key: "cloudflare", label: "Cloudflare Images" },
  { key: "cloudinary", label: "Cloudinary" },
  { key: "imgix", label: "imgix" },
  { key: "custom", label: "دومين مخصص" },
];

export function MediaCdnPanel() {
  useSaasTick();
  const cfg = getCdnConfig();
  const [draft, setDraft] = useState(cfg);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);
  const assets = getMediaAssets();
  const stats = getCdnStats();

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = saveCdnConfig(draft);
    setMsg({ ok: res.ok, text: res.message });
    if (res.ok && res.config) setDraft(res.config);
  };

  const handleOptimize = () => {
    setBusy(true);
    const res = optimizeStoreMedia();
    setBusy(false);
    setMsg({ ok: res.ok, text: res.message });
  };

  return (
    <FeatureCard
      id="cdn"
      num={20}
      icon="🖼️"
      title="تحسين الصور وتوصيلها عبر CDN — Media Optimization"
      subtitle="تحويل صور المنتجات تلقائيًا إلى WebP/AVIF بجودة وأبعاد محسّنة وتقديمها من شبكة CDN عالمية لتسريع المتجر."
      badge={
        <Pill tone={cfg.enabled ? "emerald" : "zinc"}>
          {stats.count > 0 ? `${stats.count} صورة محسّنة • توفير ${stats.savedPct}%` : cfg.enabled ? "الـ CDN جاهز" : "معطّل"}
        </Pill>
      }
    >
      {stats.count > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="صور محسّنة" value={fmtNum(stats.count)} hint={`${stats.webpCount} بصيغة WebP`} tone="emerald" />
          <Stat label="الحجم الأصلي" value={`${fmtNum(stats.totalOriginalKb)} KB`} tone="zinc" />
          <Stat label="بعد التحسين" value={`${fmtNum(stats.totalOptimizedKb)} KB`} tone="sky" />
          <Stat label="إجمالي التوفير" value={`${fmtNum(stats.savedKb)} KB`} hint={`بنسبة ${stats.savedPct}%`} tone="amber" />
        </div>
      )}

      <form onSubmit={handleSave} className="grid gap-3 rounded-2xl border border-white/10 bg-black/25 p-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className={LABEL}>
          مزوّد الـ CDN
          <select value={draft.provider} onChange={(e) => setDraft({ ...draft, provider: e.target.value as CdnProvider })} className={FIELD}>
            {CDN_PROVIDERS.map((p) => (
              <option key={p.key} value={p.key}>{p.label}</option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          دومين الـ CDN
          <input dir="ltr" value={draft.cdnDomain} onChange={(e) => setDraft({ ...draft, cdnDomain: e.target.value })} className={FIELD} placeholder="cdn.bebomasr.store" />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className={LABEL}>
            الجودة (%)
            <input type="number" min={30} max={100} value={draft.quality} onChange={(e) => setDraft({ ...draft, quality: Number(e.target.value) || 78 })} className={FIELD} />
          </label>
          <label className={LABEL}>
            أقصى عرض (px)
            <input type="number" min={320} max={4096} step={40} value={draft.maxWidthPx} onChange={(e) => setDraft({ ...draft, maxWidthPx: Number(e.target.value) || 1600 })} className={FIELD} />
          </label>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:col-span-2 lg:col-span-2">
          {(
            [
              ["enabled", "تفعيل الـ CDN"],
              ["autoWebp", "تحويل تلقائي WebP"],
              ["lazyLoad", "تحميل مؤجل Lazy"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setDraft({ ...draft, [key]: !draft[key] })}
              className={`rounded-xl border px-2 py-2 text-[11px] font-bold leading-tight ${
                draft[key] ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200" : "border-white/10 bg-white/[0.02] text-zinc-400"
              }`}
            >
              {label}: {draft[key] ? "مفعّل" : "معطّل"}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className={BTN}>حفظ الإعدادات</button>
          <button type="button" className={BTN_GHOST} disabled={busy} onClick={handleOptimize}>
            {busy ? "جارٍ التحسين…" : "⚡ تحسين صور المتجر الآن"}
          </button>
        </div>
      </form>

      {assets.length === 0 ? (
        <EmptyState icon="🖼️" text="لم يتم تحسين أي صور بعد — اضغط «تحسين صور المتجر الآن»." />
      ) : (
        <div className="space-y-2">
          {assets.slice(0, 10).map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/25 p-3.5">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-black text-white">{a.name}</span>
                  <Pill tone="emerald">{a.format.toUpperCase()}</Pill>
                  <Pill tone="sky">−{a.savingsPct}%</Pill>
                </div>
                <p className="truncate font-mono text-[10px] text-zinc-500" dir="ltr">{a.optimizedUrl}</p>
              </div>
              <div className="shrink-0 text-end text-[11px]">
                <p className="font-mono font-black text-emerald-300">
                  {fmtNum(a.optimizedKb)} KB <span className="font-normal text-zinc-500 line-through">{fmtNum(a.originalKb)} KB</span>
                </p>
                <p className="text-[10px] text-zinc-500">{fmtDate(a.updatedAtMs)}</p>
              </div>
            </div>
          ))}
          <div className="flex justify-end">
            <button
              type="button"
              className={SMALL_BTN}
              onClick={() => { clearMediaAssets(); setMsg({ ok: true, text: "تم مسح نتائج التحسين المحلية." }); }}
            >
              مسح النتائج
            </button>
          </div>
        </div>
      )}
      <MsgLine msg={msg} />
    </FeatureCard>
  );
}

/* ============================ 21) E-Invoicing Ready ============================ */

const EINV_STATUS: Record<string, { label: string; tone: Tone }> = {
  validated: { label: "تم التحقق — جاهزة للإرسال", tone: "amber" },
  accepted: { label: "معتمدة من المنظومة", tone: "emerald" },
  rejected: { label: "مرفوضة", tone: "rose" },
};

const EMPTY_ITEM: EInvoiceItem = { name: "", qty: 1, unitPrice: 0 };

export function EInvoicingPanel() {
  useSaasTick();
  const cfg = getEInvoiceConfig();
  const [draft, setDraft] = useState<EInvoiceConfig>(cfg);
  const [secret, setSecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [configMsg, setConfigMsg] = useState<Msg>(null);
  const [invoiceMsg, setInvoiceMsg] = useState<Msg>(null);
  const [invoiceNumber, setInvoiceNumber] = useState(`INV-${new Date().getFullYear()}-0001`);
  const [buyerName, setBuyerName] = useState("");
  const [buyerTaxId, setBuyerTaxId] = useState("");
  const [currency, setCurrency] = useState("EGP");
  const [items, setItems] = useState<EInvoiceItem[]>([{ ...EMPTY_ITEM }]);
  const records = getEInvoiceRecords();
  const stats = getEInvoiceStats();
  const authority = EINVOICE_AUTHORITIES.find((a) => a.key === draft.authority) || EINVOICE_AUTHORITIES[0];
  const trnValid = isValidTaxRegistration(draft.authority, draft.taxRegistrationNumber);

  const previewSubtotal = items.reduce((s, it) => s + Math.max(0, Number(it.qty) || 0) * Math.max(0, Number(it.unitPrice) || 0), 0);
  const previewTax = (previewSubtotal * cfg.defaultTaxPct) / 100;

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const res = saveEInvoiceConfig({ ...draft, clientSecret: secret || undefined });
    setConfigMsg({ ok: res.ok, text: res.message });
    if (res.ok) {
      setSecret("");
      if (res.config) setDraft(res.config);
    }
  };

  const updateItem = (idx: number, patch: Partial<EInvoiceItem>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const handleCreateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createEInvoice({ invoiceNumber, buyerName, buyerTaxId, currency, items });
    setInvoiceMsg({ ok: res.ok, text: res.message });
    if (res.ok) {
      const nextSeq = getEInvoiceRecords().length + 1;
      setInvoiceNumber(`INV-${new Date().getFullYear()}-${String(nextSeq).padStart(4, "0")}`);
      setBuyerName("");
      setBuyerTaxId("");
      setItems([{ ...EMPTY_ITEM }]);
    }
  };

  return (
    <FeatureCard
      id="einvoice"
      num={21}
      icon="🧾"
      title="الجاهزية القانونية والفاتورة الإلكترونية — E-Invoicing Ready"
      subtitle="ربط مع منظومات ETA المصرية و ZATCA السعودية و FTA الإماراتية مع تحقق من الرقم الضريبي وإصدار UUID ورمز QR لكل فاتورة."
      badge={
        <Pill tone={cfg.enabled ? (trnValid ? "emerald" : "amber") : "zinc"}>
          {cfg.enabled ? `${authority.country} • ${cfg.environment === "production" ? "بيئة الإنتاج" : "Sandbox"}` : "الربط غير مفعّل"}
        </Pill>
      }
    >
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="فواتير مُنشأة" value={fmtNum(stats.total)} tone="sky" />
        <Stat label="معتمدة" value={fmtNum(stats.accepted)} hint={`${stats.pending} بانتظار الإرسال`} tone="emerald" />
        <Stat label="إجمالي المبيعات المعتمدة" value={`${fmtNum(stats.totalSales, 2)} ج.م`} tone="violet" />
        <Stat label="إجمالي الضريبة المحصلة" value={`${fmtNum(stats.totalTax, 2)} ج.م`} tone="amber" />
      </div>

      <div className="grid gap-3 lg:grid-cols-[1fr_1.15fr]">
        <form onSubmit={handleSaveConfig} className="space-y-3 rounded-2xl border border-white/10 bg-black/25 p-4">
          <p className="text-xs font-black text-white">إعدادات الربط مع المنظومة الضريبية</p>
          <div className="grid grid-cols-2 gap-2">
            <label className={LABEL}>
              الجهة الضريبية
              <select value={draft.authority} onChange={(e) => setDraft({ ...draft, authority: e.target.value as EInvoiceAuthority })} className={FIELD}>
                {EINVOICE_AUTHORITIES.map((a) => (
                  <option key={a.key} value={a.key}>{a.label}</option>
                ))}
              </select>
            </label>
            <label className={LABEL}>
              البيئة
              <select value={draft.environment} onChange={(e) => setDraft({ ...draft, environment: e.target.value as EInvoiceConfig["environment"] })} className={FIELD}>
                <option value="sandbox">Sandbox — اختبار</option>
                <option value="production">Production — إنتاج</option>
              </select>
            </label>
          </div>
          <label className={LABEL}>
            {authority.trnLabel}
            <input
              dir="ltr"
              value={draft.taxRegistrationNumber}
              onChange={(e) => setDraft({ ...draft, taxRegistrationNumber: e.target.value })}
              className={FIELD}
              placeholder={draft.authority === "ETA_EG" ? "123456789" : "300000000000003"}
            />
            <span className={`mt-1 block text-[10px] font-bold ${trnValid ? "text-emerald-400" : "text-amber-400/90"}`}>
              {trnValid ? "✓ صيغة الرقم الضريبي صحيحة" : authority.hint}
            </span>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className={LABEL}>
              Client ID
              <input dir="ltr" value={draft.clientId} onChange={(e) => setDraft({ ...draft, clientId: e.target.value })} className={FIELD} placeholder="e-invoice client id" />
            </label>
            <label className={LABEL}>
              Client Secret
              <span className="relative mt-1 block">
                <input
                  dir="ltr"
                  type={showSecret ? "text" : "password"}
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  className={`${FIELD} mt-0 pe-10`}
                  placeholder={cfg.clientSecretPreview ? `محفوظ: ${cfg.clientSecretPreview}` : "أدخل الـ Client Secret"}
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((v) => !v)}
                  aria-label={showSecret ? "إخفاء كلمة السر" : "إظهار كلمة السر"}
                  className="absolute end-2 top-1/2 -translate-y-1/2 rounded-md px-1.5 py-1 text-sm text-zinc-400 hover:text-white"
                >
                  {showSecret ? "🙈" : "👁️"}
                </button>
              </span>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className={LABEL}>
              نسبة الضريبة الافتراضية (%)
              <input type="number" min={0} max={100} value={draft.defaultTaxPct} onChange={(e) => setDraft({ ...draft, defaultTaxPct: Number(e.target.value) || 0 })} className={FIELD} />
            </label>
            <div className="flex flex-col justify-end gap-1.5 text-[11px]">
              {(
                [
                  ["enabled", "تفعيل الربط"],
                  ["autoSubmit", "إرسال تلقائي"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setDraft({ ...draft, [key]: !draft[key] })}
                  className={`rounded-xl border px-3 py-1.5 font-bold ${
                    draft[key] ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200" : "border-white/10 bg-white/[0.02] text-zinc-400"
                  }`}
                >
                  {label}: {draft[key] ? "مفعّل" : "معطّل"}
                </button>
              ))}
            </div>
          </div>
          <button type="submit" className={BTN}>حفظ إعدادات الفاتورة الإلكترونية</button>
          <MsgLine msg={configMsg} />
        </form>

        <form onSubmit={handleCreateInvoice} className="space-y-3 rounded-2xl border border-white/10 bg-black/25 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-black text-white">إصدار فاتورة إلكترونية جديدة</p>
            <Pill tone={cfg.enabled ? "emerald" : "amber"}>{cfg.enabled ? `جاهز — ${authority.country}` : "أكمل الربط أولًا"}</Pill>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className={LABEL}>
              رقم الفاتورة
              <input dir="ltr" value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} className={FIELD} />
            </label>
            <label className={LABEL}>
              العملة
              <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={FIELD}>
                <option value="EGP">EGP — جنيه مصري</option>
                <option value="SAR">SAR — ريال سعودي</option>
                <option value="AED">AED — درهم إماراتي</option>
                <option value="USD">USD — دولار</option>
              </select>
            </label>
            <label className={LABEL}>
              اسم المشتري
              <input value={buyerName} onChange={(e) => setBuyerName(e.target.value)} className={FIELD} placeholder="شركة / عميل" />
            </label>
            <label className={LABEL}>
              الرقم الضريبي للمشتري (اختياري)
              <input dir="ltr" value={buyerTaxId} onChange={(e) => setBuyerTaxId(e.target.value)} className={FIELD} placeholder="—" />
            </label>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold text-zinc-400">بنود الفاتورة</p>
              <button
                type="button"
                className={SMALL_BTN}
                onClick={() => setItems((prev) => [...prev, { ...EMPTY_ITEM }])}
              >
                ＋ إضافة بند
              </button>
            </div>
            {items.map((it, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_64px_84px_28px] gap-1.5">
                <input value={it.name} onChange={(e) => updateItem(idx, { name: e.target.value })} className={`${FIELD} mt-0`} placeholder="اسم الصنف / الخدمة" />
                <input type="number" min={0.01} step="0.01" value={it.qty} onChange={(e) => updateItem(idx, { qty: Number(e.target.value) || 0 })} className={`${FIELD} mt-0 text-center`} aria-label="الكمية" />
                <input type="number" min={0} step="0.01" value={it.unitPrice} onChange={(e) => updateItem(idx, { unitPrice: Number(e.target.value) || 0 })} className={`${FIELD} mt-0 text-center`} aria-label="سعر الوحدة" />
                <button
                  type="button"
                  disabled={items.length === 1}
                  onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                  className="rounded-lg border border-rose-400/25 text-xs text-rose-300 hover:bg-rose-500/10 disabled:opacity-30"
                  aria-label="حذف البند"
                >
                  ×
                </button>
              </div>
            ))}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-3 py-2 text-[11px]">
              <span className="text-zinc-400">الإجمالي قبل الضريبة: <b className="text-zinc-200">{fmtNum(previewSubtotal, 2)}</b></span>
              <span className="text-zinc-400">الضريبة ({cfg.defaultTaxPct}%): <b className="text-amber-300">{fmtNum(previewTax, 2)}</b></span>
              <span className="font-black text-emerald-300">الإجمالي: {fmtNum(previewSubtotal + previewTax, 2)} {currency}</span>
            </div>
          </div>
          <button type="submit" className={`${BTN} w-full`}>
            {cfg.autoSubmit ? "إصدار وإرسال تلقائي للمنظومة" : "إصدار والتحقق (بدون إرسال)"}
          </button>
          <MsgLine msg={invoiceMsg} />
        </form>
      </div>

      {records.length === 0 ? (
        <EmptyState icon="🧾" text="لا توجد فواتير إلكترونية بعد — فعّل الربط وأصدر أول فاتورة." />
      ) : (
        <div className="space-y-2">
          {records.slice(0, 8).map((r) => {
            const st = EINV_STATUS[r.status] || EINV_STATUS.validated;
            return (
              <div key={r.id} className="rounded-2xl border border-white/10 bg-black/25 p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="font-mono text-xs font-black text-white" dir="ltr">{r.invoiceNumber}</code>
                      <Pill tone={st.tone}>{st.label}</Pill>
                      <Pill tone={r.environment === "production" ? "emerald" : "sky"}>{r.environment === "production" ? "Production" : "Sandbox"}</Pill>
                      <span className="text-[11px] font-black text-emerald-300">{fmtNum(r.total, 2)} {r.currency}</span>
                    </div>
                    <p className="text-[11px] text-zinc-300">
                      {r.buyerName} {r.buyerTaxId ? `• الرقم الضريبي ${r.buyerTaxId}` : ""} • {r.authority} • {r.items.length} بند
                    </p>
                    <p className="text-[10px] text-zinc-500">
                      ضريبة {fmtNum(r.taxAmount, 2)} • أُنشئت {fmtDate(r.createdAtMs)}
                      {r.uuid ? ` • UUID ${r.uuid}` : ""}
                    </p>
                    <p className="truncate font-mono text-[10px] text-zinc-600" dir="ltr">QR: {r.qrPayload}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {r.status !== "accepted" && (
                      <button
                        type="button"
                        className={SMALL_BTN}
                        onClick={() => {
                          const res = submitEInvoice(r.id);
                          setInvoiceMsg({ ok: res.ok, text: res.message });
                        }}
                      >
                        إرسال للمنظومة
                      </button>
                    )}
                    {r.status !== "accepted" && (
                      <button
                        type="button"
                        className="rounded-lg border border-rose-400/25 px-2.5 py-1 text-[11px] font-bold text-rose-300 hover:bg-rose-500/10"
                        onClick={() => deleteEInvoice(r.id)}
                      >
                        حذف
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </FeatureCard>
  );
}
