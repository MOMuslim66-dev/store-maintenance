// وحدات المالك المعمارية (7–15):
// 7) مركز النسخ الاحتياطي (schemaVersion + فحص السلامة + سنابشات).
// 8) Multi-tenant / White-label + Feature flags.
// 9) مصمم لوحة المالك (ترتيب/إخفاء الودجات + معاينة المقاسات) + مراقبة أخطاء الواجهة.
// 10) رادار الأخطاء + التليمتري + حجم التخزين + نسبة الترحيل من localStorage إلى API.
// 11) Webhooks / Outbox بتوقيع HMAC + سجل التسليم + إعادة المحاولة.
// 12) التراخيص والاشتراكات والحصص (Branches / Users / Tickets / Invoices / Storage).
// 13) محرك القواعد (عمولات/خصومات JSON مُتحقق منه) + قوالب الطباعة (فاتورة/إيصال).
// 14) بوابة الدعم + سجل التغييرات (What's new) + تقرير مشكلة جاهز للنسخ.
// 15) الحوكمة والأمان: مصفوفة RBAC + إخفاء PII + إلغاء جلسات الموظفين + قيود الوقت.
//
// كل شيء هنا يعمل على localStorage (نفس فلسفة باقي النظام) وقابل للنقل لاحقًا إلى API/DB.

const canUseStorage = (): boolean =>
  typeof window !== "undefined" && typeof window.localStorage !== "undefined";

function readJson<T>(key: string, fallback: T): T {
  if (!canUseStorage()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown, eventName?: string): boolean {
  if (!canUseStorage()) return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    if (eventName) window.dispatchEvent(new Event(eventName));
    return true;
  } catch {
    return false;
  }
}

function dispatch(name: string): void {
  if (!canUseStorage()) return;
  try {
    window.dispatchEvent(new Event(name));
  } catch {
    // تجاهل
  }
}

export const OWNER_ARCH_EVENT = "owner-arch-updated";

/* ============================ 8) Feature Flags ============================ */

export type FeatureFlagKey =
  | "store"
  | "maintenance"
  | "pettyCash"
  | "crm"
  | "inventoryIntel"
  | "backupCenter"
  | "webhooks"
  | "licensing"
  | "rulesEngine"
  | "telemetry"
  | "multiTenant";

export const FEATURE_FLAG_DEFS: { key: FeatureFlagKey; label: string; description: string }[] = [
  { key: "store", label: "المتجر الإلكتروني", description: "إظهار تبويب المتجر والمنتجات في الموقع." },
  { key: "maintenance", label: "تتبع الصيانة", description: "إظهار صفحة متابعة التذاكر للعملاء." },
  { key: "pettyCash", label: "الخزنة والمصروفات النثرية", description: "وحدة المصروفات اليومية والتقارير الشهرية." },
  { key: "crm", label: "CRM العملاء", description: "عملاء VIP والعملاء المنقطعون." },
  { key: "inventoryIntel", label: "ذكاء المخزون", description: "تنبيهات الحد الأدنى والمخزون الراكد." },
  { key: "backupCenter", label: "مركز النسخ الاحتياطي", description: "السنابشات وفحص السلامة." },
  { key: "webhooks", label: "Webhooks والأتمتة", description: "إرسال الأحداث للأنظمة الخارجية." },
  { key: "licensing", label: "التراخيص والحصص", description: "إدارة الاشتراك والحدود." },
  { key: "rulesEngine", label: "القواعد وقوالب الطباعة", description: "قواعد العمولات والخصومات وتصميم الإيصال." },
  { key: "telemetry", label: "رادار الأخطاء", description: "تسجيل أخطاء الواجهة والتقارير." },
  { key: "multiTenant", label: "الهوية المتعددة White-label", description: "إعدادات المستأجر والعلامة التجارية." },
];

export const DEFAULT_FEATURE_FLAGS: Record<FeatureFlagKey, boolean> = {
  store: true,
  maintenance: true,
  pettyCash: true,
  crm: true,
  inventoryIntel: true,
  backupCenter: true,
  webhooks: true,
  licensing: true,
  rulesEngine: true,
  telemetry: true,
  multiTenant: true,
};

const FEATURE_FLAGS_KEY = "bebo_owner_feature_flags_v1";

export function getFeatureFlags(): Record<FeatureFlagKey, boolean> {
  const raw = readJson<Partial<Record<FeatureFlagKey, boolean>>>(FEATURE_FLAGS_KEY, {});
  const flags = { ...DEFAULT_FEATURE_FLAGS };
  if (raw && typeof raw === "object") {
    for (const key of Object.keys(flags) as FeatureFlagKey[]) {
      if (typeof raw[key] === "boolean") flags[key] = Boolean(raw[key]);
    }
  }
  return flags;
}

export function setFeatureFlags(patch: Partial<Record<FeatureFlagKey, boolean>>): Record<FeatureFlagKey, boolean> {
  const next = { ...getFeatureFlags(), ...patch };
  writeJson(FEATURE_FLAGS_KEY, next, OWNER_ARCH_EVENT);
  dispatch("owner-feature-flags-updated");
  return next;
}

export function isFeatureEnabled(key: FeatureFlagKey): boolean {
  return getFeatureFlags()[key] !== false;
}

/* ============================ 15) سياسة الأمان و PII ============================ */

export interface SecurityPolicy {
  piiMasking: boolean;
  allowedFrom: string;
  allowedTo: string;
  allowedIps: string;
  staffRevokedAt: number | null;
}

const SECURITY_KEY = "bebo_owner_security_v1";
const DEFAULT_SECURITY: SecurityPolicy = {
  piiMasking: false,
  allowedFrom: "00:00",
  allowedTo: "23:59",
  allowedIps: "",
  staffRevokedAt: null,
};

export function getSecurityPolicy(): SecurityPolicy {
  const raw = readJson<Partial<SecurityPolicy>>(SECURITY_KEY, {});
  return {
    piiMasking: typeof raw.piiMasking === "boolean" ? raw.piiMasking : DEFAULT_SECURITY.piiMasking,
    allowedFrom: /^\d{2}:\d{2}$/.test(String(raw.allowedFrom || "")) ? String(raw.allowedFrom) : DEFAULT_SECURITY.allowedFrom,
    allowedTo: /^\d{2}:\d{2}$/.test(String(raw.allowedTo || "")) ? String(raw.allowedTo) : DEFAULT_SECURITY.allowedTo,
    allowedIps: typeof raw.allowedIps === "string" ? raw.allowedIps.slice(0, 300) : "",
    staffRevokedAt: typeof raw.staffRevokedAt === "number" ? raw.staffRevokedAt : null,
  };
}

export function saveSecurityPolicy(patch: Partial<SecurityPolicy>): SecurityPolicy {
  const next = { ...getSecurityPolicy(), ...patch };
  writeJson(SECURITY_KEY, next, OWNER_ARCH_EVENT);
  dispatch("owner-security-updated");
  return next;
}

export function isPiiMaskingEnabled(): boolean {
  return getSecurityPolicy().piiMasking;
}

function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(":").map((n) => Number(n) || 0);
  return h * 60 + m;
}

/** هل الوقت الحالي داخل نافذة السماح اليومية؟ (تدعم الفترات العابرة لمنتصف الليل) */
export function isWithinAllowedTimeWindow(now = new Date()): boolean {
  const policy = getSecurityPolicy();
  const from = minutesOf(policy.allowedFrom);
  const to = minutesOf(policy.allowedTo);
  if (from === to) return true;
  const current = now.getHours() * 60 + now.getMinutes();
  return from < to ? current >= from && current <= to : current >= from || current <= to;
}

/** إلغاء جلسات الموظفين (المتصفح الحالي): يمسح جلسة /admin وينهي الجلسات النشطة. */
export function revokeAllStaffSessions(): { revokedSessions: number } {
  if (!canUseStorage()) return { revokedSessions: 0 };
  try {
    const sessions = readJson<Array<{ status?: string; logoutAt?: string }>>("bebo_masr_work_sessions_v1", []);
    let revoked = 0;
    const now = new Date().toISOString();
    const next = Array.isArray(sessions)
      ? sessions.map((s) => {
          if (s && s.status === "active") {
            revoked += 1;
            return { ...s, status: "completed", logoutAt: s.logoutAt || now };
          }
          return s;
        })
      : [];
    window.localStorage.setItem("bebo_masr_work_sessions_v1", JSON.stringify(next));
    window.localStorage.removeItem("bebo_masr_session_v1");
    window.localStorage.removeItem("bebo_masr_session_heartbeat_v1");
    saveSecurityPolicy({ staffRevokedAt: Date.now() });
    dispatch("sessions-updated");
    dispatch("staff-updated");
    return { revokedSessions: revoked };
  } catch {
    return { revokedSessions: 0 };
  }
}

