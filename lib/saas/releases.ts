// Server helpers لتحديثات النظام (Release Notes) — Admin / General Manager فقط.

import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  isReleaseReaderRole,
  requireReleaseReader,
  type SupabaseUserContext,
} from "@/lib/saas/session";
import type { AdminRelease, AdminReleaseState, ReleaseRole } from "@/lib/saas/types";

function mapReleaseRow(row: Record<string, unknown>, readAt: string | null): AdminRelease {
  const roles = Array.isArray(row.target_roles)
    ? (row.target_roles.filter((r): r is string => typeof r === "string") as ReleaseRole[])
    : [];
  return {
    id: String(row.id || ""),
    version: String(row.version || ""),
    title: String(row.title || ""),
    body_markdown: String(row.body_markdown || ""),
    target_scope:
      row.target_scope === "plan" || row.target_scope === "tenant" ? row.target_scope : "all",
    target_plan: typeof row.target_plan === "string" ? row.target_plan : null,
    target_tenant_id: typeof row.target_tenant_id === "string" ? row.target_tenant_id : null,
    target_roles: roles,
    published_at: typeof row.published_at === "string" ? row.published_at : null,
    created_at: typeof row.created_at === "string" ? row.created_at : undefined,
    updated_at: typeof row.updated_at === "string" ? row.updated_at : undefined,
    read_at: readAt,
  };
}

/**
 * يجلب التحديثات المنشورة الظاهرة للمستخدم الحالي + حالة القراءة.
 * RLS هي خط الدفاع الأول، وهذه الدالة تضيف تحققاً صريحاً من الدور.
 */
export async function getUnreadReleasesForCurrentUser(): Promise<{
  ctx: SupabaseUserContext;
  releases: AdminRelease[];
  unreadCount: number;
}> {
  const ctx = await requireReleaseReader();
  const supabase = await createSupabaseServerClient();
  if (!ctx || !ctx.userId || !supabase) {
    return {
      ctx: {
        configured: Boolean(supabase),
        authenticated: Boolean(ctx),
        userId: ctx?.userId ?? null,
        email: ctx?.email ?? null,
        role: ctx?.role ?? null,
        tenantId: ctx?.tenantId ?? null,
        planKey: ctx?.planKey ?? null,
      },
      releases: [],
      unreadCount: 0,
    };
  }

  const nowIso = new Date().toISOString();
  const { data: releaseRows, error: releaseError } = await supabase
    .from("app_releases")
    .select(
      "id,version,title,body_markdown,target_scope,target_plan,target_tenant_id,target_roles,published_at,created_at,updated_at"
    )
    .not("published_at", "is", null)
    .lte("published_at", nowIso)
    .order("published_at", { ascending: false });

  if (releaseError || !Array.isArray(releaseRows)) {
    return { ctx, releases: [], unreadCount: 0 };
  }

  const releaseIds = releaseRows.map((row) => String(row.id));
  const readsByRelease = new Map<string, string>();

  if (releaseIds.length > 0) {
    const { data: readRows } = await supabase
      .from("app_release_reads")
      .select("release_id,read_at")
      .eq("user_id", ctx.userId)
      .in("release_id", releaseIds);

    if (Array.isArray(readRows)) {
      for (const row of readRows) {
        if (typeof row.release_id === "string" && typeof row.read_at === "string") {
          readsByRelease.set(row.release_id, row.read_at);
        }
      }
    }
  }

  const releases = releaseRows.map((row) => {
    const id = String(row.id);
    return mapReleaseRow(row as Record<string, unknown>, readsByRelease.get(id) ?? null);
  });

  const unreadCount = releases.filter((r) => !r.read_at).length;
  return { ctx, releases, unreadCount };
}

/**
 * حالة كاملة جاهزة لمكوّن /admin.
 */
export async function getAdminReleaseState(): Promise<AdminReleaseState> {
  const { ctx, releases, unreadCount } = await getUnreadReleasesForCurrentUser();
  const configured = ctx.configured || Boolean(await createSupabaseServerClient());
  const allowed = isReleaseReaderRole(ctx.role) && ctx.authenticated;
  return {
    configured,
    allowed,
    role: ctx.role,
    unreadCount,
    releases,
    message: !configured
      ? "Supabase غير مُهيأ بعد."
      : !allowed
        ? "تحديثات النظام متاحة فقط لحساب Admin أو General Manager."
        : undefined,
  };
}

/**
 * تسجيل "تم الاطلاع" للمستخدم الحالي على تحديث منشور ومسموح له.
 */
export async function markReleaseReadForCurrentUser(
  releaseId: string
): Promise<{ ok: boolean; message: string; releaseId?: string; readAt?: string }> {
  const ctx = await requireReleaseReader();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Supabase غير مُهيأ بعد." };
  if (!ctx || !ctx.userId) {
    return { ok: false, message: "هذه العملية متاحة فقط لحساب Admin أو General Manager." };
  }
  if (!releaseId) return { ok: false, message: "معرّف التحديث غير صالح." };

  const readAt = new Date().toISOString();
  const { error } = await supabase
    .from("app_release_reads")
    .upsert(
      { release_id: releaseId, user_id: ctx.userId, read_at: readAt },
      { onConflict: "release_id,user_id" }
    );

  if (error) {
    return { ok: false, message: "تعذّر تسجيل الاطلاع (تحقق من صلاحياتك)." };
  }
  return { ok: true, message: "تم الاطلاع على التحديث.", releaseId, readAt };
}

/**
 * تحديد كل التحديثات الظاهرة كمقروءة للمستخدم الحالي.
 */
export async function markAllReleasesReadForCurrentUser(): Promise<{
  ok: boolean;
  message: string;
  count: number;
}> {
  const { ctx, releases } = await getUnreadReleasesForCurrentUser();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Supabase غير مُهيأ بعد.", count: 0 };
  if (!ctx.userId || !isReleaseReaderRole(ctx.role)) {
    return { ok: false, message: "هذه العملية متاحة فقط لحساب Admin أو General Manager.", count: 0 };
  }

  const unread = releases.filter((r) => !r.read_at);
  if (unread.length === 0) return { ok: true, message: "لا توجد تحديثات غير مقروءة.", count: 0 };

  const readAt = new Date().toISOString();
  const { error } = await supabase.from("app_release_reads").upsert(
    unread.map((r) => ({
      release_id: r.id,
      user_id: ctx.userId,
      read_at: readAt,
    })),
    { onConflict: "release_id,user_id" }
  );

  if (error) {
    return { ok: false, message: "تعذّر تحديد التحديثات كمقروءة.", count: 0 };
  }
  return { ok: true, message: "تم الاطلاع على كل التحديثات.", count: unread.length };
}
