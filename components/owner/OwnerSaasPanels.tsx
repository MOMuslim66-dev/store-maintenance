"use client";

// منصة SaaS المتكاملة الخاصة بصاحب المشروع (21 وحدة في 5 مجموعات):
// 1) أدوات التحكم والسيادة  2) قدرات التجارة الإلكترونية  3) الإضافات التقنية والتشغيلية
// 4) خدمات النمو والأدوات المؤسسية  5) الذكاء الاصطناعي والبنية المحلية

import React, { useEffect, useRef, useState } from "react";
import {
  getCustomDomains,
  getDunningStats,
  getSaasTier,
  getTierEnforcement,
  resetSaasCommerceState,
  resetSaasControlState,
  resetSaasGrowthState,
  resetSaasIntelligenceState,
  resetSaasOpsState,
  verifyImmutableAuditChain,
} from "@/lib/owner/saasPlatform";
import { Meter, Pill, fmtNum, useSaasTick, type Tone } from "./saas/SaasUi";
import {
  AuditTrailPanel,
  BlueprintsPanel,
  DomainsPanel,
  MasqueradePanel,
  TierPanel,
} from "./saas/ControlPlanePanels";
import { ApiKeysPanel, CurrencyTaxPanel, MerchPanel, WebhookIdempotencyPanel } from "./saas/CommercePanels";
import { DunningPanel, MigrationPanel, RateLimitPanel, TelemetryPanel } from "./saas/OpsPanels";
import { AbandonedCartsPanel, GranularPermsPanel, LoyaltyPanel, OveragePanel, ShippingPanel } from "./saas/GrowthPanels";
import { EInvoicingPanel, MediaCdnPanel, SemanticSearchPanel } from "./saas/IntelligencePanels";
import AccessControlPanel from "./saas/AccessControlPanel";
import SupabaseFeaturesPanel from "./saas/SupabaseFeaturesPanel";
import SupabaseReleasesPanel from "./saas/SupabaseReleasesPanel";

type CategoryKey = "overview" | "server" | "control" | "commerce" | "ops" | "growth" | "intelligence";
type GroupKey = Exclude<CategoryKey, "overview" | "server">;

interface ModuleMeta {
  id: string;
  num: number;
  icon: string;
  title: string;
  desc: string;
  group: GroupKey;
}

const MODULES: ModuleMeta[] = [
  { id: "blueprints", num: 1, icon: "🧩", title: "Blueprints", desc: "قوالب متاجر جاهزة لكل نشاط", group: "control" },
  { id: "domains", num: 2, icon: "🌐", title: "النطاقات المخصصة + SSL", desc: "ربط دومين العميل وإصدار الشهادات", group: "control" },
  { id: "masquerade", num: 3, icon: "🎭", title: "الانتحال للدعم", desc: "دخول مؤقت 15 دقيقة لحساب الموظف", group: "control" },
  { id: "tier", num: 4, icon: "📊", title: "تسعير الشرائح", desc: "حدود الباقات ومراقبة الاستهلاك", group: "control" },
  { id: "audit", num: 5, icon: "⛓️", title: "سجل التدقيق غير القابل للتعديل", desc: "سلسلة Hash Chain موقّعة", group: "control" },
  { id: "webhooks", num: 6, icon: "🔁", title: "Webhooks مع Idempotency", desc: "إشعارات آمنة بدون تكرار", group: "commerce" },
  { id: "apikeys", num: 7, icon: "🔑", title: "مفاتيح API للعملاء", desc: "مفاتيح بصلاحيات دقيقة Scopes", group: "commerce" },
  { id: "currency", num: 8, icon: "💱", title: "العملات المتعددة والضرائب", desc: "تحويل فوري وضريبة إقليمية", group: "commerce" },
  { id: "merch", num: 9, icon: "🤖", title: "التوصيات الذكية", desc: "اقتراحات تكاملية ومشابهة والأكثر طلبًا", group: "commerce" },
  { id: "telemetry", num: 10, icon: "📡", title: "التليمتري وتتبع الأخطاء", desc: "ربط Sentry / Axiom / Datadog", group: "ops" },
  { id: "dunning", num: 11, icon: "💳", title: "دورة حياة الاشتراك", desc: "إعادة محاولة السحب والتحصيل", group: "ops" },
  { id: "ratelimit", num: 12, icon: "🛡️", title: "تحديد المعدل والجدار الناري", desc: "حماية الطلبات وحظر الـ IP", group: "ops" },
  { id: "migrations", num: 13, icon: "🧬", title: "الترحيل والنسخ", desc: "تحديثات Schema بدون توقف", group: "ops" },
  { id: "carts", num: 14, icon: "🛒", title: "استرداد السلات المتروكة", desc: "تذكيرات بريد وواتساب تلقائية", group: "growth" },
  { id: "loyalty", num: 15, icon: "🎁", title: "الولاء والنقاط", desc: "مستويات ومكافآت واستبدال نقاط", group: "growth" },
  { id: "shipping", num: 16, icon: "🚚", title: "تجميع الشحن", desc: "مقارنة شركات الشحن وتتبع AWB", group: "growth" },
  { id: "permissions", num: 17, icon: "🔐", title: "صلاحيات الموظفين الدقيقة", desc: "مصفوفة أدوار × صلاحيات", group: "growth" },
  { id: "overage", num: 18, icon: "📈", title: "فوترة الزيادة والترقية", desc: "احتساب التجاوز وترقية تلقائية", group: "growth" },
  { id: "semantic", num: 19, icon: "🧠", title: "البحث الدلالي", desc: "فهم النية ومرادفات عربية/إنجليزية", group: "intelligence" },
  { id: "cdn", num: 20, icon: "🖼️", title: "تحسين الصور و CDN", desc: "تحويل WebP وتوفير الحجم", group: "intelligence" },
  { id: "einvoice", num: 21, icon: "🧾", title: "الفاتورة الإلكترونية", desc: "ETA مصر / ZATCA / FTA الإمارات", group: "intelligence" },
];

