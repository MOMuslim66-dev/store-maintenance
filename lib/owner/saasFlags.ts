// بوابة التفعيل (Feature Flags) — يملكها صاحب المنصة فقط من /owner.
// المفتاح يبقى في نطاق المالك (bebo_owner_saas_*) ولا يكتب فيه /admin إطلاقًا؛
// لوحة الفريق تقرأه فقط لتحديد الوحدات الظاهرة.

import { readSaasJson, writeSaasJson, removeSaasKey } from "./saasStore";
import { SAAS_MODULES, type SaasModuleId } from "@/lib/saasAccess";

export const SAAS_FLAGS_KEY = "bebo_owner_saas_feature_flags_v1";

export type SaasFeatureFlags = Record<SaasModuleId, boolean>;

/** القيم الافتراضية: كل الوحدات القابلة للتفعيل مفتوحة للفريق (المالك يقدر يغلق أي واحدة). */
export function getSaasFeatureFlags(): SaasFeatureFlags {
  const raw = readSaasJson<Partial<Record<SaasModuleId, boolean>>>(SAAS_FLAGS_KEY, {});
  const safe = raw && typeof raw === "object" ? raw : {};
  const out = {} as SaasFeatureFlags;
  for (const m of SAAS_MODULES) {
    out[m.id] = m.flagGated ? (typeof safe[m.id] === "boolean" ? Boolean(safe[m.id]) : true) : true;
  }
  return out;
}

/** فتح/غلق وحدة للفريق. الوحدات السيادية غير القابلة للتفعيل تُرفض. */
export function setSaasFeatureFlag(
  moduleId: SaasModuleId,
  enabled: boolean
): { ok: boolean; message: string } {
  const meta = SAAS_MODULES.find((m) => m.id === moduleId);
  if (!meta) return { ok: false, message: "وحدة غير معروفة." };
  if (!meta.flagGated) {
    return { ok: false, message: `«${meta.title}» وحدة سيادية للمالك ولا تخضع لبوابة التفعيل.` };
  }
  const next = getSaasFeatureFlags();
  next[moduleId] = Boolean(enabled);
  if (!writeSaasJson(SAAS_FLAGS_KEY, next)) {
    return { ok: false, message: "تعذّر حفظ بوابة التفعيل." };
  }
  return {
    ok: true,
    message: `«${meta.title}» ${enabled ? "مفعّلة الآن للفريق" : "مخفية عن الفريق"}.`,
  };
}

export function resetSaasFeatureFlags(): void {
  removeSaasKey(SAAS_FLAGS_KEY);
}

export function countEnabledFlagModules(flags: SaasFeatureFlags = getSaasFeatureFlags()): number {
  return SAAS_MODULES.filter((m) => m.flagGated && flags[m.id]).length;
}
