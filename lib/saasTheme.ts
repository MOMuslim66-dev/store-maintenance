// تطبيق «مظهر فقط» لقالب Blueprint على واجهة المتجر — ضمن صلاحية المصمم/منسق الموقع.
// يكتب في تخزين تصميم الواجهة (bebo_masr_design_studio_v1) فقط ولا يقترب من مفاتيح المالك
// ولا ينشئ سجلات نشر أو يعيد تسمية مساحة العمل (هذه صلاحيات المالك في /owner).

import { STORAGE_EVENTS, STORAGE_KEYS } from "@/lib/storagekeys";

export interface BlueprintThemeInput {
  id: string;
  name: string;
  workspaceName: string;
  accentColor: string;
}

function isHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{3,8}$/.test(value);
}

export function readStorefrontTheme(): { headerTitle?: string; logoUrl?: string; primaryColor?: string } {
  if (typeof window === "undefined" || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.STOREFRONT_DESIGN);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as { headerTitle?: string; logoUrl?: string; primaryColor?: string };
    }
  } catch {
    // تجاهل البيانات التالفة
  }
  return {};
}

export function applyBlueprintTheme(
  blueprint: BlueprintThemeInput
): { ok: boolean; message: string } {
  if (!blueprint || !isHexColor(blueprint.accentColor)) {
    return { ok: false, message: "لون القالب غير صالح." };
  }
  if (typeof window === "undefined" || !window.localStorage) {
    return { ok: false, message: "التخزين غير متاح." };
  }
  const current = readStorefrontTheme();
  const next = {
    ...current,
    headerTitle: current.headerTitle?.trim() || blueprint.workspaceName,
    primaryColor: blueprint.accentColor,
  };
  try {
    window.localStorage.setItem(STORAGE_KEYS.STOREFRONT_DESIGN, JSON.stringify(next));
    window.dispatchEvent(new Event(STORAGE_EVENTS.STOREFRONT_DESIGN_UPDATED));
  } catch {
    return { ok: false, message: "تعذّر حفظ مظهر المتجر." };
  }
  return {
    ok: true,
    message: `تم تطبيق مظهر «${blueprint.name}» على واجهة المتجر (اللون الأساسي ${blueprint.accentColor}).`,
  };
}