interface GroupMeta {
  key: GroupKey;
  label: string;
  short: string;
  icon: string;
  tagline: string;
  tone: Tone;
  accentText: string;
  gradient: string;
  ring: string;
  glow: string;
}

const GROUPS: GroupMeta[] = [
  {
    key: "control",
    label: "أدوات التحكم والسيادة",
    short: "التحكم",
    icon: "🛰️",
    tagline: "قوالب المتاجر، النطاقات، الدعم المباشر، الشرائح، وسجل التدقيق.",
    tone: "emerald",
    accentText: "text-emerald-300",
    gradient: "from-emerald-400 to-teal-300",
    ring: "border-emerald-400/40",
    glow: "shadow-[0_0_40px_-12px_rgba(52,211,153,0.55)]",
  },
  {
    key: "commerce",
    label: "قدرات التجارة الإلكترونية",
    short: "التجارة",
    icon: "🛍️",
    tagline: "Webhooks موثوقة، مفاتيح API، عملات وضرائب، وتوصيات ذكية.",
    tone: "violet",
    accentText: "text-violet-300",
    gradient: "from-violet-400 to-fuchsia-300",
    ring: "border-violet-400/40",
    glow: "shadow-[0_0_40px_-12px_rgba(167,139,250,0.55)]",
  },
  {
    key: "ops",
    label: "الإضافات التقنية والتشغيلية",
    short: "التشغيل",
    icon: "🛠️",
    tagline: "تليمتري، تحصيل الاشتراكات، حماية من الطلبات المسيئة، وترحيل المخطط.",
    tone: "sky",
    accentText: "text-sky-300",
    gradient: "from-sky-400 to-cyan-300",
    ring: "border-sky-400/40",
    glow: "shadow-[0_0_40px_-12px_rgba(56,189,248,0.55)]",
  },
  {
    key: "growth",
    label: "خدمات النمو والأدوات المؤسسية",
    short: "النمو",
    icon: "🚀",
    tagline: "استرداد السلات، الولاء، الشحن، صلاحيات الموظفين، وفوترة الزيادة.",
    tone: "amber",
    accentText: "text-amber-300",
    gradient: "from-amber-400 to-orange-300",
    ring: "border-amber-400/40",
    glow: "shadow-[0_0_40px_-12px_rgba(251,191,36,0.55)]",
  },
  {
    key: "intelligence",
    label: "الذكاء الاصطناعي والبنية المحلية",
    short: "الذكاء",
    icon: "✨",
    tagline: "بحث دلالي، تحسين الصور عبر CDN، وجاهزية الفاتورة الإلكترونية.",
    tone: "fuchsia",
    accentText: "text-fuchsia-300",
    gradient: "from-fuchsia-400 to-pink-300",
    ring: "border-fuchsia-400/40",
    glow: "shadow-[0_0_40px_-12px_rgba(232,121,249,0.55)]",
  },
];

