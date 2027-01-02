"use client";

// واجهات المجموعة (1): أدوات التحكم والسيادة — 5 ميزات.

import React, { useEffect, useState } from "react";
import {
  BLUEPRINT_PRESETS,
  MASQUERADE_TTL_MS,
  SAAS_TIERS,
  addCustomDomain,
  appendImmutableAudit,
  applyBlueprint,
  deleteBlueprint,
  endMasquerade,
  getActiveBlueprint,
  getActiveMasquerade,
  getBlueprintDeployments,
  getBlueprints,
  getCustomDomains,
  getImmutableAuditTrail,
  getMasqueradeHistory,
  getSaasTierId,
  getTierEnforcement,
  issueDomainSsl,
  removeCustomDomain,
  saveBlueprint,
  setSaasTier,
  startMasquerade,
  verifyCustomDomain,
  verifyImmutableAuditChain,
  type BlueprintBusiness,
  type SaasTierId,
} from "@/lib/owner/saasPlatform";
import { getStaffUsers } from "@/lib/authStorage";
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
  fmtDateShort,
  fmtNum,
  useSaasTick,
  type Msg,
} from "./SaasUi";

const ROLE_LABELS: Record<string, string> = {
  general_manager: "مدير عام",
  sales: "مبيعات",
  technician: "فني",
  warehouse_keeper: "أمين مخزن",
  website_coordinator: "منسق موقع",
  custom: "مخصص",
};

/* ============================ 1) Blueprints ============================ */

