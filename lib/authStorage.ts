export type AdminRole =
  | "general_manager"
  | "branch_manager"
  | "maintenance_supervisor"
  | "warehouse_keeper"
  | "sales"
  | "website_coordinator"
  | "custom"
  // Legacy aliases kept for backward compatibility with existing localStorage data.
  // "designer" لم يعد دورًا مستقلًا: أي حساب قديم بدور designer يتحول تلقائيًا
  // إلى "website_coordinator" (منسق الموقع والمحتوى = المصمم داخل لوحة الإدارة).
  | "designer"
  | "super_admin"
  | "store_admin"
  | "tickets_admin";

export interface AdminPermissions {
  canManageSettings: boolean;
  canManageStore: boolean;
  canManageTickets: boolean;
  canManageUsers: boolean;
  canViewAuditLog: boolean;
  canManageSales: boolean;
  canManageWarehouse: boolean;
  canManageBranch: boolean;
}

export interface BranchInfo {
  id: string;
  name: string;
  location: string;
  isMain?: boolean;
}

export interface StaffUser {
  id: string;
  employeeCode: string;
  name: string;
  jobTitle: string;
  username: string;
  password: string;
  role: AdminRole;
  secondaryRoles?: AdminRole[];
  branchId: string;
  active: boolean;
  permissions: AdminPermissions;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  employeeCode: string;
  staffName: string;
  branchId?: string;
  action: string;
  target: string;
  createdAt: string;
  /** طابع زمني رقمي (ms) لضمان دقة المسح حسب الفترة حتى مع اختلاف تنسيق createdAt. */
  ts?: number;
  syncStatus?: "synced" | "queued";
}

export type AuditPurgeRange = "day" | "week" | "month" | "year" | "all";

export interface WorkSession {
  id: string;
  employeeCode: string;
  staffName: string;
  branchId?: string;
  loginAt: string;
  logoutAt?: string;
  lastHeartbeatAt: string;
  durationMinutes: number;
  status: "active" | "completed";
}

export type LeaveType = "عارضة" | "اعتيادية" | "مرضية" | "طارئة";
export type LeaveStatus = "pending" | "approved" | "rejected";

export interface LeaveRequest {
  id: string;
  employeeCode: string;
  staffUsername?: string;
  staffName: string;
  branchId?: string;
  leaveType: LeaveType;
  fromDate: string;
  toDate: string;
  reason: string;
  status: LeaveStatus;
  createdAt: string;
  updatedAt?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNote?: string;
  quickUnlockOverride?: boolean;
}

export interface PasswordResetRequest {
  id: string;
  employeeCode: string;
  username: string;
  requestedAt: string;
  status: "pending" | "resolved" | "rejected";
  resolvedAt?: string;
  resolvedBy?: string;
  adminNote?: string;
}

export interface AdminChangeNote {
  id: string;
  employeeCode: string;
  staffName: string;
  summary: string;
  source: "manual" | "auto";
  createdAt: string;
}

const STAFF_KEY = "bebo_masr_staff_v1";
const BRANCHES_KEY = "bebo_masr_branches_v1";
const SESSION_KEY = "bebo_masr_session_v1";
const AUDIT_KEY = "bebo_masr_audit_v1";
const WORK_SESSIONS_KEY = "bebo_masr_work_sessions_v1";
const LEAVES_KEY = "bebo_masr_leaves_v1";
const RESET_REQUESTS_KEY = "bebo_masr_reset_requests_v1";
const ADMIN_NOTES_KEY = "bebo_masr_admin_notes_v1";
const SYNC_QUEUE_KEY = "bebo_masr_sync_queue_v1";

export const DEFAULT_BRANCHES: BranchInfo[] = [
  { id: "ALL", name: "كل الفروع (إدارة مركزية)", location: "المركز الرئيسي", isMain: true },
  { id: "BR-01", name: "الفرع الرئيسي", location: "الفرع الأول", isMain: true },
];

export const ROLE_LABELS: Record<AdminRole, string> = {
  general_manager: "المدير العام",
  branch_manager: "مدير فرع",
  maintenance_supervisor: "مشرف الصيانة",
  warehouse_keeper: "أمين المخزن",
  sales: "السيلز والعمولات",
  website_coordinator: "المصمم / منسق الموقع والمحتوى",
  designer: "المصمم / منسق الموقع والمحتوى",
  custom: "صلاحيات مخصصة",
  super_admin: "المدير العام",
  store_admin: "منسق الموقع والمحتوى",
  tickets_admin: "مشرف الصيانة",
};

export function normalizeAdminRole(role?: string): AdminRole {
  if (!role) return "custom";
  if (role === "super_admin" || role === "general_manager") return "general_manager";
  if (role === "store_admin" || role === "website_coordinator" || role === "designer") {
    return "website_coordinator";
  }
  if (role === "tickets_admin" || role === "maintenance_supervisor" || role === "technician") {
    return "maintenance_supervisor";
  }
  if (role === "warehouse_keeper" || role === "storekeeper") return "warehouse_keeper";
  if (role === "branch_manager") return "branch_manager";
  if (role === "sales") return "sales";
  if (role === "custom") return "custom";
  return "custom";
}

