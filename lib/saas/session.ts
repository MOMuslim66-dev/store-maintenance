// سياق جلسة Supabase للمستخدم الحالي (يُقرأ من app_metadata فقط).

import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";

export interface SupabaseUserContext {
  configured: boolean;
  authenticated: boolean;
  userId: string | null;
  email: string | null;
  role: string | null;
  tenantId: string | null;
  planKey: string | null;
}

const EMPTY_CONTEXT: SupabaseUserContext = {
  configured: false,
  authenticated: false,
  userId: null,
  email: null,
  role: null,
  tenantId: null,
  planKey: null,
};

function readString(meta: Record<string, unknown> | undefined, key: string): string | null {
  const value = meta?.[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/**
 * يقرأ المستخدم من جلسة Supabase عبر cookies ويتحقق منها باستخدام auth.getUser().
 */
export async function getCurrentSupabaseUser(): Promise<SupabaseUserContext> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return EMPTY_CONTEXT;

  const { data, error } = await supabase.auth.getUser();
  const user = data?.user;
  if (error || !user) {
    return { ...EMPTY_CONTEXT, configured: true };
  }

  const appMeta = (user.app_metadata || {}) as Record<string, unknown>;
  return {
    configured: true,
    authenticated: true,
    userId: user.id,
    email: user.email ?? null,
    role: readString(appMeta, "role"),
    tenantId: readString(appMeta, "tenant_id"),
    planKey: readString(appMeta, "plan_key") || readString(appMeta, "plan"),
  };
}

/**
 * حماية إضافية (defense-in-depth) بجانب RLS: يجب أن يكون المستخدم platform owner.
 */
export async function requirePlatformOwner(): Promise<SupabaseUserContext | null> {
  const ctx = await getCurrentSupabaseUser();
  if (!ctx.authenticated || ctx.role !== "owner") return null;
  return ctx;
}

/**
 * Admin / General Manager فقط لتحديثات النظام.
 */
export async function requireReleaseReader(): Promise<SupabaseUserContext | null> {
  const ctx = await getCurrentSupabaseUser();
  if (!ctx.authenticated) return null;
  if (ctx.role !== "admin" && ctx.role !== "general_manager") return null;
  return ctx;
}

export function isOwnerRole(role: string | null | undefined): boolean {
  return role === "owner";
}

export function isReleaseReaderRole(role: string | null | undefined): boolean {
  return role === "admin" || role === "general_manager";
}

export { createSupabaseAdminClient };
