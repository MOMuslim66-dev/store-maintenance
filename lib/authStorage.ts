export type AdminRole = "super_admin" | "store_admin" | "tickets_admin" | "custom";

export interface AdminPermissions {
  canManageSettings: boolean;
  canManageStore: boolean;
  canManageTickets: boolean;
  canManageUsers: boolean;
  canViewAuditLog: boolean;
}

export interface StaffUser {
  id: string;
  employeeCode: string;
  name: string;
  jobTitle: string;
  username: string;
  password: string;
  role: AdminRole;
  active: boolean;
  permissions: AdminPermissions;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  employeeCode: string;
  staffName: string;
  action: string;
  target: string;
  createdAt: string;
  syncStatus?: "synced" | "queued";
}

export type AuditPurgeRange = "day" | "month" | "year" | "all";

export interface WorkSession {
  id: string;
  employeeCode: string;
  staffName: string;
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
const SESSION_KEY = "bebo_masr_session_v1";
const AUDIT_KEY = "bebo_masr_audit_v1";
const WORK_SESSIONS_KEY = "bebo_masr_work_sessions_v1";
const LEAVES_KEY = "bebo_masr_leaves_v1";
const RESET_REQUESTS_KEY = "bebo_masr_reset_requests_v1";
const ADMIN_NOTES_KEY = "bebo_masr_admin_notes_v1";
const SYNC_QUEUE_KEY = "bebo_masr_sync_queue_v1";

export const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: "مدير عام",
  store_admin: "منسق المتجر والبراندنج",
  tickets_admin: "مشرف الصيانة والعهدة",
  custom: "صلاحيات مخصصة",
};

export function getPermissionsForRole(
  role: AdminRole,
  custom?: Partial<AdminPermissions>
): AdminPermissions {
  if (role === "super_admin") {
    return {
      canManageSettings: true,
      canManageStore: true,
      canManageTickets: true,
      canManageUsers: true,
      canViewAuditLog: true,
    };
  }
  if (role === "store_admin") {
    return {
      canManageSettings: true,
      canManageStore: true,
      canManageTickets: false,
      canManageUsers: false,
      canViewAuditLog: false,
    };
  }
  if (role === "tickets_admin") {
    return {
      canManageSettings: false,
      canManageStore: false,
      canManageTickets: true,
      canManageUsers: false,
      canViewAuditLog: false,
    };
  }
  return {
    canManageSettings: Boolean(custom?.canManageSettings),
    canManageStore: Boolean(custom?.canManageStore),
    canManageTickets: Boolean(custom?.canManageTickets),
    canManageUsers: Boolean(custom?.canManageUsers),
    canViewAuditLog: Boolean(custom?.canViewAuditLog),
  };
}

