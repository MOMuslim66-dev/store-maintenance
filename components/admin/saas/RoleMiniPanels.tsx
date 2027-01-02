"use client";

// أدوات الأدوار التشغيلية في /admin — تظهر فقط للوحدات المفعّلة والمسموحة لكل دور.
// كل هذه المكوّنات تتعامل مع نطاق بيانات المتجر (bebo_saas_* / bebo_masr_*) ولا تكتب أي مفتاح bebo_owner_*.

import React, { useState } from "react";
import { getActiveBlueprint, getBlueprints, getTierEnforcement } from "@/lib/owner/saasControl";
import { convertCurrency, calcRegionalTax, getCurrencyTaxConfig } from "@/lib/owner/saasCommerce";
import {
  awardPoints,
  computeOverageQuote,
  getAbandonedCarts,
  getCartRecoveryStats,
  getGranularMatrix,
  getLoyaltyConfig,
  getLoyaltyMembers,
  GRANULAR_CAPABILITIES,
  GRANULAR_ROLES,
  redeemPoints,
  scanStorefrontCart,
  sendCartReminder,
  tierForLifetimePoints,
  type GranularRole,
} from "@/lib/owner/saasGrowth";
import { getCustomers } from "@/lib/customerAuth";
import { applyBlueprintTheme, readStorefrontTheme } from "@/lib/saasTheme";
import {
  BTN,
  EmptyState,
  FeatureCard,
  FIELD,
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
} from "@/components/owner/saas/SaasUi";

/* ============================ المصمم: تطبيق مظهر القالب فقط ============================ */

