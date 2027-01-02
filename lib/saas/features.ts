// Server helpers للتحقق من مميزات المستأجر (Tenant Entitlements).

import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";
import { getCurrentSupabaseUser, type SupabaseUserContext } from "@/lib/saas/session";
import type { EntitlementSource, FeatureDefinition, TenantEntitlement } from "@/lib/saas/types";

export type { EntitlementSource, FeatureDefinition, TenantEntitlement };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string | null | undefined): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

function getPrivilegedOrSessionClient() {
  return createSupabaseAdminClient();
}

/**
 * هل الميزة مفعّلة فعلياً لهذا المستأجر؟
 * - تقرأ من tenant_entitlements على السيرفر (وليست من localStorage).
 * - تفشل مغلقة (false) عند أي خطأ أو عدم إعداد.
 * استخدمها في بداية Server Actions و API Routes:
 *
 *   if (!(await hasTenantFeature(tenantId, "shipping"))) {
 *     return Response.json({ error: "feature_disabled" }, { status: 403 });
 *   }
 */
export async function hasTenantFeature(tenantId: string, featureKey: string): Promise<boolean> {
  if (!isValidUuid(tenantId) || !featureKey) return false;

  const admin = createSupabaseAdminClient();
  const supabase = admin ?? (await createSupabaseServerClient());
  if (!supabase) return false;

  try {
    const { data, error } = await supabase
      .from("tenant_entitlements")
      .select("enabled")
      .eq("tenant_id", tenantId)
      .eq("feature_key", featureKey)
      .maybeSingle();

    if (error || !data) return false;
    return data.enabled === true;
  } catch {
    return false;
  }
}

/**
 * نفس الدالة لكن ترمي خطأ واضحاً لتسهيل استخدامها في Server Actions.
 */
export async function requireTenantFeature(
  tenantId: string,
  featureKey: string
): Promise<{ ok: true } | { ok: false; error: "feature_disabled" | "feature_error" }> {
  if (!isValidUuid(tenantId) || !featureKey) return { ok: false, error: "feature_error" };
  const enabled = await hasTenantFeature(tenantId, featureKey);
  return enabled ? { ok: true } : { ok: false, error: "feature_disabled" };
}

/**
 * جلب كل مفاتيح المميزات المفعّلة لمستأجر (لتمريرها لواجهة /admin وإخفاء/قفل التبويبات).
 */
export async function getTenantEnabledFeatureKeys(tenantId: string): Promise<string[]> {
  if (!isValidUuid(tenantId)) return [];

  const admin = createSupabaseAdminClient();
  const supabase = admin ?? (await createSupabaseServerClient());
  if (!supabase) return [];

  try {
    const { data, error } = await supabase
      .from("tenant_entitlements")
      .select("feature_key")
      .eq("tenant_id", tenantId)
      .eq("enabled", true);

    if (error || !Array.isArray(data)) return [];
    return data
      .map((row) => (typeof row?.feature_key === "string" ? row.feature_key : ""))
      .filter(Boolean);
  } catch {
    return [];
  }
}

export interface AdminFeatureContext {
  ctx: SupabaseUserContext;
  features: Record<string, boolean>;
}

/**
 * للاستخدام في Server Component / Server Action الخاص بـ /admin:
 * يجلب tenant_id من جلسة المستخدم (app_metadata) وليس من مدخلات العميل.
 */
export async function getAdminFeatureContext(): Promise<AdminFeatureContext> {
  const ctx = await getCurrentSupabaseUser();
  if (!ctx.authenticated || !ctx.tenantId) {
    return { ctx, features: {} };
  }
  const enabledKeys = await getTenantEnabledFeatureKeys(ctx.tenantId);
  const features: Record<string, boolean> = {};
  for (const key of enabledKeys) features[key] = true;
  return { ctx, features };
}

/**
 * Helper لحماية Server Action بسياق جلسة المستخدم (يشتق tenant_id من الجلسة نفسها).
 */
export async function sessionHasFeature(
  featureKey: string
): Promise<{ allowed: boolean; ctx: SupabaseUserContext }> {
  const ctx = await getCurrentSupabaseUser();
  if (!ctx.authenticated || !ctx.tenantId) return { allowed: false, ctx };
  const allowed = await hasTenantFeature(ctx.tenantId, featureKey);
  return { allowed, ctx };
}

export function getPrivilegedFeatureClient() {
  return getPrivilegedOrSessionClient();
}
