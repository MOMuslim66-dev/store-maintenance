"use client";

// مساحة عمل الفريق داخل /admin: تعرض فقط وحدات SaaS التي:
// 1) يسمح بها دور الموظف (مصفوفة الصلاحيات في lib/saasAccess.ts)، و
// 2) فعّلها صاحب المنصة من بوابة Feature Flags في /owner.
// لا تُعرض أي وحدة سيادية هنا، ولا تُكتب أي مفاتيح bebo_owner_* من هذه المساحة.

import React from "react";
import { getSaasFeatureFlags } from "@/lib/owner/saasFlags";
import {
  SAAS_ROLE_META,
  getVisibleSaasModules,
  mapAdminRoleToSaasRole,
  resolveSaasModulesForRole,
  type SaasModuleId,
} from "@/lib/saasAccess";
import { EmptyState, Pill, fmtNum, useSaasTick } from "@/components/owner/saas/SaasUi";
import { ApiKeysPanel, CurrencyTaxPanel, MerchPanel, WebhookIdempotencyPanel } from "@/components/owner/saas/CommercePanels";
import { AbandonedCartsPanel, GranularPermsPanel, LoyaltyPanel, ShippingPanel } from "@/components/owner/saas/GrowthPanels";
import { EInvoicingPanel, MediaCdnPanel } from "@/components/owner/saas/IntelligencePanels";
import {
  BlueprintThemePicker,
  CapabilitiesView,
  SalesCartReminderWidget,
  SalesLoyaltyWidget,
  SalesTaxCalculator,
  TenantUsageCard,
} from "./saas/RoleMiniPanels";

export default function SaasWorkspace({
  roleKey,
  isGM,
  flags: flagsOverride,
  dbGated = false,
}: {
  roleKey: string;
  isGM: boolean;
  /** خريطة التفعيل الفعّالة (من Supabase إن وُجد اتصال، وإلا من بوابة المالك المحلية). */
  flags?: Partial<Record<SaasModuleId, boolean>>;
  /** true = التفعيل مقروء من tenant_entitlements في قاعدة البيانات (اشتراك العميل). */
  dbGated?: boolean;
}) {
  useSaasTick();
  const role = mapAdminRoleToSaasRole(roleKey, isGM);

  if (!role) {
    return (
      <div className="rounded-3xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-6">
        <EmptyState
          icon="🔒"
          text="دورك الحالي (صلاحيات مخصصة) لا يمنحك وصولًا لوحدات SaaS. تواصل مع المدير العام لتعيين دور أساسي مناسب."
        />
      </div>
    );
  }

  const flags = flagsOverride ?? getSaasFeatureFlags();
  const all = resolveSaasModulesForRole(role, flags);
  const visible = getVisibleSaasModules(role, flags);
  const hiddenModules = all.filter((r) => !r.enabled);
  const hiddenByOwner = hiddenModules.length;
  const roleMeta = SAAS_ROLE_META.find((r) => r.key === role);
  const ids = new Set(visible.map((v) => v.module.id));
  const showUsage = ids.has("tier") || ids.has("overage");

  return (
    <div className="space-y-5 text-right" dir="rtl">
      <section className="relative overflow-hidden rounded-3xl border border-emerald-400/20 bg-[#070b0d] p-5 sm:p-6">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(110%_110%_at_100%_0%,rgba(16,185,129,0.22)_0%,transparent_60%)]" />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-300 text-2xl text-zinc-950 shadow-lg">
              {roleMeta?.icon || "🧩"}
            </span>
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-400">
                Tenant Workspace • SaaS Modules
              </p>
              <h2 className="text-lg font-black text-white sm:text-xl">
                وحدات SaaS المسموحة لدورك: {roleMeta?.label || role}
              </h2>
              <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-zinc-400">
                {roleMeta?.scope}. تظهر لك فقط الوحدات التي فعّلها صاحب المنصة والمسموحة لدورك — الوحدات السيادية
                (القوالب، النطاقات، الدعم، الشرائح، الفوترة، التدقيق) تبقى في لوحة المالك.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Pill tone="emerald">{fmtNum(visible.length)} وحدة ظاهرة</Pill>
            {hiddenByOwner > 0 && (
              <Pill tone="amber">
                {fmtNum(hiddenByOwner)} {dbGated ? "غير مفعّلة في الاشتراك" : "مغلقة من المالك"}
              </Pill>
            )}
            {dbGated && <Pill tone="sky">مصدر التفعيل: Supabase</Pill>}
          </div>
        </div>
      </section>

      {hiddenModules.length > 0 && (
        <div className="rounded-2xl border border-amber-400/20 bg-amber-500/[0.05] p-4">
          <p className="text-xs font-black text-amber-200">
            {dbGated
              ? "وحدات ضمن دورك لكنها غير مفعّلة/غير مشتراة لهذا المتجر:"
              : "وحدات ضمن دورك لكن المالك أغلقها من بوابة التفعيل:"}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {hiddenModules.map((r) => (
              <span
                key={r.module.id}
                className="inline-flex items-center gap-1 rounded-full border border-amber-400/25 bg-black/30 px-2.5 py-1 text-[10px] font-bold text-amber-200/80"
              >
                <span aria-hidden="true">🔒</span>
                {r.module.icon} {r.module.title}
              </span>
            ))}
          </div>
        </div>
      )}

      {visible.length === 0 && (
        <div className="rounded-3xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-6">
          <EmptyState
            icon="🔒"
            text={
              dbGated
                ? "لا توجد وحدات SaaS مفعّلة في اشتراك هذا المتجر لدورك حاليًا. تواصل مع صاحب المنصة (Owner) لتفعيلها."
                : "لا توجد وحدات SaaS مفعّلة لدورك حاليًا. فعّل ما تحتاجه من صاحب المنصة (Owner)."
            }
          />
        </div>
      )}

      {ids.has("webhooks") && <WebhookIdempotencyPanel />}
      {ids.has("apikeys") && <ApiKeysPanel />}
      {ids.has("currency") && (role === "general_manager" ? <CurrencyTaxPanel /> : <SalesTaxCalculator />)}
      {ids.has("merch") && <MerchPanel />}
      {ids.has("carts") && (role === "general_manager" ? <AbandonedCartsPanel /> : <SalesCartReminderWidget />)}
      {ids.has("loyalty") && (role === "general_manager" ? <LoyaltyPanel /> : <SalesLoyaltyWidget />)}
      {ids.has("shipping") && <ShippingPanel canManageCarriers={false} />}
      {ids.has("permissions") &&
        (role === "general_manager" ? <GranularPermsPanel /> : <CapabilitiesView granularRole="technician" />)}
      {ids.has("blueprints") && <BlueprintThemePicker />}
      {ids.has("cdn") && <MediaCdnPanel />}
      {ids.has("einvoice") && <EInvoicingPanel />}
      {showUsage && <TenantUsageCard showOverage={ids.has("overage")} />}
    </div>
  );
}