export function isGeneralManagerUser(user?: Pick<StaffUser, "role" | "secondaryRoles"> | null): boolean {
  if (!user) return false;
  if (normalizeAdminRole(user.role) === "general_manager") return true;
  return (user.secondaryRoles || []).some((r) => normalizeAdminRole(r) === "general_manager");
}

// نفس فحص المدير العام لكن بيراعي أي دور مُعدَّل من لوحة الموظفين (staffMeta roleKey)،
// مش بس الدور الأصلي المحفوظ في حساب الموظف. مهم لأي عملية حساسة زي مسح السجلات،
// عشان مدير اتترقّى لمدير عام من اللوحة من غير ما يتغيّر حقل role في حسابه الأساسي.
export function isEffectiveGeneralManager(user?: StaffUser | null): boolean {
  if (!user) return false;
  if (isGeneralManagerUser(user)) return true;
  const meta = readJson<Record<string, { roleKey?: string }>>("bebo_masr_staff_meta_v1", {});
  const metaRole = meta[user.employeeCode.toUpperCase()]?.roleKey;
  return Boolean(metaRole && normalizeAdminRole(metaRole) === "general_manager");
}

export function getPermissionsForRole(
  role: AdminRole,
  custom?: Partial<AdminPermissions>
): AdminPermissions {
  const normalized = normalizeAdminRole(role);
  if (normalized === "general_manager") {
    return {
      canManageSettings: true,
      canManageStore: true,
      canManageTickets: true,
      canManageUsers: true,
      canViewAuditLog: true,
      canManageSales: true,
      canManageWarehouse: true,
      canManageBranch: true,
    };
  }
  if (normalized === "branch_manager") {
    return {
      canManageSettings: false,
      canManageStore: false,
      canManageTickets: true,
      canManageUsers: false,
      canViewAuditLog: false,
      canManageSales: true,
      canManageWarehouse: true,
      canManageBranch: true,
    };
  }
  if (normalized === "website_coordinator") {
    return {
      canManageSettings: true,
      canManageStore: true,
      canManageTickets: false,
      canManageUsers: false,
      canViewAuditLog: false,
      canManageSales: false,
      canManageWarehouse: false,
      canManageBranch: false,
    };
  }
  if (normalized === "maintenance_supervisor") {
    return {
      canManageSettings: false,
      canManageStore: false,
      canManageTickets: true,
      canManageUsers: false,
      canViewAuditLog: false,
      canManageSales: false,
      canManageWarehouse: false,
      canManageBranch: false,
    };
  }
  if (normalized === "warehouse_keeper") {
    return {
      canManageSettings: false,
      canManageStore: false,
      canManageTickets: false,
      canManageUsers: false,
      canViewAuditLog: false,
      canManageSales: false,
      canManageWarehouse: true,
      canManageBranch: false,
    };
  }
  if (normalized === "sales") {
    return {
      canManageSettings: false,
      canManageStore: false,
      canManageTickets: false,
      canManageUsers: false,
      canViewAuditLog: false,
      canManageSales: true,
      canManageWarehouse: false,
      canManageBranch: false,
    };
  }
  return {
    canManageSettings: Boolean(custom?.canManageSettings),
    canManageStore: Boolean(custom?.canManageStore),
    canManageTickets: Boolean(custom?.canManageTickets),
    canManageUsers: Boolean(custom?.canManageUsers),
    canViewAuditLog: Boolean(custom?.canViewAuditLog),
    canManageSales: Boolean(custom?.canManageSales),
    canManageWarehouse: Boolean(custom?.canManageWarehouse),
    canManageBranch: Boolean(custom?.canManageBranch),
  };
}

export function mergePermissionsWithSecondaryRoles(
  primaryRole: AdminRole,
  secondaryRoles: AdminRole[] = [],
  custom?: Partial<AdminPermissions>
): AdminPermissions {
  const base = getPermissionsForRole(primaryRole, custom);
  for (const secRole of secondaryRoles) {
    const p = getPermissionsForRole(secRole);
    base.canManageSettings = base.canManageSettings || p.canManageSettings;
    base.canManageStore = base.canManageStore || p.canManageStore;
    base.canManageTickets = base.canManageTickets || p.canManageTickets;
    base.canManageUsers = base.canManageUsers || p.canManageUsers;
    base.canViewAuditLog = base.canViewAuditLog || p.canViewAuditLog;
    base.canManageSales = base.canManageSales || p.canManageSales;
    base.canManageWarehouse = base.canManageWarehouse || p.canManageWarehouse;
    base.canManageBranch = base.canManageBranch || p.canManageBranch;
  }
  return base;
}