const GROUP_BY_KEY: Record<GroupKey, GroupMeta> = GROUPS.reduce(
  (acc, g) => {
    acc[g.key] = g;
    return acc;
  },
  {} as Record<GroupKey, GroupMeta>
);

const TABS: { key: CategoryKey; label: string; icon: string }[] = [
  { key: "overview", label: "نظرة عامة", icon: "🏠" },
  { key: "server", label: "المميزات والتحديثات (Supabase)", icon: "🗄️" },
  ...GROUPS.map((g) => ({ key: g.key as CategoryKey, label: g.label, icon: g.icon })),
];

export default function OwnerSaasPanels() {
  const [category, setCategory] = useState<CategoryKey>("overview");
  const [anchor, setAnchor] = useState<{ id: string; nonce: number } | null>(null);
  const topRef = useRef<HTMLDivElement | null>(null);
  const tick = useSaasTick();

  useEffect(() => {
    if (!anchor) return;
    const target = window.document.getElementById(`saas-${anchor.id}`);
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [anchor]);

  const tier = getSaasTier();
  const enforcement = getTierEnforcement();
  const chain = verifyImmutableAuditChain();
  const domains = getCustomDomains();
  const sslActive = domains.filter((d) => d.sslStatus === "active").length;
  const dunning = getDunningStats();
  const topUsage = enforcement.rows.reduce(
    (best, r) => (r.percent > best.percent ? { label: r.label, percent: r.percent, status: r.status } : best),
    { label: "—", percent: 0, status: "ok" as string }
  );

  const jumpTo = (group: GroupKey, moduleId: string) => {
    setCategory(group);
    setAnchor((prev) => ({ id: moduleId, nonce: (prev?.nonce ?? 0) + 1 }));
  };

  const openGroup = (group: GroupKey) => {
    setCategory(group);
    setAnchor(null);
    window.requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const resetAll = () => {
    if (!window.confirm("سيتم حذف كل بيانات منصة SaaS المحلية (القوالب، النطاقات، المفاتيح، السجلات...) ولا يمكن التراجع. هل أنت متأكد؟")) {
      return;
    }
    resetSaasControlState();
    resetSaasCommerceState();
    resetSaasOpsState();
    resetSaasGrowthState();
    resetSaasIntelligenceState();
  };

  return (
    <div className="space-y-6 text-right" dir="rtl">
      {/* ============================ Hero ============================ */}
      <section className="relative overflow-hidden rounded-[28px] border border-emerald-400/20 bg-[#070b0d] p-6 sm:p-8">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_120%_at_100%_0%,rgba(16,185,129,0.28)_0%,rgba(20,184,166,0.08)_38%,transparent_65%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_90%_at_0%_100%,rgba(139,92,246,0.22)_0%,transparent_55%)]" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.18]"
          style={{
            backgroundImage:
              "linear-gradient(to left, rgba(255,255,255,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.14) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
            maskImage: "radial-gradient(ellipse at top right, black 20%, transparent 75%)",
            WebkitMaskImage: "radial-gradient(ellipse at top right, black 20%, transparent 75%)",
          }}
        />
        <div className="relative space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-black text-emerald-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              BEBO SaaS Platform • v1.0
            </span>
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-bold text-zinc-300">
              21 وحدة جاهزة
            </span>
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-bold text-zinc-300">
              5 مجموعات وظيفية
            </span>
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-bold text-zinc-300">
              تخزين محلي 100%
            </span>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl font-black leading-tight text-white sm:text-4xl">
                منصة <span className="bg-gradient-to-l from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent">SaaS</span> متكاملة
                <br className="hidden sm:block" />
                لإدارة وتشغيل متاجر عملائك
              </h2>
              <p className="text-xs leading-relaxed text-zinc-400 sm:text-sm">
                كل ما تحتاجه لتشغيل منصة اشتراكات احترافية: من إنشاء المتجر بقوالب جاهزة وربط النطاقات والشهادات، إلى
                الفوترة والتحصيل، التوصيات الذكية، البحث الدلالي، الفاتورة الإلكترونية، وسجل تدقيق غير قابل للتعديل.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openGroup("control")}
                className="rounded-full bg-emerald-500 px-5 py-2.5 text-xs font-black text-zinc-950 shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400"
              >
                ابدأ من أدوات التحكم ←
              </button>
            </div>
          </div>

          {/* KPI strip */}
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5 backdrop-blur">
              <p className="text-[10px] font-black uppercase tracking-wider text-zinc-500">الشريحة الحالية</p>
              <p className="mt-1 text-lg font-black text-white">{tier.name}</p>
              <p className="text-[10px] font-bold text-zinc-500">{fmtNum(tier.priceMonthly)} ج.م / شهر</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5 backdrop-blur">
              <p className="text-[10px] font-black uppercase tracking-wider text-zinc-500">أعلى استهلاك للموارد</p>
              <p className="mt-1 text-lg font-black text-white">{fmtNum(topUsage.percent, 1)}%</p>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="flex-1"><Meter percent={topUsage.percent} tone={topUsage.status === "exceeded" ? "rose" : topUsage.status === "warning" ? "amber" : "emerald"} /></div>
                <span className="text-[10px] font-bold text-zinc-500">{topUsage.label}</span>
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5 backdrop-blur">
              <p className="text-[10px] font-black uppercase tracking-wider text-zinc-500">سجل التدقيق</p>
              <p className={`mt-1 text-lg font-black ${chain.valid ? "text-emerald-300" : "text-rose-300"}`}>
                {chain.valid ? "سلسلة سليمة" : "سلسلة مكسورة"}
              </p>
              <p className="text-[10px] font-bold text-zinc-500">{fmtNum(chain.total)} قيد موقّع</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5 backdrop-blur">
              <p className="text-[10px] font-black uppercase tracking-wider text-zinc-500">نطاقات محمية بـ SSL</p>
              <p className="mt-1 text-lg font-black text-white">{sslActive} / {domains.length}</p>
              <p className="text-[10px] font-bold text-zinc-500">شهادات نشطة</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5 backdrop-blur">
              <p className="text-[10px] font-black uppercase tracking-wider text-zinc-500">اشتراكات تحت التحصيل</p>
              <p className="mt-1 text-lg font-black text-white">{fmtNum(dunning.activeFailed)}</p>
              <p className="text-[10px] font-bold text-zinc-500">MRR نشط {fmtNum(dunning.mrr)} ج.م</p>
            </div>
          </div>
        </div>
      </section>

      {/* ============================ Tabs ============================ */}
      <div ref={topRef} className="scroll-mt-24 space-y-4">
        <nav className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-white/10 bg-[#0d1014] p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {TABS.map((t) => {
            const active = category === t.key;
            const group =
              t.key === "overview" || t.key === "server" ? null : GROUP_BY_KEY[t.key];
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setCategory(t.key);
                  setAnchor(null);
                }}
                className={`relative shrink-0 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                  active
                    ? "bg-white/[0.08] text-white shadow-inner"
                    : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100"
                }`}
              >
                <span className="me-1.5">{t.icon}</span>
                {t.label}
                {group && (
                  <span className={`ms-2 rounded-full px-1.5 py-0.5 text-[9px] font-black ${active ? "bg-emerald-500 text-zinc-950" : "bg-white/10 text-zinc-300"}`}>
                    {MODULES.filter((m) => m.group === group.key).length}
                  </span>
                )}
                {active && (
                  <span className={`absolute inset-x-3 -bottom-[7px] h-0.5 rounded-full bg-gradient-to-l ${group ? group.gradient : "from-emerald-400 to-teal-300"}`} />
                )}
              </button>
            );
          })}
        </nav>

        {/* ============================ Overview ============================ */}
        {category === "overview" && (
          <div className="space-y-5">
            <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
              {GROUPS.map((g, gi) => {
                const mods = MODULES.filter((m) => m.group === g.key);
                return (
                  <div
                    key={g.key}
                    className={`relative flex flex-col overflow-hidden rounded-3xl border bg-gradient-to-b from-white/[0.05] to-transparent p-5 ${g.ring} ${g.glow} ${
                      gi === 0 ? "lg:col-span-2 xl:col-span-1" : ""
                    }`}
                  >
                    <div className={`pointer-events-none absolute -start-10 -top-10 h-36 w-36 rounded-full bg-gradient-to-br ${g.gradient} opacity-[0.16] blur-2xl`} />
                    <div className="relative flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${g.gradient} text-2xl text-zinc-950 shadow-lg`}>
                          {g.icon}
                        </span>
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Category {String(gi + 1).padStart(2, "0")}</p>
                          <h3 className="text-base font-black text-white">{g.label}</h3>
                        </div>
                      </div>
                      <span className={`rounded-full border border-white/10 bg-black/30 px-2.5 py-1 text-[10px] font-black ${g.accentText}`}>
                        {mods.length} وحدات
                      </span>
                    </div>
                    <p className="relative mt-3 text-[11px] leading-relaxed text-zinc-400">{g.tagline}</p>

                    <div className="relative mt-4 grid gap-2 sm:grid-cols-2">
                      {mods.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => jumpTo(g.key, m.id)}
                          className="group flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-black/30 px-3 py-2.5 text-right transition hover:border-white/20 hover:bg-white/[0.05]"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-base transition group-hover:scale-110">
                            {m.icon}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5">
                              <span className="font-mono text-[9px] font-black text-zinc-600">{String(m.num).padStart(2, "0")}</span>
                              <span className="truncate text-[11px] font-black text-zinc-100 group-hover:text-white">{m.title}</span>
                            </span>
                            <span className="mt-0.5 block truncate text-[10px] text-zinc-500">{m.desc}</span>
                          </span>
                          <span className="text-xs text-zinc-600 transition group-hover:-translate-x-0.5 group-hover:text-white">←</span>
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => openGroup(g.key)}
                      className={`relative mt-4 w-full rounded-xl border py-2.5 text-xs font-black transition hover:bg-white/[0.06] ${g.ring} ${g.accentText}`}
                    >
                      فتح المجموعة كاملة ({mods.length} وحدات) ←
                    </button>
                  </div>
                );
              })}

              {/* Platform summary tile */}
              <div className="flex flex-col justify-between gap-4 overflow-hidden rounded-3xl border border-white/10 bg-[#0a0f12] p-5">
                <div className="space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-400">Platform Blueprint</p>
                  <h3 className="text-base font-black text-white">جاهزية المنصة في لمحة</h3>
                  <p className="text-[11px] leading-relaxed text-zinc-400">
                    كل وحدة مستقلة بحالتها: الطبقة السيادية في مفاتيح{" "}
                    <code className="font-mono text-[10px] text-emerald-300" dir="ltr">bebo_owner_saas_*</code> (للمالك فقط)،
                    وبيانات تشغيل المتجر في نطاق{" "}
                    <code className="font-mono text-[10px] text-emerald-300" dir="ltr">bebo_saas_*</code> المشترك مع فريق
                    العمل حسب الصلاحيات، والعمليات الحساسة تُقيَّد تلقائيًا في سلسلة التدقيق غير القابلة للتعديل.
                  </p>
                </div>
                <ul className="space-y-1.5 text-[11px] text-zinc-300">
                  <li className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-2">
                    <span>سلامة سلسلة التدقيق</span>
                    <Pill tone={chain.valid ? "emerald" : "rose"}>{chain.valid ? "100% سليمة" : "مكسورة"}</Pill>
                  </li>
                  <li className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-2">
                    <span>الموارد المتجاوزة للحد</span>
                    <Pill tone={enforcement.exceededCount > 0 ? "rose" : "emerald"}>{enforcement.exceededCount} / {enforcement.rows.length}</Pill>
                  </li>
                  <li className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-2">
                    <span>نطاقات + شهادات نشطة</span>
                    <Pill tone={sslActive > 0 ? "sky" : "zinc"}>{sslActive} / {domains.length}</Pill>
                  </li>
                </ul>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-zinc-600">آخر تحديث للعرض #{tick}</span>
                  <button
                    type="button"
                    onClick={resetAll}
                    className="rounded-lg border border-rose-400/25 px-2.5 py-1 text-[10px] font-bold text-rose-300/80 transition hover:bg-rose-500/10"
                  >
                    تصفير بيانات منصة SaaS
                  </button>
                </div>
              </div>
            </div>

            {/* بوابة التفعيل وصلاحيات الفريق */}
            <AccessControlPanel />
          </div>
        )}

        {/* ============================ Server Truth (Supabase) ============================ */}
        {category === "server" && (
          <div className="space-y-5">
            <div className="rounded-3xl border border-sky-400/20 bg-[#070b0d] p-5">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-sky-400">
                Server-Side SaaS • Supabase Postgres + RLS
              </p>
              <h3 className="mt-1 text-lg font-black text-white">
                المميزات والتحديثات — مصدر الحقيقة على السيرفر
              </h3>
              <p className="mt-1 max-w-3xl text-[11px] leading-relaxed text-zinc-400">
                بينما تعمل وحدات المتجر الـ 21 محلياً في المتصفح، فإن <strong className="text-zinc-200">تفعيل المميزات لكل عميل</strong>{" "}
                و<strong className="text-zinc-200">تحديثات النظام</strong> هنا يُداران من جداول Supabase محمية بـ RLS:
              </p>
              <div className="mt-3 grid gap-2 text-[11px] sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-zinc-300">
                  <code className="font-mono text-[10px] text-sky-300" dir="ltr">features</code> +{" "}
                  <code className="font-mono text-[10px] text-sky-300" dir="ltr">tenant_entitlements</code> +{" "}
                  <code className="font-mono text-[10px] text-sky-300" dir="ltr">saas_audit_logs</code>
                  <p className="mt-1 text-[10px] text-zinc-500">تفعيل/تعطيل المميزات لكل عميل، Webhook شراء داخلي، وOverride يدوي مسجّل في التدقيق.</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-zinc-300">
                  <code className="font-mono text-[10px] text-fuchsia-300" dir="ltr">app_releases</code> +{" "}
                  <code className="font-mono text-[10px] text-fuchsia-300" dir="ltr">app_release_reads</code>
                  <p className="mt-1 text-[10px] text-zinc-500">نشر تحديثات مستهدفة (كل العملاء/خطة/عميل) وقراءتها من Admin/GM فقط مع عدّاد غير المقروء.</p>
                </div>
              </div>
            </div>
            <SupabaseFeaturesPanel />
            <SupabaseReleasesPanel />
          </div>
        )}

        {/* ============================ Group: Control ============================ */}
        {category === "control" && (
          <div className="space-y-5">
            <GroupHeader group={GROUP_BY_KEY.control} />
            <BlueprintsPanel />
            <DomainsPanel />
            <MasqueradePanel />
            <TierPanel />
            <AuditTrailPanel />
          </div>
        )}

        {/* ============================ Group: Commerce ============================ */}
        {category === "commerce" && (
          <div className="space-y-5">
            <GroupHeader group={GROUP_BY_KEY.commerce} />
            <WebhookIdempotencyPanel />
            <ApiKeysPanel />
            <CurrencyTaxPanel />
            <MerchPanel />
          </div>
        )}

        {/* ============================ Group: Ops ============================ */}
        {category === "ops" && (
          <div className="space-y-5">
            <GroupHeader group={GROUP_BY_KEY.ops} />
            <TelemetryPanel />
            <DunningPanel />
            <RateLimitPanel />
            <MigrationPanel />
          </div>
        )}

        {/* ============================ Group: Growth ============================ */}
        {category === "growth" && (
          <div className="space-y-5">
            <GroupHeader group={GROUP_BY_KEY.growth} />
            <AbandonedCartsPanel />
            <LoyaltyPanel />
            <ShippingPanel />
            <GranularPermsPanel />
            <OveragePanel />
          </div>
        )}

        {/* ============================ Group: Intelligence ============================ */}
        {category === "intelligence" && (
          <div className="space-y-5">
            <GroupHeader group={GROUP_BY_KEY.intelligence} />
            <SemanticSearchPanel />
            <MediaCdnPanel />
            <EInvoicingPanel />
          </div>
        )}
      </div>
    </div>
  );
}

function GroupHeader({ group }: { group: GroupMeta }) {
  const mods = MODULES.filter((m) => m.group === group.key);
  return (
    <div className={`relative overflow-hidden rounded-3xl border bg-gradient-to-l from-white/[0.05] to-transparent p-5 ${group.ring}`}>
      <div className={`pointer-events-none absolute -end-8 -top-10 h-40 w-40 rounded-full bg-gradient-to-br ${group.gradient} opacity-20 blur-3xl`} />
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${group.gradient} text-2xl text-zinc-950 shadow-lg`}>
            {group.icon}
          </span>
          <div>
            <h3 className="text-lg font-black text-white">{group.label}</h3>
            <p className="text-[11px] text-zinc-400">{group.tagline}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {mods.map((m) => (
            <span key={m.id} className="rounded-full border border-white/10 bg-black/30 px-2.5 py-1 text-[10px] font-bold text-zinc-300">
              <span className="me-1">{m.icon}</span>
              {m.title}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
