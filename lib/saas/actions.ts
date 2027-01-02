"use server";

// Server Actions لميزات SaaS الحقيقية (Supabase):
// - إدارة المميزات والـ Override اليدوي من /owner
// - نشر تحديثات النظام من /owner
// - جلب/تسجيل الاطلاع على التحديثات من /admin (Admin/GM فقط)
// كل عملية تتحقق من الجلسة على السيرفر + RLS + Trigger التدقيق.

import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import {
  getCurrentSupabaseUser,
  requirePlatformOwner,
  requireReleaseReader,
} from "@/lib/saas/session";
import { isValidUuid } from "@/lib/saas/features";
import {
  getAdminReleaseState,
  markAllReleasesReadForCurrentUser,
  markReleaseReadForCurrentUser,
} from "@/lib/saas/releases";
import type {
  AdminReleaseState,
  AppRelease,
  AuditLogEntry,
  FeatureDefinition,
  OwnerFeatureOverview,
  OwnerReleasesState,
  ReleaseRole,
  ReleaseScope,
  TenantEntitlement,
} from "@/lib/saas/types";
import { getAdminFeatureContext } from "@/lib/saas/features";

const FEATURE_KEY_RE = /^[a-z0-9][a-z0-9_.-]{1,63}$/;
const ALLOWED_RELEASE_ROLES: ReleaseRole[] = ["general_manager", "admin"];

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/* ============================ /owner — Entitlements ============================ */

export async function fetchOwnerFeatureOverview(
  tenantIdInput: string
): Promise<OwnerFeatureOverview> {
  const empty: OwnerFeatureOverview = {
    configured: isSupabaseConfigured(),
    authenticated: false,
    isOwner: false,
    features: [],
    entitlements: [],
    auditLogs: [],
  };

  const ctx = await getCurrentSupabaseUser();
  if (!ctx.configured) {
    return { ...empty, configured: false, message: "Supabase غير مُهيأ بعد." };
  }
  if (!ctx.authenticated) {
    return { ...empty, configured: true, message: "سجّل الدخول عبر Supabase أولاً." };
  }
  if (ctx.role !== "owner") {
    return {
      ...empty,
      configured: true,
      authenticated: true,
      message: "هذه اللوحة متاحة فقط لدور platform owner (app_metadata.role = owner).",
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { ...empty, configured: false, message: "Supabase غير مُهيأ بعد." };
  }

  const tenantId = cleanText(tenantIdInput, 64);
  const tenantValid = isValidUuid(tenantId);

  const featuresPromise = supabase
    .from("features")
    .select("key,name,description,category,default_enabled,is_active,created_at,updated_at")
    .order("category", { ascending: true })
    .order("key", { ascending: true });

  const entitlementsPromise = tenantValid
    ? supabase
        .from("tenant_entitlements")
        .select("tenant_id,feature_key,enabled,source,updated_at,updated_by")
        .eq("tenant_id", tenantId)
    : Promise.resolve({ data: [], error: null });

  const auditPromise = tenantValid
    ? supabase
        .from("saas_audit_logs")
        .select("id,tenant_id,actor_user_id,actor_role,action,entity_type,entity_id,details,created_at")
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false })
        .limit(40)
    : Promise.resolve({ data: [], error: null });

  const [featuresRes, entitlementsRes, auditRes] = await Promise.all([
    featuresPromise,
    entitlementsPromise,
    auditPromise,
  ]);

  if (featuresRes.error) {
    return {
      ...empty,
      configured: true,
      authenticated: true,
      isOwner: true,
      message: "تعذّر تحميل قائمة المميزات — تأكد من تنفيذ SQL Migration.",
    };
  }

  return {
    configured: true,
    authenticated: true,
    isOwner: true,
    message: tenantId && !tenantValid ? "Tenant ID غير صالح (يجب أن يكون UUID)." : undefined,
    features: (Array.isArray(featuresRes.data) ? featuresRes.data : []) as unknown as FeatureDefinition[],
    entitlements: (Array.isArray(entitlementsRes.data) ? entitlementsRes.data : []) as unknown as TenantEntitlement[],
    auditLogs: (Array.isArray(auditRes.data) ? auditRes.data : []) as unknown as AuditLogEntry[],
  };
}