export const DEFAULT_STAFF: StaffUser[] = [
  {
    id: "u-1",
    employeeCode: "EMP-001",
    name: "بيبو (المدير العام)",
    jobTitle: "المدير العام",
    username: "admin",
    password: "123",
    role: "general_manager",
    secondaryRoles: [],
    branchId: "ALL",
    active: true,
    permissions: getPermissionsForRole("general_manager"),
    createdAt: "2026-01-01",
  },
  {
    id: "u-2",
    employeeCode: "EMP-002",
    name: "منسق الموقع والمحتوى",
    jobTitle: "منسق الموقع والمتجر الإلكتروني",
    username: "design",
    password: "123",
    role: "website_coordinator",
    secondaryRoles: [],
    branchId: "ALL",
    active: true,
    permissions: getPermissionsForRole("website_coordinator"),
    createdAt: "2026-01-10",
  },
  {
    id: "u-3",
    employeeCode: "EMP-003",
    name: "مشرف الصيانة",
    jobTitle: "مشرف الصيانة وقطع الغيار",
    username: "tickets",
    password: "123",
    role: "maintenance_supervisor",
    secondaryRoles: [],
    branchId: "BR-01",
    active: true,
    permissions: getPermissionsForRole("maintenance_supervisor"),
    createdAt: "2026-01-12",
  },
  {
    id: "u-4",
    employeeCode: "EMP-004",
    name: "مدير الفرع الرئيسي",
    jobTitle: "مدير فرع",
    username: "branch1",
    password: "123",
    role: "branch_manager",
    secondaryRoles: [],
    branchId: "BR-01",
    active: true,
    permissions: getPermissionsForRole("branch_manager"),
    createdAt: "2026-01-15",
  },
  {
    id: "u-5",
    employeeCode: "EMP-005",
    name: "أمين المخزن",
    jobTitle: "أمين مخزن الفرع",
    username: "storekeeper",
    password: "123",
    role: "warehouse_keeper",
    secondaryRoles: [],
    branchId: "BR-01",
    active: true,
    permissions: getPermissionsForRole("warehouse_keeper"),
    createdAt: "2026-01-18",
  },
  {
    id: "u-9",
    employeeCode: "EMP-009",
    name: "مسؤول مبيعات (سيلز)",
    jobTitle: "سيلز وعمولات",
    username: "sales",
    password: "123",
    role: "sales",
    secondaryRoles: [],
    branchId: "BR-01",
    active: true,
    permissions: getPermissionsForRole("sales"),
    createdAt: "2026-02-15",
  },
];

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function isOnlineNow(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine;
}

