"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Ticket,
  deleteStoredTicket,
  getAllTickets,
  normalizeTicketId,
  saveTicketToStorage,
} from "@/lib/ticketsStorage";
import {
  DEFAULT_BG_IMAGE,
  DEFAULT_PRODUCTS,
  FONT_FAMILY_MAP,
  FONT_SIZE_MAP,
  FontFamilyKey,
  FontSizeKey,
  Product,
  deleteCategory,
  deleteProduct,
  getCategories,
  getProducts,
  getSiteSettings,
  renameCategory,
  saveCategories,
  saveProducts,
  saveSiteSettings,
  upsertProduct,
} from "@/lib/storeStorage";
import {
  AdminChangeNote,
  AdminPermissions,
  AdminRole,
  AuditLogEntry,
  AuditPurgeRange,
  LeaveRequest,
  LeaveType,
  PasswordResetRequest,
  StaffUser,
  WorkSession,
  addAdminChangeNote,
  cancelLeaveRequest,
  deleteStaffUser,
  flushSyncQueue,
  getAdminChangeNotes,
  getAuditLogs,
  getCurrentStaff,
  getLeaveRequests,
  getPermissionsForRole,
  getResetRequests,
  getStaffUsers,
  getSyncQueueCount,
  getWorkSessions,
  heartbeatWorkSession,
  isOnlineNow,
  loginStaff,
  logoutStaff,
  purgeAuditLogsByRange,
  recordAudit,
  rejectPasswordReset,
  requestPasswordReset,
  resolvePasswordReset,
  returnLeaveToPending,
  reviewLeaveRequest,
  saveStaffUsers,
  submitLeaveRequest,
  updateLeaveRequest,
} from "@/lib/authStorage";
import {
  BRANDING_FONT_CSS,
  BrandingFontKey,
  BrandingLayoutConfig,
  CUSTODY_STATUS_LABELS,
  CategoryPositionKey,
  CustodyStatus,
  DEFAULT_BRANDING_LAYOUT,
  EXTENDED_ROLE_LABELS,
  ExtendedRoleKey,
  InventorySheetItem,
  PendingSheetDraft,
  SalesEntry,
  SparePartCustody,
  StaffMeta,
  buildPermissionsForExtendedRole,
  computePriceDiffs,
  getAccessoriesInventory,
  getBrandingLayout,
  getCurrentMonthKey,
  getEffectivePermissions,
  getPendingSheetDrafts,
  getSalesLedger,
  getSpareCustodyList,
  getSparePartsInventory,
  getStaffDisplayRole,
  getStaffMetaMap,
  inventoryToStoreProducts,
  mapExtendedRoleToBase,
  parseSheetToInventory,
  recordSaleEntry,
  resolveRoleKeyForUser,
  saveAccessoriesInventory,
  saveBrandingLayout,
  savePendingSheetDrafts,
  saveSpareCustodyList,
  saveSparePartsInventory,
  saveStaffMeta,
  toGoogleSheetsCsvUrl,
  toggleSaleStatus,
} from "@/lib/staffSystem";

type AdminSection =
  | "overview"
  | "store"
  | "sales"
  | "tickets"
  | "instructions"
  | "leaves"
  | "resets"
  | "staff"
  | "changes"
  | "audit";

const QUICK_STATUSES = [
  "جاري الفحص",
  "قيد الإصلاح",
  "بانتظار قطع غيار",
  "جاهز للاستلام",
];

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=900&q=80";