export async function setOwnerFeatureOverride(
  tenantIdInput: string,
  featureKeyInput: string,
  enabled: boolean
): Promise<{ ok: boolean; message: string }> {
  const ctx = await requirePlatformOwner();
  if (!ctx || !ctx.userId) {
    return { ok: false, message: "هذه العملية متاحة فقط لصاحب المنصة عبر جلسة Supabase." };
  }
  const tenantId = cleanText(tenantIdInput, 64);
  const featureKey = cleanText(featureKeyInput, 64);
  if (!isValidUuid(tenantId)) return { ok: false, message: "Tenant ID غير صالح." };
  if (!featureKey) return { ok: false, message: "مفتاح الميزة مطلوب." };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Supabase غير مُهيأ." };

  const { error } = await supabase.from("tenant_entitlements").upsert(
    {
      tenant_id: tenantId,
      feature_key: featureKey,
      enabled: Boolean(enabled),
      source: "manual_override",
      updated_by: ctx.userId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "tenant_id,feature_key" }
  );

  if (error) {
    return { ok: false, message: "تعذّر حفظ الـ Override (تحقق من الصلاحيات والمفتاح)." };
  }
  return {
    ok: true,
    message: `تم ${enabled ? "تفعيل" : "تعطيل"} «${featureKey}» يدوياً لهذا العميل (Manual Override) وتسجيله في سجل التدقيق.`,
  };
}