/* ============================ 15) مصفوفة RBAC ============================ */

export type RbacRole = "owner" | "admin" | "sales" | "tech";
export type RbacPermission =
  | "view_analytics"
  | "manage_products"
  | "manage_tickets"
  | "manage_staff"
  | "manage_expenses"
  | "view_reports"
  | "manage_settings"
  | "delete_records"
  | "view_audit"
  | "manage_webhooks";

export const RBAC_ROLES: { key: RbacRole; label: string }[] = [
  { key: "owner", label: "المالك" },
  { key: "admin", label: "مدير النظام" },
  { key: "sales", label: "مبيعات" },
  { key: "tech", label: "فني صيانة" },
];

export const RBAC_PERMISSIONS: { key: RbacPermission; label: string }[] = [
  { key: "view_analytics", label: "عرض التحليلات" },
  { key: "manage_products", label: "إدارة المنتجات" },
  { key: "manage_tickets", label: "إدارة التذاكر" },
  { key: "manage_staff", label: "إدارة الموظفين" },
  { key: "manage_expenses", label: "إدارة المصروفات" },
  { key: "view_reports", label: "عرض التقارير" },
  { key: "manage_settings", label: "تعديل الإعدادات" },
  { key: "delete_records", label: "حذف السجلات" },
  { key: "view_audit", label: "عرض سجل التدقيق" },
  { key: "manage_webhooks", label: "إدارة الويبهوكس" },
];

export const DEFAULT_RBAC_MATRIX: Record<RbacRole, Record<RbacPermission, boolean>> = {
  owner: {
    view_analytics: true, manage_products: true, manage_tickets: true, manage_staff: true,
    manage_expenses: true, view_reports: true, manage_settings: true, delete_records: true,
    view_audit: true, manage_webhooks: true,
  },
  admin: {
    view_analytics: true, manage_products: true, manage_tickets: true, manage_staff: true,
    manage_expenses: true, view_reports: true, manage_settings: true, delete_records: true,
    view_audit: true, manage_webhooks: false,
  },
  sales: {
    view_analytics: false, manage_products: false, manage_tickets: false, manage_staff: false,
    manage_expenses: false, view_reports: true, manage_settings: false, delete_records: false,
    view_audit: false, manage_webhooks: false,
  },
  tech: {
    view_analytics: false, manage_products: false, manage_tickets: true, manage_staff: false,
    manage_expenses: false, view_reports: false, manage_settings: false, delete_records: false,
    view_audit: false, manage_webhooks: false,
  },
};

const RBAC_KEY = "bebo_owner_rbac_v1";

export function getRbacMatrix(): Record<RbacRole, Record<RbacPermission, boolean>> {
  const raw = readJson<Partial<Record<RbacRole, Partial<Record<RbacPermission, boolean>>>>>(RBAC_KEY, {});
  const matrix = JSON.parse(JSON.stringify(DEFAULT_RBAC_MATRIX)) as Record<RbacRole, Record<RbacPermission, boolean>>;
  for (const role of Object.keys(matrix) as RbacRole[]) {
    for (const perm of Object.keys(matrix[role]) as RbacPermission[]) {
      const v = raw?.[role]?.[perm];
      if (typeof v === "boolean") matrix[role][perm] = v;
    }
  }
  return matrix;
}

export function setRbacPermission(role: RbacRole, perm: RbacPermission, allowed: boolean): void {
  const matrix = getRbacMatrix();
  matrix[role][perm] = allowed;
  writeJson(RBAC_KEY, matrix, OWNER_ARCH_EVENT);
}

export function resetRbacMatrix(): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.removeItem(RBAC_KEY);
    dispatch(OWNER_ARCH_EVENT);
  } catch {
    // تجاهل
  }
}

/* ============================ 10) التخزين ونسبة الترحيل ============================ */

export interface StorageUsage {
  totalBytes: number;
  quotaBytes: number;
  usedPct: number;
  keys: { key: string; bytes: number }[];
}

const STORAGE_QUOTA_ESTIMATE = 5 * 1024 * 1024; // 5MB تقريبًا لحد localStorage الشائع

export function getStorageUsage(): StorageUsage {
  if (!canUseStorage()) return { totalBytes: 0, quotaBytes: STORAGE_QUOTA_ESTIMATE, usedPct: 0, keys: [] };
  const keys: { key: string; bytes: number }[] = [];
  let total = 0;
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      const value = window.localStorage.getItem(key) || "";
      // UTF-16 تقريبًا = حرفان لكل بايت
      const bytes = (key.length + value.length) * 2;
      total += bytes;
      keys.push({ key, bytes });
    }
  } catch {
    // تجاهل
  }
  keys.sort((a, b) => b.bytes - a.bytes);
  return {
    totalBytes: total,
    quotaBytes: STORAGE_QUOTA_ESTIMATE,
    usedPct: Math.min(100, Math.round((total / STORAGE_QUOTA_ESTIMATE) * 1000) / 10),
    keys,
  };
}

export function formatBytes(bytes: number): string {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

/** وحدات البيانات: مصدرها الحالي localStorage أم API (بعد الترحيل). */
export const MIGRATION_MODULES: { key: string; label: string; source: "local" | "api" }[] = [
  { key: "store", label: "المنتجات والأقسام", source: "local" },
  { key: "orders", label: "طلبات المتجر", source: "local" },
  { key: "tickets", label: "تذاكر الصيانة", source: "local" },
  { key: "customers", label: "حسابات العملاء", source: "local" },
  { key: "staff", label: "الموظفون والصلاحيات", source: "local" },
  { key: "leaves", label: "الإجازات", source: "local" },
  { key: "inventory", label: "المخازن وقطع الغيار", source: "local" },
  { key: "sales", label: "سجل المبيعات والعمولات", source: "local" },
  { key: "expenses", label: "الخزنة والمصروفات", source: "local" },
  { key: "audit", label: "سجل التدقيق", source: "local" },
  { key: "webhooks", label: "الويبهوكس (Outbox)", source: "local" },
  { key: "designer", label: "إعدادات التصميم", source: "local" },
];

export const SCHEMA_VERSION = 3;
const MIGRATION_KEY = "bebo_owner_migration_v1";

export interface MigrationInfo {
  schemaVersion: number;
  lastMigrationAt: string | null;
  migratedModules: number;
  totalModules: number;
  ratioPct: number;
  modules: typeof MIGRATION_MODULES;
}

export function getMigrationInfo(): MigrationInfo {
  const raw = readJson<{ lastMigrationAt?: string; schemaVersion?: number }>(MIGRATION_KEY, {});
  const migrated = MIGRATION_MODULES.filter((m) => m.source === "api").length;
  return {
    schemaVersion: SCHEMA_VERSION,
    lastMigrationAt: typeof raw.lastMigrationAt === "string" ? raw.lastMigrationAt : null,
    migratedModules: migrated,
    totalModules: MIGRATION_MODULES.length,
    ratioPct: Math.round((migrated / MIGRATION_MODULES.length) * 100),
    modules: MIGRATION_MODULES,
  };
}

export function markMigrationCheckpoint(): void {
  writeJson(MIGRATION_KEY, { schemaVersion: SCHEMA_VERSION, lastMigrationAt: new Date().toISOString() }, OWNER_ARCH_EVENT);
}

/* ============================ 7) النسخ الاحتياطي والسنابشات ============================ */

const SNAPSHOTS_KEY = "bebo_owner_snapshots_v1";
const MAX_SNAPSHOTS = 5;
const SNAPSHOT_EXCLUDED_PREFIXES = [
  "bebo_owner_session_v1",
  "bebo_owner_lock_v1",
  "bebo_owner_credentials_v1",
  "bebo_owner_snapshots_v1",
  "bebo_masr_session_v1",
  "bebo_masr_customer_session_v1",
  "bebo_masr_session_heartbeat_v1",
];

function isSnapshotExcluded(key: string): boolean {
  return SNAPSHOT_EXCLUDED_PREFIXES.includes(key);
}

export interface SnapshotMeta {
  id: string;
  label: string;
  createdAt: string;
  createdAtMs: number;
  keysCount: number;
  bytes: number;
}

interface StoredSnapshot {
  meta: SnapshotMeta;
  data: Record<string, string>;
}

function readSnapshotsRaw(): StoredSnapshot[] {
  const raw = readJson<unknown>(SNAPSHOTS_KEY, []);
  if (!Array.isArray(raw)) return [];
  const list: StoredSnapshot[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const snap = item as Partial<StoredSnapshot>;
    if (!snap.meta || typeof snap.meta.id !== "string" || !snap.meta.id) continue;
    if (!snap.data || typeof snap.data !== "object" || Array.isArray(snap.data)) continue;
    const data: Record<string, string> = {};
    for (const [k, v] of Object.entries(snap.data)) {
      if (typeof v === "string") data[k] = v;
    }
    list.push({
      meta: {
        id: snap.meta.id,
        label: String(snap.meta.label || "نسخة").slice(0, 80),
        createdAt: String(snap.meta.createdAt || new Date(snap.meta.createdAtMs || Date.now()).toLocaleString("ar-EG")),
        createdAtMs: Number(snap.meta.createdAtMs) || Date.now(),
        keysCount: Object.keys(data).length,
        bytes: Object.values(data).reduce((s, v) => s + v.length * 2, 0),
      },
      data,
    });
  }
  return list.sort((a, b) => b.meta.createdAtMs - a.meta.createdAtMs);
}

export function listSnapshots(): SnapshotMeta[] {
  return readSnapshotsRaw().map((s) => s.meta);
}

export function createSnapshot(label: string): { ok: boolean; message: string; meta?: SnapshotMeta } {
  if (!canUseStorage()) return { ok: false, message: "التخزين المحلي غير متاح." };
  const data: Record<string, string> = {};
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key || isSnapshotExcluded(key)) continue;
      if (!key.startsWith("bebo_masr_") && !key.startsWith("bebo_owner_")) continue;
      const value = window.localStorage.getItem(key);
      if (typeof value === "string") data[key] = value;
    }
  } catch {
    return { ok: false, message: "تعذّر قراءة بيانات المتصفح." };
  }
  const now = Date.now();
  const meta: SnapshotMeta = {
    id: `snap-${now}-${Math.random().toString(36).slice(2, 6)}`,
    label: String(label || "").trim().slice(0, 80) || `نسخة ${new Date(now).toLocaleString("ar-EG")}`,
    createdAt: new Date(now).toLocaleString("ar-EG"),
    createdAtMs: now,
    keysCount: Object.keys(data).length,
    bytes: Object.values(data).reduce((s, v) => s + v.length * 2, 0),
  };
  const existing = readSnapshotsRaw();
  let next = [{ meta, data }, ...existing].slice(0, MAX_SNAPSHOTS);
  while (next.length > 0) {
    if (writeJson(SNAPSHOTS_KEY, next)) {
      dispatch(OWNER_ARCH_EVENT);
      return { ok: true, message: `تم حفظ السنابشات (${meta.keysCount} مفتاح).`, meta };
    }
    // لو المساحة امتلأت: احذف الأقدم وحاول مرة أخرى
    if (next.length === 1) break;
    next = next.slice(0, -1);
  }
  return { ok: false, message: "مساحة التخزين غير كافية لحفظ السنابشات." };
}