export function BlueprintsPanel() {
  useSaasTick();
  const [msg, setMsg] = useState<Msg>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [businessType, setBusinessType] = useState<BlueprintBusiness>("custom");
  const [icon, setIcon] = useState("🏷️");
  const [description, setDescription] = useState("");
  const [accentColor, setAccentColor] = useState("#34d399");
  const [categories, setCategories] = useState("");
  const blueprints = getBlueprints();
  const custom = blueprints.filter((b) => !b.builtIn);
  const active = getActiveBlueprint();
  const deployments = getBlueprintDeployments();

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = saveBlueprint({ name, businessType, icon, description, accentColor, categories });
    setMsg({ ok: res.ok, text: res.message });
    if (res.ok) {
      setName("");
      setDescription("");
      setCategories("");
      setShowForm(false);
    }
  };

  return (
    <FeatureCard
      id="blueprints"
      num={1}
      icon="🧩"
      title="نظام الـ Blueprints — قوالب متاجر جاهزة"
      subtitle="قوالب لكل نشاط (برفانات، صيانة، ملابس) تنشئ متجر العميل بإعداداته وهويته بضغطة زر."
      badge={active ? <Pill tone="emerald">مفعّل: {active.blueprint.name}</Pill> : <Pill tone="zinc">لم يُطبّق قالب بعد</Pill>}
    >
      {active && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] px-4 py-3 text-xs">
          <span className="font-bold text-emerald-200">
            المتجر الحالي «{active.blueprint.workspaceName}» أُنشئ من قالب {active.blueprint.icon} {active.blueprint.name}
          </span>
          <span className="text-[11px] text-zinc-400">آخر تطبيق: {fmtDate(active.appliedAtMs)}</span>
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-3">
        {BLUEPRINT_PRESETS.map((bp) => {
          const isActive = active?.blueprint.id === bp.id;
          return (
            <div
              key={bp.id}
              className={`flex flex-col gap-3 rounded-2xl border p-4 transition ${
                isActive ? "border-emerald-400/50 bg-emerald-500/[0.06]" : "border-white/10 bg-black/25"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl text-2xl" style={{ backgroundColor: `${bp.accentColor}1f` }}>
                  {bp.icon}
                </span>
                <span className="h-6 w-1 rounded-full" style={{ backgroundColor: bp.accentColor }} />
              </div>
              <div>
                <h4 className="text-sm font-black text-white">{bp.name}</h4>
                <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">{bp.description}</p>
              </div>
              <div className="flex flex-wrap gap-1">
                {bp.categories.map((c) => (
                  <span key={c} className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-bold text-zinc-300">{c}</span>
                ))}
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                <span className="text-[10px] text-zinc-500">{bp.sampleProducts.length} منتج نموذجي • {bp.workspaceName}</span>
                <button
                  type="button"
                  onClick={() => {
                    const res = applyBlueprint(bp.id);
                    setMsg({ ok: res.ok, text: res.message });
                  }}
                  className={isActive ? BTN_GHOST : BTN}
                >
                  {isActive ? "إعادة تطبيق" : "إنشاء المتجر"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-zinc-400">قوالب مخصصة ({custom.length})</p>
        <button type="button" onClick={() => setShowForm((v) => !v)} className={BTN_GHOST}>
          {showForm ? "إغلاق" : "＋ قالب مخصص جديد"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="grid gap-3 rounded-2xl border border-white/10 bg-black/25 p-4 sm:grid-cols-2">
          <label className={LABEL}>
            اسم القالب
            <input value={name} onChange={(e) => setName(e.target.value)} className={FIELD} placeholder="مثال: متجر إلكترونيات" />
          </label>
          <label className={LABEL}>
            نوع النشاط
            <select value={businessType} onChange={(e) => setBusinessType(e.target.value as BlueprintBusiness)} className={FIELD}>
              <option value="perfumes">برفانات</option>
              <option value="maintenance">صيانة</option>
              <option value="clothing">ملابس</option>
              <option value="custom">نشاط آخر</option>
            </select>
          </label>
          <label className={LABEL}>
            الأيقونة
            <input value={icon} onChange={(e) => setIcon(e.target.value)} className={FIELD} maxLength={4} />
          </label>
          <label className={LABEL}>
            اللون الأساسي
            <div className="mt-1 flex items-center gap-2">
              <input type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} className="h-10 w-12 cursor-pointer rounded-lg border border-white/15 bg-transparent" />
              <input value={accentColor} onChange={(e) => setAccentColor(e.target.value)} className={FIELD} dir="ltr" />
            </div>
          </label>
          <label className={`${LABEL} sm:col-span-2`}>
            وصف مختصر
            <input value={description} onChange={(e) => setDescription(e.target.value)} className={FIELD} placeholder="يظهر في بطاقة القالب" />
          </label>
          <label className={`${LABEL} sm:col-span-2`}>
            الأقسام (افصل بينها بفاصلة)
            <input value={categories} onChange={(e) => setCategories(e.target.value)} className={FIELD} placeholder="إلكترونيات، إكسسوارات، شواحن" />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className={BTN}>حفظ القالب</button>
          </div>
        </form>
      )}

      {custom.length > 0 && (
        <div className="space-y-2">
          {custom.map((bp) => (
            <div key={bp.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/20 px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs">
                <span>{bp.icon}</span>
                <span className="font-bold text-white">{bp.name}</span>
                <span className="text-zinc-500">• {bp.categories.join("، ")}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  className={SMALL_BTN}
                  onClick={() => {
                    const res = applyBlueprint(bp.id);
                    setMsg({ ok: res.ok, text: res.message });
                  }}
                >
                  إنشاء المتجر
                </button>
                <button
                  type="button"
                  className="rounded-lg border border-rose-400/25 px-2.5 py-1 text-[11px] font-bold text-rose-300 hover:bg-rose-500/10"
                  onClick={() => {
                    const res = deleteBlueprint(bp.id);
                    setMsg({ ok: res.ok, text: res.message });
                  }}
                >
                  حذف
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {deployments.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold text-zinc-400">آخر عمليات الإنشاء</p>
          {deployments.slice(0, 4).map((d) => (
            <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.03] px-3 py-2 text-[11px]">
              <span className="font-bold text-zinc-200">{d.blueprintName} ← {d.workspaceName}</span>
              <span className="text-zinc-500">{fmtDate(d.appliedAtMs)}</span>
            </div>
          ))}
        </div>
      )}
      <MsgLine msg={msg} />
    </FeatureCard>
  );
}

/* ============================ 2) Custom Domains ============================ */

const SSL_LABEL: Record<string, { text: string; tone: "emerald" | "amber" | "sky" | "rose" }> = {
  pending: { text: "بانتظار التحقق", tone: "amber" },
  issuing: { text: "جارٍ إصدار SSL", tone: "sky" },
  active: { text: "SSL نشط", tone: "emerald" },
  error: { text: "خطأ في الشهادة", tone: "rose" },
};

export function DomainsPanel() {
  useSaasTick();
  const [domain, setDomain] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const domains = getCustomDomains();
  const activeCount = domains.filter((d) => d.sslStatus === "active").length;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addCustomDomain(domain);
    setMsg({ ok: res.ok, text: res.message });
    if (res.ok) setDomain("");
  };

  return (
    <FeatureCard
      id="domains"
      num={2}
      icon="🌐"
      title="إدارة النطاقات المخصصة — Custom Domain Manager"
      subtitle="ربط دومين العميل تلقائيًا مع تحقق DNS وإصدار وتجديد شهادة SSL."
      badge={<Pill tone={activeCount > 0 ? "emerald" : "zinc"}>{activeCount} نطاق محمي بـ SSL من {domains.length}</Pill>}
    >
      <form onSubmit={handleAdd} className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-black/25 p-4 sm:flex-row sm:items-end">
        <label className={`${LABEL} flex-1`}>
          نطاق العميل
          <input dir="ltr" value={domain} onChange={(e) => setDomain(e.target.value)} className={FIELD} placeholder="shop.example.com" />
        </label>
        <button type="submit" className={BTN}>إضافة النطاق</button>
      </form>

      <div className="rounded-xl border border-sky-400/20 bg-sky-500/[0.05] px-4 py-3 text-[11px] leading-relaxed text-sky-200">
        <span className="font-black">تعليمات DNS:</span> أضف سجل <code className="rounded bg-black/40 px-1 font-mono">CNAME</code> باسم النطاق يشير إلى{" "}
        <code className="rounded bg-black/40 px-1 font-mono" dir="ltr">edge.bebomasr.store</code> ثم اضغط «تحقق» لإصدار شهادة Let&apos;s Encrypt تلقائيًا.
      </div>

      {domains.length === 0 ? (
        <EmptyState icon="🌐" text="لا توجد نطاقات مخصصة بعد — أضف أول نطاق للعميل بالأعلى." />
      ) : (
        <div className="space-y-2.5">
          {domains.map((d) => {
            const ssl = SSL_LABEL[d.sslStatus] || SSL_LABEL.pending;
            return (
              <div key={d.id} className="rounded-2xl border border-white/10 bg-black/25 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-black text-white" dir="ltr">https://{d.domain}</span>
                      <Pill tone={ssl.tone}>{ssl.text}</Pill>
                      {d.verified && <Pill tone="emerald">✓ DNS موثّق</Pill>}
                    </div>
                    <p className="text-[11px] text-zinc-500">
                      أُضيف {fmtDateShort(d.createdAtMs)}
                      {d.sslExpiresAt ? ` • تنتهي الشهادة ${fmtDateShort(d.sslExpiresAt)}` : ""}
                    </p>
                    {!d.verified && (
                      <p className="text-[11px] text-zinc-400">
                        سجل التحقق: <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-amber-200" dir="ltr">TXT {d.verificationToken}</code>
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!d.verified && (
                      <button
                        type="button"
                        className={SMALL_BTN}
                        onClick={() => {
                          const res = verifyCustomDomain(d.id);
                          setMsg({ ok: res.ok, text: res.message });
                        }}
                      >
                        تحقق من DNS
                      </button>
                    )}
                    {d.verified && d.sslStatus !== "active" && (
                      <button
                        type="button"
                        className={SMALL_BTN}
                        onClick={() => {
                          const res = issueDomainSsl(d.id);
                          setMsg({ ok: res.ok, text: res.message });
                        }}
                      >
                        إصدار SSL
                      </button>
                    )}
                    {d.sslStatus === "active" && (
                      <button
                        type="button"
                        className={SMALL_BTN}
                        onClick={() => {
                          const res = issueDomainSsl(d.id);
                          setMsg({ ok: res.ok, text: res.ok ? "تم تجديد شهادة SSL لمدة 90 يومًا." : res.message });
                        }}
                      >
                        تجديد الشهادة
                      </button>
                    )}
                    <button
                      type="button"
                      className="rounded-lg border border-rose-400/25 px-2.5 py-1 text-[11px] font-bold text-rose-300 hover:bg-rose-500/10"
                      onClick={() => {
                        const res = removeCustomDomain(d.id);
                        setMsg({ ok: res.ok, text: res.message });
                      }}
                    >
                      حذف
                    </button>
                  </div>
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

/* ============================ 3) Masquerading ============================ */

export function MasqueradePanel() {
  useSaasTick();
  const [staffId, setStaffId] = useState("");
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const staff = getStaffUsers();
  const active = getActiveMasquerade(nowMs);
  const history = getMasqueradeHistory().slice(0, 8);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const remainingSec = active ? Math.max(0, Math.ceil((active.expiresAtMs - nowMs) / 1000)) : 0;

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    const target = staffId || staff[0]?.id || "";
    const res = startMasquerade(target, reason);
    setMsg({ ok: res.ok, text: res.message });
    if (res.ok) setReason("");
  };

  return (
    <FeatureCard
      id="masquerade"
      num={3}
      icon="🎭"
      title="نظام الانتحال للدعم المباشر — Masquerading"
      subtitle="الدخول إلى لوحة أي موظف لحل المشكلات بدون كلمة مرور، بجلسة مؤقتة 15 دقيقة وسبب موثّق."
      badge={active ? <Pill tone="rose">جلسة دعم نشطة • {remainingSec} ث</Pill> : <Pill tone="zinc">لا توجد جلسة نشطة</Pill>}
    >
      {active && (
        <div className="rounded-2xl border border-rose-400/35 bg-rose-500/[0.08] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-black text-rose-200">
                أنت الآن تتصفح كـ: {active.staffName} ({active.staffCode}) — {ROLE_LABELS[active.role] || active.role}
              </p>
              <p className="mt-1 text-[11px] text-rose-200/80">السبب: {active.reason} • بدأت {fmtDate(active.startedAtMs)}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-black/40 px-3 py-1 font-mono text-xs font-black text-rose-200" dir="ltr">
                {String(Math.floor(remainingSec / 60)).padStart(2, "0")}:{String(remainingSec % 60).padStart(2, "0")}
              </span>
              <button
                type="button"
                className="rounded-full bg-rose-500 px-4 py-2 text-xs font-black text-white hover:bg-rose-400"
                onClick={() => {
                  const res = endMasquerade(active.id);
                  setMsg({ ok: res.ok, text: res.message });
                }}
              >
                إنهاء الجلسة
              </button>
            </div>
          </div>
          <div className="mt-3">
            <Meter percent={(remainingSec / (MASQUERADE_TTL_MS / 1000)) * 100} tone="rose" />
          </div>
        </div>
      )}

      <form onSubmit={handleStart} className="grid gap-3 rounded-2xl border border-white/10 bg-black/25 p-4 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end">
        <label className={LABEL}>
          الموظف المستهدف
          <select value={staffId} onChange={(e) => setStaffId(e.target.value)} className={FIELD}>
            {staff.map((u) => (
              <option key={u.id} value={u.id}>
                {u.employeeCode} — {u.name} ({ROLE_LABELS[u.role] || u.role})
              </option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          سبب الدخول (إلزامي ويُسجل في سجل التدقيق)
          <input value={reason} onChange={(e) => setReason(e.target.value)} className={FIELD} placeholder="مثال: العميل يبلغ عن خطأ في الفاتورة #1042" />
        </label>
        <button type="submit" className={BTN} disabled={staff.length === 0 || active !== null}>
          بدء جلسة الدعم
        </button>
      </form>

      {history.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full min-w-[560px] text-right text-[11px]">
            <thead className="bg-white/[0.04] text-zinc-400">
              <tr>
                <th className="px-3 py-2 font-bold">الموظف</th>
                <th className="px-3 py-2 font-bold">السبب</th>
                <th className="px-3 py-2 font-bold">البداية</th>
                <th className="px-3 py-2 font-bold">المدة</th>
                <th className="px-3 py-2 font-bold">الحالة</th>
              </tr>
            </thead>
            <tbody>
              {history.map((s) => (
                <tr key={s.id} className="border-t border-white/5">
                  <td className="px-3 py-2 font-bold text-zinc-200">{s.staffName} <span className="font-mono text-zinc-500">{s.staffCode}</span></td>
                  <td className="px-3 py-2 text-zinc-400">{s.reason}</td>
                  <td className="px-3 py-2 text-zinc-500">{fmtDate(s.startedAtMs)}</td>
                  <td className="px-3 py-2 text-zinc-400">
                    {s.endedAtMs ? `${Math.max(1, Math.round((s.endedAtMs - s.startedAtMs) / 1000))} ث` : "—"}
                  </td>
                  <td className="px-3 py-2">
                    {s.active ? <Pill tone="rose">نشطة</Pill> : <Pill tone="zinc">منتهية</Pill>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <MsgLine msg={msg} />
    </FeatureCard>
  );
}

/* ============================ 4) Tier Enforcement ============================ */

const TIER_UNIT: Record<string, string> = {
  branches: "فرع",
  users: "مستخدم",
  ticketsPerMonth: "تذكرة/شهر",
  ordersPerMonth: "طلب/شهر",
  storageMb: "MB",
};

export function TierPanel() {
  useSaasTick();
  const [msg, setMsg] = useState<Msg>(null);
  const enforcement = getTierEnforcement();
  const currentTierId = getSaasTierId();

  return (
    <FeatureCard
      id="tier"
      num={4}
      icon="📊"
      title="مؤشر استهلاك الموارد وتسعير الشرائح — Tier Enforcement"
      subtitle="مراقبة استهلاك الباقة (فروع، موظفين، تذاكر، طلبات، تخزين) مع حساب الزيادة وتنبيه العميل."
      badge={
        enforcement.exceededCount > 0 ? (
          <Pill tone="rose">{enforcement.exceededCount} مورد تجاوز الحد</Pill>
        ) : enforcement.warningCount > 0 ? (
          <Pill tone="amber">{enforcement.warningCount} مورد يقترب من الحد</Pill>
        ) : (
          <Pill tone="emerald">الاستهلاك داخل الحدود</Pill>
        )
      }
    >
      <div className="grid gap-3 md:grid-cols-3">
        {SAAS_TIERS.map((t) => {
          const isCurrent = t.id === currentTierId;
          return (
            <div
              key={t.id}
              className={`relative flex flex-col gap-2 overflow-hidden rounded-2xl border p-4 ${
                isCurrent
                  ? "border-emerald-400/50 bg-gradient-to-b from-emerald-500/[0.12] to-transparent"
                  : "border-white/10 bg-black/25"
              }`}
            >
              {isCurrent && <span className="absolute start-4 top-0 h-0.5 w-12 rounded-b bg-emerald-400" />}
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-black text-white">{t.name}</h4>
                {isCurrent ? <Pill tone="emerald">الشريحة الحالية</Pill> : null}
              </div>
              <p className="text-2xl font-black text-white">
                {fmtNum(t.priceMonthly)} <span className="text-[11px] font-bold text-zinc-400">ج.م / شهر</span>
              </p>
              <p className="text-[11px] leading-relaxed text-zinc-400">{t.tagline}</p>
              <ul className="mt-1 space-y-1 text-[11px] text-zinc-300">
                <li>• {t.limits.branches} فروع</li>
                <li>• {t.limits.users} حساب موظف</li>
                <li>• {fmtNum(t.limits.ticketsPerMonth)} تذكرة صيانة / شهر</li>
                <li>• {fmtNum(t.limits.ordersPerMonth)} طلب متجر / شهر</li>
                <li>• {fmtNum(t.limits.storageMb)} MB تخزين</li>
              </ul>
              <button
                type="button"
                disabled={isCurrent}
                onClick={() => {
                  const res = setSaasTier(t.id as SaasTierId);
                  setMsg({ ok: res.ok, text: res.message });
                }}
                className={`mt-auto ${isCurrent ? BTN_GHOST : BTN}`}
              >
                {isCurrent ? "مفعّلة حاليًا" : `الترقية إلى ${t.name}`}
              </button>
            </div>
          );
        })}
      </div>

      <div className="space-y-3 rounded-2xl border border-white/10 bg-black/25 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-black text-white">استهلاك شريحة {enforcement.tier.name} الآن</p>
          <span className={`text-[11px] font-black ${enforcement.totalOverage > 0 ? "text-amber-300" : "text-emerald-300"}`}>
            {enforcement.totalOverage > 0 ? `قيمة الزيادة التقديرية: ${fmtNum(enforcement.totalOverage, 2)} ج.م` : "لا توجد زيادات مُفوترة"}
          </span>
        </div>
        {enforcement.rows.map((row) => {
          const tone = row.status === "exceeded" ? "rose" : row.status === "warning" ? "amber" : "emerald";
          const usedLabel =
            row.key === "storageMb" ? `${fmtNum(row.used, 2)} / ${fmtNum(row.limit)} ${TIER_UNIT[row.key]}` : `${fmtNum(row.used)} / ${fmtNum(row.limit)} ${TIER_UNIT[row.key]}`;
          return (
            <div key={row.key} className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-zinc-200">{row.label}</span>
                <span className="flex items-center gap-2">
                  <span className="font-mono text-zinc-400">{usedLabel}</span>
                  <Pill tone={tone}>{row.status === "exceeded" ? `+${fmtNum(row.overageUnits, 2)} زيادة` : `${fmtNum(row.percent, 1)}%`}</Pill>
                  {row.overageCost > 0 && <span className="font-black text-amber-300">{fmtNum(row.overageCost, 2)} ج.م</span>}
                </span>
              </div>
              <Meter percent={row.percent} tone={tone} />
            </div>
          );
        })}
      </div>
      <MsgLine msg={msg} />
    </FeatureCard>
  );
}

/* ============================ 5) Immutable Audit Trail ============================ */

export function AuditTrailPanel() {
  useSaasTick();
  const [msg, setMsg] = useState<Msg>(null);
  const [detail, setDetail] = useState("");
  const trail = getImmutableAuditTrail(12);
  const chain = verifyImmutableAuditChain();

  const handleAppend = (e: React.FormEvent) => {
    e.preventDefault();
    if (detail.trim().length < 3) {
      setMsg({ ok: false, text: "اكتب تفاصيل القيد (3 أحرف على الأقل)." });
      return;
    }
    const entry = appendImmutableAudit("owner", "manual.note", detail);
    setMsg(entry ? { ok: true, text: `تمت إضافة القيد رقم #${entry.seq} وربطه بالهاش السابق.` } : { ok: false, text: "تعذّر إضافة القيد." });
    if (entry) setDetail("");
  };

  return (
    <FeatureCard
      id="audit"
      num={5}
      icon="⛓️"
      title="سجل التدقيق غير القابل للتعديل — Immutable Audit Trail"
      subtitle="كل الحركات الحساسة وتغييرات الصلاحيات تُسجَّل في سلسلة Hash Chain — أي تعديل أو حذف يكسر السلسلة ويكشفه التحقق."
      badge={chain.valid ? <Pill tone="emerald">السلسلة سليمة ✓ ({chain.total} قيد)</Pill> : <Pill tone="rose">السلسلة مكسورة عند #{chain.brokenAt}</Pill>}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="إجمالي القيود" value={fmtNum(chain.total)} hint="Append-only بدون حذف" tone={chain.valid ? "emerald" : "rose"} />
        <Stat label="سلامة السلسلة" value={chain.valid ? "100%" : "مخترقة"} hint={chain.valid ? "كل هاش يطابق القيد السابق" : `أول كسر عند القيد #${chain.brokenAt}`} tone={chain.valid ? "emerald" : "rose"} />
        <Stat label="آخر قيد" value={trail[0] ? `#${trail[0].seq}` : "—"} hint={trail[0] ? fmtDate(trail[0].ts) : "لا توجد قيود بعد"} tone="sky" />
      </div>

      <form onSubmit={handleAppend} className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-black/25 p-4 sm:flex-row sm:items-end">
        <label className={`${LABEL} flex-1`}>
          إضافة قيد يدوي موثّق (اختبار/ملاحظة إدارية)
          <input value={detail} onChange={(e) => setDetail(e.target.value)} className={FIELD} placeholder="مثال: اعتماد تسوية مخزون فرع مدينة نصر" />
        </label>
        <button type="submit" className={BTN_GHOST}>تسجيل القيد</button>
      </form>

      {trail.length === 0 ? (
        <EmptyState icon="⛓️" text="السلسلة فارغة — أي إجراء في لوحة SaaS سيضيف أول قيد موقّع تلقائيًا." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full min-w-[680px] text-right text-[11px]">
            <thead className="bg-white/[0.04] text-zinc-400">
              <tr>
                <th className="px-3 py-2 font-bold">#</th>
                <th className="px-3 py-2 font-bold">التوقيت</th>
                <th className="px-3 py-2 font-bold">المنفّذ</th>
                <th className="px-3 py-2 font-bold">الإجراء</th>
                <th className="px-3 py-2 font-bold">التفاصيل</th>
                <th className="px-3 py-2 font-bold">الهاش</th>
              </tr>
            </thead>
            <tbody>
              {trail.map((e) => (
                <tr key={e.seq} className="border-t border-white/5 hover:bg-white/[0.02]">
                  <td className="px-3 py-2 font-mono text-zinc-500">{e.seq}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-zinc-400">{fmtDate(e.ts)}</td>
                  <td className="px-3 py-2 font-bold text-zinc-300">{e.actor}</td>
                  <td className="px-3 py-2"><span className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">{e.action}</span></td>
                  <td className="px-3 py-2 text-zinc-300">{e.detail}</td>
                  <td className="px-3 py-2 font-mono text-[10px] text-zinc-500" dir="ltr" title={e.hash}>{e.hash.slice(0, 12)}…</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <MsgLine msg={msg} />
    </FeatureCard>
  );
}