export function BlueprintThemePicker() {
  useSaasTick();
  const [msg, setMsg] = useState<Msg>(null);
  const blueprints = getBlueprints();
  const active = getActiveBlueprint();
  const theme = readStorefrontTheme();

  return (
    <FeatureCard
      id="blueprints-theme"
      num={1}
      icon="🧩"
      title="قوالب المتجر — تطبيق المظهر"
      subtitle="اختر قالبًا جاهزًا لتطبيق هويته البصرية (اللون الأساسي) على واجهة المتجر. إنشاء القوالب وتعديلها وإطلاق المتاجر صلاحية سيادية لصاحب المنصة."
      badge={<Pill tone="sky">تطبيق مظهر فقط</Pill>}
    >
      <p className="rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-[11px] leading-relaxed text-zinc-400">
        مظهر الواجهة الحالي: اللون الأساسي{" "}
        <span className="font-mono font-black text-zinc-200" dir="ltr">
          {theme.primaryColor || "—"}
        </span>{" "}
        • عنوان الواجهة: <span className="font-bold text-zinc-200">{theme.headerTitle || "الافتراضي"}</span>
        {active ? ` • القالب السيادي المفعّل: ${active.blueprint.icon} ${active.blueprint.name}` : ""}
      </p>
      <MsgLine msg={msg} />
      {blueprints.length === 0 ? (
        <EmptyState icon="🧩" text="لا توجد قوالب متاحة حاليًا." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {blueprints.map((bp) => {
            const isCurrentColor = theme.primaryColor?.toLowerCase() === bp.accentColor.toLowerCase();
            return (
              <div
                key={bp.id}
                className={`flex flex-col gap-2.5 rounded-2xl border p-4 ${
                  isCurrentColor ? "border-emerald-400/35 bg-emerald-500/[0.06]" : "border-white/10 bg-black/25"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-lg text-zinc-950"
                      style={{ backgroundColor: bp.accentColor }}
                    >
                      {bp.icon}
                    </span>
                    <div>
                      <p className="text-xs font-black text-white">{bp.name}</p>
                      <p className="text-[10px] text-zinc-500">{bp.workspaceName}</p>
                    </div>
                  </div>
                  {bp.builtIn ? <Pill tone="zinc">قالب جاهز</Pill> : <Pill tone="violet">قالب مخصص</Pill>}
                </div>
                <p className="text-[11px] leading-relaxed text-zinc-400">{bp.description}</p>
                <div className="flex flex-wrap gap-1">
                  {bp.categories.slice(0, 4).map((cat) => (
                    <span key={cat} className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] font-bold text-zinc-400">
                      {cat}
                    </span>
                  ))}
                </div>
                <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                  <span className="font-mono text-[10px] text-zinc-500" dir="ltr">
                    {bp.accentColor}
                  </span>
                  <button
                    type="button"
                    className={BTN}
                    disabled={isCurrentColor}
                    onClick={() => {
                      const res = applyBlueprintTheme(bp);
                      setMsg({ ok: res.ok, text: res.message });
                    }}
                  >
                    {isCurrentColor ? "المظهر مطبّق ✓" : "تطبيق المظهر"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </FeatureCard>
  );
}

/* ============================ أمين المخزن: استهلاك الباقة (عرض فقط) ============================ */

export function TenantUsageCard({ showOverage = false }: { showOverage?: boolean }) {
  useSaasTick();
  const enforcement = getTierEnforcement();
  const quote = showOverage ? computeOverageQuote() : null;
  const tierTone: Tone = enforcement.exceededCount > 0 ? "rose" : enforcement.warningCount > 0 ? "amber" : "emerald";

  return (
    <FeatureCard
      id="tenant-usage"
      num={4}
      icon="📊"
      title="استهلاك الباقة (عرض فقط)"
      subtitle="مؤشر سريع لاستهلاك المتجر من حدود الباقة الحالية. تعديل الحدود والترقية التلقائية من صلاحيات صاحب المنصة."
      badge={<Pill tone={tierTone}>{enforcement.tier.name}</Pill>}
    >
      <div className="space-y-2.5">
        {enforcement.rows.map((r) => (
          <div key={r.key} className="rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-bold text-zinc-200">{r.label}</span>
              <span className="font-mono text-zinc-400">
                {fmtNum(r.used, r.key === "storageMb" ? 2 : 0)} / {fmtNum(r.limit)} {r.unit}
              </span>
              <Pill tone={r.status === "exceeded" ? "rose" : r.status === "warning" ? "amber" : "emerald"}>
                {r.status === "exceeded" ? "متجاوز للحد" : r.status === "warning" ? "قريب من الحد" : "طبيعي"}
              </Pill>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div className="flex-1">
                <Meter percent={r.percent} tone={r.status === "exceeded" ? "rose" : r.status === "warning" ? "amber" : "emerald"} />
              </div>
              <span className="w-12 text-left font-mono text-[10px] text-zinc-500">{fmtNum(r.percent, 1)}%</span>
            </div>
          </div>
        ))}
      </div>

      {quote && (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="سعر الباقة" value={`${fmtNum(quote.basePrice)} ج.م`} tone="emerald" hint={`باقة ${quote.tierName}`} />
          <Stat label="قيمة التجاوز" value={`${fmtNum(quote.overageTotal, 2)} ج.م`} tone={quote.overageTotal > 0 ? "amber" : "zinc"} hint={`${quote.lines.length} مورد متجاوز`} />
          <Stat label="إجمالي الفاتورة القادمة" value={`${fmtNum(quote.grandTotal, 2)} ج.م`} tone="sky" hint={`تاريخ الاستحقاق ${fmtDate(quote.nextInvoiceDateMs)}`} />
          <Stat
            label="الترقية المقترحة"
            value={quote.suggestedPlanName ? `${quote.suggestedPlanName}` : "لا يوجد"}
            tone={quote.suggestedPlanName ? "violet" : "zinc"}
            hint={quote.suggestedPlanName ? `${fmtNum(quote.suggestedPlanPrice || 0)} ج.م / شهر` : "الاستهلاك داخل حدود الباقة"}
          />
        </div>
      )}

      <p className="rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-[10px] leading-relaxed text-zinc-500">
        هذه الشاشة للعرض فقط — أي تغيير في الباقة أو الحدود أو الترقية يتم من صاحب المنصة في لوحة <code className="font-mono" dir="ltr">/owner</code>.
      </p>
    </FeatureCard>
  );
}

/* ============================ السيلز: حاسبة العملة والضريبة (عرض فقط) ============================ */

export function SalesTaxCalculator() {
  useSaasTick();
  const cfg = getCurrencyTaxConfig();
  const currencies = cfg.currencies.filter((c) => c.enabled);
  const regions = cfg.regions.filter((r) => r.enabled);
  const [amountStr, setAmountStr] = useState("1000");
  const [currency, setCurrency] = useState(currencies[0]?.code || "EGP");
  const [region, setRegion] = useState(regions[0]?.code || "EG");

  const safeCurrency = currencies.some((c) => c.code === currency) ? currency : currencies[0]?.code || "EGP";
  const safeRegion = regions.some((r) => r.code === region) ? region : regions[0]?.code || "EG";
  const amount = Math.max(0, Number(amountStr) || 0);
  const converted = convertCurrency(amount, safeCurrency, cfg);
  const tax = calcRegionalTax(amount, safeRegion, cfg);
  const convertedTotal = tax ? convertCurrency(tax.total, safeCurrency, cfg) : null;
  const ccy = currencies.find((c) => c.code === safeCurrency);

  return (
    <FeatureCard
      id="sales-tax"
      num={8}
      icon="💱"
      title="العملة والضريبة المحسوبة"
      subtitle="أداة عرض سريعة أثناء البيع: حوّل مبلغ الفاتورة للعملة المختارة واعرض الضريبة الإقليمية المطبقة تلقائيًا."
      badge={<Pill tone="amber">عرض فقط</Pill>}
    >
      {currencies.length === 0 || regions.length === 0 ? (
        <EmptyState icon="💱" text="لم يتم تفعيل عملات أو مناطق ضريبية بعد." />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={LABEL}>
              مبلغ الفاتورة (ج.م)
              <input
                type="number"
                min="0"
                step="0.01"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                className={FIELD}
              />
            </label>
            <label className={LABEL}>
              العملة المعروضة
              <select value={safeCurrency} onChange={(e) => setCurrency(e.target.value)} className={FIELD}>
                {currencies.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={LABEL}>
              منطقة الضريبة
              <select value={safeRegion} onChange={(e) => setRegion(e.target.value)} className={FIELD}>
                {regions.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name} ({fmtNum(r.ratePct, 1)}%)
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label={`المبلغ بالعملة (${safeCurrency})`}
              value={converted === null ? "—" : `${fmtNum(converted, 2)} ${ccy?.symbol || ""}`}
              tone="violet"
              hint={`1 ${safeCurrency} = ${fmtNum(ccy?.rateToEgp || 1, 2)} ج.م`}
            />
            <Stat label="صافي قبل الضريبة" value={`${fmtNum(tax?.net ?? 0, 2)} ج.م`} tone="zinc" />
            <Stat
              label="الضريبة"
              value={`${fmtNum(tax?.taxAmount ?? 0, 2)} ج.م`}
              tone="amber"
              hint={`${tax?.region.name || ""} — ${fmtNum(tax?.region.ratePct ?? 0, 1)}%`}
            />
            <Stat
              label="الإجمالي المطلوب"
              value={`${fmtNum(tax?.total ?? 0, 2)} ج.م`}
              tone="emerald"
              hint={convertedTotal === null ? undefined : `≈ ${fmtNum(convertedTotal, 2)} ${ccy?.symbol || ""}`}
            />
          </div>
          <p className="text-[10px] font-bold text-zinc-500">
            {cfg.pricesIncludeTax ? "الأسعار المعروضة شاملة الضريبة." : "الأسعار المعروضة غير شاملة الضريبة (تُضاف عند الدفع)."}
          </p>
        </>
      )}
    </FeatureCard>
  );
}

/* ============================ السيلز: تنفيذ نقاط الولاء ============================ */

export function SalesLoyaltyWidget() {
  useSaasTick();
  const [msg, setMsg] = useState<Msg>(null);
  const [customerId, setCustomerId] = useState("");
  const [spend, setSpend] = useState("");
  const [redeem, setRedeem] = useState("");

  const cfg = getLoyaltyConfig();
  const customers = getCustomers();
  const members = getLoyaltyMembers();
  const selectedId = customerId || customers[0]?.id || "";
  const member = members.find((m) => m.customerId === selectedId);
  const tier = tierForLifetimePoints(member?.lifetimePoints || 0);

  return (
    <FeatureCard
      id="sales-loyalty"
      num={15}
      icon="🎁"
      title="نقاط الولاء — تنفيذ سريع"
      subtitle="أضف نقاطًا مقابل مشتريات العميل أو استبدل نقاطه أثناء الفاتورة. إعدادات البرنامج والشرائح يديرها المدير العام."
      badge={<Pill tone={cfg.enabled ? "sky" : "rose"}>{cfg.enabled ? "تشغيل" : "البرنامج معطّل"}</Pill>}
    >
      {!cfg.enabled ? (
        <EmptyState icon="🎁" text="برنامج الولاء معطّل حاليًا — تواصل مع المدير العام لتفعيله." />
      ) : customers.length === 0 ? (
        <EmptyState icon="👤" text="لا يوجد عملاء مسجلون بعد. يُسجّل العميل من واجهة المتجر أولًا." />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={`${LABEL} sm:col-span-3`}>
              العميل
              <select value={selectedId} onChange={(e) => setCustomerId(e.target.value)} className={FIELD}>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.phone}
                  </option>
                ))}
              </select>
            </label>
            <div className="rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-[11px] sm:col-span-3">
              <span className="text-zinc-400">الرصيد الحالي: </span>
              <span className="font-black text-emerald-300">{fmtNum(member?.points || 0)} نقطة</span>
              <span className="mx-2 text-zinc-600">•</span>
              <span className="text-zinc-400">النقاط مدى الحياة: </span>
              <span className="font-bold text-zinc-200">{fmtNum(member?.lifetimePoints || 0)}</span>
              <span className="mx-2 text-zinc-600">•</span>
              <span className="text-zinc-400">الشريحة: </span>
              <span className="font-black" style={{ color: tier.color }}>
                {tier.name} ×{tier.multiplier}
              </span>
            </div>
            <label className={LABEL}>
              قيمة المشتريات (ج.م)
              <input
                type="number"
                min="0"
                step="0.01"
                value={spend}
                onChange={(e) => setSpend(e.target.value)}
                placeholder="مثال: 400"
                className={FIELD}
              />
            </label>
            <label className={LABEL}>
              نقاط للاستبدال
              <input
                type="number"
                min="0"
                step="1"
                value={redeem}
                onChange={(e) => setRedeem(e.target.value)}
                placeholder={`الحد الأدنى ${cfg.minRedeemPoints}`}
                className={FIELD}
              />
            </label>
            <div className="flex items-end gap-2">
              <button
                type="button"
                className={BTN}
                disabled={!spend}
                onClick={() => {
                  const res = awardPoints(selectedId, Number(spend));
                  setMsg({ ok: res.ok, text: res.message });
                  if (res.ok) setSpend("");
                }}
              >
                منح نقاط
              </button>
              <button
                type="button"
                className="rounded-full border border-amber-400/40 bg-amber-500/10 px-4 py-2 text-xs font-black text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-40"
                disabled={!redeem}
                onClick={() => {
                  const res = redeemPoints(selectedId, Number(redeem));
                  setMsg({ ok: res.ok, text: res.message });
                  if (res.ok) setRedeem("");
                }}
              >
                استبدال نقاط
              </button>
            </div>
          </div>
          <MsgLine msg={msg} />
          <p className="text-[10px] font-bold text-zinc-500">
            كل 1 ج.م = {fmtNum(cfg.pointsPerEgp, 2)} نقطة • قيمة النقطة {fmtNum(cfg.redeemValueEgp, 2)} ج.م • الحد الأدنى للاستبدال {fmtNum(cfg.minRedeemPoints)} نقطة.
          </p>
        </>
      )}
    </FeatureCard>
  );
}

/* ============================ السيلز: تذكير السلات المتروكة ============================ */

export function SalesCartReminderWidget() {
  useSaasTick();
  const [msg, setMsg] = useState<Msg>(null);
  const carts = getAbandonedCarts();
  const open = carts.filter((c) => c.status === "pending" || c.status === "contacted");
  const stats = getCartRecoveryStats();

  return (
    <FeatureCard
      id="sales-carts"
      num={14}
      icon="🛒"
      title="تذكير السلات المتروكة — تنفيذ سريع"
      subtitle="أرسل تذكيرًا جاهزًا لعميل ترك سلته، أو التقط سلة المتجر الحالية لتسجيلها. إعداد القوالب والحملات يديرها المدير العام."
      badge={<Pill tone={open.length > 0 ? "amber" : "zinc"}>{open.length} سلة مفتوحة</Pill>}
    >
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={BTN}
          onClick={() => {
            const res = scanStorefrontCart();
            setMsg({ ok: res.ok, text: res.message });
          }}
        >
          التقاط سلة المتجر الحالية
        </button>
        <span className="text-[10px] font-bold text-zinc-500">
          الإجمالي: {fmtNum(stats.total)} • مستردة: {fmtNum(stats.recovered)} ({fmtNum(stats.recoveryRatePct, 1)}%) • قيمة مستردة: {fmtNum(stats.recoveredValue, 2)} ج.م
        </span>
      </div>
      <MsgLine msg={msg} />

      {open.length === 0 ? (
        <EmptyState icon="🛒" text="لا توجد سلات متروكة مفتوحة حاليًا." />
      ) : (
        <div className="space-y-2">
          {open.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-[11px] font-black text-zinc-100">
                  {c.customerName}
                  <span className="ms-2 font-mono text-[10px] font-bold text-zinc-500" dir="ltr">
                    {c.contact}
                  </span>
                </p>
                <p className="mt-0.5 text-[10px] text-zinc-500">
                  {fmtNum(c.itemsCount)} صنف • {fmtNum(c.value, 2)} ج.م • أُرسلت {fmtNum(c.remindersSent)} تذكيرات •{" "}
                  {c.status === "pending" ? "بانتظار التذكير" : "تم التواصل"}
                </p>
              </div>
              <button
                type="button"
                className={SMALL_BTN}
                onClick={() => {
                  const res = sendCartReminder(c.id);
                  setMsg({ ok: res.ok, text: res.message });
                }}
              >
                إرسال تذكير
              </button>
            </div>
          ))}
        </div>
      )}
    </FeatureCard>
  );
}

/* ============================ مشرف الصيانة: حدود الصلاحيات (قراءة فقط) ============================ */

export function CapabilitiesView({ granularRole = "technician" }: { granularRole?: GranularRole }) {
  useSaasTick();
  const matrix = getGranularMatrix();
  const roleMeta = GRANULAR_ROLES.find((r) => r.key === granularRole);
  const row = matrix[granularRole] || {};

  return (
    <FeatureCard
      id="capabilities-view"
      num={17}
      icon="🔐"
      title="حدود الصلاحيات التشغيلية (عرض فقط)"
      subtitle="الصلاحيات الممنوحة لدور الفني/مشرف الصيانة في مصفوفة الصلاحيات الدقيقة — للالتزام بها عند صرف القطع والمرتجعات."
      badge={<Pill tone="amber">عرض فقط</Pill>}
    >
      <div className="flex items-center gap-2 text-[11px] font-bold text-zinc-300">
        <span>{roleMeta?.icon}</span>
        <span>الدور: {roleMeta?.label || granularRole}</span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {GRANULAR_CAPABILITIES.map((cap) => {
          const allowed = Boolean(row[cap.key]);
          return (
            <div
              key={cap.key}
              className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5"
            >
              <div>
                <p className="text-[11px] font-bold text-zinc-200">{cap.label}</p>
                <p className="text-[10px] text-zinc-500">{cap.group}</p>
              </div>
              <Pill tone={allowed ? "emerald" : "rose"}>{allowed ? "مسموح" : "غير مسموح"}</Pill>
            </div>
          );
        })}
      </div>
      <p className="rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-[10px] leading-relaxed text-zinc-500">
        تعديل مصفوفة الصلاحيات متاح للمدير العام (لأدوار الفريق) وصاحب المنصة فقط.
      </p>
    </FeatureCard>
  );
}