export function restoreSnapshot(id: string): { ok: boolean; message: string } {
  if (!canUseStorage()) return { ok: false, message: "التخزين المحلي غير متاح." };
  const snap = readSnapshotsRaw().find((s) => s.meta.id === id);
  if (!snap) return { ok: false, message: "السنابشات غير موجودة." };
  try {
    // احذف المفاتيح الحالية غير المستثناة غير الموجودة في السنابشات (استرجاع كامل)
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key || isSnapshotExcluded(key)) continue;
      if (!key.startsWith("bebo_masr_") && !key.startsWith("bebo_owner_")) continue;
      if (!(key in snap.data)) toRemove.push(key);
    }
    for (const key of toRemove) window.localStorage.removeItem(key);
    for (const [key, value] of Object.entries(snap.data)) {
      if (isSnapshotExcluded(key)) continue;
      window.localStorage.setItem(key, value);
    }
    for (const ev of ["store-updated", "tickets-updated", "orders-updated", "staff-updated", "inventory-updated", "sales-updated", "designer-updated", "owner-arch-updated"]) {
      dispatch(ev);
    }
    return { ok: true, message: `تمت استعادة «${snap.meta.label}» (${snap.meta.keysCount} مفتاح).` };
  } catch {
    return { ok: false, message: "فشلت الاستعادة (قد تكون المساحة ممتلئة)." };
  }
}

export function deleteSnapshot(id: string): void {
  writeJson(
    SNAPSHOTS_KEY,
    readSnapshotsRaw().filter((s) => s.meta.id !== id),
    OWNER_ARCH_EVENT
  );
}

export interface IntegrityCheck {
  id: string;
  label: string;
  status: "ok" | "warn" | "fail";
  detail: string;
}

export function runLocalIntegrityChecks(): IntegrityCheck[] {
  const checks: IntegrityCheck[] = [];
  const usage = getStorageUsage();
  checks.push({
    id: "storage",
    label: "مساحة التخزين",
    status: usage.usedPct >= 90 ? "fail" : usage.usedPct >= 70 ? "warn" : "ok",
    detail: `${formatBytes(usage.totalBytes)} من ~${formatBytes(usage.quotaBytes)} (${usage.usedPct}%)`,
  });

  // فحص JSON لكل مفاتيح النظام
  let jsonErrors = 0;
  let checked = 0;
  if (canUseStorage()) {
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (!key || (!key.startsWith("bebo_masr_") && !key.startsWith("bebo_owner_"))) continue;
        const value = window.localStorage.getItem(key) || "";
        checked += 1;
        if (!value) continue;
        try {
          JSON.parse(value);
        } catch {
          jsonErrors += 1;
        }
      }
    } catch {
      // تجاهل
    }
  }
  checks.push({
    id: "json",
    label: "سلامة بيانات JSON",
    status: jsonErrors > 0 ? "fail" : "ok",
    detail: jsonErrors > 0 ? `${jsonErrors} مفتاح تالف من ${checked}` : `${checked} مفتاح سليم`,
  });

  const migration = getMigrationInfo();
  checks.push({
    id: "schema",
    label: "إصدار المخطط (Schema)",
    status: migration.schemaVersion >= SCHEMA_VERSION ? "ok" : "warn",
    detail: `v${migration.schemaVersion} — آخر فحص: ${migration.lastMigrationAt ? new Date(migration.lastMigrationAt).toLocaleString("ar-EG") : "لم يُسجَّل"}`,
  });

  const flags = getFeatureFlags();
  checks.push({
    id: "flags",
    label: "مفاتيح الميزات",
    status: "ok",
    detail: `${Object.values(flags).filter(Boolean).length} / ${Object.keys(flags).length} مفعّل`,
  });

  const usageSessions = readJson<unknown[]>("bebo_masr_work_sessions_v1", []);
  checks.push({
    id: "sessions",
    label: "جلسات الموظفين",
    status: "ok",
    detail: `${Array.isArray(usageSessions) ? usageSessions.length : 0} جلسة مسجّلة`,
  });

  return checks;
}

export async function checkApiIntegrity(): Promise<IntegrityCheck> {
  const started = Date.now();
  try {
    const res = await fetch("/api/admin-login", { method: "OPTIONS", cache: "no-store" });
    return {
      id: "api",
      label: "اتصال الـ API",
      status: res.status >= 500 ? "fail" : "ok",
      detail: `استغرق ${Date.now() - started}ms — الحالة ${res.status}`,
    };
  } catch {
    return {
      id: "api",
      label: "اتصال الـ API",
      status: "warn",
      detail: "تعذّر الاتصال بالـ API (قد يعمل الموقع بدون إنترنت).",
    };
  }
}

/* ============================ 8) Multi-tenant / White-label ============================ */

export interface TenantSettings {
  tenantId: string;
  workspaceName: string;
  brand: {
    primaryColor: string;
    accentColor: string;
    fontFamily: string;
    logoUrl: string;
    invoicePrefix: string;
    ticketPrefix: string;
    orderPrefix: string;
  };
  updatedAt?: string;
}

export const DEFAULT_TENANT: TenantSettings = {
  tenantId: "bebo-masr",
  workspaceName: "BEBO MASR",
  brand: {
    primaryColor: "#34d399",
    accentColor: "#fbbf24",
    fontFamily: "cairo",
    logoUrl: "",
    invoicePrefix: "INV",
    ticketPrefix: "REP",
    orderPrefix: "ORD",
  },
};

const TENANT_KEY = "bebo_owner_tenant_v1";

