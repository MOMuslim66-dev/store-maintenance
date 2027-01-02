// Supabase browser client (متجر عام — مفتاح anon فقط، يحترم RLS).
// لا تستورد هذا الملف من Server Components.

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

let cachedClient: SupabaseClient | null = null;

export function getSupabaseBrowserEnv() {
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
  };
}

export function isBrowserSupabaseConfigured(): boolean {
  const { url, anonKey } = getSupabaseBrowserEnv();
  return Boolean(url && anonKey);
}

/** يُرجع عميل Supabase للمتصفح أو null لو متغيرات البيئة غير مضبوطة. */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  const { url, anonKey } = getSupabaseBrowserEnv();
  if (!url || !anonKey) return null;
  if (!cachedClient) {
    cachedClient = createBrowserClient(url, anonKey);
  }
  return cachedClient;
}