function readJson<T>(key: string, fallback: T): T {
  if (!canUseStorage()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown, eventName?: string): void {
  if (!canUseStorage()) return;
  window.localStorage.setItem(key, JSON.stringify(value));
  if (eventName) window.dispatchEvent(new Event(eventName));
}

export function getBranches(): BranchInfo[] {
  if (!canUseStorage()) return DEFAULT_BRANCHES;
  const raw = window.localStorage.getItem(BRANCHES_KEY);
  if (!raw) {
    writeJson(BRANCHES_KEY, DEFAULT_BRANCHES);
    return DEFAULT_BRANCHES;
  }
  try {
    const parsed = JSON.parse(raw) as BranchInfo[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_BRANCHES;
  } catch {
    return DEFAULT_BRANCHES;
  }
}

export function saveBranches(branches: BranchInfo[]): void {
  writeJson(BRANCHES_KEY, branches, "branches-updated");
}

export function addBranch(name: string, location: string): BranchInfo {
  const current = getBranches();
  const nextNum = current.filter((b) => b.id !== "ALL").length + 1;
  const branch: BranchInfo = {
    id: `BR-${String(nextNum).padStart(2, "0")}`,
    name: name.trim() || `فرع ${nextNum}`,
    location: location.trim() || "غير محدد",
  };
  saveBranches([...current, branch]);
  return branch;
}

export function getStaffUsers(): StaffUser[] {
  if (!canUseStorage()) return DEFAULT_STAFF;
  const raw = window.localStorage.getItem(STAFF_KEY);
  if (!raw) {
    writeJson(STAFF_KEY, DEFAULT_STAFF);
    return DEFAULT_STAFF;
  }
  try {
    const parsed = JSON.parse(raw) as StaffUser[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_STAFF;

    const migrated = parsed.map((u) => {
      const upperCode = (u.employeeCode || "").toUpperCase();
      let resolvedRole = normalizeAdminRole(u.role);
      if (upperCode === "EMP-005" && resolvedRole === "custom") {
        resolvedRole = "warehouse_keeper";
      }
      if (upperCode === "EMP-009" && resolvedRole === "custom") {
        resolvedRole = "sales";
      }
      const secondary = (u.secondaryRoles || []).map((r) => normalizeAdminRole(r));
      return {
        ...u,
        role: resolvedRole,
        secondaryRoles: secondary,
        branchId:
          u.branchId ||
          (resolvedRole === "general_manager" || resolvedRole === "website_coordinator"
            ? "ALL"
            : "BR-01"),
        permissions: mergePermissionsWithSecondaryRoles(resolvedRole, secondary, u.permissions),
      };
    });

    const existingCodes = new Set(migrated.map((u) => u.employeeCode.toUpperCase()));
    const missingDefaults = DEFAULT_STAFF.filter(
      (d) => !existingCodes.has(d.employeeCode.toUpperCase())
    );
    return missingDefaults.length > 0 ? [...migrated, ...missingDefaults] : migrated;
  } catch {
    return DEFAULT_STAFF;
  }
}

export function saveStaffUsers(users: StaffUser[]): void {
  writeJson(STAFF_KEY, users, "staff-updated");
}

export function deleteStaffUser(
  userId: string,
  actor: StaffUser
): { ok: boolean; message: string } {
  if (!isEffectiveGeneralManager(actor)) {
    return { ok: false, message: "حذف الموظفين متاح للمدير العام فقط." };
  }
  const users = getStaffUsers();
  const target = users.find((u) => u.id === userId);
  if (!target) return { ok: false, message: "الحساب غير موجود." };
  if (target.id === actor.id || isEffectiveGeneralManager(target)) {
    return { ok: false, message: "لا يمكن حذف حساب المدير العام." };
  }
  saveStaffUsers(users.filter((u) => u.id !== userId));
  recordAudit(actor, "حذف حساب موظف", `${target.employeeCode} - ${target.name}`);
  return { ok: true, message: `تم حذف حساب ${target.name}.` };
}

export function getCurrentStaff(): StaffUser | null {
  const session = readJson<{ userId: string } | null>(SESSION_KEY, null);
  if (!session?.userId) return null;
  const user = getStaffUsers().find((u) => u.id === session.userId && u.active);
  return user ?? null;
}

export function getWorkSessions(): WorkSession[] {
  const list = readJson<WorkSession[]>(WORK_SESSIONS_KEY, []);
  return Array.isArray(list) ? list : [];
}

function saveWorkSessions(list: WorkSession[]): void {
  writeJson(WORK_SESSIONS_KEY, list.slice(0, 400), "sessions-updated");
}

function startWorkSession(user: StaffUser): void {
  const now = new Date().toISOString();
  const sessions = getWorkSessions().map((s) =>
    s.employeeCode === user.employeeCode && s.status === "active"
      ? { ...s, status: "completed" as const, logoutAt: s.logoutAt || now }
      : s
  );
  const entry: WorkSession = {
    id: `ws-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    employeeCode: user.employeeCode,
    staffName: user.name,
    branchId: user.branchId,
    loginAt: now,
    lastHeartbeatAt: now,
    durationMinutes: 0,
    status: "active",
  };
  saveWorkSessions([entry, ...sessions]);
}

export function heartbeatWorkSession(employeeCode: string): void {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const sessions = getWorkSessions().map((s) => {
    if (s.employeeCode !== employeeCode || s.status !== "active") return s;
    const elapsed = Math.max(
      0,
      Math.round((nowMs - new Date(s.loginAt).getTime()) / 60000)
    );
    return { ...s, lastHeartbeatAt: nowIso, durationMinutes: elapsed };
  });
  saveWorkSessions(sessions);
}

function closeWorkSession(employeeCode: string): void {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const sessions = getWorkSessions().map((s) => {
    if (s.employeeCode !== employeeCode || s.status !== "active") return s;
    const elapsed = Math.max(
      0,
      Math.round((nowMs - new Date(s.loginAt).getTime()) / 60000)
    );
    return {
      ...s,
      logoutAt: nowIso,
      lastHeartbeatAt: nowIso,
      durationMinutes: elapsed,
      status: "completed" as const,
    };
  });
  saveWorkSessions(sessions);
}

export function loginStaff(username: string, password: string): StaffUser | null {
  const cleanUser = username.trim().toLowerCase();
  const user = getStaffUsers().find(
    (u) => u.username.toLowerCase() === cleanUser && u.password === password && u.active
  );
  if (!user) return null;
  writeJson(SESSION_KEY, { userId: user.id });
  startWorkSession(user);
  recordAudit(user, "تسجيل دخول", `${user.employeeCode} (${user.username})`);
  return user;
}

export function logoutStaff(): void {
  const current = getCurrentStaff();
  if (current) {
    recordAudit(current, "تسجيل خروج", current.employeeCode);
    closeWorkSession(current.employeeCode);
  }
  if (canUseStorage()) window.localStorage.removeItem(SESSION_KEY);
}

export function changeOwnPassword(
  actor: StaffUser,
  oldPassword: string,
  newPassword: string
): { ok: boolean; message: string } {
  if (actor.password !== oldPassword) {
    return { ok: false, message: "الرقم السري الحالي غير صحيح." };
  }
  const clean = newPassword.trim();
  if (clean.length < 3) {
    return { ok: false, message: "الرقم السري الجديد يجب ألا يقل عن 3 أحرف." };
  }
  const users = getStaffUsers().map((u) =>
    u.id === actor.id ? { ...u, password: clean } : u
  );
  saveStaffUsers(users);
  recordAudit(actor, "تغيير الرقم السري الشخصي", actor.employeeCode);
  return { ok: true, message: "تم تحديث الرقم السري بنجاح." };
}

export function getAuditLogs(): AuditLogEntry[] {
  const list = readJson<AuditLogEntry[]>(AUDIT_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function getSyncQueueCount(): number {
  const list = readJson<AuditLogEntry[]>(SYNC_QUEUE_KEY, []);
  return Array.isArray(list) ? list.length : 0;
}

export async function flushSyncQueue(): Promise<number> {
  if (!isOnlineNow()) return 0;
  const queue = readJson<AuditLogEntry[]>(SYNC_QUEUE_KEY, []);
  if (queue.length === 0) return 0;
  const ids = new Set(queue.map((q) => q.id));
  const updatedLogs = getAuditLogs().map((l) =>
    ids.has(l.id) ? { ...l, syncStatus: "synced" as const } : l
  );
  writeJson(AUDIT_KEY, updatedLogs, "audit-updated");
  writeJson(SYNC_QUEUE_KEY, [], "sync-updated");
  return queue.length;
}

export function recordAudit(actor: StaffUser, action: string, target: string): void {
  const online = isOnlineNow();
  const entry: AuditLogEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    employeeCode: actor.employeeCode,
    staffName: actor.name,
    branchId: actor.branchId,
    action,
    target,
    createdAt: new Date().toLocaleString("ar-EG"),
    ts: Date.now(),
    syncStatus: online ? "synced" : "queued",
  };
  const next = [entry, ...getAuditLogs()].slice(0, 600);
  writeJson(AUDIT_KEY, next, "audit-updated");
  if (!online) {
    const queue = readJson<AuditLogEntry[]>(SYNC_QUEUE_KEY, []);
    writeJson(SYNC_QUEUE_KEY, [entry, ...queue].slice(0, 300), "sync-updated");
  }
}

const ARABIC_INDIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** تحليل createdAt المكتوب بتنسيق ar-EG (أرقام عربية-هندية + ص/م) إلى Epoch ms. */
function parseAuditCreatedAt(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  const direct = Date.parse(trimmed);
  if (Number.isFinite(direct)) return direct;

  const normalized = trimmed
    .replace(/[٠-٩]/g, (d) => String(ARABIC_INDIC_DIGITS.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[،]/g, ",")
    .replace(/\s+/g, " ")
    .trim();

  const m = normalized.match(
    /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})(?:,?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?)?\s*(ص|م|am|pm|a\.m\.|p\.m\.)?/i
  );
  if (!m) return Number.NaN;

  const first = Number(m[1]);
  const second = Number(m[2]);
  const yearRaw = Number(m[3]);
  const year = yearRaw < 100 ? 2000 + yearRaw : yearRaw;
  // التنسيق المصري: يوم/شهر/سنة. لو الرقم الأول > 12 يبقى شهر/يوم/سنة.
  const day = first > 12 && second <= 12 ? second : first;
  const month = first > 12 && second <= 12 ? first : second;
  if (month < 1 || month > 12 || day < 1 || day > 31) return Number.NaN;

  let hours = Number(m[4] ?? 0);
  const minutes = Number(m[5] ?? 0);
  const seconds = Number(m[6] ?? 0);
  const period = (m[7] || "").toLowerCase();
  const isPm = period === "م" || period === "pm" || period === "p.m.";
  const isAm = period === "ص" || period === "am" || period === "a.m.";
  if (isPm && hours < 12) hours += 12;
  if (isAm && hours === 12) hours = 0;

  const result = new Date(year, month - 1, day, hours, minutes, seconds).getTime();
  return Number.isFinite(result) ? result : Number.NaN;
}

export function purgeAuditLogsByRange(
  range: AuditPurgeRange,
  actor: StaffUser
): { deletedCount: number; label: string } {
  if (!isEffectiveGeneralManager(actor)) {
    return { deletedCount: 0, label: "غير مصرح" };
  }
  const current = getAuditLogs();
  const labels: Record<AuditPurgeRange, string> = {
    day: "آخر يوم",
    week: "آخر أسبوع",
    month: "آخر شهر",
    year: "آخر سنة",
    all: "كل السجل",
  };
  if (range === "all") {
    writeJson(AUDIT_KEY, [], "audit-updated");
    writeJson(SYNC_QUEUE_KEY, [], "sync-updated");
    addAdminChangeNote(actor, `مسح سجل النشاط بالكامل (${current.length} سجل)`, "auto");
    return { deletedCount: current.length, label: labels[range] };
  }
  const DAY_MS = 24 * 60 * 60 * 1000;
  const cutoff =
    Date.now() -
    (range === "day"
      ? DAY_MS
      : range === "week"
        ? 7 * DAY_MS
        : range === "month"
          ? 30 * DAY_MS
          : 365 * DAY_MS);

  // createdAt نص محلي (ar-EG) غير قابل للتحليل مباشرة، لذلك نعتمد بالترتيب على:
  // 1) الحقل الرقمي ts (للسجلات الجديدة).
  // 2) أول 13 رقمًا متتاليًا (Epoch ms) داخل المعرّف — يغطي id = `${Date.now()}-xxxx`
  //    وكذلك `note-${Date.now()}-xxxx`.
  // 3) تحليل createdAt بصيغ متعددة (بما فيها الأرقام العربية-الهندية ٠١٢...).
  const entryTimestamp = (entry: AuditLogEntry): number => {
    const direct = Number(entry.ts);
    if (Number.isFinite(direct) && direct > 1_000_000_000_000) return direct;

    const idMatch = String(entry.id ?? "").match(/\d{13}/);
    if (idMatch) {
      const fromId = Number(idMatch[0]);
      if (Number.isFinite(fromId) && fromId > 0) return fromId;
    }

    return parseAuditCreatedAt(String(entry.createdAt ?? ""));
  };

  // نحذف السجلات الواقعة داخل الفترة المختارة (آخر يوم/أسبوع/شهر/سنة)،
  // ونحتفظ بالأقدم منها وبالسجلات مجهولة التاريخ.
  const kept = current.filter((entry) => {
    const ts = entryTimestamp(entry);
    if (!Number.isFinite(ts)) return true; // لا نحذف سجلاً مجهول التاريخ
    if (ts > Date.now() + 60_000) return true; // تاريخ مستقبلي غير منطقي
    return ts < cutoff;
  });
  const deletedCount = Math.max(0, current.length - kept.length);
  writeJson(AUDIT_KEY, kept, "audit-updated");
  addAdminChangeNote(
    actor,
    `مسح أجزاء من سجل النشاط (${labels[range]}): ${deletedCount} سجل`,
    "auto"
  );
  return { deletedCount, label: labels[range] };
}

// مسح سجل تسجيل الدخول والخروج — شهري فقط (يحذف الجلسات الأقدم من 30 يومًا، ويحتفظ بالجلسات النشطة)
export function purgeWorkSessionsMonthly(actor: StaffUser): { deletedCount: number; label: string } {
  if (!isEffectiveGeneralManager(actor)) {
    return { deletedCount: 0, label: "غير مصرح" };
  }
  const current = getWorkSessions();
  const DAY_MS = 24 * 60 * 60 * 1000;
  const cutoff = Date.now() - 30 * DAY_MS;
  const kept = current.filter((s) => {
    if (s.status === "active") return true;
    const ts = Date.parse(s.loginAt);
    if (!Number.isFinite(ts)) return true;
    return ts >= cutoff;
  });
  const deletedCount = Math.max(0, current.length - kept.length);
  writeJson(WORK_SESSIONS_KEY, kept, "sessions-updated");
  addAdminChangeNote(
    actor,
    `مسح سجل تسجيل الدخول والخروج (آخر شهر): ${deletedCount} جلسة`,
    "auto"
  );
  return { deletedCount, label: "آخر شهر" };
}

export function getAdminChangeNotes(): AdminChangeNote[] {
  const list = readJson<AdminChangeNote[]>(ADMIN_NOTES_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function addAdminChangeNote(
  actor: StaffUser,
  summary: string,
  source: "manual" | "auto" = "manual"
): void {
  const clean = summary.trim();
  if (!clean) return;
  const entry: AdminChangeNote = {
    id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    employeeCode: actor.employeeCode,
    staffName: actor.name,
    summary: clean,
    source,
    createdAt: new Date().toLocaleString("ar-EG"),
  };
  writeJson(ADMIN_NOTES_KEY, [entry, ...getAdminChangeNotes()].slice(0, 300), "admin-notes-updated");
}

export function getLeaveRequests(): LeaveRequest[] {
  const list = readJson<LeaveRequest[]>(LEAVES_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function submitLeaveRequest(
  actor: StaffUser,
  leaveType: LeaveType,
  fromDate: string,
  toDate: string,
  reason: string
): { ok: boolean; message: string } {
  if (!fromDate || !toDate || !reason.trim()) {
    return { ok: false, message: "يرجى تحديد تاريخ البداية والنهاية وسبب الإجازة." };
  }
  if (toDate < fromDate) {
    return { ok: false, message: "تاريخ النهاية يجب أن يكون بعد أو مساوياً للبداية." };
  }
  const req: LeaveRequest = {
    id: `lv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    employeeCode: actor.employeeCode,
    staffUsername: actor.username,
    staffName: actor.name,
    branchId: actor.branchId,
    leaveType,
    fromDate,
    toDate,
    reason: reason.trim(),
    status: "pending",
    createdAt: new Date().toLocaleString("ar-EG"),
  };
  writeJson(LEAVES_KEY, [req, ...getLeaveRequests()], "leaves-updated");
  recordAudit(actor, "تقديم طلب إجازة", `${leaveType} (${fromDate} -> ${toDate})`);
  return { ok: true, message: "تم إرسال طلب الإجازة للمدير العام." };
}

export function updateLeaveRequest(
  leaveId: string,
  actor: StaffUser,
  patch: { leaveType: LeaveType; fromDate: string; toDate: string; reason: string }
): { ok: boolean; message: string } {
  if (!patch.fromDate || !patch.toDate || !patch.reason.trim()) {
    return { ok: false, message: "يرجى إكمال بيانات الإجازة." };
  }
  if (!isEffectiveGeneralManager(actor)) {
    return { ok: false, message: "تعديل طلبات الإجازة متاح للمدير العام فقط." };
  }
  const list = getLeaveRequests();
  const target = list.find((l) => l.id === leaveId);
  if (!target) return { ok: false, message: "الطلب غير موجود." };
  const updatedAt = new Date().toLocaleString("ar-EG");
  const next = list.map((l) =>
    l.id === leaveId
      ? {
          ...l,
          leaveType: patch.leaveType,
          fromDate: patch.fromDate,
          toDate: patch.toDate,
          reason: patch.reason.trim(),
          status: "pending" as const,
          updatedAt,
          reviewedBy: undefined,
          reviewedAt: undefined,
          reviewNote: undefined,
        }
      : l
  );
  writeJson(LEAVES_KEY, next, "leaves-updated");
  recordAudit(actor, "تعديل طلب إجازة", `${leaveId} (${patch.fromDate} -> ${patch.toDate})`);
  return { ok: true, message: "تم تحديث بيانات الإجازة وإعادتها للمراجعة." };
}

export function cancelLeaveRequest(
  leaveId: string,
  actor: StaffUser
): { ok: boolean; message: string } {
  if (!isEffectiveGeneralManager(actor)) {
    return { ok: false, message: "إلغاء طلبات الإجازة متاح للمدير العام فقط." };
  }
  const list = getLeaveRequests();
  const target = list.find((l) => l.id === leaveId);
  if (!target) return { ok: false, message: "الطلب غير موجود." };
  writeJson(LEAVES_KEY, list.filter((l) => l.id !== leaveId), "leaves-updated");
  recordAudit(actor, "إلغاء طلب إجازة", `${target.employeeCode} - ${target.leaveType}`);
  return { ok: true, message: "تم إلغاء طلب الإجازة." };
}

export function deleteLeaveRequest(
  leaveId: string,
  actor: StaffUser
): { ok: boolean; message: string } {
  if (!isEffectiveGeneralManager(actor)) {
    return { ok: false, message: "الحذف النهائي للإجازات متاح للمدير العام فقط." };
  }
  const list = getLeaveRequests();
  const target = list.find((l) => l.id === leaveId);
  if (!target) return { ok: false, message: "الطلب غير موجود." };
  writeJson(
    LEAVES_KEY,
    list.filter((l) => l.id !== leaveId),
    "leaves-updated"
  );
  recordAudit(
    actor,
    "حذف نهائي لطلب إجازة",
    target ? `${target.employeeCode} - ${target.leaveType}` : leaveId
  );
  return { ok: true, message: "تم حذف طلب الإجازة نهائياً." };
}

// قاعدة الإجازات: المدير العام فقط هو اللي يراجع الطلبات ويرجّعها للمراجعة ويحذفها،
// أما باقي الموظفين فبيقدّموا الطلب ويتابعوا حالته فقط.
export function canReviewLeaveRequest(reviewer: StaffUser, request: LeaveRequest): boolean {
  if (!request) return false;
  return isEffectiveGeneralManager(reviewer);
}

export function reviewLeaveRequest(
  leaveId: string,
  status: LeaveStatus,
  reviewer: StaffUser,
  reviewNote = ""
): void {
  const list = getLeaveRequests();
  const target = list.find((l) => l.id === leaveId);
  if (!target || !canReviewLeaveRequest(reviewer, target)) return;
  const reviewedAt = new Date().toLocaleString("ar-EG");
  const next = list.map((l) =>
    l.id === leaveId
      ? {
          ...l,
          status,
          reviewedBy: `${reviewer.employeeCode} (${reviewer.username}) - ${reviewer.name}`,
          reviewedAt,
          reviewNote: reviewNote.trim(),
        }
      : l
  );
  writeJson(LEAVES_KEY, next, "leaves-updated");
  const actionLabel =
    status === "approved"
      ? "الموافقة على إجازة"
      : status === "rejected"
        ? "رفض إجازة"
        : "إعادة إجازة لقيد المراجعة";
  recordAudit(reviewer, actionLabel, target ? `${target.employeeCode} - ${target.leaveType}` : leaveId);
}

export function returnLeaveToPending(leaveId: string, reviewer: StaffUser, reviewNote = ""): void {
  if (!isEffectiveGeneralManager(reviewer)) return;
  const list = getLeaveRequests();
  const target = list.find((l) => l.id === leaveId);
  if (!target) return;
  const reviewedAt = new Date().toLocaleString("ar-EG");
  const next = list.map((l) =>
    l.id === leaveId
      ? {
          ...l,
          status: "pending" as const,
          reviewedBy: `${reviewer.employeeCode} (${reviewer.username}) - ${reviewer.name}`,
          reviewedAt,
          reviewNote: reviewNote.trim() || "تم إرجاع الطلب للمراجعة بواسطة المدير العام",
        }
      : l
  );
  writeJson(LEAVES_KEY, next, "leaves-updated");
  recordAudit(
    reviewer,
    "إرجاع إجازة للمراجعة",
    target ? `${target.employeeCode} - ${target.leaveType}` : leaveId
  );
}

export function quickToggleLeaveAccess(
  leaveId: string,
  actor: StaffUser,
  allowQuickAccess: boolean
): { ok: boolean; message: string } {
  const list = getLeaveRequests();
  const target = list.find((l) => l.id === leaveId);
  if (!target) return { ok: false, message: "الطلب غير موجود." };
  if (!isEffectiveGeneralManager(actor)) {
    return { ok: false, message: "التحكم في طلبات الإجازة وإرجاعها للمراجعة متاح للمدير العام فقط." };
  }
  const next = list.map((l) =>
    l.id === leaveId
      ? {
          ...l,
          quickUnlockOverride: allowQuickAccess,
          status: allowQuickAccess ? ("pending" as const) : l.status,
          updatedAt: new Date().toLocaleString("ar-EG"),
        }
      : l
  );
  writeJson(LEAVES_KEY, next, "leaves-updated");
  recordAudit(
    actor,
    allowQuickAccess ? "فتح سريع لطلب إجازة" : "قفل سريع لطلب إجازة",
    `${target.employeeCode} - ${target.leaveType}`
  );
  return {
    ok: true,
    message: allowQuickAccess ? "تم فتح الطلب وإعادته للمراجعة." : "تم قفل الوصول السريع للطلب.",
  };
}

export function getResetRequests(): PasswordResetRequest[] {
  const list = readJson<PasswordResetRequest[]>(RESET_REQUESTS_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function requestPasswordReset(
  employeeCode: string,
  username: string
): { ok: boolean; message: string } {
  const cleanCode = employeeCode.trim().toUpperCase();
  const cleanUser = username.trim().toLowerCase();
  if (!cleanCode || !cleanUser) {
    return { ok: false, message: "يرجى إدخال الكود الوظيفي واسم المستخدم." };
  }
  const user = getStaffUsers().find(
    (u) => u.employeeCode.toUpperCase() === cleanCode && u.username.toLowerCase() === cleanUser
  );
  if (!user) {
    return { ok: false, message: "لم يتم العثور على موظف بهذا الكود واسم المستخدم." };
  }
  const existing = getResetRequests();
  if (existing.some((r) => r.employeeCode === cleanCode && r.status === "pending")) {
    return { ok: false, message: "يوجد طلب استرجاع قيد الانتظار بالفعل لهذا الحساب." };
  }
  const req: PasswordResetRequest = {
    id: `rst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    employeeCode: user.employeeCode,
    username: user.username,
    requestedAt: new Date().toLocaleString("ar-EG"),
    status: "pending",
  };
  writeJson(RESET_REQUESTS_KEY, [req, ...existing], "reset-updated");
  return { ok: true, message: "تم إرسال طلب استرجاع الرقم السري للمدير العام." };
}

export function resolvePasswordReset(
  requestId: string,
  newPassword: string,
  admin: StaffUser
): boolean {
  if (!isEffectiveGeneralManager(admin)) return false;
  const cleanPass = newPassword.trim();
  if (cleanPass.length < 3) return false;
  const requests = getResetRequests();
  const target = requests.find((r) => r.id === requestId);
  if (!target) return false;

  const users = getStaffUsers().map((u) =>
    u.employeeCode.toUpperCase() === target.employeeCode.toUpperCase()
      ? { ...u, password: cleanPass }
      : u
  );
  saveStaffUsers(users);

  const nextReqs = requests.map((r) =>
    r.id === requestId
      ? {
          ...r,
          status: "resolved" as const,
          resolvedAt: new Date().toLocaleString("ar-EG"),
          resolvedBy: `${admin.employeeCode} - ${admin.name}`,
        }
      : r
  );
  writeJson(RESET_REQUESTS_KEY, nextReqs, "reset-updated");
  recordAudit(admin, "قبول طلب استرجاع باسورد", target.employeeCode);
  return true;
}

export function rejectPasswordReset(
  requestId: string,
  admin: StaffUser,
  adminNote = ""
): void {
  if (!isEffectiveGeneralManager(admin)) return;
  const requests = getResetRequests();
  const target = requests.find((r) => r.id === requestId);
  const nextReqs = requests.map((r) =>
    r.id === requestId
      ? {
          ...r,
          status: "rejected" as const,
          resolvedAt: new Date().toLocaleString("ar-EG"),
          resolvedBy: `${admin.employeeCode} - ${admin.name}`,
          adminNote: adminNote.trim() || "تم رفض الطلب من الإدارة",
        }
      : r
  );
  writeJson(RESET_REQUESTS_KEY, nextReqs, "reset-updated");
  recordAudit(admin, "رفض طلب استرجاع باسورد", target?.employeeCode ?? requestId);
}