export function getTenant(): TenantSettings {
  const raw = readJson<Partial<TenantSettings>>(TENANT_KEY, {});
  const brand: Partial<TenantSettings["brand"]> =
    raw.brand && typeof raw.brand === "object" ? raw.brand : {};
  const pick = (v: unknown, fallback: string, max = 40) =>
    typeof v === "string" && v.trim() ? v.trim().slice(0, max) : fallback;
  return {
    tenantId: pick(raw.tenantId, DEFAULT_TENANT.tenantId, 60).replace(/[^a-zA-Z0-9-_]/g, "-"),
    workspaceName: pick(raw.workspaceName, DEFAULT_TENANT.workspaceName, 80),
    brand: {
      primaryColor: /^#[0-9a-fA-F]{6}$/.test(String(brand.primaryColor || "")) ? String(brand.primaryColor) : DEFAULT_TENANT.brand.primaryColor,
      accentColor: /^#[0-9a-fA-F]{6}$/.test(String(brand.accentColor || "")) ? String(brand.accentColor) : DEFAULT_TENANT.brand.accentColor,
      fontFamily: pick(brand.fontFamily, DEFAULT_TENANT.brand.fontFamily, 40),
      logoUrl: typeof brand.logoUrl === "string" ? brand.logoUrl.slice(0, 2_000_000) : "",
      invoicePrefix: pick(brand.invoicePrefix, DEFAULT_TENANT.brand.invoicePrefix, 10).replace(/[^a-zA-Z0-9]/g, "") || "INV",
      ticketPrefix: pick(brand.ticketPrefix, DEFAULT_TENANT.brand.ticketPrefix, 10).replace(/[^a-zA-Z0-9]/g, "") || "REP",
      orderPrefix: pick(brand.orderPrefix, DEFAULT_TENANT.brand.orderPrefix, 10).replace(/[^a-zA-Z0-9]/g, "") || "ORD",
    },
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
  };
}

export function saveTenant(patch: Partial<TenantSettings>): TenantSettings {
  const current = getTenant();
  const next: TenantSettings = {
    ...current,
    ...patch,
    brand: { ...current.brand, ...(patch.brand || {}) },
    updatedAt: new Date().toISOString(),
  };
  writeJson(TENANT_KEY, next, OWNER_ARCH_EVENT);
  return getTenant();
}

/** تصدير إعدادات المستأجر + مفاتيح إعدادات المالك (بدون أي أسرار أو جلسات). */
export function exportSettingsBundle(): string {
  const flags = getFeatureFlags();
  const tenant = getTenant();
  const layout = getOwnerLayout();
  const printTemplate = getPrintTemplate();
  return JSON.stringify(
    {
      app: "bebo-owner-settings",
      version: 1,
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      tenant,
      featureFlags: flags,
      ownerLayout: layout,
      printTemplate,
    },
    null,
    2
  );
}

export function importSettingsBundle(text: string): { ok: boolean; message: string } {
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    if (!parsed || parsed.app !== "bebo-owner-settings") {
      return { ok: false, message: "الملف ليس حزمة إعدادات مالك صالحة." };
    }
    if (parsed.tenant && typeof parsed.tenant === "object") {
      const t = parsed.tenant as Partial<TenantSettings>;
      saveTenant({ tenantId: t.tenantId, workspaceName: t.workspaceName, brand: { ...getTenant().brand, ...(t.brand || {}) } });
    }
    if (parsed.featureFlags && typeof parsed.featureFlags === "object") {
      const incoming = parsed.featureFlags as Record<string, unknown>;
      const patch: Partial<Record<FeatureFlagKey, boolean>> = {};
      for (const def of FEATURE_FLAG_DEFS) {
        if (typeof incoming[def.key] === "boolean") patch[def.key] = incoming[def.key] as boolean;
      }
      setFeatureFlags(patch);
    }
    if (Array.isArray(parsed.ownerLayout)) {
      const ids = new Set(parsed.ownerLayout.map((x) => String(x)));
      saveOwnerLayout(DEFAULT_OWNER_LAYOUT.filter((id) => ids.has(id)));
    }
    if (parsed.printTemplate && typeof parsed.printTemplate === "object") {
      savePrintTemplate({ ...getPrintTemplate(), ...(parsed.printTemplate as Partial<PrintTemplate>) });
    }
    dispatch(OWNER_ARCH_EVENT);
    return { ok: true, message: "تم استيراد إعدادات المالك بنجاح." };
  } catch {
    return { ok: false, message: "تعذّر قراءة الملف (JSON غير صالح)." };
  }
}

/* ============================ 9) مصمم لوحة المالك ============================ */

export const OWNER_WIDGET_DEFS = [
  { id: "pulse", label: "نبض اليوم" },
  { id: "pettyCash", label: "الخزنة والمصروفات" },
  { id: "maintenance", label: "رادار الصيانة" },
  { id: "inventory", label: "ذكاء المخزون" },
  { id: "crm", label: "CRM العملاء" },
  { id: "tools", label: "أدوات اليوم" },
  { id: "customers", label: "حسابات العملاء (تصفير / حذف)" },
  { id: "backup", label: "مركز النسخ الاحتياطي" },
  { id: "platform", label: "المستأجر والميزات" },
  { id: "layout", label: "مصمم لوحة المالك" },
  { id: "errors", label: "رادار الأخطاء والتخزين" },
  { id: "webhooks", label: "Webhooks والأتمتة" },
  { id: "license", label: "التراخيص والاشتراك" },
  { id: "rules", label: "القواعد وقوالب الطباعة" },
  { id: "support", label: "الدعم وسجل التغييرات" },
  { id: "governance", label: "الحوكمة والأمان" },
] as const;

export type OwnerWidgetId = (typeof OWNER_WIDGET_DEFS)[number]["id"];
export const DEFAULT_OWNER_LAYOUT: OwnerWidgetId[] = OWNER_WIDGET_DEFS.map((w) => w.id);
const OWNER_LAYOUT_KEY = "bebo_owner_layout_v1";

export function getOwnerLayout(): OwnerWidgetId[] {
  const raw = readJson<unknown>(OWNER_LAYOUT_KEY, null);
  if (!Array.isArray(raw)) return [...DEFAULT_OWNER_LAYOUT];
  const valid = new Set<string>(DEFAULT_OWNER_LAYOUT);
  const ordered = raw.filter((id): id is OwnerWidgetId => typeof id === "string" && valid.has(id));
  // أضف أي ودجات جديدة لم تكن محفوظة سابقًا في النهاية
  for (const id of DEFAULT_OWNER_LAYOUT) {
    if (!ordered.includes(id)) ordered.push(id);
  }
  return ordered;
}

export function saveOwnerLayout(order: OwnerWidgetId[]): void {
  const valid = new Set<string>(DEFAULT_OWNER_LAYOUT);
  const clean = order.filter((id, idx) => valid.has(id) && order.indexOf(id) === idx);
  for (const id of DEFAULT_OWNER_LAYOUT) if (!clean.includes(id)) clean.push(id);
  writeJson(OWNER_LAYOUT_KEY, clean, OWNER_ARCH_EVENT);
}

export function resetOwnerLayout(): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.removeItem(OWNER_LAYOUT_KEY);
    dispatch(OWNER_ARCH_EVENT);
  } catch {
    // تجاهل
  }
}

const OWNER_HIDDEN_WIDGETS_KEY = "bebo_owner_hidden_widgets_v1";

/** الودجات المخفية من لوحة المالك (تبقى الإعدادات محفوظة ويمكن إظهارها لاحقًا). */
export function getHiddenOwnerWidgets(): OwnerWidgetId[] {
  const raw = readJson<unknown>(OWNER_HIDDEN_WIDGETS_KEY, []);
  if (!Array.isArray(raw)) return [];
  const valid = new Set<string>(DEFAULT_OWNER_LAYOUT);
  return raw.filter((id): id is OwnerWidgetId => typeof id === "string" && valid.has(id));
}

export function setOwnerWidgetHidden(id: OwnerWidgetId, hidden: boolean): OwnerWidgetId[] {
  const current = new Set<OwnerWidgetId>(getHiddenOwnerWidgets());
  if (hidden) current.add(id);
  else current.delete(id);
  const next = Array.from(current);
  writeJson(OWNER_HIDDEN_WIDGETS_KEY, next, OWNER_ARCH_EVENT);
  return next;
}

export function resetOwnerWidgets(): OwnerWidgetId[] {
  if (canUseStorage()) {
    try {
      window.localStorage.removeItem(OWNER_HIDDEN_WIDGETS_KEY);
    } catch {
      // تجاهل
    }
  }
  dispatch(OWNER_ARCH_EVENT);
  return [];
}

/* ============================ 10) رادار الأخطاء / التليمتري ============================ */

export interface UiErrorEntry {
  id: string;
  message: string;
  source: string;
  route: string;
  kind: "error" | "unhandledrejection" | "fetch" | "boundary";
  at: string;
  atMs: number;
  count: number;
}

const UI_ERRORS_KEY = "bebo_owner_errors_v1";
const MAX_UI_ERRORS = 60;

export function getUiErrors(): UiErrorEntry[] {
  const raw = readJson<unknown>(UI_ERRORS_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const e = item as Partial<UiErrorEntry>;
      if (typeof e.message !== "string") return null;
      return {
        id: typeof e.id === "string" ? e.id : `err-${e.atMs || 0}`,
        message: e.message.slice(0, 400),
        source: String(e.source || "").slice(0, 200),
        route: String(e.route || "").slice(0, 200),
        kind: (["error", "unhandledrejection", "fetch", "boundary"] as const).includes(e.kind as UiErrorEntry["kind"])
          ? (e.kind as UiErrorEntry["kind"])
          : "error",
        at: String(e.at || ""),
        atMs: Number(e.atMs) || 0,
        count: Math.max(1, Number(e.count) || 1),
      } satisfies UiErrorEntry;
    })
    .filter((e): e is UiErrorEntry => e !== null)
    .sort((a, b) => b.atMs - a.atMs);
}

