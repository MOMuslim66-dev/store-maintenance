// عملاء Supabase على السيرفر فقط (Server Components / Server Actions / Route Handlers).
// لا تستورد هذا الملف من أي مكوّن "use client".

import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export function getSupabaseEnv() {
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  };
}

export function isSupabaseConfigured(): boolean {
  const { url, anonKey } = getSupabaseEnv();
  return Boolean(url && anonKey);
}

export function isSupabaseAdminConfigured(): boolean {
  const { url, serviceRoleKey } = getSupabaseEnv();
  return Boolean(url && serviceRoleKey);
}

/**
 * عميل Supabase مربوط بجلسة المستخدم (cookies) — يحترم RLS بالكامل.
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient | null> {
  const { url, anonKey } = getSupabaseEnv();
  if (!url || !anonKey) return null;

  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // يُتجاهل داخل Server Components؛ تحديث الجلسة يتم عبر middleware/route.
        }
      },
    },
  });
}

/**
 * عميل Service Role — يتجاوز RLS. يُستخدم فقط في:
 *  - hasTenantFeature لحماية Server Actions / API Routes
 *  - Webhook الشراء الداخلي
 *  - قراءة المميزات المفعلة لتمريرها لـ /admin
 * لا تسرّب هذا العميل أو مفتاحه إلى الواجهة أبداً.
 */
export function createSupabaseAdminClient(): SupabaseClient | null {
  const { url, serviceRoleKey } = getSupabaseEnv();
  if (!url || !serviceRoleKey) return null;

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