const LEAVE_TYPES: LeaveType[] = ["عارضة", "اعتيادية", "مرضية", "طارئة"];

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}س ${m}د`;
}

function classifyAction(action: string): "delete" | "edit" | "create" | "other" {
  if (
    action.includes("حذف") ||
    action.includes("إلغاء") ||
    action.includes("رفض") ||
    action.includes("مسح")
  ) {
    return "delete";
  }
  if (
    action.includes("تعديل") ||
    action.includes("تحديث") ||
    action.includes("تغيير") ||
    action.includes("إعادة") ||
    action.includes("إرجاع")
  ) {
    return "edit";
  }
  if (
    action.includes("إضافة") ||
    action.includes("تقديم") ||
    action.includes("موافقة") ||
    action.includes("قبول")
  ) {
    return "create";
  }
  return "other";
}

function getFirstAllowedSection(
  roleKey: ExtendedRoleKey,
  perms: AdminPermissions
): AdminSection {
  if (roleKey === "super_admin") return "overview";
  if (roleKey === "sales") return "sales";
  if (roleKey === "storekeeper") return "store";
  if (perms.canManageStore || perms.canManageSettings) return "store";
  if (perms.canManageTickets) return "tickets";
  if (perms.canManageUsers) return "staff";
  if (perms.canViewAuditLog) return "audit";
  return "leaves";
}

function isSectionAllowed(
  sec: AdminSection,
  roleKey: ExtendedRoleKey,
  perms: AdminPermissions,
  isSuperAdmin: boolean
): boolean {
  switch (sec) {
    case "overview":
      return isSuperAdmin;
    case "store":
      return (
        isSuperAdmin ||
        roleKey === "storekeeper" ||
        perms.canManageStore ||
        perms.canManageSettings
      );
    case "sales":
      return isSuperAdmin || roleKey === "sales";
    case "tickets":
      return perms.canManageTickets;
    case "instructions":
    case "resets":
    case "changes":
      return isSuperAdmin;
    case "staff":
      return perms.canManageUsers;
    case "audit":
      return perms.canViewAuditLog;
    case "leaves":
      return true;
    default:
      return false;
  }
}

export default function AdminPage() {
  const [currentUser, setCurrentUser] = useState<StaffUser | null>(null);
  const [online, setOnline] = useState(true);
  const [queueCount, setQueueCount] = useState(0);

  const [loginUser, setLoginUser] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [loginError, setLoginError] = useState("");
  const [showForgotForm, setShowForgotForm] = useState(false);
  const [forgotCode, setForgotCode] = useState("");
  const [forgotUser, setForgotUser] = useState("");
  const [forgotMsg, setForgotMsg] = useState("");

  const [section, setSection] = useState<AdminSection>("store");

  const [siteName, setSiteName] = useState("BEBO MASR");
  const [bgImage, setBgImage] = useState(DEFAULT_BG_IMAGE);
  const [fontFamily, setFontFamily] = useState<FontFamilyKey>("cairo");
  const [fontSize, setFontSize] = useState<FontSizeKey>("md");

  const [branding, setBranding] = useState<BrandingLayoutConfig>(
    DEFAULT_BRANDING_LAYOUT
  );
  const [brandingMsg, setBrandingMsg] = useState("");

  const [sheetTarget, setSheetTarget] = useState<"spare_parts" | "accessories">(
    "accessories"
  );
  const [sheetUrl, setSheetUrl] = useState("");
  const [sheetMode, setSheetMode] = useState<"merge" | "replace">("merge");
  const [previewSpare, setPreviewSpare] = useState<InventorySheetItem[]>([]);
  const [previewAcc, setPreviewAcc] = useState<InventorySheetItem[]>([]);
  const [sheetDiffs, setSheetDiffs] = useState<string[]>([]);
  const [sheetMsg, setSheetMsg] = useState("");

  const [pendingDrafts, setPendingDrafts] = useState<PendingSheetDraft[]>([]);
  const [spareInventory, setSpareInventory] = useState<InventorySheetItem[]>([]);
  const [accInventory, setAccInventory] = useState<InventorySheetItem[]>([]);

  const [salesLedger, setSalesLedger] = useState<SalesEntry[]>([]);
  const [saleItemName, setSaleItemName] = useState("");
  const [saleAmount, setSaleAmount] = useState("");
  const [saleCustomerType, setSaleCustomerType] = useState<
    "retail" | "wholesale"
  >("retail");
  const [saleStatus, setSaleStatus] = useState<"confirmed" | "pending">(
    "confirmed"
  );
  const [salesSearch, setSalesSearch] = useState("");
  const [saleMsg, setSaleMsg] = useState("");

  const [ticketId, setTicketId] = useState("");
  const [device, setDevice] = useState("");
  const [status, setStatus] = useState("جاري الفحص");
  const [note, setNote] = useState("");
  const [ticketMsg, setTicketMsg] = useState("");
  const [tickets, setTickets] = useState<Record<string, Ticket>>({});

  const [custodyList, setCustodyList] = useState<SparePartCustody[]>([]);
  const [custodyTicketId, setCustodyTicketId] = useState("");
  const [custodyPartName, setCustodyPartName] = useState("");
  const [custodyQty, setCustodyQty] = useState("1");
  const [custodyTechLookup, setCustodyTechLookup] = useState("EMP-008");
  const [custodyMsg, setCustodyMsg] = useState("");

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [prodName, setProdName] = useState("");
  const [prodPrice, setProdPrice] = useState("");
  const [prodCategory, setProdCategory] = useState("إكسسوارات");
  const [prodImage, setProdImage] = useState("");
  const [storeMsg, setStoreMsg] = useState("");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingCategoryOld, setEditingCategoryOld] = useState<string | null>(
    null
  );
  const [editingCategoryValue, setEditingCategoryValue] = useState("");

  const [staffList, setStaffList] = useState<StaffUser[]>([]);
  const [staffMetaMap, setStaffMetaMap] = useState<Record<string, StaffMeta>>(
    {}
  );
  const [commissionDrafts, setCommissionDrafts] = useState<
    Record<string, string>
  >({});

  const [resetRequests, setResetRequests] = useState<PasswordResetRequest[]>([]);
  const [resetPasswords, setResetPasswords] = useState<Record<string, string>>(
    {}
  );
  const [resetNotes, setResetNotes] = useState<Record<string, string>>({});
  const [resetMsg, setResetMsg] = useState("");

  const [insStaffFilter, setInsStaffFilter] = useState("ALL");
  const [insTypeFilter, setInsTypeFilter] = useState<
    "all" | "delete" | "edit" | "create" | "other"
  >("all");
  const [insSearch, setInsSearch] = useState("");

  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [leaveType, setLeaveType] = useState<LeaveType>("اعتيادية");
  const [leaveFrom, setLeaveFrom] = useState("");
  const [leaveTo, setLeaveTo] = useState("");
  const [leaveReason, setLeaveReason] = useState("");
  const [leaveMsg, setLeaveMsg] = useState("");
  const [editingLeaveId, setEditingLeaveId] = useState<string | null>(null);
  const [editLeaveType, setEditLeaveType] = useState<LeaveType>("اعتيادية");
  const [editLeaveFrom, setEditLeaveFrom] = useState("");
  const [editLeaveTo, setEditLeaveTo] = useState("");
  const [editLeaveReason, setEditLeaveReason] = useState("");
  const [leaveReviewNotes, setLeaveReviewNotes] = useState<
    Record<string, string>
  >({});

  const [workSessions, setWorkSessions] = useState<WorkSession[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [adminNotes, setAdminNotes] = useState<AdminChangeNote[]>([]);
  const [newAdminNote, setNewAdminNote] = useState("");
  const [purgeRange, setPurgeRange] = useState<AuditPurgeRange>("day");
  const [auditMsg, setAuditMsg] = useState("");

  const [empCode, setEmpCode] = useState("");
  const [empName, setEmpName] = useState("");
  const [empTitle, setEmpTitle] = useState("");
  const [empUsername, setEmpUsername] = useState("");
  const [empPassword, setEmpPassword] = useState("");
  const [empRoleKey, setEmpRoleKey] = useState<ExtendedRoleKey>("technician");
  const [empCommission, setEmpCommission] = useState("0");
  const [empPerms, setEmpPerms] = useState<AdminPermissions>(
    buildPermissionsForExtendedRole(
      "technician",
      getPermissionsForRole("tickets_admin")
    )
  );
  const [staffMsg, setStaffMsg] = useState("");

  const reloadAll = () => {
    const user = getCurrentStaff();
    setCurrentUser(user);
    setOnline(isOnlineNow());
    setQueueCount(getSyncQueueCount());

    const settings = getSiteSettings();
    setSiteName(settings.siteName);
    setBgImage(settings.bgImage);
    setFontFamily(settings.fontFamily);
    setFontSize(settings.fontSize);

    setBranding(getBrandingLayout());
    setPendingDrafts(getPendingSheetDrafts());
    setSpareInventory(getSparePartsInventory());
    setAccInventory(getAccessoriesInventory());
    setSalesLedger(getSalesLedger());

    setTickets(getAllTickets());
    setCustodyList(getSpareCustodyList());

    const cats = getCategories();
    setCategories(cats);
    setProducts(getProducts());
    setProdCategory((prev) =>
      cats.includes(prev) ? prev : cats[0] || "إكسسوارات"
    );

    const users = getStaffUsers();
    setStaffList(users);
    const metaMap = getStaffMetaMap();
    setStaffMetaMap(metaMap);

    const drafts: Record<string, string> = {};
    for (const u of users) {
      drafts[u.employeeCode] = String(
        metaMap[u.employeeCode.toUpperCase()]?.commissionRate ?? 0
      );
    }
    setCommissionDrafts(drafts);

    setResetRequests(getResetRequests());
    setLeaves(getLeaveRequests());
    setWorkSessions(getWorkSessions());
    setAuditLogs(getAuditLogs());
    setAdminNotes(getAdminChangeNotes());
  };

  useEffect(() => {
    reloadAll();
    const onOnline = async () => {
      await flushSyncQueue();
      reloadAll();
    };
    const sync = () => reloadAll();

    const events = [
      "online",
      "offline",
      "storage",
      "staff-updated",
      "reset-updated",
      "leaves-updated",
      "sessions-updated",
      "audit-updated",
      "admin-notes-updated",
      "sync-updated",
      "store-updated",
      "tickets-updated",
      "sales-updated",
      "inventory-updated",
    ];
    for (const ev of events) window.addEventListener(ev, sync);
    window.addEventListener("online", onOnline);

    return () => {
      for (const ev of events) window.removeEventListener(ev, sync);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    const roleKey = resolveRoleKeyForUser(currentUser, staffMetaMap);
    const effectivePerms = getEffectivePermissions(currentUser, staffMetaMap);
    const superAdmin =
      currentUser.role === "super_admin" || roleKey === "super_admin";

    if (!isSectionAllowed(section, roleKey, effectivePerms, superAdmin)) {
      setSection(getFirstAllowedSection(roleKey, effectivePerms));
    }

    const interval = window.setInterval(() => {
      heartbeatWorkSession(currentUser.employeeCode);
      if (isOnlineNow()) void flushSyncQueue();
    }, 60000);

    return () => window.clearInterval(interval);
  }, [currentUser, staffMetaMap, section]);

  const statsByStaff = useMemo(() => {
    const map: Record<string, number> = {};
    for (const log of auditLogs) {
      if (log.action === "تسجيل دخول" || log.action === "تسجيل خروج") continue;
      map[log.employeeCode] = (map[log.employeeCode] || 0) + 1;
    }
    return map;
  }, [auditLogs]);

  const hoursByStaff = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of workSessions) {
      map[s.employeeCode] =
        (map[s.employeeCode] || 0) + (s.durationMinutes || 0);
    }
    return map;
  }, [workSessions]);

  const filteredInstructions = useMemo(() => {
    const q = insSearch.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (insStaffFilter !== "ALL" && log.employeeCode !== insStaffFilter) {
        return false;
      }
      const kind = classifyAction(log.action);
      if (insTypeFilter !== "all" && kind !== insTypeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        log.employeeCode.toLowerCase().includes(q) ||
        log.staffName.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        log.target.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, insStaffFilter, insTypeFilter, insSearch]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const user = loginStaff(loginUser, loginPass);
    if (!user) {
      setLoginError("بيانات الدخول غير صحيحة أو الحساب موقوف.");
      return;
    }
    const metaMap = getStaffMetaMap();
    const code = user.employeeCode.toUpperCase();
    const roleKey = resolveRoleKeyForUser(user, metaMap);

    if (!metaMap[code]?.roleKey) {
      saveStaffMeta(code, {
        roleKey,
        commissionRate: Number(metaMap[code]?.commissionRate || 0),
      });
    }

    const updatedMetaMap = getStaffMetaMap();
    const effectivePerms = getEffectivePermissions(user, updatedMetaMap);

    setLoginError("");
    setLoginUser("");
    setLoginPass("");
    setSection(getFirstAllowedSection(roleKey, effectivePerms));
    reloadAll();
  };

  if (!currentUser) {
    return (
      <div
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-[#0b0c10] px-5 text-zinc-100"
      >
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-white/15 bg-[#12141a] p-6">
          <p className="text-xs font-bold tracking-[0.2em] text-zinc-400 uppercase">
            {siteName} STAFF LOGIN
          </p>
          <h1 className="text-2xl font-extrabold text-white">دخول لوحة التحكم</h1>

          {!showForgotForm ? (
            <form onSubmit={handleLogin} className="space-y-3">
              <p className="text-xs text-zinc-400">
                تجريبي:{" "}
                <span className="font-mono text-zinc-200">admin</span> /{" "}
                <span className="font-mono text-zinc-200">design</span> /{" "}
                <span className="font-mono text-zinc-200">sales</span> /{" "}
                <span className="font-mono text-zinc-200">storekeeper</span> /{" "}
                <span className="font-mono text-zinc-200">tickets</span> /{" "}
                <span className="font-mono text-zinc-200">tech</span>{" "}
                (الباسورد:{" "}
                <span className="font-mono text-zinc-200">123</span>)
              </p>
              <input
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
                placeholder="اسم المستخدم"
                className="w-full rounded-xl border border-white/10 bg-[#0b0c10] px-4 py-3 text-sm text-white outline-none"
              />
              <input
                type="password"
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                placeholder="الرقم السري"
                className="w-full rounded-xl border border-white/10 bg-[#0b0c10] px-4 py-3 text-sm text-white outline-none"
              />
              {loginError && (
                <p className="text-xs font-bold text-rose-300">{loginError}</p>
              )}
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowForgotForm(true);
                    setForgotMsg("");
                  }}
                  className="text-xs text-sky-300 hover:underline"
                >
                  نسيت الرقم السري؟
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-white px-6 py-2.5 text-sm font-extrabold text-zinc-950"
                >
                  دخول
                </button>
              </div>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const res = requestPasswordReset(forgotCode, forgotUser);
                setForgotMsg(res.message);
                if (res.ok) {
                  setForgotCode("");
                  setForgotUser("");
                }
              }}
              className="space-y-3"
            >
              <p className="text-xs text-zinc-400">
                أدخل الكود الوظيفي واسم المستخدم لإرسال طلب استرجاع للمدير
                العام.
              </p>
              <input
                value={forgotCode}
                onChange={(e) => setForgotCode(e.target.value)}
                placeholder="الكود الوظيفي (مثال: EMP-003)"
                className="w-full rounded-xl border border-white/10 bg-[#0b0c10] px-4 py-3 text-sm text-white outline-none"
              />
              <input
                value={forgotUser}
                onChange={(e) => setForgotUser(e.target.value)}
                placeholder="اسم المستخدم"
                className="w-full rounded-xl border border-white/10 bg-[#0b0c10] px-4 py-3 text-sm text-white outline-none"
              />
              {forgotMsg && (
                <p className="text-xs font-bold text-emerald-300">
                  {forgotMsg}
                </p>
              )}
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setShowForgotForm(false)}
                  className="text-xs text-zinc-400 hover:text-white"
                >
                  رجوع لتسجيل الدخول
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-white px-5 py-2 text-xs font-extrabold text-zinc-950"
                >
                  إرسال الطلب
                </button>
              </div>
            </form>
          )}

          <div className="border-t border-white/10 pt-3">
            <Link href="/" className="text-xs text-zinc-400 hover:text-white">
              الرجوع للموقع
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activeMeta = staffMetaMap[currentUser.employeeCode.toUpperCase()];
  const activeRoleKey = resolveRoleKeyForUser(currentUser, staffMetaMap);
  const perms = getEffectivePermissions(currentUser, staffMetaMap);
  const isSuperAdmin =
    currentUser.role === "super_admin" || activeRoleKey === "super_admin";
  const isStorekeeperOnly = !isSuperAdmin && activeRoleKey === "storekeeper";
  const isTechnicianOnly = !isSuperAdmin && activeRoleKey === "technician";

  const canBrandingStudio = isSuperAdmin || activeRoleKey === "store_admin";
  const canSheetImporter = isSuperAdmin || activeRoleKey === "storekeeper";
  const canSalesPanel = isSuperAdmin || activeRoleKey === "sales";

  const pendingAccDrafts = pendingDrafts.filter(
    (d) => d.target === "accessories"
  );
  const pendingSpareDrafts = pendingDrafts.filter(
    (d) => d.target === "spare_parts"
  );

  const monthKey = getCurrentMonthKey();
  const currentCommissionRate = Number(activeMeta?.commissionRate || 0);
  const mySales = isSuperAdmin
    ? salesLedger
    : salesLedger.filter((s) => s.sellerCode === currentUser.employeeCode);
  const monthSales = mySales.filter((s) => s.monthKey === monthKey);
  const totalMonthSalesAmount = monthSales.reduce((acc, s) => acc + s.amount, 0);
  const confirmedMonthCommission = monthSales
    .filter((s) => s.status === "confirmed")
    .reduce((acc, s) => acc + s.commissionAmount, 0);
  const pendingMonthCommission = monthSales
    .filter((s) => s.status === "pending")
    .reduce((acc, s) => acc + s.commissionAmount, 0);

  const visibleCustody = isTechnicianOnly
    ? custodyList.filter(
        (c) =>
          c.technicianCode.toUpperCase() ===
            currentUser.employeeCode.toUpperCase() ||
          (c.technicianUsername || "").toLowerCase() ===
            currentUser.username.toLowerCase()
      )
    : custodyList;

  const returnedCustodyList = custodyList.filter((c) =>
    ["returned_ok", "defective", "bad_install"].includes(c.status)
  );

  const lowStockSpares = spareInventory.filter(
    (i) => i.quantity <= (i.minStock ?? 3)
  );
  const lowStockAccs = accInventory.filter(
    (i) => i.quantity <= (i.minStock ?? 3)
  );

  const pendingResetsCount = resetRequests.filter(
    (r) => r.status === "pending"
  ).length;
  const pendingLeavesCount = leaves.filter((l) => l.status === "pending").length;

  const visibleLeaves = isSuperAdmin
    ? leaves
    : leaves.filter((l) => l.employeeCode === currentUser.employeeCode);

  const handleBgFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      setBgImage(dataUrl);
      saveSiteSettings({ siteName, bgImage: dataUrl, fontFamily, fontSize });
      recordAudit(currentUser, "رفع خلفية محلية للموقع", file.name);
      setBrandingMsg(`تم تطبيق الخلفية المحلية (${file.name}).`);
      reloadAll();
    };
    reader.readAsDataURL(file);
  };

  const handleSheetFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const defaultCat =
      sheetTarget === "spare_parts" ? "قطع غيار" : categories[0] || "إكسسوارات";
    const parsed = parseSheetToInventory(text, defaultCat, FALLBACK_IMAGE);

    if (sheetTarget === "spare_parts") {
      setPreviewSpare(parsed);
      setPreviewAcc([]);
      setSheetDiffs(computePriceDiffs(spareInventory, parsed));
    } else {
      setPreviewAcc(parsed);
      setPreviewSpare([]);
      setSheetDiffs(computePriceDiffs(accInventory, parsed));
    }
    setSheetMsg(
      `تمت قراءة ${parsed.length} صنف من (${file.name}). راجع المعاينة ثم اضغط إرسال المسودة.`
    );
  };

  const handleFetchGoogleSheet = async () => {
    const csvUrl = toGoogleSheetsCsvUrl(sheetUrl);
    if (!csvUrl) {
      setSheetMsg("أدخل رابط Google Sheets أو CSV.");
      return;
    }
    try {
      const res = await fetch(csvUrl);
      if (!res.ok) throw new Error("تعذر جلب الشيت");
      const text = await res.text();
      const defaultCat =
        sheetTarget === "spare_parts"
          ? "قطع غيار"
          : categories[0] || "إكسسوارات";
      const parsed = parseSheetToInventory(text, defaultCat, FALLBACK_IMAGE);

      if (sheetTarget === "spare_parts") {
        setPreviewSpare(parsed);
        setPreviewAcc([]);
        setSheetDiffs(computePriceDiffs(spareInventory, parsed));
      } else {
        setPreviewAcc(parsed);
        setPreviewSpare([]);
        setSheetDiffs(computePriceDiffs(accInventory, parsed));
      }
      setSheetMsg(`تم جلب ${parsed.length} صنف من الشيت.`);
    } catch {
      setSheetMsg(
        "تأكد أن الشيت منشور للعامة أو ارفعه كملف CSV/Excel مباشرة."
      );
    }
  };

  const handleSendSheetDraft = () => {
    const items = sheetTarget === "spare_parts" ? previewSpare : previewAcc;
    if (items.length === 0) return;

    const draft: PendingSheetDraft = {
      id: `draft-${Date.now()}`,
      target: sheetTarget,
      mode: sheetMode,
      uploadedByCode: currentUser.employeeCode,
      uploadedByName: currentUser.name,
      createdAt: new Date().toLocaleString("ar-EG"),
      diffs: sheetDiffs,
      items,
    };

    savePendingSheetDrafts([draft, ...pendingDrafts]);
    recordAudit(
      currentUser,
      sheetTarget === "spare_parts"
        ? "إرسال شيت قطع غيار لمشرف الصيانة"
        : "إرسال شيت إكسسوارات لمنسق المتجر",
      `${items.length} صنف`
    );
    setSheetMsg(
      sheetTarget === "spare_parts"
        ? "تم إرسال شيت قطع الغيار كمسودة لمشرف الصيانة."
        : "تم إرسال شيت الإكسسوارات كمسودة لمنسق المتجر."
    );
    setPreviewSpare([]);
    setPreviewAcc([]);
    setSheetDiffs([]);
    reloadAll();
  };

  const handleApproveDraft = (draft: PendingSheetDraft) => {
    if (draft.target === "accessories") {
      const nextAcc =
        draft.mode === "replace"
          ? draft.items
          : [...draft.items, ...accInventory];
      saveAccessoriesInventory(nextAcc);
      const storeProds = inventoryToStoreProducts(nextAcc);
      const newCats = Array.from(
        new Set([
          ...categories,
          ...nextAcc.map((p) => p.category).filter(Boolean),
        ])
      );
      saveCategories(newCats);
      saveProducts(storeProds);
      window.dispatchEvent(new Event("store-updated"));
      recordAudit(
        currentUser,
        "اعتماد ونشر شيت الإكسسوارات",
        `${draft.items.length} صنف`
      );
      setBrandingMsg("تم اعتماد شيت الإكسسوارات وتحديث المتجر والسيلز.");
    } else {
      const nextSpare =
        draft.mode === "replace"
          ? draft.items
          : [...draft.items, ...spareInventory];
      saveSparePartsInventory(nextSpare);
      recordAudit(
        currentUser,
        "اعتماد شيت قطع الغيار",
        `${draft.items.length} صنف`
      );
      setTicketMsg("تم اعتماد شيت قطع الغيار وتحديث العهدة والسيلز.");
    }

    savePendingSheetDrafts(pendingDrafts.filter((d) => d.id !== draft.id));
    reloadAll();
  };

  const handleRejectDraft = (draft: PendingSheetDraft) => {
    savePendingSheetDrafts(pendingDrafts.filter((d) => d.id !== draft.id));
    recordAudit(
      currentUser,
      "رفض مسودة شيت مخزن",
      `${draft.target} (${draft.items.length} صنف)`
    );
    reloadAll();
  };

  const handleRecordSale = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSalesPanel) return;
    const amountNum = Number(saleAmount);
    if (!saleItemName.trim() || !amountNum || amountNum <= 0) {
      setSaleMsg("أدخل اسم الصنف وقيمة بيع صحيحة.");
      return;
    }
    const entry = recordSaleEntry(
      currentUser,
      saleItemName,
      amountNum,
      currentCommissionRate,
      saleCustomerType,
      saleStatus
    );
    recordAudit(
      currentUser,
      "تسجيل مبيعات وعمولة",
      `${entry.itemName} (${entry.amount} ج.م • عمولة ${entry.commissionAmount} ج.م)`
    );
    setSaleMsg(`تم تسجيل البيع • عمولتك: ${entry.commissionAmount} ج.م`);
    setSaleItemName("");
    setSaleAmount("");
    reloadAll();
  };

  const handleTicketSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!perms.canManageTickets) return;
    const cleanId = normalizeTicketId(ticketId);
    if (!cleanId || !device.trim()) {
      setTicketMsg("اكتب الكود والجهاز.");
      return;
    }
    const saved = saveTicketToStorage({
      id: cleanId,
      device,
      status: status.trim() || "جاري الفحص",
      note,
    });
    recordAudit(
      currentUser,
      "حفظ/تحديث تذكرة صيانة",
      `#${saved.id} - ${saved.status}`
    );
    setTicketMsg(`تم حفظ #${saved.id}`);
    setTicketId("");
    setDevice("");
    setNote("");
    reloadAll();
  };

  const handleDeleteAnyTicket = (t: Ticket) => {
    if (!perms.canManageTickets || isTechnicianOnly) return;
    deleteStoredTicket(t.id);
    const all = getAllTickets();
    if (all[t.id]) {
      saveTicketToStorage({
        id: t.id,
        device: t.device,
        status: "ملغاة",
        note: "تم حذف/إلغاء التذكرة بواسطة مشرف الصيانة",
      });
    }
    recordAudit(currentUser, "حذف/إلغاء تذكرة صيانة", `#${t.id}`);
    reloadAll();
  };

  const handleAddCustody = (e: React.FormEvent) => {
    e.preventDefault();
    if (!perms.canManageTickets || isTechnicianOnly) return;
    if (!custodyPartName.trim()) {
      setCustodyMsg("أدخل اسم قطعة الغيار.");
      return;
    }
    const lookup = custodyTechLookup.trim().toLowerCase();
    const matchedTech = staffList.find(
      (u) =>
        u.employeeCode.toLowerCase() === lookup ||
        u.username.toLowerCase() === lookup
    );
    if (!matchedTech) {
      setCustodyMsg("اكتب كود أو يوزر فني صحيح (مثال: EMP-006 أو tech1).");
      return;
    }

    const item: SparePartCustody = {
      id: `cust-${Date.now()}`,
      ticketId: custodyTicketId.trim()
        ? normalizeTicketId(custodyTicketId) || custodyTicketId.trim()
        : "بدون تذكرة",
      partName: custodyPartName.trim(),
      quantity: Math.max(1, Number(custodyQty) || 1),
      technicianCode: matchedTech.employeeCode,
      technicianUsername: matchedTech.username,
      technicianName: matchedTech.name,
      status: "in_use",
      returnConfirmed: false,
      createdAt: new Date().toLocaleString("ar-EG"),
    };

    saveSpareCustodyList([item, ...custodyList]);
    recordAudit(
      currentUser,
      "صرف عهدة قطعة غيار لفني",
      `${item.technicianCode} (${item.technicianUsername}) - ${item.partName} (×${item.quantity})`
    );
    setCustodyMsg(
      `تم تسجيل العهدة على الفني ${item.technicianCode} / ${item.technicianUsername}.`
    );
    setCustodyTicketId("");
    setCustodyPartName("");
    setCustodyQty("1");
    reloadAll();
  };

  const handleCustodyStatusChange = (id: string, nextStatus: CustodyStatus) => {
    if (!perms.canManageTickets) return;
    const target = custodyList.find((c) => c.id === id);
    if (!target) return;
    const next = custodyList.map((c) =>
      c.id === id
        ? {
            ...c,
            status: nextStatus,
            returnConfirmed: false,
            updatedAt: new Date().toLocaleString("ar-EG"),
          }
        : c
    );
    saveSpareCustodyList(next);
    recordAudit(
      currentUser,
      `تحديث حالة عهدة: ${CUSTODY_STATUS_LABELS[nextStatus]}`,
      `${target.technicianCode} - ${target.partName}`
    );
    reloadAll();
  };

  const handleConfirmCustodyReturn = (item: SparePartCustody) => {
    if (!isStorekeeperOnly && !isSuperAdmin) return;
    const next = custodyList.map((c) =>
      c.id === item.id
        ? {
            ...c,
            returnConfirmed: true,
            updatedAt: new Date().toLocaleString("ar-EG"),
          }
        : c
    );
    saveSpareCustodyList(next);
    recordAudit(
      currentUser,
      "تأكيد استلام مرتجع في المخزن",
      `${item.technicianCode} - ${item.partName} (${CUSTODY_STATUS_LABELS[item.status]})`
    );
    reloadAll();
  };

  const handleDeleteCustody = (item: SparePartCustody) => {
    if (!perms.canManageTickets || isTechnicianOnly) return;
    saveSpareCustodyList(custodyList.filter((c) => c.id !== item.id));
    recordAudit(
      currentUser,
      "حذف/إلغاء عهدة قطعة غيار",
      `${item.technicianCode} - ${item.partName}`
    );
    reloadAll();
  };

  const handleProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!perms.canManageStore || isStorekeeperOnly) return;
    if (!prodName.trim() || !prodPrice.trim()) {
      setStoreMsg("اكتب الاسم والسعر.");
      return;
    }
    const saved = upsertProduct({
      id: editingProductId ?? undefined,
      name: prodName,
      price: Number(prodPrice),
      category: prodCategory,
      image: prodImage || FALLBACK_IMAGE,
    });
    window.dispatchEvent(new Event("store-updated"));
    recordAudit(
      currentUser,
      editingProductId ? "تعديل منتج" : "إضافة منتج",
      saved.name
    );
    setStoreMsg(`تم حفظ "${saved.name}" وتحديث الموقع.`);
    setEditingProductId(null);
    setProdName("");
    setProdPrice("");
    setProdImage("");
    reloadAll();
  };

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!perms.canManageUsers) return;
    if (
      !empCode.trim() ||
      !empName.trim() ||
      !empUsername.trim() ||
      !empPassword.trim()
    ) {
      setStaffMsg("أكمل الكود الوظيفي، الاسم، اليوزر، والرقم السري.");
      return;
    }
    const code = empCode.trim().toUpperCase();
    const exists = staffList.some(
      (u) =>
        u.username.toLowerCase() === empUsername.trim().toLowerCase() ||
        u.employeeCode.toUpperCase() === code
    );
    if (exists) {
      setStaffMsg("الكود الوظيفي أو اسم المستخدم مستخدم بالفعل.");
      return;
    }

    const baseRole: AdminRole = mapExtendedRoleToBase(empRoleKey);
    const resolvedPerms =
      empRoleKey === "custom"
        ? empPerms
        : buildPermissionsForExtendedRole(
            empRoleKey,
            getPermissionsForRole(baseRole, empPerms)
          );

    const newUser: StaffUser = {
      id: `u-${Date.now()}`,
      employeeCode: code,
      name: empName.trim(),
      jobTitle: empTitle.trim() || EXTENDED_ROLE_LABELS[empRoleKey],
      username: empUsername.trim(),
      password: empPassword,
      role: baseRole,
      active: true,
      permissions: resolvedPerms,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    saveStaffUsers([...staffList, newUser]);
    saveStaffMeta(code, {
      roleKey: empRoleKey,
      commissionRate: Math.max(0, Math.min(100, Number(empCommission) || 0)),
    });

    recordAudit(
      currentUser,
      "إضافة موظف جديد",
      `${code} - ${newUser.name} (${EXTENDED_ROLE_LABELS[empRoleKey]})`
    );
    setStaffMsg(
      `تم إضافة الموظف ${code} بدور ${EXTENDED_ROLE_LABELS[empRoleKey]}.`
    );
    setEmpCode("");
    setEmpName("");
    setEmpTitle("");
    setEmpUsername("");
    setEmpPassword("");
    setEmpCommission("0");
    reloadAll();
  };

  return (
    <div
      dir="rtl"
      style={{
        fontFamily:
          BRANDING_FONT_CSS[branding.fontFamily] || FONT_FAMILY_MAP[fontFamily],
        fontSize: FONT_SIZE_MAP[fontSize],
      }}
      className="relative min-h-screen overflow-x-hidden bg-[#0b0c10] px-5 py-10 text-zinc-100"
    >
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <img
          src={bgImage || DEFAULT_BG_IMAGE}
          alt=""
          aria-hidden="true"
          style={{
            opacity: branding.bgOpacity,
            filter: `blur(${branding.bgBlurPx}px) contrast(${branding.bgContrast}%)`,
            objectFit: branding.imageFit,
          }}
          className="h-full w-full scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0b0c10]/75 via-[#0b0c10]/75 to-[#0b0c10]/95" />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div
            style={{
              textAlign: branding.headingAlign,
              transform: `translateY(${branding.headingOffsetY}px)`,
            }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-bold tracking-[0.2em] text-zinc-400 uppercase">
                {siteName} ADMIN
              </p>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  online
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-amber-500/20 text-amber-300"
                }`}
              >
                {online ? "متصل" : "أوفلاين (حفظ محلي)"}
              </span>
              {queueCount > 0 && (
                <span className="rounded-full bg-sky-500/20 px-2.5 py-0.5 text-[11px] font-bold text-sky-300">
                  طابور مزامنة: {queueCount}
                </span>
              )}
            </div>
            <h1 className="mt-1 text-2xl font-extrabold text-white">
              {currentUser.name}{" "}
              <span className="rounded-full bg-white/10 px-3 py-0.5 text-xs font-bold text-emerald-300">
                {currentUser.employeeCode} •{" "}
                {getStaffDisplayRole(currentUser, staffMetaMap)}
              </span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setSection("overview")}
                className={`rounded-full px-4 py-1.5 text-xs font-bold ${
                  section === "overview"
                    ? "bg-white text-zinc-950"
                    : "border border-white/15"
                }`}
              >
                الملخص التنفيذي
              </button>
            )}
            {canSalesPanel && (
              <button
                type="button"
                onClick={() => setSection("sales")}
                className={`rounded-full px-4 py-1.5 text-xs font-bold ${
                  section === "sales"
                    ? "bg-white text-zinc-950"
                    : "border border-white/15"
                }`}
              >
                المبيعات والعمولات والمخزون
              </button>
            )}
            {(isStorekeeperOnly ||
              perms.canManageStore ||
              perms.canManageSettings) && (
              <button
                type="button"
                onClick={() => setSection("store")}
                className={`rounded-full px-4 py-1.5 text-xs font-bold ${
                  section === "store"
                    ? "bg-white text-zinc-950"
                    : "border border-white/15"
                }`}
              >
                {isStorekeeperOnly
                  ? "شيتات ومرتجعات المخزن"
                  : "المتجر والبراندنج"}
              </button>
            )}
            {perms.canManageTickets && (
              <button
                type="button"
                onClick={() => setSection("tickets")}
                className={`rounded-full px-4 py-1.5 text-xs font-bold ${
                  section === "tickets"
                    ? "bg-white text-zinc-950"
                    : "border border-white/15"
                }`}
              >
                {isTechnicianOnly ? "تذاكري وعهدتي" : "الصيانة والعهدة"}
              </button>
            )}
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setSection("instructions")}
                className={`rounded-full px-4 py-1.5 text-xs font-bold ${
                  section === "instructions"
                    ? "bg-white text-zinc-950"
                    : "border border-white/15"
                }`}
              >
                الإنستركشن
              </button>
            )}
            <button
              type="button"
              onClick={() => setSection("leaves")}
              className={`rounded-full px-4 py-1.5 text-xs font-bold ${
                section === "leaves"
                  ? "bg-white text-zinc-950"
                  : "border border-white/15"
              }`}
            >
              {isSuperAdmin ? "اعتماد الإجازات" : "طلب إجازة"}
              {isSuperAdmin && pendingLeavesCount > 0 && (
                <span className="mr-1.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] text-zinc-950">
                  {pendingLeavesCount}
                </span>
              )}
            </button>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setSection("resets")}
                className={`rounded-full px-4 py-1.5 text-xs font-bold ${
                  section === "resets"
                    ? "bg-white text-zinc-950"
                    : "border border-white/15"
                }`}
              >
                طلبات الباسورد
                {pendingResetsCount > 0 && (
                  <span className="mr-1.5 rounded-full bg-rose-400 px-1.5 py-0.5 text-[10px] text-zinc-950">
                    {pendingResetsCount}
                  </span>
                )}
              </button>
            )}
            {perms.canManageUsers && (
              <button
                type="button"
                onClick={() => setSection("staff")}
                className={`rounded-full px-4 py-1.5 text-xs font-bold ${
                  section === "staff"
                    ? "bg-white text-zinc-950"
                    : "border border-white/15"
                }`}
              >
                الموظفون والعمولات
              </button>
            )}
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setSection("changes")}
                className={`rounded-full px-4 py-1.5 text-xs font-bold ${
                  section === "changes"
                    ? "bg-white text-zinc-950"
                    : "border border-white/15"
                }`}
              >
                التعديلات الإدارية
              </button>
            )}
            {perms.canViewAuditLog && (
              <button
                type="button"
                onClick={() => setSection("audit")}
                className={`rounded-full px-4 py-1.5 text-xs font-bold ${
                  section === "audit"
                    ? "bg-white text-zinc-950"
                    : "border border-white/15"
                }`}
              >
                سجل النشاط والعمل
              </button>
            )}
            <Link
              href="/"
              className="rounded-full border border-white/15 px-4 py-1.5 text-xs font-bold"
            >
              الموقع
            </Link>
            <button
              type="button"
              onClick={() => {
                logoutStaff();
                reloadAll();
              }}
              className="rounded-full border border-rose-500/40 px-4 py-1.5 text-xs font-bold text-rose-300"
            >
              خروج
            </button>
          </div>
        </div>

        <div
          style={{ transform: `translateX(${branding.bodyOffsetX}px)` }}
          className="space-y-8"
        >
          {section === "overview" && isSuperAdmin && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-white/10 bg-[#12141a]/95 p-5">
                  <p className="text-xs text-zinc-400">
                    مبيعات الشهر ({monthKey})
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-white">
                    {totalMonthSalesAmount.toFixed(2)} ج.م
                  </p>
                  <p className="mt-1 text-[11px] text-emerald-300">
                    عمولات مؤكدة: {confirmedMonthCommission.toFixed(2)} ج.م
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#12141a]/95 p-5">
                  <p className="text-xs text-zinc-400">تذاكر الصيانة النشطة</p>
                  <p className="mt-1 text-2xl font-extrabold text-sky-300">
                    {
                      Object.values(tickets).filter(
                        (t) =>
                          t.status !== "جاهز للاستلام" && t.status !== "ملغاة"
                      ).length
                    }
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#12141a]/95 p-5">
                  <p className="text-xs text-zinc-400">تنبيهات النواقص</p>
                  <p className="mt-1 text-2xl font-extrabold text-amber-300">
                    {lowStockSpares.length + lowStockAccs.length} صنف
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#12141a]/95 p-5">
                  <p className="text-xs text-zinc-400">طلبات معلقة للإدارة</p>
                  <p className="mt-1 text-2xl font-extrabold text-rose-300">
                    {pendingLeavesCount + pendingResetsCount}
                  </p>
                </div>
              </div>

              <div className="space-y-2 rounded-2xl border border-white/10 bg-[#12141a]/95 p-5">
                <h2 className="text-base font-extrabold text-white">
                  آخر تحركات الموظفين
                </h2>
                {auditLogs.slice(0, 6).map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b0c10] px-4 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-emerald-300">
                        {log.employeeCode}
                      </span>
                      <span className="mx-2 font-bold text-white">
                        {log.staffName}
                      </span>
                      <span className="text-zinc-300">— {log.action}</span>
                    </div>
                    <span className="font-mono text-zinc-500">
                      {log.createdAt}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === "sales" && canSalesPanel && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-4">
                <div className="rounded-2xl border border-white/10 bg-[#12141a]/95 p-5">
                  <p className="text-xs text-zinc-400">نسبتك المحددة</p>
                  <p className="mt-1 text-2xl font-extrabold text-amber-300">
                    {currentCommissionRate}%
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#12141a]/95 p-5">
                  <p className="text-xs text-zinc-400">
                    مبيعات الشهر ({monthKey})
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-white">
                    {totalMonthSalesAmount.toFixed(2)} ج.م
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#12141a]/95 p-5">
                  <p className="text-xs text-zinc-400">عمولة مؤكدة</p>
                  <p className="mt-1 text-2xl font-extrabold text-emerald-300">
                    {confirmedMonthCommission.toFixed(2)} ج.م
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#12141a]/95 p-5">
                  <p className="text-xs text-zinc-400">عمولة مبدئية</p>
                  <p className="mt-1 text-2xl font-extrabold text-sky-300">
                    {pendingMonthCommission.toFixed(2)} ج.م
                  </p>
                </div>
              </div>

              <div className="space-y-4 rounded-2xl border border-white/10 bg-[#12141a]/95 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-extrabold text-white">
                    المتاح في المخزن (قطع غيار + إكسسوارات)
                  </h2>
                  <input
                    value={salesSearch}
                    onChange={(e) => setSalesSearch(e.target.value)}
                    placeholder="ابحث..."
                    className="rounded-xl border border-white/15 bg-[#0b0c10] px-3.5 py-2 text-xs outline-none"
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2 rounded-xl border border-white/10 bg-[#0b0c10] p-4">
                    <h3 className="text-sm font-extrabold text-amber-300">
                      قطع الغيار ({spareInventory.length})
                    </h3>
                    {spareInventory
                      .filter((i) =>
                        i.name
                          .toLowerCase()
                          .includes(salesSearch.trim().toLowerCase())
                      )
                      .map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#12141a] px-3 py-2 text-xs"
                        >
                          <div>
                            <p className="font-bold text-white">{item.name}</p>
                            <p className="text-[11px] text-zinc-400">
                              كمية: {item.quantity} • قطاعي: {item.retailPrice} •
                              تاجر: {item.wholesalePrice}
                            </p>
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSaleItemName(item.name);
                                setSaleAmount(String(item.retailPrice));
                                setSaleCustomerType("retail");
                              }}
                              className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold"
                            >
                              قطاعي
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSaleItemName(`${item.name} (تاجر)`);
                                setSaleAmount(String(item.wholesalePrice));
                                setSaleCustomerType("wholesale");
                              }}
                              className="rounded-lg bg-amber-400/20 px-2.5 py-1 text-[11px] font-bold text-amber-300"
                            >
                              تاجر
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                  <div className="space-y-2 rounded-xl border border-white/10 bg-[#0b0c10] p-4">
                    <h3 className="text-sm font-extrabold text-sky-300">
                      الإكسسوارات ({accInventory.length})
                    </h3>
                    {accInventory
                      .filter((i) =>
                        i.name
                          .toLowerCase()
                          .includes(salesSearch.trim().toLowerCase())
                      )
                      .map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#12141a] px-3 py-2 text-xs"
                        >
                          <div>
                            <p className="font-bold text-white">{item.name}</p>
                            <p className="text-[11px] text-zinc-400">
                              كمية: {item.quantity} • قطاعي: {item.retailPrice} •
                              تاجر: {item.wholesalePrice}
                            </p>
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSaleItemName(item.name);
                                setSaleAmount(String(item.retailPrice));
                                setSaleCustomerType("retail");
                              }}
                              className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold"
                            >
                              قطاعي
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSaleItemName(`${item.name} (تاجر)`);
                                setSaleAmount(String(item.wholesalePrice));
                                setSaleCustomerType("wholesale");
                              }}
                              className="rounded-lg bg-sky-400/20 px-2.5 py-1 text-[11px] font-bold text-sky-300"
                            >
                              تاجر
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              </div>

              <form
                onSubmit={handleRecordSale}
                className="grid gap-3 rounded-2xl border border-white/10 bg-[#12141a]/95 p-5 sm:grid-cols-4"
              >
                <input
                  value={saleItemName}
                  onChange={(e) => setSaleItemName(e.target.value)}
                  placeholder="اسم الصنف أو العملية"
                  className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none sm:col-span-2"
                />
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  value={saleAmount}
                  onChange={(e) => setSaleAmount(e.target.value)}
                  placeholder="قيمة البيع (ج.م)"
                  className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                />
                <select
                  value={saleStatus}
                  onChange={(e) =>
                    setSaleStatus(e.target.value as "confirmed" | "pending")
                  }
                  className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                >
                  <option value="confirmed">مؤكدة</option>
                  <option value="pending">مفتوحة</option>
                </select>
                <div className="flex items-center justify-between sm:col-span-4">
                  <span className="text-xs text-emerald-300">{saleMsg}</span>
                  <button
                    type="submit"
                    className="rounded-full bg-white px-5 py-2 text-xs font-extrabold text-zinc-950"
                  >
                    تسجيل البيع
                  </button>
                </div>
              </form>

              <div className="space-y-2 rounded-2xl border border-white/10 bg-[#12141a]/95 p-5">
                {mySales.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b0c10] px-4 py-3 text-xs"
                  >
                    <div>
                      <span className="font-mono text-emerald-300">
                        {s.sellerCode}
                      </span>
                      <span className="mx-2 font-bold text-white">
                        {s.itemName}
                      </span>
                      <span className="text-zinc-400">
                        {s.amount} ج.م × {s.commissionRate}%
                      </span>
                    </div>
                    <div className="flex items-center gap-2 font-mono">
                      <span className="font-bold text-amber-300">
                        عمولة: {s.commissionAmount} ج.م
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          toggleSaleStatus(
                            s.id,
                            s.status === "confirmed" ? "pending" : "confirmed"
                          );
                          reloadAll();
                        }}
                        className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px]"
                      >
                        {s.status === "confirmed" ? "مؤكدة" : "مفتوحة"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === "store" &&
            (isStorekeeperOnly ||
              perms.canManageStore ||
              perms.canManageSettings) && (
              <div className="space-y-8">
                {canSheetImporter && (
                  <section className="space-y-4 rounded-2xl border border-emerald-500/25 bg-[#12141a]/95 p-5">
                    <h2 className="text-lg font-extrabold text-emerald-300">
                      لوحة أمين المخزن: إرسال شيت الإكسسوارات للمنسق وشيت
                      قطع الغيار لمشرف الصيانة
                    </h2>
                    <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-4">
                      <select
                        value={sheetTarget}
                        onChange={(e) => {
                          setSheetTarget(
                            e.target.value as "spare_parts" | "accessories"
                          );
                          setPreviewSpare([]);
                          setPreviewAcc([]);
                          setSheetDiffs([]);
                        }}
                        className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2.5 text-xs font-bold outline-none"
                      >
                        <option value="accessories">
                          شيت الإكسسوارات (لمسودة المنسق)
                        </option>
                        <option value="spare_parts">
                          شيت قطع الغيار (لمسودة المشرف)
                        </option>
                      </select>
                      <label className="flex cursor-pointer flex-col justify-center rounded-xl border border-dashed border-white/20 bg-[#0b0c10] px-4 py-2 text-xs">
                        <span>رفع ملف CSV/Excel</span>
                        <input
                          type="file"
                          accept=".csv,.tsv,.txt,.xlsx,.xls"
                          onChange={handleSheetFileUpload}
                          className="mt-1 text-[11px]"
                        />
                      </label>
                      <input
                        value={sheetUrl}
                        onChange={(e) => setSheetUrl(e.target.value)}
                        placeholder="رابط Google Sheets"
                        className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-xs outline-none"
                      />
                      <div className="flex gap-2">
                        <select
                          value={sheetMode}
                          onChange={(e) =>
                            setSheetMode(e.target.value as "merge" | "replace")
                          }
                          className="rounded-xl border border-white/10 bg-[#0b0c10] px-2.5 py-2 text-xs outline-none"
                        >
                          <option value="merge">دمج</option>
                          <option value="replace">استبدال</option>
                        </select>
                        <button
                          type="button"
                          onClick={handleFetchGoogleSheet}
                          className="flex-1 rounded-xl bg-sky-400 px-3 py-2 text-xs font-extrabold text-zinc-950"
                        >
                          جلب
                        </button>
                      </div>
                    </div>
                    {sheetMsg && (
                      <p className="text-xs font-bold text-emerald-300">
                        {sheetMsg}
                      </p>
                    )}
                    {sheetDiffs.length > 0 && (
                      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                        {sheetDiffs.map((d, i) => (
                          <div key={i}>{d}</div>
                        ))}
                      </div>
                    )}
                    {(previewSpare.length > 0 || previewAcc.length > 0) && (
                      <button
                        type="button"
                        onClick={handleSendSheetDraft}
                        className="rounded-full bg-emerald-400 px-5 py-2 text-xs font-extrabold text-zinc-950"
                      >
                        إرسال المسودة للمراجعة والاعتماد
                      </button>
                    )}
                  </section>
                )}

                {isStorekeeperOnly && (
                  <section className="space-y-3 rounded-2xl border border-amber-500/25 bg-[#12141a]/95 p-5">
                    <h2 className="text-lg font-extrabold text-amber-300">
                      مرتجعات الصيانة الواردة للمخزن
                    </h2>
                    {returnedCustodyList.length === 0 ? (
                      <p className="text-xs text-zinc-400">
                        لا توجد مرتجعات مسجلة حالياً.
                      </p>
                    ) : (
                      returnedCustodyList.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b0c10] px-4 py-3 text-xs"
                        >
                          <div>
                            <span className="font-mono font-bold text-emerald-300">
                              {item.technicianCode}
                            </span>
                            {item.technicianUsername && (
                              <span className="mx-1 text-zinc-400">
                                ({item.technicianUsername})
                              </span>
                            )}
                            <span className="mx-2 font-bold text-white">
                              {item.partName} (×{item.quantity})
                            </span>
                            <span className="rounded-full bg-white/10 px-2 py-0.5 text-amber-300">
                              {CUSTODY_STATUS_LABELS[item.status]}
                            </span>
                          </div>
                          {item.returnConfirmed ? (
                            <span className="rounded-full bg-emerald-500/20 px-3 py-1 font-bold text-emerald-300">
                              تم الاستلام
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleConfirmCustodyReturn(item)}
                              className="rounded-lg bg-emerald-400 px-3 py-1 font-bold text-zinc-950"
                            >
                              تأكيد الاستلام
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </section>
                )}

                {canBrandingStudio && pendingAccDrafts.length > 0 && (
                  <section className="space-y-3 rounded-2xl border border-sky-500/30 bg-[#12141a]/95 p-5">
                    <h2 className="text-lg font-extrabold text-sky-300">
                      شيتات الإكسسوارات الواردة من المخزن (بانتظار اعتماد
                      المنسق)
                    </h2>
                    {pendingAccDrafts.map((draft) => (
                      <div
                        key={draft.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0b0c10] p-4 text-xs"
                      >
                        <div>
                          <p className="font-bold text-white">
                            {draft.items.length} صنف • من {draft.uploadedByCode} (
                            {draft.uploadedByName})
                          </p>
                          <p className="text-zinc-400">{draft.createdAt}</p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleApproveDraft(draft)}
                            className="rounded-lg bg-emerald-400 px-3.5 py-1.5 font-bold text-zinc-950"
                          >
                            اعتماد ونشر للمتجر
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRejectDraft(draft)}
                            className="rounded-lg bg-rose-500 px-3.5 py-1.5 font-bold text-white"
                          >
                            رفض
                          </button>
                        </div>
                      </div>
                    ))}
                  </section>
                )}

                {canBrandingStudio && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveBrandingLayout(branding);
                      saveSiteSettings({
                        siteName,
                        bgImage,
                        fontFamily,
                        fontSize,
                      });
                      recordAudit(
                        currentUser,
                        "تحديث تنسيق الموقع والبراندنج",
                        siteName
                      );
                      setBrandingMsg("تم حفظ التنسيق وتحديث الموقع.");
                      reloadAll();
                    }}
                    className="grid gap-3 rounded-2xl border border-white/10 bg-[#12141a]/95 p-5 sm:grid-cols-3"
                  >
                    <h2 className="text-lg font-extrabold text-white sm:col-span-3">
                      بانل منسق المتجر والبراندنج
                    </h2>
                    <input
                      value={siteName}
                      onChange={(e) => setSiteName(e.target.value)}
                      placeholder="اسم الموقع"
                      className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                    />
                    <select
                      value={branding.fontFamily}
                      onChange={(e) =>
                        setBranding({
                          ...branding,
                          fontFamily: e.target.value as BrandingFontKey,
                        })
                      }
                      className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                    >
                      <option value="cairo">Cairo (عربي)</option>
                      <option value="tajawal">Tajawal (عربي)</option>
                      <option value="almarai">Almarai (عربي)</option>
                      <option value="amiri">Amiri (عربي)</option>
                      <option value="changa">Changa (عربي)</option>
                      <option value="poppins">Poppins (English)</option>
                      <option value="inter">Inter (English)</option>
                    </select>
                    <select
                      value={branding.categoriesPosition}
                      onChange={(e) =>
                        setBranding({
                          ...branding,
                          categoriesPosition:
                            e.target.value as CategoryPositionKey,
                        })
                      }
                      className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                    >
                      <option value="top">الفئات: فوق</option>
                      <option value="middle">الفئات: في النص</option>
                      <option value="bottom">الفئات: تحت</option>
                    </select>
                    <input
                      value={bgImage}
                      onChange={(e) => setBgImage(e.target.value)}
                      placeholder="رابط صورة الخلفية"
                      className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none sm:col-span-2"
                    />
                    <label className="flex cursor-pointer flex-col justify-center rounded-xl border border-dashed border-white/20 bg-[#0b0c10] p-3 text-xs">
                      <span>رفع خلفية محلية</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleBgFileUpload}
                        className="mt-1 text-[11px]"
                      />
                    </label>
                    <label className="space-y-1 rounded-xl border border-white/10 bg-[#0b0c10] p-3 text-xs">
                      <span>
                        تعتيم الخلفية: {Math.round(branding.bgOpacity * 100)}%
                      </span>
                      <input
                        type="range"
                        min="0.05"
                        max="0.95"
                        step="0.05"
                        value={branding.bgOpacity}
                        onChange={(e) =>
                          setBranding({
                            ...branding,
                            bgOpacity: Number(e.target.value),
                          })
                        }
                        className="w-full"
                      />
                    </label>
                    <label className="space-y-1 rounded-xl border border-white/10 bg-[#0b0c10] p-3 text-xs">
                      <span>تباين الخلفية: {branding.bgContrast}%</span>
                      <input
                        type="range"
                        min="60"
                        max="160"
                        step="5"
                        value={branding.bgContrast}
                        onChange={(e) =>
                          setBranding({
                            ...branding,
                            bgContrast: Number(e.target.value),
                          })
                        }
                        className="w-full"
                      />
                    </label>
                    <label className="space-y-1 rounded-xl border border-white/10 bg-[#0b0c10] p-3 text-xs">
                      <span>حجم الصور: {branding.productImageHeightPx}px</span>
                      <input
                        type="range"
                        min="110"
                        max="260"
                        step="10"
                        value={branding.productImageHeightPx}
                        onChange={(e) =>
                          setBranding({
                            ...branding,
                            productImageHeightPx: Number(e.target.value),
                          })
                        }
                        className="w-full"
                      />
                    </label>
                    <div className="flex items-center justify-between sm:col-span-3">
                      <span className="text-xs text-emerald-300">
                        {brandingMsg}
                      </span>
                      <button
                        type="submit"
                        className="rounded-full bg-white px-5 py-2 text-xs font-extrabold text-zinc-950"
                      >
                        تطبيق على الموقع
                      </button>
                    </div>
                  </form>
                )}

                {perms.canManageStore && !isStorekeeperOnly && (
                  <>
                    <section className="space-y-3 rounded-2xl border border-white/10 bg-[#12141a]/95 p-5">
                      <div className="flex items-center justify-between">
                        <h2 className="text-lg font-extrabold">الفئات</h2>
                        <button
                          type="button"
                          onClick={() => {
                            saveProducts(DEFAULT_PRODUCTS);
                            window.dispatchEvent(new Event("store-updated"));
                            reloadAll();
                          }}
                          className="rounded-full border border-white/15 px-3 py-1 text-xs"
                        >
                          استعادة افتراضي
                        </button>
                      </div>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!newCategoryName.trim()) return;
                          saveCategories([...categories, newCategoryName.trim()]);
                          window.dispatchEvent(new Event("store-updated"));
                          setNewCategoryName("");
                          reloadAll();
                        }}
                        className="flex gap-2"
                      >
                        <input
                          value={newCategoryName}
                          onChange={(e) => setNewCategoryName(e.target.value)}
                          placeholder="فئة جديدة"
                          className="flex-1 rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2 text-sm outline-none"
                        />
                        <button
                          type="submit"
                          className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-zinc-950"
                        >
                          إضافة
                        </button>
                      </form>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {categories.map((cat) => {
                          const catStyle = branding.categoryStyles[cat] || {
                            fontFamily: branding.fontFamily,
                            color: "#ffffff",
                          };
                          return (
                            <div
                              key={cat}
                              className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-xs"
                            >
                              {editingCategoryOld === cat ? (
                                <div className="flex items-center gap-2">
                                  <input
                                    value={editingCategoryValue}
                                    onChange={(e) =>
                                      setEditingCategoryValue(e.target.value)
                                    }
                                    className="w-28 rounded border border-white/20 bg-[#12141a] px-2 py-1"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      renameCategory(cat, editingCategoryValue);
                                      window.dispatchEvent(
                                        new Event("store-updated")
                                      );
                                      setEditingCategoryOld(null);
                                      reloadAll();
                                    }}
                                    className="rounded bg-emerald-400 px-2.5 py-1 font-bold text-zinc-950"
                                  >
                                    حفظ
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <span
                                    style={{
                                      fontFamily:
                                        BRANDING_FONT_CSS[catStyle.fontFamily],
                                      color: catStyle.color,
                                    }}
                                    className="font-bold"
                                  >
                                    {cat}
                                  </span>
                                  <div className="flex items-center gap-2.5">
                                    <input
                                      type="color"
                                      value={catStyle.color}
                                      onChange={(e) => {
                                        const nextBranding: BrandingLayoutConfig =
                                          {
                                            ...branding,
                                            categoryStyles: {
                                              ...branding.categoryStyles,
                                              [cat]: {
                                                ...catStyle,
                                                color: e.target.value,
                                              },
                                            },
                                          };
                                        setBranding(nextBranding);
                                        saveBrandingLayout(nextBranding);
                                      }}
                                      className="h-7 w-7 shrink-0 cursor-pointer rounded border border-white/20 bg-transparent"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingCategoryOld(cat);
                                        setEditingCategoryValue(cat);
                                      }}
                                      className="rounded-md bg-sky-500/15 px-2.5 py-1 font-bold text-sky-300"
                                    >
                                      تعديل
                                    </button>
                                    {categories.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          deleteCategory(cat);
                                          window.dispatchEvent(
                                            new Event("store-updated")
                                          );
                                          reloadAll();
                                        }}
                                        className="rounded-md bg-rose-500/15 px-2.5 py-1 font-bold text-rose-300"
                                      >
                                        حذف
                                      </button>
                                    )}
                                  </div>
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </section>

                    <form
                      onSubmit={handleProductSubmit}
                      className="grid gap-3 rounded-2xl border border-white/10 bg-[#12141a]/95 p-5 sm:grid-cols-2"
                    >
                      <input
                        value={prodName}
                        onChange={(e) => setProdName(e.target.value)}
                        placeholder="اسم المنتج"
                        className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                      />
                      <input
                        type="number"
                        value={prodPrice}
                        onChange={(e) => setProdPrice(e.target.value)}
                        placeholder="السعر"
                        className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                      />
                      <select
                        value={prodCategory}
                        onChange={(e) => setProdCategory(e.target.value)}
                        className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                      >
                        {categories.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <input
                        value={prodImage}
                        onChange={(e) => setProdImage(e.target.value)}
                        placeholder="رابط صورة المنتج"
                        className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                      />
                      <div className="flex items-center justify-between sm:col-span-2">
                        <span className="text-xs text-emerald-300">
                          {storeMsg}
                        </span>
                        <button
                          type="submit"
                          className="rounded-full bg-white px-5 py-2 text-xs font-extrabold text-zinc-950"
                        >
                          {editingProductId ? "حفظ التعديل" : "إضافة منتج"}
                        </button>
                      </div>
                    </form>

                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {products.map((p) => (
                        <div
                          key={p.id}
                          style={{ borderRadius: `${branding.cardRadiusPx}px` }}
                          className="overflow-hidden border border-white/10 bg-[#12141a]/95"
                        >
                          <img
                            src={p.image || FALLBACK_IMAGE}
                            alt={p.name}
                            style={{
                              height: `${branding.productImageHeightPx}px`,
                              objectFit: branding.imageFit,
                            }}
                            className="w-full"
                          />
                          <div className="p-4">
                            <span className="text-xs text-zinc-400">
                              {p.category}
                            </span>
                            <h3 className="font-bold text-white">{p.name}</h3>
                            <p className="text-sm text-emerald-300">
                              {p.price} ج.م
                            </p>
                            <div className="mt-3 flex gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProductId(p.id);
                                  setProdName(p.name);
                                  setProdPrice(String(p.price));
                                  setProdCategory(p.category);
                                  setProdImage(p.image);
                                }}
                                className="flex-1 rounded-full border border-white/15 py-1 text-xs"
                              >
                                تعديل
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  deleteProduct(p.id);
                                  window.dispatchEvent(
                                    new Event("store-updated")
                                  );
                                  reloadAll();
                                }}
                                className="rounded-full border border-rose-500/35 px-3 py-1 text-xs text-rose-300"
                              >
                                حذف
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

          {section === "tickets" && perms.canManageTickets && (
            <div className="space-y-6">
              {!isTechnicianOnly && pendingSpareDrafts.length > 0 && (
                <section className="space-y-3 rounded-2xl border border-amber-500/30 bg-[#12141a]/95 p-5">
                  <h2 className="text-lg font-extrabold text-amber-300">
                    شيتات قطع الغيار الواردة من المخزن (بانتظار تحديث المشرف)
                  </h2>
                  {pendingSpareDrafts.map((draft) => (
                    <div
                      key={draft.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0b0c10] p-4 text-xs"
                    >
                      <div>
                        <p className="font-bold text-white">
                          {draft.items.length} قطعة • من {draft.uploadedByCode} (
                          {draft.uploadedByName})
                        </p>
                        <p className="text-zinc-400">{draft.createdAt}</p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleApproveDraft(draft)}
                          className="rounded-lg bg-emerald-400 px-3.5 py-1.5 font-bold text-zinc-950"
                        >
                          اعتماد وتحديث المخزون
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRejectDraft(draft)}
                          className="rounded-lg bg-rose-500 px-3.5 py-1.5 font-bold text-white"
                        >
                          رفض
                        </button>
                      </div>
                    </div>
                  ))}
                </section>
              )}

              <section className="space-y-4 rounded-2xl border border-white/10 bg-[#12141a]/95 p-5">
                <h2 className="text-lg font-extrabold text-white">
                  {isTechnicianOnly
                    ? "عهدة قطع الغيار المسجلة بكودك/يوزرك"
                    : "متابعة عهدة قطع الغيار (بالكود أو اليوزر)"}
                </h2>
                {!isTechnicianOnly && (
                  <form
                    onSubmit={handleAddCustody}
                    className="grid gap-3 sm:grid-cols-4"
                  >
                    <input
                      value={custodyTechLookup}
                      onChange={(e) => setCustodyTechLookup(e.target.value)}
                      placeholder="كود أو يوزر الفني (EMP-006 / tech1)"
                      className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                    />
                    <input
                      value={custodyPartName}
                      onChange={(e) => setCustodyPartName(e.target.value)}
                      placeholder="اسم القطعة المسحوبة"
                      className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                    />
                    <input
                      type="number"
                      min="1"
                      value={custodyQty}
                      onChange={(e) => setCustodyQty(e.target.value)}
                      placeholder="العدد"
                      className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                    />
                    <input
                      value={custodyTicketId}
                      onChange={(e) => setCustodyTicketId(e.target.value)}
                      placeholder="رقم التذكرة (اختياري)"
                      className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                    />
                    <div className="flex items-center justify-between sm:col-span-4">
                      <span className="text-xs text-emerald-300">
                        {custodyMsg}
                      </span>
                      <button
                        type="submit"
                        className="rounded-full bg-white px-5 py-2 text-xs font-extrabold text-zinc-950"
                      >
                        تسجيل عهدة
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-2">
                  {visibleCustody.map((c) => (
                    <div
                      key={c.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b0c10] px-4 py-3 text-xs"
                    >
                      <div>
                        <span className="font-mono font-bold text-emerald-300">
                          {c.technicianCode}
                        </span>
                        {c.technicianUsername && (
                          <span className="mx-1 font-mono text-sky-300">
                            ({c.technicianUsername})
                          </span>
                        )}
                        <span className="mx-2 font-bold text-white">
                          {c.partName} (×{c.quantity})
                        </span>
                        <span className="text-zinc-400">
                          • تذكرة: #{c.ticketId}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={c.status}
                          onChange={(e) =>
                            handleCustodyStatusChange(
                              c.id,
                              e.target.value as CustodyStatus
                            )
                          }
                          className="rounded-lg border border-white/15 bg-[#12141a] px-2.5 py-1 text-xs outline-none"
                        >
                          {Object.entries(CUSTODY_STATUS_LABELS).map(
                            ([val, label]) => (
                              <option key={val} value={val}>
                                {label}
                              </option>
                            )
                          )}
                        </select>
                        {!isTechnicianOnly && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCustody(c)}
                            className="rounded-lg border border-rose-500/40 px-2.5 py-1 text-rose-300"
                          >
                            حذف
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <form
                onSubmit={handleTicketSubmit}
                className="grid gap-3 rounded-2xl border border-white/10 bg-[#12141a]/95 p-5 sm:grid-cols-2"
              >
                <input
                  value={ticketId}
                  onChange={(e) => setTicketId(e.target.value)}
                  placeholder="كود التذكرة (REP-1024)"
                  className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                />
                <input
                  value={device}
                  onChange={(e) => setDevice(e.target.value)}
                  placeholder="الجهاز"
                  className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                />
                <input
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  placeholder="الحالة"
                  className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                />
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="ملاحظة"
                  className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                />
                <div className="flex flex-wrap gap-1.5 sm:col-span-2">
                  {QUICK_STATUSES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setStatus(s)}
                      className="rounded-full border border-white/10 px-3 py-1 text-xs"
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between sm:col-span-2">
                  <span className="text-xs text-emerald-300">{ticketMsg}</span>
                  <button
                    type="submit"
                    className="rounded-full bg-white px-5 py-2 text-xs font-extrabold text-zinc-950"
                  >
                    حفظ التذكرة
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                {Object.values(tickets).map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#12141a]/95 p-4"
                  >
                    <div>
                      <span className="font-mono text-xs">#{t.id}</span>
                      <span className="mx-2 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs text-emerald-300">
                        {t.status}
                      </span>
                      <p className="mt-1 font-bold text-white">{t.device}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setTicketId(t.id);
                          setDevice(t.device);
                          setStatus(t.status);
                          setNote(t.note);
                        }}
                        className="rounded-full border border-white/15 px-3 py-1 text-xs"
                      >
                        تعديل
                      </button>
                      {!isTechnicianOnly && (
                        <button
                          type="button"
                          onClick={() => handleDeleteAnyTicket(t)}
                          className="rounded-full border border-rose-500/35 px-3 py-1 text-xs text-rose-300"
                        >
                          حذف
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === "instructions" && isSuperAdmin && (
            <div className="space-y-4 rounded-2xl border border-white/10 bg-[#12141a]/95 p-5">
              <div className="flex flex-wrap gap-2">
                <select
                  value={insStaffFilter}
                  onChange={(e) => setInsStaffFilter(e.target.value)}
                  className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-1.5 text-xs outline-none"
                >
                  <option value="ALL">كل الموظفين</option>
                  {staffList.map((u) => (
                    <option key={u.id} value={u.employeeCode}>
                      {u.employeeCode} — {u.name}
                    </option>
                  ))}
                </select>
                <select
                  value={insTypeFilter}
                  onChange={(e) =>
                    setInsTypeFilter(
                      e.target.value as
                        | "all"
                        | "delete"
                        | "edit"
                        | "create"
                        | "other"
                    )
                  }
                  className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-1.5 text-xs outline-none"
                >
                  <option value="all">كل التحركات</option>
                  <option value="create">إضافة</option>
                  <option value="edit">تعديل</option>
                  <option value="delete">حذف/رفض</option>
                </select>
                <input
                  value={insSearch}
                  onChange={(e) => setInsSearch(e.target.value)}
                  placeholder="بحث..."
                  className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-1.5 text-xs outline-none"
                />
              </div>
              <div className="space-y-2">
                {filteredInstructions.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b0c10] px-4 py-3 text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-emerald-300">
                        {log.employeeCode}
                      </span>
                      <span className="mx-2 font-bold text-white">
                        {log.staffName}
                      </span>
                      <span className="text-zinc-200">{log.action}</span>
                    </div>
                    <span className="font-mono text-zinc-400">
                      {log.createdAt}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === "leaves" && (
            <div className="space-y-6">
              {!isSuperAdmin ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const res = submitLeaveRequest(
                      currentUser,
                      leaveType,
                      leaveFrom,
                      leaveTo,
                      leaveReason
                    );
                    setLeaveMsg(res.message);
                    if (res.ok) {
                      setLeaveFrom("");
                      setLeaveTo("");
                      setLeaveReason("");
                      reloadAll();
                    }
                  }}
                  className="grid gap-3 rounded-2xl border border-white/10 bg-[#12141a]/95 p-5 sm:grid-cols-3"
                >
                  <select
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                    className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                  >
                    {LEAVE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={leaveFrom}
                    onChange={(e) => setLeaveFrom(e.target.value)}
                    className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                  />
                  <input
                    type="date"
                    value={leaveTo}
                    onChange={(e) => setLeaveTo(e.target.value)}
                    className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                  />
                  <textarea
                    rows={2}
                    value={leaveReason}
                    onChange={(e) => setLeaveReason(e.target.value)}
                    placeholder="سبب الإجازة..."
                    className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none sm:col-span-3"
                  />
                  <div className="flex items-center justify-between sm:col-span-3">
                    <span className="text-xs text-emerald-300">{leaveMsg}</span>
                    <button
                      type="submit"
                      className="rounded-full bg-white px-5 py-2 text-xs font-extrabold text-zinc-950"
                    >
                      إرسال الطلب
                    </button>
                  </div>
                </form>
              ) : null}

              <div className="space-y-3">
                {visibleLeaves.map((lv) => (
                  <div
                    key={lv.id}
                    className="space-y-2 rounded-2xl border border-white/10 bg-[#12141a]/95 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-emerald-300">
                          {lv.employeeCode}
                        </span>
                        {lv.staffUsername && (
                          <span className="mx-1 font-mono text-sky-300">
                            ({lv.staffUsername})
                          </span>
                        )}
                        <span className="mx-2 font-bold text-white">
                          {lv.staffName}
                        </span>
                        <span className="text-zinc-300">
                          {lv.leaveType} ({lv.fromDate} → {lv.toDate})
                        </span>
                      </div>
                      <span
                        className={`rounded-full px-3 py-0.5 font-bold ${
                          lv.status === "approved"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : lv.status === "rejected"
                              ? "bg-rose-500/20 text-rose-300"
                              : "bg-amber-500/20 text-amber-300"
                        }`}
                      >
                        {lv.status === "approved"
                          ? "مقبولة"
                          : lv.status === "rejected"
                            ? "مرفوضة"
                            : "قيد المراجعة"}
                      </span>
                    </div>
                    <p className="text-zinc-300">{lv.reason}</p>
                    <p className="text-[11px] text-zinc-400">
                      إرسال: {lv.createdAt}
                      {lv.reviewedBy ? ` • المراجع: ${lv.reviewedBy}` : ""}
                      {lv.reviewedAt ? ` (${lv.reviewedAt})` : ""}
                      {lv.reviewNote ? ` — ${lv.reviewNote}` : ""}
                    </p>
                    {!isSuperAdmin ? (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLeaveId(lv.id);
                            setEditLeaveType(lv.leaveType);
                            setEditLeaveFrom(lv.fromDate);
                            setEditLeaveTo(lv.toDate);
                            setEditLeaveReason(lv.reason);
                          }}
                          className="rounded-lg border border-sky-500/40 px-3 py-1 text-sky-300"
                        >
                          تعديل
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            cancelLeaveRequest(lv.id, currentUser);
                            reloadAll();
                          }}
                          className="rounded-lg border border-rose-500/40 px-3 py-1 text-rose-300"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        <input
                          value={leaveReviewNotes[lv.id] || ""}
                          onChange={(e) =>
                            setLeaveReviewNotes({
                              ...leaveReviewNotes,
                              [lv.id]: e.target.value,
                            })
                          }
                          placeholder="ملاحظة..."
                          className="flex-1 rounded-lg border border-white/15 bg-[#0b0c10] px-3 py-1 text-white outline-none"
                        />
                        {lv.status !== "approved" && (
                          <button
                            type="button"
                            onClick={() => {
                              reviewLeaveRequest(
                                lv.id,
                                "approved",
                                currentUser,
                                leaveReviewNotes[lv.id] || ""
                              );
                              reloadAll();
                            }}
                            className="rounded-lg bg-emerald-400 px-3 py-1 font-bold text-zinc-950"
                          >
                            موافقة
                          </button>
                        )}
                        {lv.status !== "rejected" && (
                          <button
                            type="button"
                            onClick={() => {
                              reviewLeaveRequest(
                                lv.id,
                                "rejected",
                                currentUser,
                                leaveReviewNotes[lv.id] || ""
                              );
                              reloadAll();
                            }}
                            className="rounded-lg bg-rose-500 px-3 py-1 font-bold text-white"
                          >
                            رفض
                          </button>
                        )}
                        {lv.status !== "pending" && (
                          <button
                            type="button"
                            onClick={() => {
                              returnLeaveToPending(
                                lv.id,
                                currentUser,
                                leaveReviewNotes[lv.id] || ""
                              );
                              reloadAll();
                            }}
                            className="rounded-lg border border-amber-400/50 bg-amber-400/15 px-3 py-1 font-bold text-amber-300"
                          >
                            إرجاع للمراجعة
                          </button>
                        )}
                      </div>
                    )}
                    {editingLeaveId === lv.id && !isSuperAdmin && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            updateLeaveRequest(lv.id, currentUser, {
                              leaveType: editLeaveType,
                              fromDate: editLeaveFrom,
                              toDate: editLeaveTo,
                              reason: editLeaveReason,
                            });
                            setEditingLeaveId(null);
                            reloadAll();
                          }}
                          className="rounded-lg bg-white px-3 py-1 font-bold text-zinc-950"
                        >
                          حفظ
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === "resets" && isSuperAdmin && (
            <div className="space-y-3 rounded-2xl border border-white/10 bg-[#12141a]/95 p-5">
              {resetMsg && (
                <p className="text-xs text-emerald-300">{resetMsg}</p>
              )}
              {resetRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b0c10] p-4 text-xs"
                >
                  <span>
                    {req.employeeCode} ({req.username}) — {req.status}
                  </span>
                  {req.status === "pending" && (
                    <div className="flex gap-2">
                      <input
                        type="password"
                        value={resetPasswords[req.id] || ""}
                        onChange={(e) =>
                          setResetPasswords({
                            ...resetPasswords,
                            [req.id]: e.target.value,
                          })
                        }
                        placeholder="باسورد جديد"
                        className="rounded-lg border border-white/15 bg-[#12141a] px-2 py-1"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            resolvePasswordReset(
                              req.id,
                              resetPasswords[req.id] || "",
                              currentUser
                            )
                          ) {
                            setResetMsg("تم التحديث.");
                            reloadAll();
                          }
                        }}
                        className="rounded-lg bg-emerald-400 px-3 py-1 font-bold text-zinc-950"
                      >
                        قبول
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          rejectPasswordReset(
                            req.id,
                            currentUser,
                            resetNotes[req.id] || ""
                          );
                          reloadAll();
                        }}
                        className="rounded-lg bg-rose-500 px-3 py-1 font-bold text-white"
                      >
                        رفض
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {section === "staff" && perms.canManageUsers && (
            <div className="space-y-6">
              <form
                onSubmit={handleAddStaff}
                className="grid gap-3 rounded-2xl border border-white/10 bg-[#12141a]/95 p-5 sm:grid-cols-3"
              >
                <input
                  value={empCode}
                  onChange={(e) => setEmpCode(e.target.value)}
                  placeholder="EMP-010"
                  className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                />
                <input
                  value={empName}
                  onChange={(e) => setEmpName(e.target.value)}
                  placeholder="الاسم"
                  className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                />
                <input
                  value={empTitle}
                  onChange={(e) => setEmpTitle(e.target.value)}
                  placeholder="المسمى"
                  className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                />
                <input
                  value={empUsername}
                  onChange={(e) => setEmpUsername(e.target.value)}
                  placeholder="اليوزر"
                  className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                />
                <input
                  type="password"
                  value={empPassword}
                  onChange={(e) => setEmpPassword(e.target.value)}
                  placeholder="الباسورد"
                  className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                />
                <select
                  value={empRoleKey}
                  onChange={(e) => {
                    const r = e.target.value as ExtendedRoleKey;
                    setEmpRoleKey(r);
                    setEmpPerms(
                      buildPermissionsForExtendedRole(
                        r,
                        getPermissionsForRole(mapExtendedRoleToBase(r), empPerms)
                      )
                    );
                  }}
                  className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                >
                  <option value="super_admin">مدير عام</option>
                  <option value="sales">سيلز وعمولات</option>
                  <option value="store_admin">منسق متجر وبراندنج</option>
                  <option value="storekeeper">أمين مخزن</option>
                  <option value="tickets_admin">مشرف صيانة</option>
                  <option value="technician">فني صيانة</option>
                  <option value="custom">مخصص</option>
                </select>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={empCommission}
                  onChange={(e) => setEmpCommission(e.target.value)}
                  placeholder="نسبة العمولة %"
                  className="rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none sm:col-span-3"
                />
                <div className="flex items-center justify-between sm:col-span-3">
                  <span className="text-xs text-emerald-300">{staffMsg}</span>
                  <button
                    type="submit"
                    className="rounded-full bg-white px-5 py-2 text-xs font-extrabold text-zinc-950"
                  >
                    إضافة الموظف
                  </button>
                </div>
              </form>

              <div className="grid gap-3 md:grid-cols-2">
                {staffList.map((u) => {
                  const roleKey = resolveRoleKeyForUser(u, staffMetaMap);
                  return (
                    <div
                      key={u.id}
                      className="space-y-3 rounded-2xl border border-white/10 bg-[#12141a]/95 p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono text-xs text-emerald-300">
                            {u.employeeCode}
                          </span>
                          <span className="mr-2 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px]">
                            {getStaffDisplayRole(u, staffMetaMap)}
                          </span>
                          <h3 className="mt-1 font-bold text-white">{u.name}</h3>
                          <p className="text-xs text-sky-300">
                            حركات: {statsByStaff[u.employeeCode] || 0} • عمل:{" "}
                            {formatDuration(hoursByStaff[u.employeeCode] || 0)}
                          </p>
                        </div>
                        {u.id !== currentUser.id && (
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                saveStaffUsers(
                                  staffList.map((item) =>
                                    item.id === u.id
                                      ? { ...item, active: !item.active }
                                      : item
                                  )
                                );
                                reloadAll();
                              }}
                              className="rounded-full border border-amber-500/40 px-3 py-1 text-xs text-amber-300"
                            >
                              {u.active ? "إيقاف" : "تفعيل"}
                            </button>
                            {isSuperAdmin && (
                              <button
                                type="button"
                                onClick={() => {
                                  deleteStaffUser(u.id, currentUser);
                                  reloadAll();
                                }}
                                className="rounded-full border border-rose-500/40 px-3 py-1 text-xs text-rose-300"
                              >
                                حذف
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b0c10] px-3 py-2 text-xs">
                        <span>عمولة %:</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={commissionDrafts[u.employeeCode] ?? "0"}
                            onChange={(e) =>
                              setCommissionDrafts({
                                ...commissionDrafts,
                                [u.employeeCode]: e.target.value,
                              })
                            }
                            className="w-20 rounded-lg border border-white/15 bg-[#12141a] px-2 py-1 text-center font-mono"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              saveStaffMeta(u.employeeCode, {
                                roleKey,
                                commissionRate: Number(
                                  commissionDrafts[u.employeeCode] || 0
                                ),
                              });
                              reloadAll();
                            }}
                            className="rounded-lg bg-amber-400 px-3 py-1 font-bold text-zinc-950"
                          >
                            حفظ
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {section === "changes" && isSuperAdmin && (
            <section className="space-y-3 rounded-2xl border border-white/10 bg-[#12141a]/95 p-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newAdminNote.trim()) return;
                  addAdminChangeNote(currentUser, newAdminNote, "manual");
                  setNewAdminNote("");
                  reloadAll();
                }}
                className="space-y-2"
              >
                <textarea
                  rows={2}
                  value={newAdminNote}
                  onChange={(e) => setNewAdminNote(e.target.value)}
                  placeholder="تعديل إداري..."
                  className="w-full rounded-xl border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm outline-none"
                />
                <button
                  type="submit"
                  className="rounded-full bg-white px-5 py-2 text-xs font-extrabold text-zinc-950"
                >
                  تسجيل
                </button>
              </form>
              {adminNotes.map((n) => (
                <div
                  key={n.id}
                  className="flex justify-between rounded-xl border border-white/10 bg-[#0b0c10] px-4 py-2.5 text-xs"
                >
                  <span>
                    {n.employeeCode} — {n.summary}
                  </span>
                  <span className="text-zinc-500">{n.createdAt}</span>
                </div>
              ))}
            </section>
          )}

          {section === "audit" && perms.canViewAuditLog && (
            <div className="space-y-6">
              <section className="space-y-2 rounded-2xl border border-white/10 bg-[#12141a]/95 p-5">
                <h2 className="text-lg font-extrabold">جلسات العمل</h2>
                {workSessions.map((ws) => (
                  <div
                    key={ws.id}
                    className="flex justify-between rounded-xl border border-white/10 bg-[#0b0c10] px-4 py-2.5 text-xs"
                  >
                    <span>
                      {ws.employeeCode} — {ws.staffName}
                    </span>
                    <span className="font-mono text-sky-300">
                      {formatDuration(ws.durationMinutes)}
                    </span>
                  </div>
                ))}
              </section>
              <section className="space-y-3 rounded-2xl border border-white/10 bg-[#12141a]/95 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-extrabold">سجل النشاط</h2>
                  {isSuperAdmin && (
                    <div className="flex gap-2">
                      <select
                        value={purgeRange}
                        onChange={(e) =>
                          setPurgeRange(e.target.value as AuditPurgeRange)
                        }
                        className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-1.5 text-xs"
                      >
                        <option value="day">آخر يوم</option>
                        <option value="month">آخر شهر</option>
                        <option value="year">آخر سنة</option>
                        <option value="all">كل السجل</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          const res = purgeAuditLogsByRange(
                            purgeRange,
                            currentUser
                          );
                          setAuditMsg(`تم مسح ${res.deletedCount} سجل.`);
                          reloadAll();
                        }}
                        className="rounded-full border border-rose-500/40 px-4 py-1.5 text-xs text-rose-300"
                      >
                        مسح
                      </button>
                    </div>
                  )}
                </div>
                {auditMsg && (
                  <p className="text-xs text-emerald-300">{auditMsg}</p>
                )}
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex justify-between rounded-xl border border-white/10 bg-[#0b0c10] px-4 py-2.5 text-xs"
                  >
                    <span>
                      {log.employeeCode} — {log.staffName} — {log.action}
                    </span>
                    <span className="text-zinc-500">{log.createdAt}</span>
                  </div>
                ))}
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