export function recordUiError(input: { message: string; source?: string; kind?: UiErrorEntry["kind"]; route?: string }): void {
  const message = String(input.message || "خطأ غير معروف").slice(0, 400);
  const route = String(input.route || (typeof window !== "undefined" ? window.location.pathname + window.location.hash : "")).slice(0, 200);
  const source = String(input.source || "").slice(0, 200);
  const existing = getUiErrors();
  const dupIndex = existing.findIndex((e) => e.message === message && e.source === source && e.route === route);
  let next: UiErrorEntry[];
  const now = Date.now();
  if (dupIndex >= 0) {
    const dup = { ...existing[dupIndex], count: existing[dupIndex].count + 1, at: new Date(now).toLocaleString("ar-EG"), atMs: now };
    next = [dup, ...existing.filter((_, i) => i !== dupIndex)];
  } else {
    next = [
      {
        id: `err-${now}-${Math.random().toString(36).slice(2, 6)}`,
        message,
        source,
        route,
        kind: input.kind || "error",
        at: new Date(now).toLocaleString("ar-EG"),
        atMs: now,
        count: 1,
      },
      ...existing,
    ];
  }
  writeJson(UI_ERRORS_KEY, next.slice(0, MAX_UI_ERRORS));
  dispatch("owner-errors-updated");
}

export function clearUiErrors(): void {
  writeJson(UI_ERRORS_KEY, [], "owner-errors-updated");
  dispatch("owner-errors-updated");
}

interface TelemetryWindow extends Window {
  __beboTelemetryInstalled?: boolean;
  __beboOriginalFetch?: typeof fetch;
}

/** تركيب رادار الأخطاء: أخطاء عامة + Promises + فشل fetch. آمن للتكرار. */
export function installErrorTelemetry(): () => void {
  if (typeof window === "undefined") return () => {};
  const w = window as TelemetryWindow;
  if (w.__beboTelemetryInstalled) return () => {};
  w.__beboTelemetryInstalled = true;

  const onError = (event: ErrorEvent) => {
    recordUiError({
      message: event.message || "خطأ JavaScript",
      source: `${event.filename || ""}:${event.lineno || 0}`,
      kind: "error",
    });
  };
  const onRejection = (event: PromiseRejectionEvent) => {
    const reason = event.reason;
    const message =
      reason instanceof Error ? reason.message : typeof reason === "string" ? reason : JSON.stringify(reason ?? "Promise rejected");
    recordUiError({ message: message || "Promise rejected", kind: "unhandledrejection" });
  };
  const originalFetch = window.fetch?.bind(window);
  if (originalFetch) {
    w.__beboOriginalFetch = originalFetch;
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      try {
        const res = await originalFetch(input, init);
        if (res.status >= 500) {
          const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
          recordUiError({ message: `HTTP ${res.status}`, source: url.slice(0, 180), kind: "fetch" });
        }
        return res;
      } catch (err) {
        const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        recordUiError({
          message: err instanceof Error ? err.message : "فشل طلب الشبكة",
          source: url.slice(0, 180),
          kind: "fetch",
        });
        throw err;
      }
    };
  }

  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);

  return () => {
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
    if (w.__beboOriginalFetch) window.fetch = w.__beboOriginalFetch;
    w.__beboOriginalFetch = undefined;
    w.__beboTelemetryInstalled = false;
  };
}

/* ============================ 14) الإصدارات والدعم ============================ */

export const APP_VERSION = "2.4.0";

export const CHANGELOG: { version: string; date: string; title: string; items: string[] }[] = [
  {
    version: "2.4.0",
    date: "2026-12-30",
    title: "استوديو التصميم داخل الإدارة + أدوات المالك",
    items: [
      "إلغاء دور المصمم المستقل: استوديو التصميم أصبح تبويبًا داخل لوحة الإدارة مع نفس نظام الإجازات.",
      "منتجات بمعرض صور متعدد وفيديو قصير (رفع محلي أو رابط).",
      "توسيع ألوان ونصوص التصميم لتغطية المتجر وصفحة الصيانة بالكامل.",
      "إضافة مركز أدوات المالك: نبض اليوم، الخزنة، رادار الصيانة، ذكاء المخزون، CRM، النسخ الاحتياطي، الويبهوكس، التراخيص، الحوكمة.",
    ],
  },
  {
    version: "2.3.0",
    date: "2026-11-15",
    title: "حساب العميل والطلبات واللغات",
    items: [
      "سلة حسابي الجانبية: المفضلة، الطلبات، إعدادات الحساب.",
      "تسجيل الطلبات وطرق الدفع وربط طلبات الزوار بالحساب.",
      "مبدّل لغة الواجهة (6 لغات) مع اتجاه RTL/LTR.",
    ],
  },
];

const CHANGELOG_SEEN_KEY = "bebo_owner_changelog_seen_v1";

export function getChangelogSeenVersion(): string {
  return readJson<{ version?: string }>(CHANGELOG_SEEN_KEY, {}).version || "";
}

export function markChangelogSeen(version = APP_VERSION): void {
  writeJson(CHANGELOG_SEEN_KEY, { version, seenAt: new Date().toISOString() }, OWNER_ARCH_EVENT);
}

export interface SupportTicket {
  id: string;
  subject: string;
  message: string;
  route: string;
  version: string;
  status: "open" | "closed";
  createdAt: string;
  createdAtMs: number;
}

const SUPPORT_TICKETS_KEY = "bebo_owner_support_tickets_v1";

export function getSupportTickets(): SupportTicket[] {
  const raw = readJson<unknown>(SUPPORT_TICKETS_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x) => {
      if (!x || typeof x !== "object") return null;
      const t = x as Partial<SupportTicket>;
      if (!t.id || !t.subject) return null;
      return {
        id: String(t.id),
        subject: String(t.subject).slice(0, 140),
        message: String(t.message || "").slice(0, 2000),
        route: String(t.route || "").slice(0, 200),
        version: String(t.version || APP_VERSION),
        status: t.status === "closed" ? "closed" : "open",
        createdAt: String(t.createdAt || ""),
        createdAtMs: Number(t.createdAtMs) || 0,
      } satisfies SupportTicket;
    })
    .filter((t): t is SupportTicket => t !== null)
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export function submitSupportTicket(input: { subject: string; message: string; route?: string }): SupportTicket | null {
  const subject = String(input.subject || "").trim().slice(0, 140);
  const message = String(input.message || "").trim().slice(0, 2000);
  if (!subject) return null;
  const now = Date.now();
  const ticket: SupportTicket = {
    id: `sup-${now}-${Math.random().toString(36).slice(2, 6)}`,
    subject,
    message,
    route: String(input.route || (typeof window !== "undefined" ? window.location.pathname : "")).slice(0, 200),
    version: APP_VERSION,
    status: "open",
    createdAt: new Date(now).toLocaleString("ar-EG"),
    createdAtMs: now,
  };
  writeJson(SUPPORT_TICKETS_KEY, [ticket, ...getSupportTickets()].slice(0, 100), OWNER_ARCH_EVENT);
  return ticket;
}

export function setSupportTicketStatus(id: string, status: SupportTicket["status"]): void {
  writeJson(
    SUPPORT_TICKETS_KEY,
    getSupportTickets().map((t) => (t.id === id ? { ...t, status } : t)),
    OWNER_ARCH_EVENT
  );
}

export interface DiagnosticsBundle {
  version: string;
  route: string;
  flags: Record<FeatureFlagKey, boolean>;
  errorsCount: number;
  storagePct: number;
  licensePlan: string;
  userAgent: string;
  generatedAt: string;
}

export function getDiagnosticsBundle(): DiagnosticsBundle {
  return {
    version: APP_VERSION,
    route: typeof window !== "undefined" ? window.location.pathname : "/owner",
    flags: getFeatureFlags(),
    errorsCount: getUiErrors().length,
    storagePct: getStorageUsage().usedPct,
    licensePlan: getLicense().plan,
    userAgent: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 200) : "",
    generatedAt: new Date().toLocaleString("ar-EG"),
  };
}

