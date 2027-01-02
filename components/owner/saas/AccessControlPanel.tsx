"use client";

// لوحة المالك: بوابة التفعيل (Feature Flags) + مصفوفة الصلاحيات لكل دور.
// المبدأ: المالك يملك التفعيل والحدود والبنية، والفريق يشغّل وحدات المتجر المفعّلة حسب دوره فقط.

import React, { useState } from "react";
import {
  getSaasFeatureFlags,
  resetSaasFeatureFlags,
  setSaasFeatureFlag,
} from "@/lib/owner/saasPlatform";
import {
  SAAS_MODULES,
  SAAS_ROLE_META,
  SAAS_ACCESS_LABELS,
  getRolesForModule,
  resolveSaasModulesForRole,
  type SaasModuleId,
} from "@/lib/saasAccess";
import {
  BTN_GHOST,
  MsgLine,
  Pill,
  ToggleRow,
  fmtNum,
  useSaasTick,
  type Msg,
  type Tone,
} from "./SaasUi";

const ROLE_TONE: Record<string, Tone> = {
  owner: "emerald",
  general_manager: "violet",
  maintenance_supervisor: "sky",
  warehouse_keeper: "amber",
  sales: "rose",
  website_coordinator: "fuchsia",
};

export default function AccessControlPanel() {
  useSaasTick();
  const [msg, setMsg] = useState<Msg>(null);
  const flags = getSaasFeatureFlags();
  const gated = SAAS_MODULES.filter((m) => m.flagGated);
  const enabledCount = gated.filter((m) => flags[m.id]).length;

  const toggleFlag = (id: SaasModuleId, next: boolean) => {
    const res = setSaasFeatureFlag(id, next);
    setMsg({ ok: res.ok, text: res.message });
  };

  const resetFlags = () => {
    resetSaasFeatureFlags();
    setMsg({ ok: true, text: "تمت إعادة فتح كل وحدات المتجر للفريق (حسب صلاحيات كل دور)." });
  };

  return (
    <section
      id="saas-access"
      className="scroll-mt-28 overflow-hidden rounded-3xl border border-amber-400/25 bg-gradient-to-b from-amber-400/[0.06] to-transparent"
    >
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 bg-black/20 px-5 py-4 sm:px-6">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-amber-400/25 bg-amber-500/10 text-xl">
            🚦
          </span>
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-amber-400">
              Owner Control • Feature Flags &amp; Roles
            </p>
            <h3 className="text-base font-extrabold text-white sm:text-lg">بوابة التفعيل وصلاحيات الفريق</h3>
            <p className="mt-0.5 max-w-2xl text-[11px] leading-relaxed text-zinc-400">
              أنت تملك <strong className="text-zinc-200">التفعيل والحدود والبنية</strong> (الوحدات السيادية تظهر لك وحدك في
              هذه اللوحة). الفريق في <code className="font-mono text-[10px] text-amber-300" dir="ltr">/admin</code> يرى فقط
              وحدات التشغيل المفعّلة والمسموحة لدوره — وأي وحدة تُقفلها هنا تختفي فورًا من عنده.
            </p>
          </div>
        </div>
        <Pill tone={enabledCount === gated.length ? "emerald" : enabledCount === 0 ? "rose" : "amber"}>
          {fmtNum(enabledCount)} / {fmtNum(gated.length)} وحدة مفعّلة للفريق
        </Pill>
      </header>

      <div className="space-y-6 p-5 sm:p-6">
        {/* 1) بوابة التفعيل */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-black text-zinc-200">وحدات المتجر الخاضعة لبوابة التفعيل</h4>
            <button type="button" onClick={resetFlags} className={BTN_GHOST}>
              إعادة فتح الكل
            </button>
          </div>
          <MsgLine msg={msg} />
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {gated.map((m) => {
              const roles = getRolesForModule(m.id)
                .filter((r) => r.role !== "owner")
                .map((r) => {
                  const meta = SAAS_ROLE_META.find((x) => x.key === r.role);
                  return `${meta?.label.split(" ")[0] || r.role} (${SAAS_ACCESS_LABELS[r.access]})`;
                });
              return (
                <ToggleRow
                  key={m.id}
                  checked={flags[m.id]}
                  onChange={(next) => toggleFlag(m.id, next)}
                  label={
                    <span>
                      <span className="me-1">{m.icon}</span>
                      {m.title}
                      <span className="ms-1.5 font-mono text-[9px] text-zinc-500">#{String(m.num).padStart(2, "0")}</span>
                    </span>
                  }
                  hint={
                    roles.length > 0
                      ? `تظهر لـ: ${roles.join(" • ")}`
                      : "خاصة بأثر المتجر على العميل النهائي (بدون لوحة لفريق العمل)"
                  }
                />
              );
            })}
          </div>
        </div>

        {/* 2) مصفوفة الأدوار */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-black text-zinc-200">من يرى ماذا؟ (مصفوفة الأدوار)</h4>
            <span className="text-[10px] font-bold text-zinc-500">
              الوحدات السيادية: {SAAS_MODULES.filter((m) => m.controlPlane).map((m) => String(m.num).padStart(2, "0")).join(" • ")}
            </span>
          </div>
          <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {SAAS_ROLE_META.map((role) => {
              const resolved = resolveSaasModulesForRole(role.key, flags);
              const visible = resolved.filter((r) => r.enabled).length;
              return (
                <div
                  key={role.key}
                  className={`flex flex-col gap-3 rounded-2xl border p-4 ${
                    role.key === "owner"
                      ? "border-emerald-400/30 bg-emerald-500/[0.05]"
                      : "border-white/10 bg-black/25"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.06] text-lg">{role.icon}</span>
                      <div>
                        <p className="text-xs font-black text-white">{role.label}</p>
                        <p className="text-[10px] leading-relaxed text-zinc-500">{role.scope}</p>
                      </div>
                    </div>
                    <Pill tone={ROLE_TONE[role.key] || "zinc"}>
                      {role.key === "owner" ? "كل الوحدات" : `${fmtNum(visible)} / ${fmtNum(resolved.length)}`
                      }
                    </Pill>
                  </div>
                  <div className="flex max-h-52 flex-wrap gap-1.5 overflow-y-auto pe-1">
                    {resolved.map((r) => (
                      <span
                        key={r.module.id}
                        title={`${r.module.title} — ${SAAS_ACCESS_LABELS[r.access]}`}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold ${
                          r.enabled
                            ? r.access === "manage"
                              ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
                              : r.access === "operate"
                                ? "border-sky-400/30 bg-sky-500/10 text-sky-200"
                                : "border-amber-400/30 bg-amber-500/10 text-amber-200"
                            : "border-white/10 bg-white/[0.02] text-zinc-500 line-through"
                        }`}
                      >
                        <span>{r.module.icon}</span>
                        <span>{r.module.title}</span>
                        <span className="opacity-70">· {SAAS_ACCESS_LABELS[r.access]}</span>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-[10px] leading-relaxed text-zinc-500">
            ملاحظة: الحسابات ذات الدور «صلاحيات مخصصة» لا تحصل على وحدات SaaS تلقائيًا. العمليات التي ينفّذها الفريق تُسجَّل
            في سجل التدقيق غير القابل للتعديل، وبيانات تشغيل المتجر محفوظة في نطاق{" "}
            <code className="font-mono text-[10px] text-zinc-300" dir="ltr">bebo_saas_*</code> منفصل عن نطاق مفاتيح المالك{" "}
            <code className="font-mono text-[10px] text-zinc-300" dir="ltr">bebo_owner_saas_*</code>.
          </p>
        </div>
      </div>
    </section>
  );
}