export const DEFAULT_STAFF: StaffUser[] = [
  {
    id: "u-1",
    employeeCode: "EMP-001",
    name: "بيبو (المدير العام)",
    jobTitle: "المدير العام",
    username: "admin",
    password: "123",
    role: "super_admin",
    active: true,
    permissions: getPermissionsForRole("super_admin"),
    createdAt: "2026-01-01",
  },
  {
    id: "u-2",
    employeeCode: "EMP-002",
    name: "مسؤول التنسيق والبراندنج",
    jobTitle: "منسق المتجر والبراندنج",
    username: "design",
    password: "123",
    role: "store_admin",
    active: true,
    permissions: getPermissionsForRole("store_admin"),
    createdAt: "2026-01-10",
  },
  {
    id: "u-3",
    employeeCode: "EMP-003",
    name: "مشرف الصيانة",
    jobTitle: "مشرف الصيانة والعهدة",
    username: "tickets",
    password: "123",
    role: "tickets_admin",
    active: true,
    permissions: getPermissionsForRole("tickets_admin"),
    createdAt: "2026-01-12",
  },
  {
    id: "u-5",
    employeeCode: "EMP-005",
    name: "أمين المخزن",
    jobTitle: "أمين مخزن",
    username: "storekeeper",
    password: "123",
    role: "custom",
    active: true,
    permissions: getPermissionsForRole("custom"),
    createdAt: "2026-01-18",
  },
  {
    id: "u-6",
    employeeCode: "EMP-006",
    name: "فني صيانة 1",
    jobTitle: "فني صيانة",
    username: "tech1",
    password: "123",
    role: "tickets_admin",
    active: true,
    permissions: getPermissionsForRole("tickets_admin"),
    createdAt: "2026-02-01",
  },
  {
    id: "u-7",
    employeeCode: "EMP-007",
    name: "فني صيانة 2",
    jobTitle: "فني صيانة",
    username: "tech2",
    password: "123",
    role: "tickets_admin",
    active: true,
    permissions: getPermissionsForRole("tickets_admin"),
    createdAt: "2026-02-05",
  },
  {
    id: "u-8",
    employeeCode: "EMP-008",
    name: "فني صيانة",
    jobTitle: "فني صيانة",
    username: "tech",
    password: "123",
    role: "tickets_admin",
    active: true,
    permissions: getPermissionsForRole("tickets_admin"),
    createdAt: "2026-02-10",
  },
  {
    id: "u-9",
    employeeCode: "EMP-009",
    name: "مسؤول مبيعات (سيلز)",
    jobTitle: "سيلز وعمولات",
    username: "sales",
    password: "123",
    role: "custom",
    active: true,
    permissions: getPermissionsForRole("custom"),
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
    const filtered = parsed.filter((u) => u.employeeCode?.toUpperCase() !== "EMP-004");
    const merged = filtered.map((u) => ({
      ...u,
      permissions: {
        ...getPermissionsForRole(u.role),
        ...(u.permissions || {}),
      },
    }));
    const existingCodes = new Set(merged.map((u) => u.employeeCode.toUpperCase()));
    const missingDefaults = DEFAULT_STAFF.filter(
      (d) => !existingCodes.has(d.employeeCode.toUpperCase())
    );
    return missingDefaults.length > 0 ? [...merged, ...missingDefaults] : merged;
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
  const users = getStaffUsers();
  const target = users.find((u) => u.id === userId);
  if (!target) return { ok: false, message: "الحساب غير موجود." };
  if (target.id === actor.id || target.role === "super_admin") {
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
    action,
    target,
    createdAt: new Date().toLocaleString("ar-EG"),
    syncStatus: online ? "synced" : "queued",
  };
  const next = [entry, ...getAuditLogs()].slice(0, 600);
  writeJson(AUDIT_KEY, next, "audit-updated");
  if (!online) {
    const queue = readJson<AuditLogEntry[]>(SYNC_QUEUE_KEY, []);
    writeJson(SYNC_QUEUE_KEY, [entry, ...queue].slice(0, 300), "sync-updated");
  }
}

export function purgeAuditLogsByRange(
  range: AuditPurgeRange,
  actor: StaffUser
): { deletedCount: number; label: string } {
  const current = getAuditLogs();
  const labels: Record<AuditPurgeRange, string> = {
    day: "آخر يوم",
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
  const keepCount = range === "day" ? 25 : range === "month" ? 100 : 250;
  const deletedCount = Math.max(0, current.length - keepCount);
  const kept = current.slice(0, keepCount);
  writeJson(AUDIT_KEY, kept, "audit-updated");
  addAdminChangeNote(
    actor,
    `مسح أجزاء من سجل النشاط (${labels[range]}): ${deletedCount} سجل`,
    "auto"
  );
  return { deletedCount, label: labels[range] };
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
  const list = getLeaveRequests();
  const target = list.find((l) => l.id === leaveId);
  if (!target) return { ok: false, message: "الطلب غير موجود." };
  if (target.employeeCode !== actor.employeeCode && actor.role !== "super_admin") {
    return { ok: false, message: "غير مسموح بتعديل طلب موظف آخر." };
  }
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
  const list = getLeaveRequests();
  const target = list.find((l) => l.id === leaveId);
  if (!target) return { ok: false, message: "الطلب غير موجود." };
  if (target.employeeCode !== actor.employeeCode && actor.role !== "super_admin") {
    return { ok: false, message: "غير مسموح بإلغاء طلب موظف آخر." };
  }
  writeJson(LEAVES_KEY, list.filter((l) => l.id !== leaveId), "leaves-updated");
  recordAudit(actor, "إلغاء طلب إجازة", `${target.employeeCode} - ${target.leaveType}`);
  return { ok: true, message: "تم إلغاء طلب الإجازة." };
}

export function reviewLeaveRequest(
  leaveId: string,
  status: LeaveStatus,
  reviewer: StaffUser,
  reviewNote = ""
): void {
  const list = getLeaveRequests();
  const target = list.find((l) => l.id === leaveId);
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
  const list = getLeaveRequests();
  const target = list.find((l) => l.id === leaveId);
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