/** تقرير مشكلة جاهز للنسخ (route + version + flags + آخر الأخطاء + التخزين). */
export function formatIssueReport(extraNote = ""): string {
  const diag = getDiagnosticsBundle();
  const errors = getUiErrors().slice(0, 5);
  const lines = [
    `تقرير مشكلة — BEBO MASR v${diag.version}`,
    `التاريخ: ${diag.generatedAt}`,
    `المسار: ${diag.route}`,
    `الخطة: ${diag.licensePlan} • التخزين: ${diag.storagePct}%`,
    `الميزات المفعّلة: ${Object.entries(diag.flags).filter(([, v]) => v).map(([k]) => k).join(", ") || "لا شيء"}`,
    `عدد أخطاء الواجهة المسجلة: ${diag.errorsCount}`,
    ...errors.map((e, i) => `  ${i + 1}) [${e.kind}] ${e.message} @ ${e.route} (${e.source || "بدون مصدر"}) ×${e.count}`),
    extraNote.trim() ? `ملاحظات المستخدم: ${extraNote.trim()}` : "",
    `المتصفح: ${diag.userAgent}`,
  ].filter(Boolean);
  return lines.join("\n");
}

/* ============================ 11) Webhooks / Outbox ============================ */

export interface WebhookConfig {
  id: string;
  name: string;
  url: string;
  secret: string;
  events: string[];
  active: boolean;
  createdAt: string;
}

export const WEBHOOK_EVENTS = ["order.created", "ticket.updated", "expense.added", "invoice.created", "backup.snapshot", "*"];

export interface WebhookDelivery {
  id: string;
  webhookId: string;
  event: string;
  url: string;
  payload: string;
  signature: string;
  status: "pending" | "delivered" | "failed";
  attempts: number;
  lastStatus: number | null;
  lastError: string;
  createdAt: string;
  createdAtMs: number;
  deliveredAt?: string;
}

const WEBHOOKS_KEY = "bebo_owner_webhooks_v1";
const OUTBOX_KEY = "bebo_owner_webhook_outbox_v1";
const MAX_OUTBOX = 80;

function isSafeWebhookUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function getWebhooks(): WebhookConfig[] {
  const raw = readJson<unknown>(WEBHOOKS_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x) => {
      if (!x || typeof x !== "object") return null;
      const w = x as Partial<WebhookConfig>;
      if (!w.id || !w.url || !isSafeWebhookUrl(String(w.url))) return null;
      const events = Array.isArray(w.events) ? w.events.filter((e): e is string => typeof e === "string" && WEBHOOK_EVENTS.includes(e)) : ["*"];
      return {
        id: String(w.id),
        name: String(w.name || "Webhook").slice(0, 80),
        url: String(w.url).slice(0, 500),
        secret: String(w.secret || "").slice(0, 200),
        events: events.length > 0 ? events : ["*"],
        active: w.active !== false,
        createdAt: String(w.createdAt || new Date().toLocaleString("ar-EG")),
      } satisfies WebhookConfig;
    })
    .filter((w): w is WebhookConfig => w !== null);
}

export function saveWebhooks(list: WebhookConfig[]): void {
  writeJson(WEBHOOKS_KEY, list, OWNER_ARCH_EVENT);
}

export function addWebhook(input: { name: string; url: string; secret: string; events: string[] }): { ok: boolean; message: string; webhook?: WebhookConfig } {
  const url = String(input.url || "").trim();
  if (!isSafeWebhookUrl(url)) return { ok: false, message: "رابط الويبهوك يجب أن يبدأ بـ http:// أو https://." };
  const webhook: WebhookConfig = {
    id: `wh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: String(input.name || "").trim().slice(0, 80) || "Webhook",
    url: url.slice(0, 500),
    secret: String(input.secret || "").trim().slice(0, 200),
    events: input.events.length > 0 ? input.events : ["*"],
    active: true,
    createdAt: new Date().toLocaleString("ar-EG"),
  };
  saveWebhooks([...getWebhooks(), webhook]);
  return { ok: true, message: "تمت إضافة الويبهوك.", webhook };
}

export function removeWebhook(id: string): void {
  saveWebhooks(getWebhooks().filter((w) => w.id !== id));
}

export function toggleWebhook(id: string): void {
  saveWebhooks(getWebhooks().map((w) => (w.id === id ? { ...w, active: !w.active } : w)));
}

export function getWebhookDeliveries(): WebhookDelivery[] {
  const raw = readJson<unknown>(OUTBOX_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x): WebhookDelivery | null => {
      if (!x || typeof x !== "object") return null;
      const d = x as Partial<WebhookDelivery>;
      if (!d.id || !d.event || !d.url) return null;
      return {
        id: String(d.id),
        webhookId: String(d.webhookId || ""),
        event: String(d.event),
        url: String(d.url),
        payload: String(d.payload || ""),
        signature: String(d.signature || ""),
        status: (["pending", "delivered", "failed"] as const).includes(d.status as WebhookDelivery["status"])
          ? (d.status as WebhookDelivery["status"])
          : "pending",
        attempts: Number(d.attempts) || 0,
        lastStatus: typeof d.lastStatus === "number" ? d.lastStatus : null,
        lastError: String(d.lastError || ""),
        createdAt: String(d.createdAt || ""),
        createdAtMs: Number(d.createdAtMs) || 0,
        deliveredAt: typeof d.deliveredAt === "string" ? d.deliveredAt : undefined,
      };
    })
    .filter((d): d is WebhookDelivery => d !== null)
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

function saveDeliveries(list: WebhookDelivery[]): void {
  writeJson(OUTBOX_KEY, list.slice(0, MAX_OUTBOX));
  dispatch(OWNER_ARCH_EVENT);
}

/** HMAC-SHA256 حقيقي عبر Web Crypto (مع بديل FNV إن لم يتوفر crypto.subtle). */
async function hmacSha256Hex(secret: string, body: string): Promise<string> {
  try {
    if (typeof crypto !== "undefined" && crypto.subtle) {
      const enc = new TextEncoder();
      const key = await crypto.subtle.importKey(
        "raw",
        enc.encode(secret || ""),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"]
      );
      const sig = await crypto.subtle.sign("HMAC", key, enc.encode(body));
      return Array.from(new Uint8Array(sig))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
  } catch {
    // fallback أدناه
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  const input = `${secret}:${body}`;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = (Math.imul(h2 ^ c, 0x85ebca6b) + i) >>> 0;
  }
  return `${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
}

/** إضافة حدث للـ outbox لكل ويبهوك مفعّل مشترك في الحدث (بدون إرسال تلقائي). */
export async function enqueueWebhookEvent(event: string, payload: Record<string, unknown>): Promise<number> {
  const hooks = getWebhooks().filter((w) => w.active && (w.events.includes("*") || w.events.includes(event)));
  if (hooks.length === 0) return 0;
  const now = Date.now();
  const body = JSON.stringify({ event, sentAt: new Date(now).toISOString(), data: payload });
  const deliveries: WebhookDelivery[] = [];
  for (const hook of hooks) {
    const signature = `sha256=${await hmacSha256Hex(hook.secret, body)}`;
    deliveries.push({
      id: `dlv-${now}-${Math.random().toString(36).slice(2, 7)}`,
      webhookId: hook.id,
      event,
      url: hook.url,
      payload: body,
      signature,
      status: "pending",
      attempts: 0,
      lastStatus: null,
      lastError: "",
      createdAt: new Date(now).toLocaleString("ar-EG"),
      createdAtMs: now,
    });
  }
  saveDeliveries([...deliveries, ...getWebhookDeliveries()]);
  return deliveries.length;
}

/** محاولة تسليم عملية؛ عند الفشل تُسجَّل failed ويمكن إعادة المحاولة. */
export async function dispatchDelivery(id: string): Promise<WebhookDelivery | null> {
  const list = getWebhookDeliveries();
  const item = list.find((d) => d.id === id);
  if (!item) return null;
  let status: WebhookDelivery["status"] = "failed";
  let lastStatus: number | null = null;
  let lastError = "";
  try {
    const res = await fetch(item.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Bebo-Event": item.event,
        "X-Bebo-Delivery": item.id,
        "X-Bebo-Signature": item.signature,
      },
      body: item.payload,
    });
    lastStatus = res.status;
    if (res.ok) {
      status = "delivered";
    } else {
      lastError = `HTTP ${res.status}`;
    }
  } catch (err) {
    lastError = err instanceof Error ? err.message : "فشل الاتصال";
  }
  const updated: WebhookDelivery = {
    ...item,
    status,
    attempts: item.attempts + 1,
    lastStatus,
    lastError,
    deliveredAt: status === "delivered" ? new Date().toLocaleString("ar-EG") : item.deliveredAt,
  };
  saveDeliveries(getWebhookDeliveries().map((d) => (d.id === id ? updated : d)));
  return updated;
}

export async function retryDelivery(id: string): Promise<WebhookDelivery | null> {
  return dispatchDelivery(id);
}

/* ============================ 12) التراخيص والاشتراكات والحصص ============================ */

export type LicensePlan = "trial" | "basic" | "pro" | "enterprise";

export interface PlanDef {
  key: LicensePlan;
  label: string;
  maxBranches: number;
  maxUsers: number;
  quotas: { ticketsPerMonth: number; invoicesPerMonth: number; storageMb: number };
}

