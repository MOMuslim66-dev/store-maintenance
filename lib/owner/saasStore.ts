// أدوات التخزين المشتركة لوحدات منصة SaaS الخاصة بصاحب المشروع.
// - مفاتيح bebo_owner_saas_* = طبقة التحكم السيادية (المالك فقط يكتب فيها من /owner).
// - مفاتيح bebo_saas_*       = بيانات تشغيل المتجر (يشترك فيها المالك مع فريق /admin حسب الصلاحيات).
// - /admin لا يكتب أبداً في أي مفتاح يبدأ بـ bebo_owner_.

export const OWNER_SAAS_EVENT = "owner-saas-updated";

export function canUseSaasStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function readSaasJson<T>(key: string, fallback: T): T {
  if (!canUseSaasStorage()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return (parsed === null || parsed === undefined ? fallback : parsed) as T;
  } catch {
    return fallback;
  }
}

export function writeSaasJson(key: string, value: unknown, eventName = OWNER_SAAS_EVENT): boolean {
  if (!canUseSaasStorage()) return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    return false;
  }
  emitSaas(eventName);
  return true;
}

export function removeSaasKey(key: string): boolean {
  if (!canUseSaasStorage()) return false;
  try {
    window.localStorage.removeItem(key);
  } catch {
    return false;
  }
  emitSaas();
  return true;
}

export function emitSaas(eventName = OWNER_SAAS_EVENT): void {
  if (!canUseSaasStorage()) return;
  try {
    window.dispatchEvent(new Event(eventName));
    if (eventName !== "owner-arch-updated") {
      window.dispatchEvent(new Event("owner-arch-updated"));
    }
  } catch {
    // تجاهل أخطاء البيئة
  }
}

export function saasId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** بصمة FNV-1a 32-bit (للمفاتيح وسلسلة التدقيق — ليست تشفيرًا). */
export function fnv1a(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function chainHash(input: string): string {
  const a = fnv1a(`${input}::a`);
  const b = fnv1a(`${input}::b|${a}`);
  return `${a}${b}`;
}

export function roundMoney(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function cleanStr(value: unknown, max: number, fallback = ""): string {
  if (typeof value !== "string") return fallback;
  const s = value.trim().slice(0, max);
  return s || fallback;
}

export function isSafeHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}