export async function clearOwnerFeatureOverride(
  tenantIdInput: string,
  featureKeyInput: string
): Promise<{ ok: boolean; message: string }> {
  const ctx = await requirePlatformOwner();
  if (!ctx) return { ok: false, message: "هذه العملية متاحة فقط لصاحب المنصة عبر جلسة Supabase." };
  const tenantId = cleanText(tenantIdInput, 64);
  const featureKey = cleanText(featureKeyInput, 64);
  if (!isValidUuid(tenantId) || !featureKey) {
    return { ok: false, message: "بيانات الطلب غير صالحة." };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Supabase غير مُهيأ." };

  const { error } = await supabase
    .from("tenant_entitlements")
    .delete()
    .eq("tenant_id", tenantId)
    .eq("feature_key", featureKey)
    .eq("source", "manual_override");

  if (error) return { ok: false, message: "تعذّر إلغاء الـ Override." };
  return {
    ok: true,
    message: "تم إلغاء الـ Override اليدوي؛ ستُطبَّق مميزات الخطة/الشراء تلقائياً عند المزامنة القادمة (Webhook).",
  };
}

export async function createFeatureDefinition(input: {
  key: string;
  name: string;
  description?: string;
  category?: string;
  defaultEnabled?: boolean;
}): Promise<{ ok: boolean; message: string; feature?: FeatureDefinition }> {
  const ctx = await requirePlatformOwner();
  if (!ctx) return { ok: false, message: "هذه العملية متاحة فقط لصاحب المنصة عبر جلسة Supabase." };

  const key = cleanText(input?.key, 64).toLowerCase();
  const name = cleanText(input?.name, 120);
  const description = cleanText(input?.description, 500);
  const category = cleanText(input?.category, 40) || "general";

  if (!FEATURE_KEY_RE.test(key)) {
    return { ok: false, message: "مفتاح الميزة يجب أن يكون بحروف إنجليزية صغيرة/أرقام/._- (2 إلى 64 حرفاً)." };
  }
  if (name.length < 2) return { ok: false, message: "اسم الميزة مطلوب." };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Supabase غير مُهيأ." };

  const { data, error } = await supabase
    .from("features")
    .insert({
      key,
      name,
      description,
      category,
      default_enabled: Boolean(input?.defaultEnabled),
      is_active: true,
    })
    .select("key,name,description,category,default_enabled,is_active")
    .single();

  if (error) {
    if (error.code === "23505") return { ok: false, message: "هذا المفتاح موجود بالفعل." };
    return { ok: false, message: "تعذّر إنشاء الميزة." };
  }
  return {
    ok: true,
    message: `تمت إضافة الميزة «${name}».`,
    feature: data as unknown as FeatureDefinition,
  };
}

/* ============================ /owner — Releases ============================ */

export async function fetchOwnerReleases(): Promise<OwnerReleasesState> {
  const ctx = await getCurrentSupabaseUser();
  if (!ctx.configured) {
    return { configured: false, authenticated: false, isOwner: false, releases: [] };
  }
  if (!ctx.authenticated || ctx.role !== "owner") {
    return {
      configured: true,
      authenticated: ctx.authenticated,
      isOwner: false,
      releases: [],
      message: "هذه اللوحة متاحة فقط لدور platform owner.",
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { configured: false, authenticated: true, isOwner: true, releases: [] };
  }

  const { data, error } = await supabase
    .from("app_releases")
    .select(
      "id,version,title,body_markdown,target_scope,target_plan,target_tenant_id,target_roles,published_at,created_at,updated_at"
    )
    .order("created_at", { ascending: false });

  if (error) {
    return {
      configured: true,
      authenticated: true,
      isOwner: true,
      releases: [],
      message: "تعذّر جلب التحديثات — تأكد من تنفيذ SQL Migration.",
    };
  }

  return {
    configured: true,
    authenticated: true,
    isOwner: true,
    releases: (Array.isArray(data) ? data : []) as unknown as AppRelease[],
  };
}

export async function publishAppRelease(input: {
  version: string;
  title: string;
  bodyMarkdown: string;
  targetScope: ReleaseScope;
  targetPlan?: string;
  targetTenantId?: string;
  targetRoles?: ReleaseRole[];
  publishNow?: boolean;
}): Promise<{ ok: boolean; message: string }> {
  const ctx = await requirePlatformOwner();
  if (!ctx || !ctx.userId) {
    return { ok: false, message: "النشر متاح فقط لصاحب المنصة عبر جلسة Supabase." };
  }

  const version = cleanText(input?.version, 40);
  const title = cleanText(input?.title, 160);
  const bodyMarkdown = cleanText(input?.bodyMarkdown, 20000);
  const scope: ReleaseScope =
    input?.targetScope === "plan" || input?.targetScope === "tenant" ? input.targetScope : "all";

  if (!version) return { ok: false, message: "رقم الإصدار مطلوب." };
  if (title.length < 2) return { ok: false, message: "عنوان التحديث مطلوب." };

  const rawRoles = Array.isArray(input?.targetRoles) ? input.targetRoles : [];
  const roles = Array.from(
    new Set(rawRoles.filter((r): r is ReleaseRole => ALLOWED_RELEASE_ROLES.includes(r)))
  );
  if (roles.length === 0) {
    return { ok: false, message: "اختر دوراً واحداً على الأقل (Admin / General Manager)." };
  }

  let targetPlan: string | null = null;
  let targetTenantId: string | null = null;
  if (scope === "plan") {
    targetPlan = cleanText(input?.targetPlan, 64);
    if (!targetPlan) return { ok: false, message: "حدد اسم الخطة المستهدفة." };
  } else if (scope === "tenant") {
    targetTenantId = cleanText(input?.targetTenantId, 64);
    if (!isValidUuid(targetTenantId)) {
      return { ok: false, message: "Tenant ID المستهدف يجب أن يكون UUID صالحاً." };
    }
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Supabase غير مُهيأ." };

  const publishNow = Boolean(input?.publishNow);
  const { error } = await supabase.from("app_releases").insert({
    version,
    title,
    body_markdown: bodyMarkdown,
    target_scope: scope,
    target_plan: targetPlan,
    target_tenant_id: targetTenantId,
    target_roles: roles,
    published_at: publishNow ? new Date().toISOString() : null,
    created_by: ctx.userId,
  });

  if (error) {
    if (error.code === "23505") return { ok: false, message: "رقم الإصدار مستخدم بالفعل." };
    return { ok: false, message: "تعذّر حفظ التحديث — تحقق من الصلاحيات." };
  }
  return {
    ok: true,
    message: publishNow
      ? `تم نشر التحديث ${version} للمستخدمين المستهدفين.`
      : `تم حفظ التحديث ${version} كمسودة (لم يُنشر بعد).`,
  };
}

/* ============================ /admin — Releases & Entitlements ============================ */

export async function fetchAdminReleaseStateAction(): Promise<AdminReleaseState> {
  return getAdminReleaseState();
}

export async function markAdminReleaseReadAction(
  releaseId: string
): Promise<{ ok: boolean; message: string; releaseId?: string; readAt?: string }> {
  const ctx = await requireReleaseReader();
  if (!ctx) {
    return { ok: false, message: "هذه العملية متاحة فقط لحساب Admin أو General Manager." };
  }
  return markReleaseReadForCurrentUser(cleanText(releaseId, 64));
}

export async function markAllAdminReleasesReadAction(): Promise<{
  ok: boolean;
  message: string;
  count: number;
}> {
  const ctx = await requireReleaseReader();
  if (!ctx) {
    return { ok: false, message: "هذه العملية متاحة فقط لحساب Admin أو General Manager.", count: 0 };
  }
  return markAllReleasesReadForCurrentUser();
}

/**
 * تمرير المميزات المفعّلة لـ /admin من قاعدة البيانات (وليست localStorage).
 * تعتمد على tenant_id الموجود في جلسة Supabase (app_metadata) ولا تقبل tenant_id من العميل.
 */
export async function fetchAdminEntitlementFeaturesAction(): Promise<{
  configured: boolean;
  authenticated: boolean;
  tenantId: string | null;
  features: Record<string, boolean>;
}> {
  const { ctx, features } = await getAdminFeatureContext();
  return {
    configured: ctx.configured,
    authenticated: ctx.authenticated,
    tenantId: ctx.tenantId,
    features,
  };
}