export const LICENSE_PLANS: Record<LicensePlan, PlanDef> = {
  trial: { key: "trial", label: "تجريبي", maxBranches: 1, maxUsers: 5, quotas: { ticketsPerMonth: 100, invoicesPerMonth: 100, storageMb: 2 } },
  basic: { key: "basic", label: "أساسي", maxBranches: 2, maxUsers: 10, quotas: { ticketsPerMonth: 500, invoicesPerMonth: 500, storageMb: 3 } },
  pro: { key: "pro", label: "احترافي", maxBranches: 5, maxUsers: 30, quotas: { ticketsPerMonth: 3000, invoicesPerMonth: 3000, storageMb: 5 } },
  enterprise: { key: "enterprise", label: "مؤسسات", maxBranches: 50, maxUsers: 500, quotas: { ticketsPerMonth: 100000, invoicesPerMonth: 100000, storageMb: 10 } },
};

export interface LicenseInfo {
  plan: LicensePlan;
  key: string;
  activatedAt: number;
  expiresAt: number;
  durationDays: number;
}

const LICENSE_KEY = "bebo_owner_license_v1";
const TRIAL_DAYS = 14;
const LICENSE_KEY_RE = /^BEBO-(BASIC|PRO|ENT)-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

export function getLicense(): LicenseInfo {
  const raw = readJson<Partial<LicenseInfo>>(LICENSE_KEY, {});
  const plan: LicensePlan =
    raw.plan && raw.plan in LICENSE_PLANS ? (raw.plan as LicensePlan) : "trial";
  const now = Date.now();
  const activatedAt = Number(raw.activatedAt) || now;
  const durationDays = Number(raw.durationDays) || (plan === "trial" ? TRIAL_DAYS : 365);
  const expiresAt = Number(raw.expiresAt) || activatedAt + durationDays * 24 * 60 * 60 * 1000;
  const info: LicenseInfo = {
    plan,
    key: typeof raw.key === "string" ? raw.key : "",
    activatedAt,
    expiresAt,
    durationDays,
  };
  if (!raw.expiresAt) writeJson(LICENSE_KEY, info);
  return info;
}

export function licenseDaysLeft(license: LicenseInfo = getLicense(), nowMs = Date.now()): number {
  return Math.ceil((license.expiresAt - nowMs) / (24 * 60 * 60 * 1000));
}

export function activateLicenseKey(keyInput: string): { ok: boolean; message: string; license?: LicenseInfo } {
  const key = String(keyInput || "").trim().toUpperCase();
  if (!LICENSE_KEY_RE.test(key)) {
    return { ok: false, message: "مفتاح غير صالح. الصيغة: BEBO-PRO-XXXX-XXXX (BASIC/PRO/ENT)." };
  }
  const prefix = key.split("-")[1];
  const plan: LicensePlan = prefix === "ENT" ? "enterprise" : prefix === "PRO" ? "pro" : "basic";
  const now = Date.now();
  const license: LicenseInfo = {
    plan,
    key,
    activatedAt: now,
    expiresAt: now + 365 * 24 * 60 * 60 * 1000,
    durationDays: 365,
  };
  writeJson(LICENSE_KEY, license, OWNER_ARCH_EVENT);
  dispatch("owner-license-updated");
  return { ok: true, message: `تم تفعيل خطة «${LICENSE_PLANS[plan].label}» لمدة 365 يومًا.`, license };
}

export function resetLicenseToTrial(): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.removeItem(LICENSE_KEY);
    dispatch(OWNER_ARCH_EVENT);
  } catch {
    // تجاهل
  }
}

export interface UsageCounters {
  branches: number;
  users: number;
  ticketsThisMonth: number;
  invoicesThisMonth: number;
  storageMb: number;
}

export interface QuotaRow {
  key: keyof UsageCounters;
  label: string;
  used: number;
  limit: number;
  unit: string;
  exceeded: boolean;
  pct: number;
}

function monthKeyNow(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function getUsageCounters(nowMs = Date.now()): UsageCounters {
  const monthKey = monthKeyNow(nowMs);
  const branchesRaw = readJson<unknown[]>("bebo_masr_branches_v1", []);
  const branches = Array.isArray(branchesRaw)
    ? branchesRaw.filter((b) => b && typeof b === "object" && (b as { id?: string }).id !== "ALL").length
    : 0;
  const usersRaw = readJson<unknown[]>("bebo_masr_staff_v1", []);
  const users = Array.isArray(usersRaw) ? usersRaw.length : 0;
  const ticketsRaw = readJson<Record<string, { updatedAt?: string }>>("bebo_masr_tickets_v1", {});
  const ticketsThisMonth = Object.values(ticketsRaw || {}).filter((t) =>
    String(t?.updatedAt || "").startsWith(monthKey)
  ).length;
  const ordersRaw = readJson<unknown[]>("bebo_masr_orders_v1", []);
  const invoicesThisMonth = Array.isArray(ordersRaw)
    ? ordersRaw.filter((o) => {
        const ms = Number((o as { createdAtMs?: number })?.createdAtMs) || 0;
        return monthKeyNow(ms) === monthKey;
      }).length
    : 0;
  const storageMb = Math.round((getStorageUsage().totalBytes / (1024 * 1024)) * 100) / 100;
  return { branches, users, ticketsThisMonth, invoicesThisMonth, storageMb };
}

export function getQuotaRows(nowMs = Date.now()): { license: LicenseInfo; daysLeft: number; expired: boolean; rows: QuotaRow[] } {
  const license = getLicense();
  const plan = LICENSE_PLANS[license.plan];
  const usage = getUsageCounters(nowMs);
  const defs: { key: keyof UsageCounters; label: string; limit: number; unit: string }[] = [
    { key: "branches", label: "الفروع", limit: plan.maxBranches, unit: "فرع" },
    { key: "users", label: "المستخدمون", limit: plan.maxUsers, unit: "مستخدم" },
    { key: "ticketsThisMonth", label: "تذاكر هذا الشهر", limit: plan.quotas.ticketsPerMonth, unit: "تذكرة" },
    { key: "invoicesThisMonth", label: "فواتير/طلبات هذا الشهر", limit: plan.quotas.invoicesPerMonth, unit: "فاتورة" },
    { key: "storageMb", label: "مساحة التخزين", limit: plan.quotas.storageMb, unit: "MB" },
  ];
  return {
    license,
    daysLeft: licenseDaysLeft(license, nowMs),
    expired: license.expiresAt < nowMs,
    rows: defs.map((d) => {
      const used = usage[d.key];
      const pct = d.limit > 0 ? Math.min(100, Math.round((used / d.limit) * 100)) : 100;
      return { ...d, used, exceeded: used > d.limit, pct };
    }),
  };
}

/* ============================ 13) محرك القواعد + قوالب الطباعة ============================ */

export interface RuleEntry {
  id: string;
  name: string;
  type: "commission" | "discount";
  role: "sales" | "technician" | "all";
  minAmount: number;
  maxAmount: number | null;
  rate: number;
  active: boolean;
  note: string;
}

const RULES_KEY = "bebo_owner_rules_v1";

export const DEFAULT_RULES: RuleEntry[] = [
  { id: "rule-1", name: "عمولة مبيعات أساسية", type: "commission", role: "sales", minAmount: 0, maxAmount: null, rate: 5, active: true, note: "5% على كل عملية بيع مؤكدة." },
  { id: "rule-2", name: "عمولة فنيين", type: "commission", role: "technician", minAmount: 0, maxAmount: null, rate: 8, active: true, note: "8% من قيمة إصلاح التذاكر المسلّمة." },
  { id: "rule-3", name: "خصم عملاء الجملة", type: "discount", role: "all", minAmount: 5000, maxAmount: null, rate: 7, active: false, note: "خصم 7% للطلبات فوق 5000 ج.م." },
];

/** التحقق من قواعد JSON القادمة من نص المستخدم. */
export function validateRulesJson(text: string): { ok: boolean; errors: string[]; rules: RuleEntry[] } {
  const errors: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["JSON غير صالح — راجع الأقواس والفواصل."], rules: [] };
  }
  if (!Array.isArray(parsed)) return { ok: false, errors: ["يجب أن تكون القواعد مصفوفة JSON [ ... ]."], rules: [] };
  const rules: RuleEntry[] = [];
  parsed.forEach((raw, idx) => {
    const at = `القاعدة #${idx + 1}`;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      errors.push(`${at}: ليست كائنًا صالحًا.`);
      return;
    }
    const r = raw as Record<string, unknown>;
    const name = typeof r.name === "string" ? r.name.trim() : "";
    if (!name) errors.push(`${at}: اسم القاعدة مطلوب.`);
    if (r.type !== "commission" && r.type !== "discount") errors.push(`${at}: النوع يجب أن يكون commission أو discount.`);
    if (r.role !== "sales" && r.role !== "technician" && r.role !== "all") errors.push(`${at}: الدور يجب أن يكون sales أو technician أو all.`);
    const rate = Number(r.rate);
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) errors.push(`${at}: النسبة يجب أن تكون بين 0 و 100.`);
    const minAmount = Number(r.minAmount ?? 0);
    if (!Number.isFinite(minAmount) || minAmount < 0) errors.push(`${at}: الحد الأدنى للمبلغ غير صالح.`);
    let maxAmount: number | null = null;
    if (r.maxAmount !== null && r.maxAmount !== undefined && r.maxAmount !== "") {
      maxAmount = Number(r.maxAmount);
      if (!Number.isFinite(maxAmount) || maxAmount < 0) errors.push(`${at}: الحد الأقصى للمبلغ غير صالح.`);
      else if (maxAmount < minAmount) errors.push(`${at}: الحد الأقصى أقل من الحد الأدنى.`);
    }
    if (errors.length === 0) {
      rules.push({
        id: typeof r.id === "string" && r.id ? r.id.slice(0, 60) : `rule-${Date.now()}-${idx}`,
        name: name.slice(0, 120),
        type: r.type as RuleEntry["type"],
        role: r.role as RuleEntry["role"],
        minAmount: Math.max(0, minAmount),
        maxAmount,
        rate: Math.round(rate * 100) / 100,
        active: r.active !== false,
        note: typeof r.note === "string" ? r.note.slice(0, 300) : "",
      });
    }
  });
  return { ok: errors.length === 0, errors, rules };
}

export function getRules(): RuleEntry[] {
  const raw = readJson<RuleEntry[]>(RULES_KEY, DEFAULT_RULES);
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_RULES;
  const res = validateRulesJson(JSON.stringify(raw));
  return res.ok ? res.rules : DEFAULT_RULES;
}

export function saveRules(rules: RuleEntry[]): { ok: boolean; errors: string[] } {
  const res = validateRulesJson(JSON.stringify(rules));
  if (!res.ok) return { ok: false, errors: res.errors };
  writeJson(RULES_KEY, res.rules, OWNER_ARCH_EVENT);
  return { ok: true, errors: [] };
}

export function saveRulesFromJson(text: string): { ok: boolean; errors: string[] } {
  const res = validateRulesJson(text);
  if (!res.ok) return { ok: false, errors: res.errors };
  writeJson(RULES_KEY, res.rules, OWNER_ARCH_EVENT);
  return { ok: true, errors: [] };
}

/** حساب أفضل قاعدة عمولة/خصم مطبقة على مبلغ ودور معين. */
export function resolveBestRule(type: RuleEntry["type"], role: "sales" | "technician", amount: number): RuleEntry | null {
  const matches = getRules().filter(
    (r) =>
      r.active &&
      r.type === type &&
      (r.role === "all" || r.role === role) &&
      amount >= r.minAmount &&
      (r.maxAmount === null || amount <= r.maxAmount)
  );
  return matches.sort((a, b) => b.rate - a.rate)[0] ?? null;
}

export interface PrintTemplate {
  receiptTitle: string;
  shopName: string;
  footerTerms: string;
  showLogo: boolean;
  showCustomer: boolean;
  showPayment: boolean;
  showTotals: boolean;
  showDateTime: boolean;
  showQr: boolean;
  showBarcode: boolean;
}

export const DEFAULT_PRINT_TEMPLATE: PrintTemplate = {
  receiptTitle: "فاتورة بيع",
  shopName: "BEBO MASR",
  footerTerms: "البضاعة المباعة لا تُرد ولا تُستبدل بعد 14 يومًا. شكرًا لتعاملكم معنا.",
  showLogo: true,
  showCustomer: true,
  showPayment: true,
  showTotals: true,
  showDateTime: true,
  showQr: true,
  showBarcode: false,
};

const PRINT_TEMPLATE_KEY = "bebo_owner_print_template_v1";

export function getPrintTemplate(): PrintTemplate {
  const raw = readJson<Partial<PrintTemplate>>(PRINT_TEMPLATE_KEY, {});
  const t = { ...DEFAULT_PRINT_TEMPLATE };
  const s = (v: unknown, fallback: string, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : fallback);
  t.receiptTitle = s(raw.receiptTitle, t.receiptTitle, 80);
  t.shopName = s(raw.shopName, t.shopName, 80);
  t.footerTerms = s(raw.footerTerms, t.footerTerms, 400);
  for (const k of ["showLogo", "showCustomer", "showPayment", "showTotals", "showDateTime", "showQr", "showBarcode"] as const) {
    if (typeof raw[k] === "boolean") t[k] = raw[k] as boolean;
  }
  return t;
}

export function savePrintTemplate(patch: Partial<PrintTemplate>): PrintTemplate {
  const next = { ...getPrintTemplate(), ...patch };
  writeJson(PRINT_TEMPLATE_KEY, next, OWNER_ARCH_EVENT);
  return getPrintTemplate();
}

export interface ReceiptSample {
  number: string;
  date: string;
  customer: string;
  payment: string;
  items: { name: string; qty: number; price: number }[];
  total: number;
  currency?: string;
}

function escapeHtml(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** توليد HTML إيصال قابل للطباعة وفق القالب المحفوظ. */
export function buildReceiptHtml(sample: ReceiptSample): string {
  const t = getPrintTemplate();
  const currency = escapeHtml(sample.currency || "ج.م");
  const logo = t.showLogo ? getTenant().brand.logoUrl : "";
  const isSafeLogo = /^(https?:\/\/|\/|data:image\/)/i.test(logo);
  const qr = t.showQr
    ? `<img alt="QR" style="width:96px;height:96px" src="https://api.qrserver.com/v1/create-qr-code/?size=96x96&data=${encodeURIComponent(
        `${t.shopName} | ${sample.number} | ${sample.total} ${sample.currency || "EGP"}`
      )}" />`
    : "";
  const barcode = t.showBarcode
    ? `<div style="display:flex;gap:2px;align-items:flex-end;height:40px">${sample.number
        .replace(/[^A-Za-z0-9]/g, "")
        .split("")
        .flatMap((ch) => {
          const code = ch.charCodeAt(0);
          return [1 + (code % 3), 2 + (code % 2), 1, 1 + ((code >> 2) % 3)].map(
            (w, i) => `<span style="display:inline-block;width:${w}px;height:40px;background:${i % 2 === 0 ? "#000" : "#fff"}"></span>`
          );
        })
        .join("")}</div><div style="font-family:monospace;font-size:11px;letter-spacing:2px">${escapeHtml(sample.number)}</div>`
    : "";
  const rows = sample.items
    .map(
      (it) =>
        `<tr><td>${escapeHtml(it.name)}</td><td>${it.qty}</td><td>${it.price}</td><td>${it.qty * it.price} ${currency}</td></tr>`
    )
    .join("");
  return `<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>${escapeHtml(t.receiptTitle)} ${escapeHtml(sample.number)}</title>
<style>body{font-family:Tahoma,Arial,sans-serif;padding:24px;color:#111;max-width:420px;margin:auto}table{width:100%;border-collapse:collapse;margin:12px 0}th,td{border-bottom:1px solid #ddd;padding:6px;text-align:right;font-size:13px}h1{font-size:20px;margin:6px 0}.muted{color:#555;font-size:12px}.tot{font-weight:bold;font-size:16px}</style>
</head><body>
<div style="text-align:center">${logo && isSafeLogo ? `<img src="${escapeHtml(logo)}" alt="" style="max-height:60px;max-width:160px"/>` : ""}<h1>${escapeHtml(t.shopName)}</h1><div>${escapeHtml(t.receiptTitle)}</div></div>
${t.showDateTime ? `<div class="muted">رقم: ${escapeHtml(sample.number)} • التاريخ: ${escapeHtml(sample.date)}</div>` : `<div class="muted">رقم: ${escapeHtml(sample.number)}</div>`}
${t.showCustomer ? `<div class="muted">العميل: ${escapeHtml(sample.customer || "عميل نقدي")}</div>` : ""}
${t.showPayment ? `<div class="muted">طريقة الدفع: ${escapeHtml(sample.payment || "نقدي")}</div>` : ""}
<table><thead><tr><th>الصنف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead><tbody>${rows}</tbody></table>
${t.showTotals ? `<div class="tot" style="text-align:left">الإجمالي: ${sample.total} ${currency}</div>` : ""}
<div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:18px">${qr}<div>${barcode}</div></div>
<p class="muted" style="margin-top:18px;border-top:1px dashed #aaa;padding-top:10px">${escapeHtml(t.footerTerms)}</p>
<script>window.onload=function(){setTimeout(function(){window.print()},350)}</script>
</body></html>`;
}

export { OWNER_ARCH_EVENT as OWNER_ARCHITECTURE_EVENT };
