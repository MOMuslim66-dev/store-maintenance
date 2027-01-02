"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import AdminMediaStudio from "@/components/AdminMediaStudio";
import LeavesSection from "@/components/admin/LeavesSection";
import DesignerStudio from "@/components/DesignerStudio";
import OwnerOperationsPanels from "@/components/owner/OwnerOperationsPanels";
import SaasWorkspace from "@/components/admin/SaasWorkspace";
import ReleaseNotesDrawer from "@/components/admin/ReleaseNotesDrawer";
import { useSaasTick } from "@/components/owner/saas/SaasUi";
import { getSaasFeatureFlags } from "@/lib/owner/saasFlags";
import {
  SAAS_MODULES,
  getVisibleSaasModules,
  mapAdminRoleToSaasRole,
  type SaasModuleId,
} from "@/lib/saasAccess";
import { fetchAdminEntitlementFeaturesAction } from "@/lib/saas/actions";
import { DEFAULT_OWNER_ADMIN_THEME, getOwnerAdminTheme, ownerAdminThemeToStyle, OWNER_ADMIN_THEME_EVENT } from "@/lib/owner/ownerAdminTheme";
import CommissionControl, { CommissionRoleType } from "@/components/admin/CommissionControl";
import TargetBoard, { SalesMotivationCard } from "@/components/admin/TargetBoard";
import { hasRolePermission } from "@/lib/permissions";
import { deductSparePartsFromText } from "@/lib/owner/operations";
import { enqueueWebhookEvent } from "@/lib/owner/architecture";
import {
  AdminPermissions,
  AdminRole,
  AdminChangeNote,
  AuditLogEntry,
  AuditPurgeRange,
  BranchInfo,
  LeaveRequest,
  PasswordResetRequest,
  StaffUser,
  WorkSession,
  addAdminChangeNote,
  addBranch,
  canReviewLeaveRequest,
  changeOwnPassword,
  deleteStaffUser,
  flushSyncQueue,
  getAdminChangeNotes,
  getAuditLogs,
  getBranches,
  getCurrentStaff,
  getLeaveRequests,
  getPermissionsForRole,
  getResetRequests,
  getStaffUsers,
  getSyncQueueCount,
  getWorkSessions,
  isEffectiveGeneralManager,
  isOnlineNow,
  loginStaff,
  logoutStaff,
  mergePermissionsWithSecondaryRoles,
  normalizeAdminRole,
  purgeAuditLogsByRange,
  recordAudit,
  rejectPasswordReset,
  requestPasswordReset,
  resolvePasswordReset,
  saveBranches,
  saveStaffUsers,
} from "@/lib/authStorage";
import {
  Ticket,
  deleteStoredTicket,
  getAllTickets,
  normalizeTicketId,
  saveTicketToStorage,
} from "@/lib/ticketsStorage";
import {
  DEFAULT_BG_IMAGE,
  Product,
  SiteSettings,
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
  BRANDING_FONT_CSS,
  BrandingLayoutConfig,
  CUSTODY_STATUS_LABELS,
  CustodyStatus,
  DEFAULT_BRANDING_LAYOUT,
  EXTENDED_ROLE_LABELS,
  ExtendedRoleKey,
  InventorySheetItem,
  PendingSheetDraft,
  SalesEntry,
  SparePartCustody,
  StaffMeta,
  StockTransferRequest,
  buildPermissionsForExtendedRole,
  computePriceDiffs,
  computeSheetDeltaHash,
  deleteStaffMeta,
  evaluateSheetProtectionWarnings,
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
  getStockTransfers,
  inventoryToStoreProducts,
  parseSheetToInventory,
  recordSaleEntry,
  resolveRoleKeyForUser,
  saveAccessoriesInventory,
  saveBrandingLayout,
  savePendingSheetDrafts,
  saveSpareCustodyList,
  saveSparePartsInventory,
  saveStaffMeta,
  saveStockTransfers,
  toGoogleSheetsCsvUrl,
  toggleSaleStatus,
} from "@/lib/staffSystem";

type AdminSection =
  | "dashboard"
  | "operations"
  | "store"
  | "tickets"
  | "warehouse"
  | "sales"
  | "settings"
  | "users"
  | "leaves"
  | "audit"
  | "design"
  | "saas";

type StoreSubTab = "products" | "categories";
type SettingsSubTab = "design" | "media" | "branding" | "branches";
type UsersSubTab = "employees" | "resets" | "sessions";
type AuditSubTab = "logs" | "notes";

interface CustomFontAsset {
  id: string;
  name: string;
  source: "online" | "local";
  urlOrData: string;
}

interface TargetCommissionRule {
  defaultRate: number;
  minTarget: number;
  overrides: Record<string, { rate?: number; minTarget?: number }>;
}

interface SalesReturnAlert {
  id: string;
  invoiceNo: string;
  itemName: string;
  quantity: number;
  reason: string;
  sellerCode: string;
  sellerName: string;
  branchId: string;
  received: boolean;
  createdAt: string;
}

interface ExtendedDesignSettings {
  logoUrl: string;
  useLogoInsteadOfName: boolean;
  siteNameColor: string;
  siteNameSizePx: number;
  siteNameFont: string;
  themePrimaryColor: string;
  themeSurfaceColor: string;
  headerStripColor: string;
  announcementStripColor: string;
  announcementText: string;
  cartBgColor: string;
  cartTextColor: string;
  iconAccentColor: string;
  bgContrast: number;
  bgDimness: number;
  bgBlurPx: number;
  trackingLayout: "card" | "timeline" | "split";
  trackingAccentColor: string;
  trackingBgColor: string;
  customFonts: CustomFontAsset[];
  whatsappNumber: string;
  contactEmail: string;
  instagramUrl: string;
  tiktokUrl: string;
}

const DESIGN_EXT_STORAGE_KEY = "bebo_masr_design_studio_v1";
const TARGET_RULES_KEY = "bebo_masr_target_commission_rules_v1";
const SALES_RETURNS_KEY = "bebo_masr_sales_returns_v1";
const WORK_SESSIONS_KEY = "bebo_masr_work_sessions_v1";
const SESSION_HEARTBEAT_KEY = "bebo_masr_session_heartbeat_v1";
const COLUMN_MAPPINGS_KEY = "bebo_masr_sheet_column_mappings_v1";
const GRACE_PERIOD_MS = 10 * 60 * 1000;

const DEFAULT_DESIGN_EXT: ExtendedDesignSettings = {
  logoUrl: "",
  useLogoInsteadOfName: false,
  siteNameColor: "#ffffff",
  siteNameSizePx: 22,
  siteNameFont: "Cairo",
  themePrimaryColor: "#ffffff",
  themeSurfaceColor: "#12141a",
  headerStripColor: "#0b0c10",
  announcementStripColor: "#181b24",
  announcementText: "شحن سريع + متابعة صيانة لحظية برقم التذكرة",
  cartBgColor: "#12141a",
  cartTextColor: "#f4f4f5",
  iconAccentColor: "#34d399",
  bgContrast: 100,
  bgDimness: 75,
  bgBlurPx: 0,
  trackingLayout: "timeline",
  trackingAccentColor: "#34d399",
  trackingBgColor: "#0b0c10",
  customFonts: [],
  whatsappNumber: "201000000000",
  contactEmail: "center@example.com",
  instagramUrl: "https://instagram.com/your_center",
  tiktokUrl: "https://tiktok.com/@your_center",
};

const DEFAULT_TARGET_RULES: {
  sales: TargetCommissionRule;
  technicians: TargetCommissionRule;
} = {
  sales: { defaultRate: 5, minTarget: 20, overrides: {} },
  technicians: { defaultRate: 8, minTarget: 15, overrides: {} },
};

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=900&q=80";

const STATUS_OPTIONS = [
  "قيد الفحص",
  "قيد الإصلاح",
  "بانتظار قطعة غيار",
  "جاهز للاستلام",
  "تم التسليم",
];

const ALL_EXTENDED_ROLES: ExtendedRoleKey[] = [
  "general_manager",
  "branch_manager",
  "maintenance_supervisor",
  "warehouse_keeper",
  "sales",
  "website_coordinator",
];

const EXTENDED_ROLE_SET = new Set<ExtendedRoleKey>(ALL_EXTENDED_ROLES);

function toExtendedRoleKeys(roles?: (AdminRole | ExtendedRoleKey | string)[]): ExtendedRoleKey[] {
  if (!Array.isArray(roles)) return [];
  const mapped: ExtendedRoleKey[] = [];

  for (const r of roles) {
    const raw = String(r);
    const candidate = (
      raw === "super_admin" || raw === "admin" ? "general_manager" : raw
    ) as ExtendedRoleKey;

    if (EXTENDED_ROLE_SET.has(candidate)) {
      if (!mapped.includes(candidate)) mapped.push(candidate);
      continue;
    }

    const normalized = String(normalizeAdminRole(raw as AdminRole));
    const fallback = (
      normalized === "super_admin" || normalized === "admin" ? "general_manager" : normalized
    ) as ExtendedRoleKey;

    if (EXTENDED_ROLE_SET.has(fallback) && !mapped.includes(fallback)) {
      mapped.push(fallback);
    }
  }

  return mapped;
}

const PERMISSION_LABELS: { key: keyof AdminPermissions; label: string }[] = [
  { key: "canManageSettings", label: "الهوية والإعدادات" },
  { key: "canManageStore", label: "المنتجات والأقسام" },
  { key: "canManageTickets", label: "تذاكر الصيانة" },
  { key: "canManageUsers", label: "الموظفون والصلاحيات" },
  { key: "canViewAuditLog", label: "سجل النشاط" },
  { key: "canManageSales", label: "المبيعات والعمولات" },
  { key: "canManageWarehouse", label: "المخازن والشيتات" },
  { key: "canManageBranch", label: "إدارة الفروع" },
];

const PERMISSION_TO_SECTION: Record<keyof AdminPermissions, AdminSection> = {
  canManageSettings: "settings",
  canManageStore: "store",
  canManageTickets: "tickets",
  canManageUsers: "users",
  canViewAuditLog: "audit",
  canManageSales: "sales",
  canManageWarehouse: "warehouse",
  canManageBranch: "settings",
};

function isSafeMediaUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith("/")) return true;
  if (trimmed.startsWith("data:image/") && !trimmed.includes("svg+xml")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function isSafeFontUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith("data:font/")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) };
  } catch {
    return fallback;
  }
}

function safeReadArray<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function loadDesignExt(): ExtendedDesignSettings {
  // ندمج الافتراضيات مع المخزَّن لأن نفس المفتاح يُكتب أيضاً من صفحة المالك
  // بحقول أقل، وأي حقل ناقص يجب أن يرجع لقيمته الافتراضية بدل undefined.
  const stored = safeReadJson<Partial<ExtendedDesignSettings>>(DESIGN_EXT_STORAGE_KEY, {});
  const merged: ExtendedDesignSettings = { ...DEFAULT_DESIGN_EXT, ...stored };
  merged.customFonts = Array.isArray(stored.customFonts) ? stored.customFonts : [];
  return merged;
}

function saveDesignExt(data: ExtendedDesignSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DESIGN_EXT_STORAGE_KEY, JSON.stringify(data));
    window.dispatchEvent(new Event("design-ext-updated"));
  } catch {
    // ignore storage quota errors
  }
}

function buildCustomFontsCss(fonts: CustomFontAsset[]): string {
  return fonts
    .map((f) => {
      const safeFamily = f.name.replace(/[^a-zA-Z0-9\u0600-\u06FF _-]/g, "").trim();
      if (!safeFamily || !isSafeFontUrl(f.urlOrData)) return "";
      return `@font-face { font-family: '${safeFamily}'; src: url('${encodeURI(f.urlOrData)}'); font-display: swap; }`;
    })
    .filter(Boolean)
    .join("\n");
}

function purgeDeletedUserArtifacts<
  TCustody extends { technicianCode: string; returnConfirmed?: boolean },
  TSession extends { employeeCode: string },
>(
  deletedEmployeeCode: string,
  options: {
    custodyList: TCustody[];
    sessions: TSession[];
    purgeSessions?: boolean;
  }
) {
  const code = deletedEmployeeCode.trim().toUpperCase();
  const nextCustody = options.custodyList.filter(
    (c) => c.technicianCode.toUpperCase() !== code || Boolean(c.returnConfirmed)
  );
  const nextSessions = options.purgeSessions
    ? options.sessions.filter((s) => s.employeeCode.toUpperCase() !== code)
    : options.sessions;
  return { nextCustody, nextSessions };
}

function buildCommissionSummaryBySeller(
  sales: SalesEntry[],
  rule: TargetCommissionRule
) {
  const map = new Map<
    string,
    {
      sellerName: string;
      count: number;
      totalSales: number;
      confirmedSales: number;
      confirmedComm: number;
      pendingComm: number;
      target: number;
      reachedTarget: boolean;
    }
  >();

  for (const s of sales) {
    const code = (s.sellerCode || s.sellerName).toUpperCase();
    const prev = map.get(code) || {
      sellerName: s.sellerName,
      count: 0,
      totalSales: 0,
      confirmedSales: 0,
      confirmedComm: 0,
      pendingComm: 0,
      target: rule.overrides[code]?.minTarget ?? rule.minTarget,
      reachedTarget: false,
    };
    prev.count += 1;
    prev.totalSales += Number(s.amount) || 0;
    if (s.status === "confirmed") prev.confirmedSales += Number(s.amount) || 0;
    map.set(code, prev);
  }

  return Array.from(map.entries()).map(([code, data]) => {
    const ov = rule.overrides[code];
    const target = ov?.minTarget ?? rule.minTarget;
    const rate = ov?.rate ?? rule.defaultRate;
    const reachedTarget = data.count >= target;
    const confirmedComm = reachedTarget ? Math.round((data.confirmedSales * rate) / 100) : 0;
    return {
      code,
      ...data,
      target,
      reachedTarget,
      confirmedComm,
      pendingComm: 0,
    };
  });
}

function exportHrAndCommissionsCsv(
  rows: {
    code: string;
    name: string;
    firstLogin: string;
    lastLogout: string;
    activeHours: string;
    targetStatus: string;
    confirmedCommission: number;
  }[],
  monthKey: string
) {
  const headers = [
    "الكود",
    "الاسم",
    "أول دخول",
    "آخر خروج",
    "إجمالي الساعات النشطة",
    "التارجت",
    "العمولة المؤكدة (ج.م)",
  ];
  const lines = [
    headers.join(","),
    ...rows.map((r) =>
      [
        r.code,
        r.name,
        r.firstLogin,
        r.lastLogout,
        r.activeHours,
        r.targetStatus,
        r.confirmedCommission,
      ]
        .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
        .join(",")
    ),
  ];
  const bom = "\uFEFF";
  const blob = new Blob([bom + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `hr-commissions-${monthKey || "report"}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function QuickTicketStatusBar({
  currentStatus,
  options,
  onSelect,
}: {
  currentStatus: string;
  options: string[];
  onSelect: (nextStatus: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((st) => {
        const active = currentStatus === st;
        return (
          <button
            key={st}
            type="button"
            onClick={() => onSelect(st)}
            className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
              active
                ? "bg-[var(--owner-accent,#34d399)] text-zinc-950"
                : "border border-white/15 bg-white/[0.04] text-zinc-200 hover:bg-white/15"
            }`}
          >
            {st}
          </button>
        );
      })}
    </div>
  );
}

function LiveDesignPreview({
  siteName,
  designExt,
  cardRadiusPx,
  productImageHeightPx,
  sampleProducts,
  sampleTicket,
  onConfirmApply,
  hasUnappliedChanges,
}: {
  siteName: string;
  designExt: ExtendedDesignSettings;
  cardRadiusPx: number;
  productImageHeightPx: number;
  sampleProducts: Product[];
  sampleTicket: { id: string; device: string; status: string; note: string };
  onConfirmApply: () => void;
  hasUnappliedChanges: boolean;
}) {
  const [target, setTarget] = useState<"store" | "tracking">("store");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");

  const bgFilter = `contrast(${designExt.bgContrast}%) blur(${designExt.bgBlurPx}px)`;
  const dimAlpha = Math.max(0.1, Math.min(0.95, designExt.bgDimness / 100));
  const previewProducts = sampleProducts.slice(0, 4);

  return (
    <div className="space-y-3 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setTarget("store")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
              target === "store" ? "bg-white text-zinc-950" : "bg-white/10 text-zinc-200"
            }`}
          >
            معاينة المتجر (وهمية)
          </button>
          <button
            type="button"
            onClick={() => setTarget("tracking")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
              target === "tracking" ? "bg-white text-zinc-950" : "bg-white/10 text-zinc-200"
            }`}
          >
            معاينة تتبع الصيانة (وهمية)
          </button>
        </div>

        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setDevice("desktop")}
            className={`rounded-full px-3 py-1.5 text-xs font-bold ${
              device === "desktop" ? "bg-[var(--owner-accent,#34d399)] text-zinc-950" : "bg-white/10 text-zinc-200"
            }`}
          >
            كمبيوتر
          </button>
          <button
            type="button"
            onClick={() => setDevice("mobile")}
            className={`rounded-full px-3 py-1.5 text-xs font-bold ${
              device === "mobile" ? "bg-[var(--owner-accent,#34d399)] text-zinc-950" : "bg-white/10 text-zinc-200"
            }`}
          >
            موبايل
          </button>
        </div>
      </div>

      <div
        className={`relative mx-auto overflow-hidden rounded-2xl border border-white/15 bg-[#0b0c10] transition-all ${
          device === "mobile" ? "max-w-[360px]" : "w-full"
        }`}
      >
        <div
          style={{ filter: bgFilter, opacity: dimAlpha }}
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/5 to-black/60"
        />
        <div className="relative z-10">
          <div
            style={{ backgroundColor: designExt.announcementStripColor }}
            className="px-3 py-1.5 text-center text-[11px] font-bold text-white"
          >
            {designExt.announcementText}
          </div>

          <div
            style={{ backgroundColor: designExt.headerStripColor }}
            className="flex items-center justify-between border-b border-white/10 px-4 py-2.5"
          >
            {designExt.useLogoInsteadOfName && isSafeMediaUrl(designExt.logoUrl) ? (
              <img
                src={designExt.logoUrl}
                alt={siteName}
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
                className="h-6 w-auto object-contain"
              />
            ) : (
              <span
                style={{
                  color: designExt.siteNameColor,
                  fontFamily: designExt.siteNameFont,
                }}
                className="text-sm font-black"
              >
                {siteName}
              </span>
            )}
            <span
              style={{
                backgroundColor: designExt.cartBgColor,
                color: designExt.cartTextColor,
                borderColor: designExt.iconAccentColor,
              }}
              className="rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
            >
              {target === "store" ? "السلة • المتجر" : "متابعة الصيانة"}
            </span>
          </div>

          {target === "store" ? (
            <div className="grid grid-cols-2 gap-2.5 p-3">
              {previewProducts.map((p) => (
                <div
                  key={p.id}
                  style={{
                    backgroundColor: designExt.themeSurfaceColor,
                    borderRadius: `${cardRadiusPx}px`,
                  }}
                  className="border border-white/10 p-2.5"
                >
                  <img
                    src={isSafeMediaUrl(p.image) ? p.image : FALLBACK_IMAGE}
                    alt={p.name}
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_IMAGE;
                    }}
                    style={{ height: `${Math.min(productImageHeightPx, 120)}px` }}
                    className="w-full rounded-lg bg-white/5 object-cover"
                  />
                  <p className="mt-1.5 truncate text-xs font-bold text-white">{p.name}</p>
                  <p style={{ color: designExt.iconAccentColor }} className="text-[11px] font-black">
                    {p.price} ج.م
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div
              style={{ backgroundColor: designExt.trackingBgColor }}
              className={`gap-3 p-4 ${
                designExt.trackingLayout === "split" ? "grid grid-cols-2" : "space-y-3"
              }`}
            >
              <div
                style={{
                  backgroundColor: designExt.themeSurfaceColor,
                  borderColor: designExt.trackingAccentColor,
                }}
                className="rounded-xl border p-3 text-xs"
              >
                <p className="font-mono text-zinc-400">#{sampleTicket.id}</p>
                <p className="mt-1 font-black text-white">{sampleTicket.device}</p>
                <p style={{ color: designExt.trackingAccentColor }} className="mt-1 font-bold">
                  {sampleTicket.status}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs text-zinc-300">
                {sampleTicket.note}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <span className="text-[11px] text-zinc-400">
          {hasUnappliedChanges ? "توجد تغييرات غير مطبقة على الموقع بعد." : "المعاينة متطابقة مع المحفوظ."}
        </span>
        <button
          type="button"
          onClick={onConfirmApply}
          className="rounded-full bg-[var(--owner-accent,#34d399)] px-4 py-1.5 text-xs font-black text-zinc-950 hover:bg-[var(--owner-accent-hover-solid,#6ee7b7)]"
        >
          تأكيد التطبيق
        </button>
      </div>
    </div>
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase() || "BM";
}

function getAllowedSections(perms: AdminPermissions, withDesign = false): AdminSection[] {
  const list: AdminSection[] = ["dashboard", "leaves"];
  if (withDesign) list.push("design");
  // ملاحظة: قسم «التشغيل اليومي» يُضاف للمدير العام فقط من داخل الصفحة (حساسية الأرباح والمصروفات).
  for (const { key } of PERMISSION_LABELS) {
    if (perms[key]) {
      const sec = PERMISSION_TO_SECTION[key];
      if (!list.includes(sec)) list.push(sec);
    }
  }
  return list;
}

function generateNextEmployeeCode(users: StaffUser[]): string {
  let maxNum = 10;
  for (const u of users) {
    const match = /(\d+)$/.exec(u.employeeCode || "");
    if (match) {
      const n = Number(match[1]);
      if (!Number.isNaN(n) && n >= maxNum) maxNum = n + 1;
    }
  }
  return `S${maxNum}`;
}

function PasswordInput({
  className = "",
  wrapperClassName = "relative",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { wrapperClassName?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className={wrapperClassName}>
      <input
        {...props}
        type={show ? "text" : "password"}
        className={`${className} pe-10`}
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? "إخفاء كلمة السر" : "إظهار كلمة السر"}
        title={show ? "إخفاء كلمة السر" : "إظهار كلمة السر"}
        className="absolute inset-y-0 end-0 flex w-9 items-center justify-center text-zinc-400 transition hover:text-white"
      >
        {show ? (
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M3 3l18 18" />
            <path d="M10.6 10.6a2 2 0 002.8 2.8" />
            <path d="M9.9 5.1A10.7 10.7 0 0112 5c5 0 9 4.5 10 7-0.4 1-1.2 2.2-2.3 3.2M6.2 6.7C4.2 8 2.7 9.8 2 12c1 2.5 5 7 10 7 1.7 0 3.3-0.5 4.7-1.3" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M2 12c1-2.5 5-7 10-7s9 4.5 10 7c-1 2.5-5 7-10 7S3 14.5 2 12z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  );
}

export default function AdminPage() {
  // إعادة التصيير عند تغيير بوابة التفعيل/بيانات SaaS (حتى تختفي الوحدة فوراً لو أغلقها المالك).
  useSaasTick();
  const [currentUser, setCurrentUser] = useState<StaffUser | null>(null);
  // تفعيل المميزات من قاعدة البيانات (tenant_entitlements) عندما تتوفر جلسة Supabase للموظف.
  const [saasDbFeatures, setSaasDbFeatures] = useState<Record<string, boolean> | null>(null);
  const [saasDbTenantId, setSaasDbTenantId] = useState<string | null>(null);
  const [ownerAdminTheme, setOwnerAdminTheme] = useState(DEFAULT_OWNER_ADMIN_THEME);
  const [authChecked, setAuthChecked] = useState(false);

  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  const [resetMode, setResetMode] = useState(false);
  const [resetCode, setResetCode] = useState("");
  const [resetUsername, setResetUsername] = useState("");
  const [resetMsg, setResetMsg] = useState("");

  const [activeSection, setActiveSection] = useState<AdminSection>("dashboard");
  const [storeSubTab, setStoreSubTab] = useState<StoreSubTab>("products");
  const [settingsSubTab, setSettingsSubTab] = useState<SettingsSubTab>("design");
  const [usersSubTab, setUsersSubTab] = useState<UsersSubTab>("employees");
  const [auditSubTab, setAuditSubTab] = useState<AuditSubTab>("logs");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const activeSecondsRef = useRef<number>(0);
  const [sessionMinutesTick, setSessionMinutesTick] = useState(0);

  const [isOnline, setIsOnline] = useState(true);
  const [queuedCount, setQueuedCount] = useState(0);
  const [activeBranchFilter, setActiveBranchFilter] = useState<string>("ALL");

  const [branches, setBranches] = useState<BranchInfo[]>([]);
  const [newBranchName, setNewBranchName] = useState("");
  const [newBranchLocation, setNewBranchLocation] = useState("");

  const [settings, setSettings] = useState<SiteSettings>({
    siteName: "BEBO MASR",
    bgImage: DEFAULT_BG_IMAGE,
    fontFamily: "cairo",
    fontSize: "md",
  });
  const [branding, setBranding] = useState<BrandingLayoutConfig>(DEFAULT_BRANDING_LAYOUT);
  const [designExt, setDesignExt] = useState<ExtendedDesignSettings>(DEFAULT_DESIGN_EXT);
  const [draftDesignExt, setDraftDesignExt] = useState<ExtendedDesignSettings>(DEFAULT_DESIGN_EXT);
  const [fontNameInput, setFontNameInput] = useState("");
  const [fontUrlInput, setFontUrlInput] = useState("");
  const [selectedStyleCategory, setSelectedStyleCategory] = useState<string>("");

  const [categories, setCategories] = useState<string[]>([]);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingCategoryOld, setEditingCategoryOld] = useState<string | null>(null);
  const [editingCategoryNew, setEditingCategoryNew] = useState("");

  const [products, setProducts] = useState<Product[]>([]);
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [prodName, setProdName] = useState("");
  const [prodPrice, setProdPrice] = useState("");
  const [prodWholesale, setProdWholesale] = useState("");
  const [prodQty, setProdQty] = useState("10");
  const [prodCategory, setProdCategory] = useState("");
  const [prodImage, setProdImage] = useState("");
  const [prodBranchId, setProdBranchId] = useState("ALL");

  const [tickets, setTickets] = useState<Record<string, Ticket>>({});
  const [ticketSearch, setTicketSearch] = useState("");
  const [ticketId, setTicketId] = useState("");
  const [ticketDevice, setTicketDevice] = useState("");
  const [ticketColor, setTicketColor] = useState("");
  const [ticketUsedParts, setTicketUsedParts] = useState("");
  const [ticketTechCode, setTicketTechCode] = useState("");
  const [ticketSerial, setTicketSerial] = useState("");
  const [ticketWarranty, setTicketWarranty] = useState("30");
  const [ticketCost, setTicketCost] = useState("0");
  const [ticketStatus, setTicketStatus] = useState(STATUS_OPTIONS[0]);
  const [ticketNote, setTicketNote] = useState("");
  const [ticketBranchId, setTicketBranchId] = useState("BR-01");

  const [custodyList, setCustodyList] = useState<SparePartCustody[]>([]);
  const [custodyTicketId, setCustodyTicketId] = useState("");
  const [custodyPartName, setCustodyPartName] = useState("");
  const [custodyQty, setCustodyQty] = useState("1");
  const [custodyTechCode, setCustodyTechCode] = useState("S1");
  const [returnReasonInput, setReturnReasonInput] = useState("");

  const [salesReturns, setSalesReturns] = useState<SalesReturnAlert[]>([]);
  const [retInvoiceInput, setRetInvoiceInput] = useState("");
  const [retItemInput, setRetItemInput] = useState("");
  const [retQtyInput, setRetQtyInput] = useState("1");
  const [retReasonInput, setRetReasonInput] = useState("");

  const [spareInventory, setSpareInventory] = useState<InventorySheetItem[]>([]);
  const [accInventory, setAccInventory] = useState<InventorySheetItem[]>([]);
  const [pendingDrafts, setPendingDrafts] = useState<PendingSheetDraft[]>([]);
  const [sheetTarget, setSheetTarget] = useState<"spare_parts" | "accessories" | "tools">(
    "accessories"
  );
  const [sheetMode, setSheetMode] = useState<"merge" | "replace">("merge");
  const [sheetCsvText, setSheetCsvText] = useState("");
  const [sheetUrl, setSheetUrl] = useState("");
  const [sheetLoading, setSheetLoading] = useState(false);
  const [columnTemplateName, setColumnTemplateName] = useState("الافتراضي (الاسم,السعر,الجملة,الكمية)");

  const [transfers, setTransfers] = useState<StockTransferRequest[]>([]);
  const [trFromBranch, setTrFromBranch] = useState("BR-01");
  const [trToBranch, setTrToBranch] = useState("BR-01");
  const [trItemName, setTrItemName] = useState("");
  const [trQty, setTrQty] = useState("1");

  const [salesLedger, setSalesLedger] = useState<SalesEntry[]>([]);
  const [saleItemName, setSaleItemName] = useState("");
  const [saleInvoiceNo, setSaleInvoiceNo] = useState("");
  const [saleAmount, setSaleAmount] = useState("");
  const [saleCustomerType, setSaleCustomerType] = useState<"retail" | "wholesale">("retail");
  const [selectedMonthKey, setSelectedMonthKey] = useState("");
  const [salesStockSearch, setSalesStockSearch] = useState("");

  const [targetRules, setTargetRules] = useState(DEFAULT_TARGET_RULES);

  const [staffUsers, setStaffUsers] = useState<StaffUser[]>([]);
  const [staffSearch, setStaffSearch] = useState("");
  const [staffMetaMap, setStaffMetaMap] = useState<Record<string, StaffMeta>>({});
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [empCode, setEmpCode] = useState("");
  const [empName, setEmpName] = useState("");
  const [empJobTitle, setEmpJobTitle] = useState("");
  const [empUsername, setEmpUsername] = useState("");
  const [empPassword, setEmpPassword] = useState("");
  const [empRole, setEmpRole] = useState<ExtendedRoleKey>("sales");
  const [empSecondaryRoles, setEmpSecondaryRoles] = useState<ExtendedRoleKey[]>([]);
  const [empBranchId, setEmpBranchId] = useState("BR-01");
  const [empCommissionRate, setEmpCommissionRate] = useState("5");
  const [empActive, setEmpActive] = useState(true);
  const [empPerms, setEmpPerms] = useState<AdminPermissions>(getPermissionsForRole("sales"));
  const [purgeSessionsOnDelete, setPurgeSessionsOnDelete] = useState(false);
  const [isDesignArchitect, setIsDesignArchitect] = useState(false);

  const [oldPassInput, setOldPassInput] = useState("");
  const [newPassInput, setNewPassInput] = useState("");
  const [passMsg, setPassMsg] = useState("");

  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);

  const [resetRequests, setResetRequests] = useState<PasswordResetRequest[]>([]);
  const [resetPasswordsMap, setResetPasswordsMap] = useState<Record<string, string>>({});

  const [workSessions, setWorkSessions] = useState<WorkSession[]>([]);
  const [sessionPurgeMonth, setSessionPurgeMonth] = useState("");
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [adminNotes, setAdminNotes] = useState<AdminChangeNote[]>([]);
  const [manualNoteInput, setManualNoteInput] = useState("");
  const [auditFilter, setAuditFilter] = useState("");
  const [auditUserFilter, setAuditUserFilter] = useState("ALL");
  const [purgeRange, setPurgeRange] = useState<AuditPurgeRange>("day");

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  const reloadAllData = () => {
    try {
      const loadedBranches = getBranches();
      const loadedSettings = getSiteSettings();
      const loadedBranding = getBrandingLayout();
      const loadedDesign = loadDesignExt();
      const loadedCats = getCategories();
      const loadedProds = getProducts();
      const loadedTickets = getAllTickets();
      const loadedStaff = getStaffUsers();
      const loadedMeta = getStaffMetaMap();
      const loadedLeaves = getLeaveRequests();
      const loadedResets = getResetRequests();
      const loadedLogs = getAuditLogs();
      const loadedNotes = getAdminChangeNotes();
      const loadedSessions = getWorkSessions();
      const loadedCustody = getSpareCustodyList();
      const loadedSpareInv = getSparePartsInventory();
      const loadedAccInv = getAccessoriesInventory();
      const loadedDrafts = getPendingSheetDrafts();
      const loadedTransfers = getStockTransfers();
      const loadedSales = getSalesLedger();
      const loadedReturns = safeReadArray<SalesReturnAlert>(SALES_RETURNS_KEY);
      const loadedRules = safeReadJson(TARGET_RULES_KEY, DEFAULT_TARGET_RULES);

      setBranches(loadedBranches);
      setSettings(loadedSettings);
      setBranding(loadedBranding);
      setDesignExt(loadedDesign);
      setDraftDesignExt(loadedDesign);
      setCategories(loadedCats);
      setSelectedStyleCategory((prev) => (loadedCats.includes(prev) ? prev : loadedCats[0] || ""));
      setProdCategory((prev) => (loadedCats.includes(prev) ? prev : loadedCats[0] || ""));
      setProducts(loadedProds);
      setTickets(loadedTickets);
      setStaffUsers(loadedStaff);
      setStaffMetaMap(loadedMeta);
      setLeaves(loadedLeaves);
      setResetRequests(loadedResets);
      setAuditLogs(loadedLogs);
      setAdminNotes(loadedNotes);
      setWorkSessions(loadedSessions);
      setCustodyList(loadedCustody);
      setSpareInventory(loadedSpareInv);
      setAccInventory(loadedAccInv);
      setPendingDrafts(loadedDrafts);
      setTransfers(loadedTransfers);
      setSalesLedger(loadedSales);
      setSalesReturns(loadedReturns);
      setTargetRules(loadedRules);
      setIsOnline(isOnlineNow());
      setQueuedCount(getSyncQueueCount());
      const currentMonth = getCurrentMonthKey(new Date());
      setSelectedMonthKey((prev) => prev || currentMonth);
      setSessionPurgeMonth((prev) => prev || currentMonth);
      const user = getCurrentStaff();
      setCurrentUser(user);
      if (user && typeof window !== "undefined") {
        setIsDesignArchitect(
          window.localStorage.getItem(`bebo_masr_architect_${user.employeeCode}`) === "1"
        );
      }
    } catch {
      // resilient under restricted storage
    }
  };

  useEffect(() => {
    // نؤجل التحميل خطوة واحدة: يمنع اختلاف الـ hydration ويجنّب تحديث الحالة
    // بشكل متزامن داخل الـ effect (قراءة localStorage نظام خارجي).
    const bootTimer = window.setTimeout(() => {
      reloadAllData();
      setAuthChecked(true);
    }, 0);

    const onSync = () => reloadAllData();
    const onOnline = () => {
      setIsOnline(true);
      void flushSyncQueue().then((flushed) => {
        if (flushed > 0) showToast(`تمت مزامنة ${flushed} عملية كانت محفوظة أوفلاين.`);
        reloadAllData();
      });
    };
    const onOffline = () => setIsOnline(false);

    const events = [
      "storage",
      "staff-updated",
      "leaves-updated",
      "reset-updated",
      "audit-updated",
      "admin-notes-updated",
      "sessions-updated",
      "inventory-updated",
      "sales-updated",
      "branches-updated",
      "sync-updated",
      "design-ext-updated",
    ];
    for (const ev of events) window.addEventListener(ev, onSync);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    return () => {
      window.clearTimeout(bootTimer);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      for (const ev of events) window.removeEventListener(ev, onSync);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    if (!currentUser || typeof window === "undefined") return;
    const code = currentUser.employeeCode.toUpperCase();

    const recordHeartbeat = (reason: "heartbeat" | "visibility" | "pagehide") => {
      const now = Date.now();
      const prev = safeReadJson<{ code: string; lastHeartbeatAt: number }>(SESSION_HEARTBEAT_KEY, {
        code: "",
        lastHeartbeatAt: 0,
      });

      if (prev.code === code && prev.lastHeartbeatAt > 0) {
        const gap = now - prev.lastHeartbeatAt;
        if (gap > GRACE_PERIOD_MS) {
          recordAudit(
            currentUser,
            "إغلاق جلسة تلقائي (تجاوز فترة السماح 10 دقايق)",
            `${code} • انقطاع ${Math.round(gap / 60000)} دقيقة`
          );
          activeSecondsRef.current = 0;
          setSessionMinutesTick(0);
        } else if (reason === "heartbeat") {
          activeSecondsRef.current += Math.round(gap / 1000);
          setSessionMinutesTick(Math.floor(activeSecondsRef.current / 60));
        }
      }

      window.localStorage.setItem(
        SESSION_HEARTBEAT_KEY,
        JSON.stringify({ code, lastHeartbeatAt: now, reason })
      );
    };

    recordHeartbeat("heartbeat");
    const interval = window.setInterval(() => recordHeartbeat("heartbeat"), 30_000);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") recordHeartbeat("visibility");
      else recordHeartbeat("heartbeat");
    };
    const onPageHide = () => recordHeartbeat("pagehide");

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [currentUser]);

  const effectiveRoleKey: ExtendedRoleKey = useMemo(() => {
    if (!currentUser) return "sales";
    return resolveRoleKeyForUser(currentUser, staffMetaMap);
  }, [currentUser, staffMetaMap]);

  const effectivePermissions: AdminPermissions = useMemo(() => {
    if (!currentUser) return getPermissionsForRole("sales");
    return getEffectivePermissions(currentUser, staffMetaMap);
  }, [currentUser, staffMetaMap]);

  const isGM = useMemo(() => {
    if (!currentUser) return false;
    return isEffectiveGeneralManager(currentUser) || effectiveRoleKey === "general_manager";
  }, [currentUser, effectiveRoleKey]);

  const canDesign = useMemo(() => {
    if (!currentUser) return false;
    const keys = [effectiveRoleKey, ...toExtendedRoleKeys(currentUser.secondaryRoles)];
    return keys.some(
      (r) =>
        hasRolePermission(r, "manage_design") ||
        (hasRolePermission(r, "edit_branding_draft") && hasRolePermission(r, "publish_branding"))
    );
  }, [currentUser, effectiveRoleKey]);
  // الإجازات: المدير العام فقط هو اللي يعتمد/يرفض/يرجّع للمراجعة/يحذف.
  const canApproveLeaves = isGM;

  // حساب «المصمم» (website_coordinator) غير المدير العام: يشتغل داخل لوحة الإدارة
  // لكن أدواته هي استوديو التصميم + الإجازات فقط (نفس نظام إجازات باقي الموظفين).
  // لا يرى بيانات الموظفين أو المبيعات أو المخزون.
  const designOnly = useMemo(() => {
    if (!canDesign || isGM) return false;
    return (
      !effectivePermissions.canManageTickets &&
      !effectivePermissions.canManageSales &&
      !effectivePermissions.canManageWarehouse &&
      !effectivePermissions.canManageUsers &&
      !effectivePermissions.canViewAuditLog &&
      !effectivePermissions.canManageBranch
    );
  }, [canDesign, isGM, effectivePermissions]);

  // دور SaaS الموافق لدور الموظف الحالي (null = لا وحدات SaaS لهذا الدور).
  const saasRole = useMemo(() => {
    if (!currentUser) return null;
    return mapAdminRoleToSaasRole(effectiveRoleKey, isGM);
  }, [currentUser, effectiveRoleKey, isGM]);

  // جلب المميزات المفعّلة للمتجر من السيرفر (Supabase) — إن لم تتوفر جلسة Supabase
  // نرجع تلقائياً لبوابة Feature Flags المحلية حتى لا تتأثر تجربة /admin الحالية.
  const currentStaffId = currentUser?.id ?? null;
  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      if (cancelled) return;
      if (!currentStaffId) {
        setSaasDbFeatures(null);
        setSaasDbTenantId(null);
        return;
      }
      try {
        const res = await fetchAdminEntitlementFeaturesAction();
        if (cancelled) return;
        if (res.configured && res.authenticated && res.tenantId) {
          setSaasDbFeatures(res.features);
          setSaasDbTenantId(res.tenantId);
        } else {
          setSaasDbFeatures(null);
          setSaasDbTenantId(null);
        }
      } catch {
        if (!cancelled) {
          setSaasDbFeatures(null);
          setSaasDbTenantId(null);
        }
      }
    };
    const timer = window.setTimeout(() => void refresh(), 0);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [currentStaffId]);

  // خريطة التفعيل الفعّالة: مصدر الحقيقة هو tenant_entitlements عند وجود سياق Supabase،
  // وإلا بوابة Feature Flags المحلية. الوحدات المقفلة لا تظهر ولا تُفتح تبويباتها.
  const saasFlags: Partial<Record<SaasModuleId, boolean>> = { ...getSaasFeatureFlags() };
  if (saasDbTenantId) {
    for (const mod of SAAS_MODULES) {
      const ownedByTenant = Boolean(saasDbFeatures?.[mod.id]);
      saasFlags[mod.id] = mod.flagGated
        ? saasFlags[mod.id] !== false && ownedByTenant
        : ownedByTenant;
    }
  }

  // عدد وحدات SaaS الظاهرة فعلياً = مسموحة بالدور + مفعّلة (من قاعدة البيانات أو بوابة المالك).
  // (يُحسب في كل تصيير؛ useSaasTick أعلاه يعيد التصيير عند أي تحديث لمفاتيح SaaS.)
  const saasVisibleCount = saasRole ? getVisibleSaasModules(saasRole, saasFlags).length : 0;

  const allowedSections = useMemo(() => {
    if (designOnly) {
      return (saasVisibleCount > 0 ? ["design", "leaves", "saas"] : ["design", "leaves"]) as AdminSection[];
    }
    const base = getAllowedSections(effectivePermissions, canDesign);
    // التشغيل اليومي (نبض اليوم/الخزنة/المخزون/CRM/الأدوات) للمدير العام فقط.
    if (isGM && !base.includes("operations")) base.splice(1, 0, "operations");
    // وحدات SaaS تظهر فقط لو فعّلها المالك لدور الموظف الحالي.
    if (saasVisibleCount > 0) base.push("saas");
    return base;
  }, [designOnly, effectivePermissions, canDesign, isGM, saasVisibleCount]);

  useEffect(() => {
    if (!allowedSections.includes(activeSection)) {
      const fallback: AdminSection = designOnly && allowedSections.includes("design") ? "design" : "dashboard";
      const fixTimer = window.setTimeout(() => setActiveSection(fallback), 0);
      return () => window.clearTimeout(fixTimer);
    }
  }, [allowedSections, activeSection, designOnly]);

  useEffect(() => {
    const refresh = () => setOwnerAdminTheme(getOwnerAdminTheme());
    const timer = window.setTimeout(refresh, 0);
    window.addEventListener(OWNER_ADMIN_THEME_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(OWNER_ADMIN_THEME_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const branchNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const b of branches) map[b.id] = b.name;
    return map;
  }, [branches]);

  const matchesBranch = (itemBranchId?: string) => {
    if (activeBranchFilter === "ALL") return true;
    if (!itemBranchId || itemBranchId === "ALL") return true;
    return itemBranchId === activeBranchFilter;
  };

  const pendingCustodyReturns = useMemo(
    () =>
      custodyList.filter(
        (c) =>
          matchesBranch(c.branchId) &&
          !c.returnConfirmed &&
          (c.status === "returned_ok" ||
            c.status === "defective" ||
            c.status === "bad_install")
      ),
    [custodyList, activeBranchFilter]
  );

  const pendingSalesReturns = useMemo(
    () => salesReturns.filter((r) => matchesBranch(r.branchId) && !r.received),
    [salesReturns, activeBranchFilter]
  );

  const pendingReturnsCount = pendingCustodyReturns.length + pendingSalesReturns.length;

  const activeStaffCodes = useMemo(
    () => new Set(staffUsers.map((u) => u.employeeCode.toUpperCase())),
    [staffUsers]
  );

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const user = loginStaff(loginUsername, loginPassword);
    if (!user) {
      setLoginError("اسم المستخدم أو الرقم السري غير صحيح، أو الحساب غير نشط.");
      return;
    }
    setLoginError("");
    setLoginPassword("");
    setCurrentUser(user);
    setActiveSection("dashboard");
    reloadAllData();
    showToast(`مرحباً ${user.name}`);
  };

  const handleRequestResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = requestPasswordReset(resetCode, resetUsername);
    setResetMsg(res.message);
    if (res.ok) {
      setResetCode("");
      setResetUsername("");
      reloadAllData();
    }
  };

  const handleLogout = () => {
    if (currentUser && typeof window !== "undefined") {
      window.localStorage.removeItem(SESSION_HEARTBEAT_KEY);
    }
    logoutStaff();
    setCurrentUser(null);
    setMobileMenuOpen(false);
  };

  const applyDesignDraft = () => {
    if (!currentUser || !effectivePermissions.canManageSettings) return;
    saveSiteSettings(settings);
    saveBrandingLayout(branding);
    saveDesignExt(draftDesignExt);
    setDesignExt(draftDesignExt);
    recordAudit(currentUser, "تأكيد وتطبيق تصميم المتجر/الصيانة", settings.siteName);
    addAdminChangeNote(currentUser, `تطبيق إعدادات التصميم (${settings.siteName})`, "auto");
    reloadAllData();
    showToast("تم تأكيد وتطبيق التعديلات على المتجر وصفحة الصيانة (بدون التأثير على الأدمن).");
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    applyDesignDraft();
  };

  const handleAddOnlineFont = () => {
    if (!fontNameInput.trim() || !isSafeFontUrl(fontUrlInput)) {
      showToast("أدخل اسم خط ورابط HTTPS صالح.");
      return;
    }
    const nextFont: CustomFontAsset = {
      id: `font-${Date.now()}`,
      name: fontNameInput.trim(),
      source: "online",
      urlOrData: fontUrlInput.trim(),
    };
    const updated: ExtendedDesignSettings = {
      ...draftDesignExt,
      siteNameFont: nextFont.name,
      customFonts: [nextFont, ...draftDesignExt.customFonts],
    };
    setDraftDesignExt(updated);
    setFontNameInput("");
    setFontUrlInput("");
    showToast(`تمت إضافة الخط للمعاينة: ${nextFont.name}`);
  };

  const handleUploadLocalFont = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl) return;
      const cleanName = file.name.replace(/\.(ttf|otf|woff2?|eot)$/i, "").trim() || "LocalFont";
      const nextFont: CustomFontAsset = {
        id: `font-${Date.now()}`,
        name: cleanName,
        source: "local",
        urlOrData: dataUrl,
      };
      setDraftDesignExt((prev) => ({
        ...prev,
        siteNameFont: nextFont.name,
        customFonts: [nextFont, ...prev.customFonts],
      }));
      showToast(`تم تحميل الخط المحلي للمعاينة: ${nextFont.name}`);
    };
    reader.readAsDataURL(file);
  };

  const handleUploadLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl) return;
      setDraftDesignExt((prev) => ({
        ...prev,
        logoUrl: dataUrl,
        useLogoInsteadOfName: true,
      }));
      showToast("تم رفع اللوجو للمعاينة. اضغط تأكيد التطبيق لنشره.");
    };
    reader.readAsDataURL(file);
  };

  const handleAddBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !isGM || !newBranchName.trim()) return;
    const created = addBranch(newBranchName, newBranchLocation);
    setNewBranchName("");
    setNewBranchLocation("");
    recordAudit(currentUser, "إضافة فرع جديد", `${created.id} - ${created.name}`);
    reloadAllData();
    showToast(`تم إضافة الفرع ${created.name}`);
  };

  const handleDeleteBranch = (branchId: string) => {
    if (!currentUser || !isGM || branchId === "ALL" || branchId === "BR-01") return;
    saveBranches(branches.filter((b) => b.id !== branchId));
    recordAudit(currentUser, "حذف فرع", branchId);
    reloadAllData();
    showToast("تم حذف الفرع.");
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !effectivePermissions.canManageStore) return;
    const clean = newCategoryName.trim();
    if (!clean || categories.includes(clean)) return;
    saveCategories([...categories, clean]);
    setNewCategoryName("");
    setProdCategory(clean);
    recordAudit(currentUser, "إضافة قسم", clean);
    reloadAllData();
  };

  const handleRenameCategory = (oldName: string) => {
    if (!currentUser || !effectivePermissions.canManageStore) return;
    const clean = editingCategoryNew.trim();
    if (!clean || clean === oldName) {
      setEditingCategoryOld(null);
      return;
    }
    renameCategory(oldName, clean);
    setEditingCategoryOld(null);
    recordAudit(currentUser, "تعديل اسم قسم", `${oldName} -> ${clean}`);
    reloadAllData();
  };

  const handleDeleteCategory = (catName: string) => {
    if (!currentUser || !effectivePermissions.canManageStore) return;
    deleteCategory(catName);
    recordAudit(currentUser, "حذف قسم", catName);
    reloadAllData();
  };

  const resetProductForm = () => {
    setEditingProductId(null);
    setProdName("");
    setProdPrice("");
    setProdWholesale("");
    setProdQty("10");
    setProdCategory(categories[0] || "إكسسوارات");
    setProdImage("");
    setProdBranchId("ALL");
  };

  const handleProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !effectivePermissions.canManageStore) return;
    const priceNum = Number(prodPrice);
    if (!prodName.trim() || Number.isNaN(priceNum) || priceNum < 0) return;

    const existingProduct =
      editingProductId !== null ? products.find((p) => p.id === editingProductId) : undefined;
    const nextMainImage = isSafeMediaUrl(prodImage) ? prodImage.trim() : FALLBACK_IMAGE;
    // الحفاظ على معرض الصور وفيديو المنتج اللذين أضافهما المصمم عند تعديل بيانات أخرى من هنا
    const keepGallery = Boolean(existingProduct && existingProduct.image === nextMainImage);
    const saved = upsertProduct({
      id: editingProductId ?? undefined,
      name: prodName.trim(),
      price: priceNum,
      wholesalePrice: Number(prodWholesale) || Math.round(priceNum * 0.8),
      quantity: Math.max(0, Number(prodQty) || 0),
      category: prodCategory || categories[0] || "إكسسوارات",
      image: nextMainImage,
      images: keepGallery
        ? existingProduct?.images
        : existingProduct?.images?.length
          ? [nextMainImage, ...existingProduct.images.filter((u) => u !== nextMainImage)]
          : [nextMainImage],
      videoUrl: keepGallery ? existingProduct?.videoUrl : existingProduct?.videoUrl,
      branchId: prodBranchId || "ALL",
    });

    recordAudit(
      currentUser,
      editingProductId !== null ? "تعديل منتج" : "إضافة منتج",
      `${saved.name} (${saved.price} ج.م)`
    );
    resetProductForm();
    reloadAllData();
    showToast("تم حفظ المنتج.");
  };

  const handleStartEditProduct = (p: Product) => {
    setEditingProductId(p.id);
    setProdName(p.name);
    setProdPrice(String(p.price));
    setProdWholesale(String(p.wholesalePrice ?? Math.round(p.price * 0.8)));
    setProdQty(String(p.quantity ?? 10));
    setProdCategory(p.category);
    setProdImage(p.image);
    setProdBranchId(p.branchId || "ALL");
    setStoreSubTab("products");
  };

  const handleDeleteProduct = (p: Product) => {
    if (!currentUser || !effectivePermissions.canManageStore) return;
    deleteProduct(p.id);
    recordAudit(currentUser, "حذف منتج", p.name);
    reloadAllData();
  };

  const handleTicketSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !effectivePermissions.canManageTickets) return;
    const cleanId = normalizeTicketId(ticketId);
    if (!cleanId || !ticketDevice.trim()) return;

    const composedNote = [
      ticketColor.trim() ? `اللون: ${ticketColor.trim()}` : "",
      ticketUsedParts.trim() ? `القطع المستخدمة: ${ticketUsedParts.trim()}` : "",
      ticketNote.trim(),
    ]
      .filter(Boolean)
      .join(" | ");

    const saved = saveTicketToStorage({
      id: cleanId,
      branchId: ticketBranchId || "BR-01",
      device: ticketDevice.trim(),
      serialOrImei: ticketSerial.trim() || undefined,
      technicianCode: ticketTechCode.trim().toUpperCase() || undefined,
      warrantyDays: Math.max(0, Number(ticketWarranty) || 0),
      repairCost: Math.max(0, Number(ticketCost) || 0),
      status: ticketStatus,
      note: composedNote || "تم تسجيل التذكرة.",
    });

    // خصم قطع الغيار المستهلكة تلقائيًا من مخزون قطع الغيار (مثال: "شاشة x1، بطارية x2")
    const deductions = deductSparePartsFromText(ticketUsedParts, `#${saved.id}`);
    const deductedNote =
      deductions.length > 0
        ? ` • قطع مخصومة: ${deductions
            .filter((d) => d.deducted > 0)
            .map((d) => `${d.name} (-${d.deducted})`)
            .join("، ")}`
        : "";

    recordAudit(currentUser, "حفظ تذكرة صيانة", `#${saved.id} - ${saved.device}`);
    void enqueueWebhookEvent("ticket.updated", {
      ticketId: saved.id,
      device: saved.device,
      status: saved.status,
      branchId: saved.branchId,
      repairCost: saved.repairCost ?? 0,
    });
    reloadAllData();
    showToast(`تم حفظ التذكرة #${saved.id}${deductedNote}`);
  };

  const handleQuickTicketStatus = (t: Ticket, nextStatus: string) => {
    if (!currentUser || !effectivePermissions.canManageTickets) return;
    saveTicketToStorage({ ...t, status: nextStatus });
    recordAudit(currentUser, "تغيير حالة تذكرة سريع", `#${t.id} -> ${nextStatus}`);
    void enqueueWebhookEvent("ticket.updated", {
      ticketId: t.id,
      device: t.device,
      status: nextStatus,
      branchId: t.branchId || "BR-01",
      repairCost: t.repairCost ?? 0,
    });
    reloadAllData();
  };

  const handleEditTicket = (t: Ticket) => {
    setTicketId(t.id);
    setTicketBranchId(t.branchId || "BR-01");
    setTicketDevice(t.device);
    setTicketSerial(t.serialOrImei || "");
    setTicketTechCode(t.technicianCode || "");
    setTicketWarranty(String(t.warrantyDays ?? 30));
    setTicketCost(String(t.repairCost ?? 0));
    setTicketStatus(t.status);
    setTicketNote(t.note);
  };

  const handleDeleteTicket = (id: string) => {
    if (!currentUser || !effectivePermissions.canManageTickets) return;
    deleteStoredTicket(id);
    recordAudit(currentUser, "حذف تذكرة صيانة", `#${id}`);
    reloadAllData();
  };

  const handleAddCustody = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !effectivePermissions.canManageTickets) return;
    if (!custodyTicketId.trim() || !custodyPartName.trim()) {
      showToast("أدخل رقم التذكرة واسم القطعة.");
      return;
    }
    const techUser =
      staffUsers.find((u) => u.employeeCode.toUpperCase() === custodyTechCode.trim().toUpperCase()) ||
      currentUser;

    const entry: SparePartCustody = {
      id: `cst-${Date.now()}`,
      ticketId: normalizeTicketId(custodyTicketId),
      branchId: activeBranchFilter === "ALL" ? "BR-01" : activeBranchFilter,
      partName: custodyPartName.trim(),
      quantity: Math.max(1, Number(custodyQty) || 1),
      technicianCode: techUser.employeeCode,
      technicianUsername: techUser.username,
      technicianName: techUser.name,
      status: "in_use",
      returnConfirmed: false,
      createdAt: new Date().toLocaleString("ar-EG"),
    };
    saveSpareCustodyList([entry, ...custodyList]);
    setCustodyTicketId("");
    setCustodyPartName("");
    setCustodyQty("1");
    recordAudit(currentUser, "إذن صرف عهدة فني", `${entry.ticketId} - ${entry.partName} -> ${techUser.employeeCode}`);
    reloadAllData();
    showToast("تم تسجيل إذن الصرف في عهدة الفني.");
  };

  const handleUpdateCustodyStatus = (custodyId: string, status: CustodyStatus) => {
    if (!currentUser || !effectivePermissions.canManageTickets) return;
    const next = custodyList.map((c) =>
      c.id === custodyId
        ? {
            ...c,
            status,
            updatedAt: new Date().toLocaleString("ar-EG"),
          }
        : c
    );
    saveSpareCustodyList(next);
    setReturnReasonInput("");
    recordAudit(currentUser, "تحديث حالة قطعة غيار", `${custodyId} -> ${CUSTODY_STATUS_LABELS[status]}`);
    reloadAllData();
  };

  const handleConfirmCustodyReturn = (custodyId: string) => {
    if (!currentUser || (!isGM && !effectivePermissions.canManageWarehouse)) return;
    const next = custodyList.map((c) =>
      c.id === custodyId ? { ...c, returnConfirmed: true, updatedAt: new Date().toLocaleString("ar-EG") } : c
    );
    saveSpareCustodyList(next);
    recordAudit(currentUser, "تأكيد استلام مرتجع صيانة بالمخزن", custodyId);
    reloadAllData();
    showToast("تم تأكيد استلام مرتجع الصيانة.");
  };

  const handleAddSalesReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !isGM || !effectivePermissions.canManageSales) return;
    if (!retItemInput.trim()) return;
    const next: SalesReturnAlert[] = [
      {
        id: `ret-${Date.now()}`,
        invoiceNo: retInvoiceInput.trim() || "بدون فاتورة",
        itemName: retItemInput.trim(),
        quantity: Math.max(1, Number(retQtyInput) || 1),
        reason: retReasonInput.trim() || "مرتجع مبيعات",
        sellerCode: currentUser.employeeCode,
        sellerName: currentUser.name,
        branchId: activeBranchFilter === "ALL" ? "BR-01" : activeBranchFilter,
        received: false,
        createdAt: new Date().toLocaleString("ar-EG"),
      },
      ...salesReturns,
    ];
    if (typeof window !== "undefined") {
      window.localStorage.setItem(SALES_RETURNS_KEY, JSON.stringify(next));
    }
    setRetInvoiceInput("");
    setRetItemInput("");
    setRetQtyInput("1");
    setRetReasonInput("");
    recordAudit(currentUser, "تسجيل مرتجع مبيعات", `${next[0].itemName} (${next[0].invoiceNo})`);
    reloadAllData();
    showToast("تم إرسال إشعار المرتجع لأمين المخزن.");
  };

  const handleConfirmSalesReturn = (id: string) => {
    if (!currentUser || (!isGM && !effectivePermissions.canManageWarehouse)) return;
    const next = salesReturns.map((r) => (r.id === id ? { ...r, received: true } : r));
    if (typeof window !== "undefined") {
      window.localStorage.setItem(SALES_RETURNS_KEY, JSON.stringify(next));
    }
    recordAudit(currentUser, "تأكيد استلام مرتجع مبيعات بالمخزن", id);
    reloadAllData();
    showToast("تم تأكيد استلام مرتجع المبيعات.");
  };

  const submitSheetToApproval = (rawText: string) => {
    if (!currentUser || (!isGM && !effectivePermissions.canManageWarehouse)) return;
    const defaultCat =
      sheetTarget === "spare_parts"
        ? "قطع غيار"
        : sheetTarget === "tools"
          ? "أدوات وعدد"
          : categories[0] || "إكسسوارات";
    const parsed = parseSheetToInventory(
      rawText,
      defaultCat,
      FALLBACK_IMAGE,
      activeBranchFilter === "ALL" ? "BR-01" : activeBranchFilter
    );
    if (parsed.length === 0) {
      showToast("لم يتم العثور على بيانات صالحة في الشيت.");
      return;
    }
    const existing = sheetTarget === "spare_parts" ? spareInventory : accInventory;
    const diffs = computePriceDiffs(existing, parsed);
    const warnings = evaluateSheetProtectionWarnings(existing, parsed);
    const deltaHash = computeSheetDeltaHash(parsed);
    const draft: PendingSheetDraft = {
      id: `drf-${Date.now()}`,
      branchId: activeBranchFilter === "ALL" ? "BR-01" : activeBranchFilter,
      target: sheetTarget === "tools" ? "spare_parts" : sheetTarget,
      mode: sheetMode,
      uploadedByCode: currentUser.employeeCode,
      uploadedByName: currentUser.name,
      createdAt: new Date().toLocaleString("ar-EG"),
      deltaHash,
      warnings,
      diffs,
      items: parsed.map((it) => ({ ...it, category: defaultCat })),
    };
    savePendingSheetDrafts([draft, ...pendingDrafts]);
    if (typeof window !== "undefined" && columnTemplateName.trim()) {
      const maps = safeReadJson<Record<string, string>>(COLUMN_MAPPINGS_KEY, {});
      maps[sheetTarget] = columnTemplateName.trim();
      window.localStorage.setItem(COLUMN_MAPPINGS_KEY, JSON.stringify(maps));
    }
    setSheetCsvText("");
    recordAudit(
      currentUser,
      "رفع شيت جرد كمسودة",
      `${parsed.length} صنف (${sheetTarget}) • hash:${deltaHash}`
    );
    reloadAllData();
    showToast(
      warnings.length > 0
        ? `تم حفظ المسودة مع ${warnings.length} تحذير حماية.`
        : "تم حفظ الشيت كمسودة وإرساله للاعتماد."
    );
  };

  const handleFetchGoogleSheetCsv = async () => {
    const csvUrl = toGoogleSheetsCsvUrl(sheetUrl);
    if (!csvUrl) return;
    setSheetLoading(true);
    try {
      const res = await fetch(csvUrl);
      if (!res.ok) throw new Error("fetch failed");
      const text = await res.text();
      submitSheetToApproval(text);
    } catch {
      showToast("تعذر جلب الشيت تلقائياً. الصق CSV يدوياً.");
    } finally {
      setSheetLoading(false);
    }
  };

  const handleApproveDraft = (draft: PendingSheetDraft) => {
    if (!currentUser || !isGM) return;
    if (draft.target === "spare_parts") {
      const nextSpare = draft.mode === "replace" ? draft.items : [...draft.items, ...spareInventory];
      saveSparePartsInventory(nextSpare);
    } else {
      const nextAcc = draft.mode === "replace" ? draft.items : [...draft.items, ...accInventory];
      saveAccessoriesInventory(nextAcc);
      const newStoreProds = inventoryToStoreProducts(draft.items);
      const mergedProds = draft.mode === "replace" ? newStoreProds : [...newStoreProds, ...getProducts()];
      saveProducts(mergedProds);
      const newCats = Array.from(new Set([...categories, ...draft.items.map((i) => i.category).filter(Boolean)]));
      saveCategories(newCats);
    }
    savePendingSheetDrafts(pendingDrafts.filter((d) => d.id !== draft.id));
    recordAudit(currentUser, "اعتماد شيت جرد", `${draft.items.length} صنف`);
    reloadAllData();
    showToast("تم اعتماد الشيت وتحديث المخزون.");
  };

  const handleRejectDraft = (draftId: string) => {
    if (!currentUser || !isGM) return;
    savePendingSheetDrafts(pendingDrafts.filter((d) => d.id !== draftId));
    recordAudit(currentUser, "رفض شيت جرد", draftId);
    reloadAllData();
  };

  const handleAddTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || (!isGM && !effectivePermissions.canManageWarehouse) || !trItemName.trim()) return;
    const req: StockTransferRequest = {
      id: `tr-${Date.now()}`,
      fromBranchId: trFromBranch,
      toBranchId: trToBranch,
      itemName: trItemName.trim(),
      quantity: Math.max(1, Number(trQty) || 1),
      requestedByCode: currentUser.employeeCode,
      requestedByName: currentUser.name,
      status: "requested",
      createdAt: new Date().toLocaleString("ar-EG"),
    };
    saveStockTransfers([req, ...transfers]);
    setTrItemName("");
    recordAudit(currentUser, "طلب تحويل مخزني", `${req.itemName} (${req.quantity})`);
    reloadAllData();
  };

  const handleTransferStatus = (id: string, status: StockTransferRequest["status"]) => {
    if (!currentUser || (!isGM && !effectivePermissions.canManageWarehouse)) return;
    saveStockTransfers(
      transfers.map((t) => (t.id === id ? { ...t, status, updatedAt: new Date().toLocaleString("ar-EG") } : t))
    );
    recordAudit(currentUser, "تحديث تحويل مخزني", `${id} -> ${status}`);
    reloadAllData();
  };

  const handleAddSale = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !effectivePermissions.canManageSales) return;
    const amountNum = Number(saleAmount);
    if (!saleItemName.trim() || !saleInvoiceNo.trim() || Number.isNaN(amountNum) || amountNum <= 0) {
      showToast("يرجى إدخال اسم الصنف ورقم الفاتورة وقيمة البيع.");
      return;
    }
    const code = currentUser.employeeCode.toUpperCase();
    const rate =
      targetRules.sales.overrides[code]?.rate ??
      staffMetaMap[code]?.commissionRate ??
      targetRules.sales.defaultRate;

    recordSaleEntry(
      currentUser,
      `${saleItemName.trim()} [فاتورة #${saleInvoiceNo.trim()}]`,
      amountNum,
      rate,
      saleCustomerType,
      "confirmed"
    );
    recordAudit(currentUser, "تأكيد بيع بفاتورة", `#${saleInvoiceNo.trim()} - ${saleItemName.trim()}`);
    setSaleItemName("");
    setSaleInvoiceNo("");
    setSaleAmount("");
    reloadAllData();
    showToast("تم تأكيد البيع برقم الفاتورة.");
  };

  const handleSaveTargetRules = () => {
    if (!currentUser || !isGM) return;
    if (typeof window !== "undefined") {
      window.localStorage.setItem(TARGET_RULES_KEY, JSON.stringify(targetRules));
    }
    recordAudit(currentUser, "تحديث إعدادات التارجت والعمولات", "سيلز + صيانة");
    showToast("تم حفظ إعدادات التارجت والعمولات.");
  };

  const persistTargetRules = (next: typeof targetRules) => {
    setTargetRules(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(TARGET_RULES_KEY, JSON.stringify(next));
    }
  };

  const handleApplyUserOverride = (type: CommissionRoleType, code: string, rate: number, minTarget: number) => {
    if (!currentUser || !isGM || !code) return;
    persistTargetRules({
      ...targetRules,
      [type]: {
        ...targetRules[type],
        overrides: {
          ...targetRules[type].overrides,
          [code]: { rate: Math.max(0, Math.min(100, rate || 0)), minTarget: Math.max(0, minTarget || 0) },
        },
      },
    });
    recordAudit(currentUser, "تخصيص تارجت وعمولة لموظف", `${code} (${type})`);
    showToast(`تم تخصيص التارجت والعمولة للكود ${code}.`);
  };

  const handleRemoveUserOverride = (type: CommissionRoleType, code: string) => {
    if (!currentUser || !isGM) return;
    const overrides = { ...targetRules[type].overrides };
    delete overrides[code];
    persistTargetRules({ ...targetRules, [type]: { ...targetRules[type], overrides } });
    recordAudit(currentUser, "إزالة تخصيص تارجت وعمولة", `${code} (${type})`);
    showToast(`تم إزالة التخصيص للكود ${code}.`);
  };

  const resetStaffForm = () => {
    setEditingStaffId(null);
    setEmpCode("");
    setEmpName("");
    setEmpJobTitle("");
    setEmpUsername("");
    setEmpPassword("");
    setEmpRole("sales");
    setEmpSecondaryRoles([]);
    setEmpBranchId("BR-01");
    setEmpCommissionRate("5");
    setEmpActive(true);
    setEmpPerms(getPermissionsForRole("sales"));
  };

  const handleStartEditStaff = (u: StaffUser) => {
    const code = u.employeeCode.toUpperCase();
    const meta = staffMetaMap[code];
    const roleKey = resolveRoleKeyForUser(u, staffMetaMap);
    const secondary = toExtendedRoleKeys(meta?.secondaryRoles || u.secondaryRoles);
    setEditingStaffId(u.id);
    setEmpCode(u.employeeCode);
    setEmpName(u.name);
    setEmpJobTitle(u.jobTitle || EXTENDED_ROLE_LABELS[roleKey]);
    setEmpUsername(u.username);
    setEmpPassword("");
    setEmpRole(roleKey);
    setEmpSecondaryRoles(secondary);
    setEmpBranchId(meta?.branchId || u.branchId || "BR-01");
    setEmpCommissionRate(String(meta?.commissionRate ?? 5));
    setEmpActive(u.active);
    setEmpPerms(buildPermissionsForExtendedRole(roleKey, u.permissions, secondary));
  };

  const handleSaveStaffUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !isGM || !empName.trim() || !empUsername.trim()) return;

    const cleanCode = (empCode.trim() || generateNextEmployeeCode(staffUsers)).toUpperCase();
    const baseRole: AdminRole = normalizeAdminRole(empRole);
    const mergedPerms = mergePermissionsWithSecondaryRoles(baseRole, empSecondaryRoles, empPerms);

    // منع تكرار الكود الوظيفي أو اسم المستخدم (مع تجاهل حالة الأحرف).
    const duplicateCode = staffUsers.find(
      (u) => u.employeeCode.toUpperCase() === cleanCode && u.id !== editingStaffId
    );
    if (duplicateCode) {
      showToast(`الكود الوظيفي ${cleanCode} مستخدم بالفعل للموظف: ${duplicateCode.name}.`);
      return;
    }
    const cleanUsername = empUsername.trim().toLowerCase();
    const duplicateUsername = staffUsers.find(
      (u) => u.username.trim().toLowerCase() === cleanUsername && u.id !== editingStaffId
    );
    if (duplicateUsername) {
      showToast(`اسم المستخدم "${empUsername.trim()}" مستخدم بالفعل. اختر اسماً آخر.`);
      return;
    }

    const previousCode = editingStaffId
      ? staffUsers.find((u) => u.id === editingStaffId)?.employeeCode.toUpperCase()
      : undefined;

    // عند الإضافة: كلمة المرور مطلوبة بحد أدنى 3 أحرف بدل الرجوع الصامت إلى 123.
    if (!editingStaffId && empPassword.trim().length < 3) {
      showToast("كلمة المرور مطلوبة ويجب أن تكون 3 أحرف على الأقل.");
      return;
    }

    let nextUsers: StaffUser[];
    if (editingStaffId) {
      nextUsers = staffUsers.map((u) =>
        u.id === editingStaffId
          ? {
              ...u,
              employeeCode: cleanCode,
              name: empName.trim(),
              jobTitle: empJobTitle.trim() || EXTENDED_ROLE_LABELS[empRole],
              username: empUsername.trim(),
              password: empPassword.trim() || u.password,
              role: baseRole,
              secondaryRoles: empSecondaryRoles,
              branchId: empBranchId,
              active: empActive,
              permissions: mergedPerms,
            }
          : u
      );
      recordAudit(currentUser, "تعديل بيانات موظف", `${cleanCode} - ${empName.trim()}`);
    } else {
      const created: StaffUser = {
        id: `u-${Date.now()}`,
        employeeCode: cleanCode,
        name: empName.trim(),
        jobTitle: empJobTitle.trim() || EXTENDED_ROLE_LABELS[empRole],
        username: empUsername.trim(),
        password: empPassword.trim() || "123",
        role: baseRole,
        secondaryRoles: empSecondaryRoles,
        branchId: empBranchId,
        active: empActive,
        permissions: mergedPerms,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      nextUsers = [created, ...staffUsers];
      recordAudit(currentUser, "إضافة موظف جديد", `${cleanCode} - ${empName.trim()}`);
    }

    saveStaffUsers(nextUsers);
    saveStaffMeta(cleanCode, {
      roleKey: empRole,
      secondaryRoles: empSecondaryRoles,
      branchId: empBranchId,
      commissionRate: Math.max(0, Math.min(100, Number(empCommissionRate) || 0)),
    });
    if (previousCode && previousCode !== cleanCode) {
      // عند تغيير الكود الوظيفي: نحذف ميتا الكود القديم حتى لا تبقى بيانات يتيمة.
      deleteStaffMeta(previousCode);
    }
    resetStaffForm();
    reloadAllData();
    showToast("تم حفظ بيانات الموظف.");
  };

  const handleToggleStaffActive = (u: StaffUser) => {
    if (!currentUser || !isGM) return;
    const nextUsers = staffUsers.map((item) => (item.id === u.id ? { ...item, active: !item.active } : item));
    saveStaffUsers(nextUsers);
    recordAudit(currentUser, u.active ? "إيقاف حساب موظف" : "تفعيل حساب موظف", `${u.employeeCode} - ${u.name}`);
    reloadAllData();
  };

  const handleDeleteStaff = (u: StaffUser) => {
    if (!currentUser || !isGM) return;
    const res = deleteStaffUser(u.id, currentUser);
    if (res.ok) {
      const { nextCustody, nextSessions } = purgeDeletedUserArtifacts(u.employeeCode, {
        custodyList,
        sessions: workSessions,
        purgeSessions: purgeSessionsOnDelete,
      });
      saveSpareCustodyList(nextCustody);
      if (purgeSessionsOnDelete && typeof window !== "undefined") {
        window.localStorage.setItem(WORK_SESSIONS_KEY, JSON.stringify(nextSessions));
        window.dispatchEvent(new Event("sessions-updated"));
      }
      if (auditUserFilter === u.employeeCode.toUpperCase()) setAuditUserFilter("ALL");
      recordAudit(currentUser, "أرشفة وحذف يوزر (مع حفظ الكود التاريخي)", `${u.employeeCode} - ${u.name}`);
    }
    showToast(res.message);
    reloadAllData();
  };

  const handleChangeOwnPass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const res = changeOwnPassword(currentUser, oldPassInput, newPassInput);
    setPassMsg(res.message);
    if (res.ok) {
      setOldPassInput("");
      setNewPassInput("");
      reloadAllData();
    }
  };

  const handleResolveReset = (reqId: string) => {
    if (!currentUser || !isGM) return;
    const nextPass = (resetPasswordsMap[reqId] || "").trim();
    if (nextPass.length < 3) return;
    if (resolvePasswordReset(reqId, nextPass, currentUser)) reloadAllData();
  };

  const handleRejectReset = (reqId: string) => {
    if (!currentUser || !isGM) return;
    rejectPasswordReset(reqId, currentUser, "تم رفض الطلب");
    reloadAllData();
  };

  const handlePurgeAudit = () => {
    if (!currentUser || !isGM) return;
    const res = purgeAuditLogsByRange(purgeRange, currentUser);
    reloadAllData();
    showToast(`تم مسح ${res.deletedCount} سجل (${res.label}).`);
  };

  const handlePurgeSessionsMonthly = () => {
    if (!currentUser || !isGM || !sessionPurgeMonth || typeof window === "undefined") return;
    const kept = workSessions.filter((s) => !(s.loginAt || "").startsWith(sessionPurgeMonth));
    window.localStorage.setItem(WORK_SESSIONS_KEY, JSON.stringify(kept));
    window.dispatchEvent(new Event("sessions-updated"));
    recordAudit(currentUser, "مسح سجل الدخول والخروج الشهري", sessionPurgeMonth);
    reloadAllData();
    showToast(`تم مسح سجل الدخول والخروج لشهر ${sessionPurgeMonth}.`);
  };

  const handleAddManualNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || (!isGM && !effectivePermissions.canViewAuditLog)) return;
    if (!manualNoteInput.trim()) return;
    addAdminChangeNote(currentUser, manualNoteInput.trim(), "manual");
    setManualNoteInput("");
    reloadAllData();
  };

  const filteredStaff = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    if (!q) return staffUsers;
    return staffUsers.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.employeeCode.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q)
    );
  }, [staffUsers, staffSearch]);

  const filteredTickets = useMemo(() => {
    const q = ticketSearch.trim().toUpperCase();
    return Object.values(tickets).filter((t) => {
      if (!matchesBranch(t.branchId)) return false;
      if (!q) return true;
      return t.id.toUpperCase().includes(q) || t.device.toUpperCase().includes(q) || t.status.toUpperCase().includes(q);
    });
  }, [tickets, ticketSearch, activeBranchFilter]);

  const monthSales = useMemo(
    () =>
      salesLedger.filter(
        (s) => (!selectedMonthKey || s.monthKey === selectedMonthKey) && matchesBranch(s.branchId)
      ),
    [salesLedger, selectedMonthKey, activeBranchFilter]
  );

  const salesCommissionSummary = useMemo(
    () => buildCommissionSummaryBySeller(monthSales, targetRules.sales),
    [monthSales, targetRules.sales]
  );

  const totalMonthSalesAmount = useMemo(
    () => monthSales.reduce((sum, s) => sum + s.amount, 0),
    [monthSales]
  );
  const totalMonthCommissions = useMemo(
    () => salesCommissionSummary.reduce((sum, r) => sum + r.confirmedComm, 0),
    [salesCommissionSummary]
  );

  const salesReadOnlyStock = useMemo(() => {
    const combined = [...accInventory, ...spareInventory];
    const q = salesStockSearch.trim().toLowerCase();
    if (!q) return combined;
    return combined.filter(
      (it) => it.name.toLowerCase().includes(q) || it.category.toLowerCase().includes(q)
    );
  }, [accInventory, spareInventory, salesStockSearch]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditFilter.trim().toLowerCase();
    return auditLogs.filter((l) => {
      if (!matchesBranch(l.branchId)) return false;
      if (auditUserFilter !== "ALL" && l.employeeCode.toUpperCase() !== auditUserFilter) return false;
      if (!q) return true;
      return (
        l.employeeCode.toLowerCase().includes(q) ||
        l.staffName.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.target.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, auditUserFilter, auditFilter, activeBranchFilter]);

  const cleanedSessions = useMemo(
    () => workSessions.filter((s) => activeStaffCodes.has(s.employeeCode.toUpperCase())),
    [workSessions, activeStaffCodes]
  );

  const customFontsCss = useMemo(
    () => buildCustomFontsCss(draftDesignExt.customFonts),
    [draftDesignExt.customFonts]
  );

  const hasUnappliedDesignChanges = useMemo(
    () => JSON.stringify(draftDesignExt) !== JSON.stringify(designExt),
    [draftDesignExt, designExt]
  );

  const handleExportHrCsv = () => {
    if (!currentUser || !isGM) return;
    const rows = staffUsers.map((u) => {
      const code = u.employeeCode.toUpperCase();
      const userSessions = cleanedSessions.filter((s) => s.employeeCode.toUpperCase() === code);
      const firstLogin = userSessions[userSessions.length - 1]?.loginAt
        ? new Date(userSessions[userSessions.length - 1].loginAt).toLocaleString("ar-EG")
        : "-";
      const lastLogout = userSessions[0]?.logoutAt
        ? new Date(userSessions[0].logoutAt).toLocaleString("ar-EG")
        : "نشط/انقطاع";
      const totalMins = userSessions.reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);
      const commRow = salesCommissionSummary.find((c) => c.code === code);
      return {
        code,
        name: u.name,
        firstLogin,
        lastLogout,
        activeHours: (totalMins / 60).toFixed(1),
        targetStatus: commRow ? (commRow.reachedTarget ? "محقق" : "أقل من التارجت") : "-",
        confirmedCommission: commRow?.confirmedComm ?? 0,
      };
    });
    exportHrAndCommissionsCsv(rows, selectedMonthKey);
    recordAudit(currentUser, "تصدير شيت HR والعمولات CSV", selectedMonthKey);
  };

  if (!authChecked) {
    return <div dir="rtl" className="flex min-h-screen items-center justify-center bg-[#0b0c10] text-zinc-300">جاري التحميل...</div>;
  }

  if (!currentUser) {
    return (
      <div dir="rtl" className="flex min-h-screen items-center justify-center bg-[#0b0c10] px-4 text-zinc-100">
        <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[var(--owner-surface,#12141a)] p-7 shadow-2xl">
          <div className="mb-6 text-center">
            <p className="text-xs font-bold tracking-[0.22em] text-zinc-400 uppercase">ADMIN PORTAL</p>
            <h1 className="mt-2 text-3xl font-black text-white">تسجيل دخول الإدارة</h1>
          </div>
          {!resetMode ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <input type="text" value={loginUsername} onChange={(e) => setLoginUsername(e.target.value)} placeholder="اسم المستخدم" className="w-full rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-3 text-sm text-white outline-none" />
              <PasswordInput value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} placeholder="الرقم السري" wrapperClassName="relative" className="w-full rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-3 text-sm text-white outline-none" />
              {loginError && <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-bold text-rose-300">{loginError}</p>}
              <button type="submit" className="w-full rounded-full bg-white py-3 text-sm font-black text-zinc-950">دخول</button>
              <button type="button" onClick={() => { setResetMode(true); setResetMsg(""); }} className="w-full text-center text-xs text-zinc-400 hover:text-white">نسيت الرقم السري؟ إرسال طلب استرجاع</button>
            </form>
          ) : (
            <form onSubmit={handleRequestResetSubmit} className="space-y-4">
              <input type="text" value={resetCode} onChange={(e) => setResetCode(e.target.value)} placeholder="الكود الوظيفي" className="w-full rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-3 text-sm text-white outline-none" />
              <input type="text" value={resetUsername} onChange={(e) => setResetUsername(e.target.value)} placeholder="اسم المستخدم" className="w-full rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-3 text-sm text-white outline-none" />
              {resetMsg && <p className="rounded-xl border border-sky-500/35 bg-sky-500/10 px-3.5 py-2.5 text-xs text-sky-200">{resetMsg}</p>}
              <button type="submit" className="w-full rounded-full bg-white py-3 text-sm font-black text-zinc-950">إرسال الطلب</button>
              <button type="button" onClick={() => setResetMode(false)} className="w-full text-center text-xs text-zinc-400 hover:text-white">العودة</button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // المصمم (حساب «المصمم / منسق الموقع والمحتوى») يعمل الآن داخل لوحة الإدارة نفسها:
  // يرى استوديو التصميم + الإجازات فقط، دون بيانات الموظفين أو المبيعات أو المخزون.
  const navItems: { id: AdminSection; label: string; badge?: number }[] = designOnly
    ? [
        { id: "design", label: "استوديو التصميم" },
        ...(saasVisibleCount > 0 ? [{ id: "saas" as const, label: "وحدات SaaS" }] : []),
        {
          id: "leaves",
          label: "الإجازات",
        },
      ]
    : [
        { id: "dashboard", label: "الرئيسية" },
        ...(saasVisibleCount > 0 ? [{ id: "saas" as const, label: "وحدات SaaS" }] : []),
        ...(isGM ? [{ id: "operations" as const, label: "التشغيل اليومي" }] : []),
        ...(canDesign ? [{ id: "design" as const, label: "استوديو التصميم" }] : []),
        ...(effectivePermissions.canManageStore ? [{ id: "store" as const, label: "المتجر والأقسام" }] : []),
        ...(effectivePermissions.canManageTickets ? [{ id: "tickets" as const, label: "تذاكر الصيانة" }] : []),
        ...(effectivePermissions.canManageWarehouse || isGM
          ? [{ id: "warehouse" as const, label: "المخازن والمرتجعات", badge: pendingReturnsCount || pendingDrafts.length || undefined }]
          : []),
        ...(effectivePermissions.canManageSales ? [{ id: "sales" as const, label: "المبيعات والعمولات" }] : []),
        ...(effectivePermissions.canManageSettings || effectivePermissions.canManageBranch
          ? [{ id: "settings" as const, label: "التصميم والفروع" }]
          : []),
        ...(effectivePermissions.canManageUsers
          ? [{ id: "users" as const, label: "الموظفون والجلسات", badge: resetRequests.filter((r) => r.status === "pending").length || undefined }]
          : []),
        {
          id: "leaves",
          label: "الإجازات",
          badge: canApproveLeaves && currentUser ? leaves.filter((l) => l.status === "pending" && canReviewLeaveRequest(currentUser, l)).length || undefined : undefined,
        },
        ...(effectivePermissions.canViewAuditLog ? [{ id: "audit" as const, label: "سجل التحركات" }] : []),
      ];

  const sampleTicket = Object.values(tickets)[0] || {
    id: "REP-1024",
    device: "iPhone 15 Pro",
    status: "قيد الإصلاح",
    note: "جاري اختبار المكونات بعد الصيانة",
  };

  return (
    <div dir="rtl" className="min-h-screen bg-[#0b0c10] text-zinc-100" style={ownerAdminThemeToStyle(ownerAdminTheme)}>
      {customFontsCss && <style>{customFontsCss}</style>}
      {toastMessage && (
        <div className="fixed bottom-5 left-5 z-50 rounded-2xl border border-white/20 bg-[var(--owner-surface,#12141a)] px-5 py-3 text-sm font-bold text-white shadow-2xl">
          {toastMessage}
        </div>
      )}

      <header className="sticky top-0 z-30 border-b border-white/10 bg-[var(--owner-header-bg,rgba(11,12,16,0.95))] backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setMobileMenuOpen((v) => !v)} className="rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-bold text-white lg:hidden">القائمة</button>
            <span className="text-lg font-black text-white">لوحة الإدارة</span>
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${isOnline ? "bg-[var(--owner-accent-soft,rgba(16,185,129,0.15))] text-[var(--owner-accent,#34d399)]" : "bg-amber-500/15 text-amber-300"}`}>
              {isOnline ? "أونلاين" : `أوفلاين (${queuedCount})`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {pendingReturnsCount > 0 && (isGM || effectivePermissions.canManageWarehouse) && (
              <button type="button" onClick={() => setActiveSection("warehouse")} className="rounded-full border border-amber-400/50 bg-amber-500/15 px-3.5 py-1.5 text-xs font-black text-amber-200">
                مرتجعات المخزن ({pendingReturnsCount})
              </button>
            )}
            {isGM && (
              <>
                <button type="button" onClick={handleExportHrCsv} className="rounded-full border border-[var(--owner-accent-border,rgba(52,211,153,0.4))] bg-[var(--owner-accent-soft,rgba(16,185,129,0.15))] px-3.5 py-1.5 text-xs font-black text-[var(--owner-accent,#34d399)]">
                  تصدير HR / العمولات CSV
                </button>
                <select value={activeBranchFilter} onChange={(e) => setActiveBranchFilter(e.target.value)} className="rounded-xl border border-white/15 bg-[var(--owner-surface,#12141a)] px-3 py-2 text-xs font-bold text-white outline-none">
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </>
            )}
            <a href="/" target="_blank" rel="noopener noreferrer" className="rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-bold text-zinc-200">فتح الموقع</a>
            <button type="button" onClick={handleLogout} className="rounded-full border border-rose-500/35 bg-rose-500/10 px-4 py-2 text-xs font-bold text-rose-300">خروج</button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[260px_1fr]">
        <aside className={`space-y-4 lg:block ${mobileMenuOpen ? "block" : "hidden"}`}>
          <div className="rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-sm font-black text-zinc-950">{getInitials(currentUser.name)}</div>
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-white">{currentUser.name}</p>
                <p className="truncate text-xs text-zinc-400">
                  {currentUser.employeeCode} • {isDesignArchitect ? "مصمم المشروع" : getStaffDisplayRole(currentUser, staffMetaMap)}
                </p>
              </div>
            </div>
          </div>

          <nav className="space-y-1.5 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-2.5">
            {navItems.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => { setActiveSection(item.id); setMobileMenuOpen(false); }}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-bold transition ${active ? "bg-white text-zinc-950" : "text-zinc-300 hover:bg-white/[0.06]"}`}
                >
                  <span>{item.label}</span>
                  {item.badge ? <span className={`rounded-full px-2 py-0.5 text-[11px] font-black ${active ? "bg-zinc-950/15 text-zinc-950" : "bg-amber-500/20 text-amber-300"}`}>{item.badge}</span> : null}
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="min-w-0 space-y-6">
          {/* تحديثات النظام (Release Notes): تظهر فقط لأدوار Admin / General Manager */}
          <ReleaseNotesDrawer canView={isGM} />

          {activeSection === "design" && canDesign && (
            <section className="space-y-4">
              <DesignerStudio embedded />
            </section>
          )}

          {activeSection === "saas" && saasVisibleCount > 0 && (
            <SaasWorkspace
              roleKey={effectiveRoleKey}
              isGM={isGM}
              flags={saasFlags}
              dbGated={Boolean(saasDbTenantId)}
            />
          )}

          {activeSection === "operations" && isGM && (
            <section className="space-y-4">
              <div className="rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5">
                <p className="text-[11px] font-bold tracking-[0.18em] text-[var(--owner-accent,#34d399)] uppercase">
                  DAILY OPERATIONS
                </p>
                <h2 className="mt-1 text-xl font-black text-white">التشغيل اليومي</h2>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  نبض اليوم، الخزنة والمصروفات النثرية، رادار الصيانة والضمان، ذكاء المخزون، CRM، وأدوات اليوم.
                  هذه الوحدة كانت مكررة داخل /owner وانتقلت هنا؛ لوحة /owner مخصصة الآن لإدارة المنصة والحوكمة فقط.
                  الترتيب والإخفاء يُضبطان من «مصمم لوحة المالك» داخل /owner.
                </p>
              </div>
              <OwnerOperationsPanels />
            </section>
          )}

          {activeSection === "dashboard" && (
            <section className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5"><p className="text-xs text-zinc-400">المنتجات</p><p className="mt-2 text-3xl font-black text-white">{products.filter((p) => matchesBranch(p.branchId)).length}</p></div>
                <div className="rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5"><p className="text-xs text-zinc-400">تذاكر الصيانة</p><p className="mt-2 text-3xl font-black text-white">{filteredTickets.length}</p></div>
                <div className="rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5"><p className="text-xs text-zinc-400">مرتجعات بانتظار المخزن</p><p className="mt-2 text-3xl font-black text-amber-300">{pendingReturnsCount}</p></div>
                <div className="rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5"><p className="text-xs text-zinc-400">الوقت النشط (جلسة)</p><p className="mt-2 text-3xl font-black text-[var(--owner-accent,#34d399)]">{sessionMinutesTick} د</p></div>
              </div>

              {isGM && (
                <CommissionControl
                  rules={targetRules}
                  staff={staffUsers}
                  summary={salesCommissionSummary}
                  monthKey={selectedMonthKey}
                  onMonthChange={setSelectedMonthKey}
                  onDefaultsChange={(type, patch) => setTargetRules((prev) => ({ ...prev, [type]: { ...prev[type], ...patch } }))}
                  onSave={handleSaveTargetRules}
                  onApplyOverride={handleApplyUserOverride}
                  onRemoveOverride={handleRemoveUserOverride}
                />
              )}

              {isGM && <TargetBoard monthKey={selectedMonthKey} />}

              {currentUser?.role === "sales" && (
                <SalesMotivationCard role="sales" code={currentUser.employeeCode} monthKey={selectedMonthKey} />
              )}

              <div className="rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-6">
                <h2 className="text-lg font-extrabold text-white">تغيير الرقم السري الشخصي</h2>
                <form onSubmit={handleChangeOwnPass} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <PasswordInput value={oldPassInput} onChange={(e) => setOldPassInput(e.target.value)} placeholder="الحالي" wrapperClassName="relative" className="w-full rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                  <PasswordInput value={newPassInput} onChange={(e) => setNewPassInput(e.target.value)} placeholder="الجديد" wrapperClassName="relative" className="w-full rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                  <button type="submit" className="rounded-xl bg-white px-5 py-2.5 text-sm font-extrabold text-zinc-950">تحديث</button>
                </form>
                {passMsg && <p className="mt-3 text-xs font-bold text-[var(--owner-accent,#34d399)]">{passMsg}</p>}
              </div>
            </section>
          )}

          {activeSection === "store" && effectivePermissions.canManageStore && (
            <section className="space-y-6">
              <div className="flex gap-2">
                <button type="button" onClick={() => setStoreSubTab("products")} className={`rounded-full px-5 py-2 text-xs font-extrabold ${storeSubTab === "products" ? "bg-white text-zinc-950" : "border border-white/15 bg-[var(--owner-surface,#12141a)] text-zinc-300"}`}>المنتجات</button>
                <button type="button" onClick={() => setStoreSubTab("categories")} className={`rounded-full px-5 py-2 text-xs font-extrabold ${storeSubTab === "categories" ? "bg-white text-zinc-950" : "border border-white/15 bg-[var(--owner-surface,#12141a)] text-zinc-300"}`}>الأقسام</button>
              </div>
              {storeSubTab === "products" ? (
                <div className="space-y-6">
                  <form onSubmit={handleProductSubmit} className="grid grid-cols-1 gap-3 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5 sm:grid-cols-2 lg:grid-cols-3">
                    <input type="text" value={prodName} onChange={(e) => setProdName(e.target.value)} placeholder="اسم المنتج" className="rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                    <input type="number" value={prodPrice} onChange={(e) => setProdPrice(e.target.value)} placeholder="سعر القطاعي" className="rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                    <input type="number" value={prodWholesale} onChange={(e) => setProdWholesale(e.target.value)} placeholder="سعر الجملة" className="rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                    <select value={prodCategory} onChange={(e) => setProdCategory(e.target.value)} className="rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white">{categories.map((c) => <option key={c} value={c}>{c}</option>)}</select>
                    <input type="text" value={prodImage} onChange={(e) => setProdImage(e.target.value)} placeholder="رابط الصورة" className="rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                    <select value={prodBranchId} onChange={(e) => setProdBranchId(e.target.value)} className="rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white">{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
                    <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
                      <button type="submit" className="rounded-full bg-white px-6 py-2.5 text-xs font-black text-zinc-950">{editingProductId !== null ? "تحديث المنتج" : "إضافة منتج"}</button>
                      {editingProductId !== null && <button type="button" onClick={resetProductForm} className="rounded-full border border-white/15 px-5 py-2.5 text-xs text-zinc-300">إلغاء</button>}
                    </div>
                  </form>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {products.filter((p) => matchesBranch(p.branchId)).map((p) => (
                      <div key={p.id} className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-4">
                        <div>
                          <img src={isSafeMediaUrl(p.image) ? p.image : FALLBACK_IMAGE} alt={p.name} onError={(e) => { e.currentTarget.src = FALLBACK_IMAGE; }} className="h-36 w-full rounded-xl object-cover" />
                          <p className="mt-3 text-xs text-zinc-400">{p.category}</p>
                          <h3 className="text-base font-extrabold text-white">{p.name}</h3>
                          <p className="mt-1 text-sm font-bold text-zinc-200">{p.price} ج.م</p>
                        </div>
                        <div className="mt-4 flex gap-2">
                          <button type="button" onClick={() => handleStartEditProduct(p)} className="flex-1 rounded-full border border-white/15 py-1.5 text-xs font-bold text-white">تعديل</button>
                          <button type="button" onClick={() => handleDeleteProduct(p)} className="rounded-full border border-rose-500/35 px-4 py-1.5 text-xs font-bold text-rose-300">حذف</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-4 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5">
                  <form onSubmit={handleAddCategory} className="flex gap-2">
                    <input type="text" value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} placeholder="اسم القسم" className="flex-1 rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                    <button type="submit" className="rounded-xl bg-white px-5 py-2.5 text-xs font-black text-zinc-950">إضافة</button>
                  </form>
                  {categories.map((cat) => (
                    <div key={cat} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0b0c10] px-4 py-3">
                      {editingCategoryOld === cat ? (
                        <div className="flex flex-1 gap-2">
                          <input type="text" value={editingCategoryNew} onChange={(e) => setEditingCategoryNew(e.target.value)} className="flex-1 rounded-lg border border-white/20 bg-[var(--owner-surface,#12141a)] px-3 py-1.5 text-sm text-white" />
                          <button type="button" onClick={() => handleRenameCategory(cat)} className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-zinc-950">حفظ</button>
                        </div>
                      ) : <span className="text-sm font-bold text-white">{cat}</span>}
                      <div className="flex gap-2">
                        <button type="button" onClick={() => { setEditingCategoryOld(cat); setEditingCategoryNew(cat); }} className="rounded-lg border border-white/15 px-3 py-1 text-xs text-zinc-300">تعديل</button>
                        <button type="button" onClick={() => handleDeleteCategory(cat)} className="rounded-lg border border-rose-500/35 px-3 py-1 text-xs text-rose-300">حذف</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeSection === "tickets" && effectivePermissions.canManageTickets && (
            <section className="space-y-6">
              <form onSubmit={handleTicketSubmit} className="grid grid-cols-1 gap-3 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5 sm:grid-cols-2 lg:grid-cols-3">
                <input type="text" value={ticketId} onChange={(e) => setTicketId(e.target.value)} placeholder="كود التذكرة" className="rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                <input type="text" value={ticketDevice} onChange={(e) => setTicketDevice(e.target.value)} placeholder="نوع الجهاز" className="rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                <input type="text" value={ticketTechCode} onChange={(e) => setTicketTechCode(e.target.value)} placeholder="كود الفني المميز (مثال: EMP-003)" className="rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                <input type="text" value={ticketColor} onChange={(e) => setTicketColor(e.target.value)} placeholder="لون الجهاز" className="rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                <input type="text" value={ticketUsedParts} onChange={(e) => setTicketUsedParts(e.target.value)} placeholder="القطع المستخدمة" className="rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                <input type="number" value={ticketCost} onChange={(e) => setTicketCost(e.target.value)} placeholder="التكلفة (ج.م)" className="rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                <select value={ticketStatus} onChange={(e) => setTicketStatus(e.target.value)} className="rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white">{STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}</select>
                <input type="text" value={ticketNote} onChange={(e) => setTicketNote(e.target.value)} placeholder="ملاحظات الصيانة" className="rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white sm:col-span-2" />
                <button type="submit" className="w-fit rounded-full bg-white px-6 py-2.5 text-xs font-black text-zinc-950">حفظ التذكرة</button>
              </form>

              <div className="space-y-3 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5">
                <input type="text" value={ticketSearch} onChange={(e) => setTicketSearch(e.target.value)} placeholder="بحث برقم التذكرة أو الجهاز..." className="w-full rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                {filteredTickets.map((t) => (
                  <div key={t.id} className="space-y-2.5 rounded-xl border border-white/10 bg-[#0b0c10] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-mono text-xs text-zinc-400">#{t.id} {t.technicianCode ? `• فني: ${t.technicianCode}` : ""}</p>
                        <p className="text-sm font-extrabold text-white">{t.device}</p>
                        <p className="text-xs text-zinc-400">{t.note}</p>
                      </div>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => handleEditTicket(t)} className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white">تعديل</button>
                        <button type="button" onClick={() => handleDeleteTicket(t.id)} className="rounded-lg border border-rose-500/35 px-3 py-1.5 text-xs text-rose-300">حذف</button>
                      </div>
                    </div>
                    <QuickTicketStatusBar currentStatus={t.status} options={STATUS_OPTIONS} onSelect={(st) => handleQuickTicketStatus(t, st)} />
                  </div>
                ))}
              </div>

              <div className="space-y-4 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5">
                <h3 className="text-base font-extrabold text-white">أذون صرف عهدة الفنيين وشريط المرتجعات</h3>
                <form onSubmit={handleAddCustody} className="grid grid-cols-1 gap-2.5 sm:grid-cols-5">
                  <input type="text" value={custodyTicketId} onChange={(e) => setCustodyTicketId(e.target.value)} placeholder="رقم التذكرة" className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white" />
                  <input type="text" value={custodyPartName} onChange={(e) => setCustodyPartName(e.target.value)} placeholder="اسم القطعة" className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white" />
                  <input type="number" value={custodyQty} onChange={(e) => setCustodyQty(e.target.value)} placeholder="الكمية" className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white" />
                  <input type="text" value={custodyTechCode} onChange={(e) => setCustodyTechCode(e.target.value)} placeholder="كود الفني (مثال: S1)" className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white" />
                  <button type="submit" className="rounded-xl bg-white px-4 py-2 text-xs font-black text-zinc-950">صرف عهدة</button>
                </form>
                <input type="text" value={returnReasonInput} onChange={(e) => setReturnReasonInput(e.target.value)} placeholder="سبب المرتجع (اختياري عند تغيير الحالة)" className="w-full rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white" />
                {custodyList.filter((c) => matchesBranch(c.branchId)).map((c) => (
                  <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0b0c10] p-3 text-xs">
                    <div>
                      <p className="font-bold text-white">#{c.ticketId} — {c.partName} × {c.quantity}</p>
                      <p className="text-zinc-400">{c.technicianName} ({c.technicianCode}) • {CUSTODY_STATUS_LABELS[c.status]}</p>
                    </div>
                    <select value={c.status} onChange={(e) => handleUpdateCustodyStatus(c.id, e.target.value as CustodyStatus)} className="rounded-lg border border-white/15 bg-[var(--owner-surface,#12141a)] px-2.5 py-1.5 text-white">
                      {(Object.keys(CUSTODY_STATUS_LABELS) as CustodyStatus[]).map((st) => <option key={st} value={st}>{CUSTODY_STATUS_LABELS[st]}</option>)}
                    </select>
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeSection === "warehouse" && (effectivePermissions.canManageWarehouse || isGM) && (
            <section className="space-y-6">
              <div className="space-y-3 rounded-2xl border border-amber-500/35 bg-[var(--owner-surface,#12141a)] p-5">
                <h2 className="text-base font-extrabold text-amber-300">إشعارات مرتجعات المخزن (السيلز + الصيانة)</h2>
                {pendingCustodyReturns.map((c) => (
                  <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b0c10] p-3 text-xs">
                    <span className="text-white">مرتجع صيانة #{c.ticketId}: {c.partName} × {c.quantity} ({CUSTODY_STATUS_LABELS[c.status]})</span>
                    <button type="button" onClick={() => handleConfirmCustodyReturn(c.id)} className="rounded-lg bg-[var(--owner-accent,#34d399)] px-3 py-1.5 font-black text-zinc-950">تأكيد الاستلام</button>
                  </div>
                ))}
                {pendingSalesReturns.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b0c10] p-3 text-xs">
                    <span className="text-white">مرتجع سيلز (فاتورة #{r.invoiceNo}): {r.itemName} × {r.quantity} — {r.reason}</span>
                    <button type="button" onClick={() => handleConfirmSalesReturn(r.id)} className="rounded-lg bg-[var(--owner-accent,#34d399)] px-3 py-1.5 font-black text-zinc-950">تأكيد الاستلام</button>
                  </div>
                ))}
                {pendingReturnsCount === 0 && <p className="text-xs text-zinc-400">لا توجد مرتجعات معلقة.</p>}
              </div>

              <div className="space-y-4 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5">
                <h2 className="text-lg font-extrabold text-white">رفع شيتات كمسودات</h2>
                <div className="flex flex-wrap gap-2">
                  <select value={sheetTarget} onChange={(e) => setSheetTarget(e.target.value as "spare_parts" | "accessories" | "tools")} className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white">
                    <option value="accessories">إكسسوارات</option>
                    <option value="spare_parts">قطع غيار</option>
                    <option value="tools">أدوات وعدد (مخزن فقط)</option>
                  </select>
                  <select value={sheetMode} onChange={(e) => setSheetMode(e.target.value as "merge" | "replace")} className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white">
                    <option value="merge">دمج</option>
                    <option value="replace">استبدال</option>
                  </select>
                  <input type="text" value={columnTemplateName} onChange={(e) => setColumnTemplateName(e.target.value)} placeholder="قالب مطابقة الأعمدة" className="min-w-[200px] flex-1 rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white" />
                </div>
                <div className="flex gap-2">
                  <input type="text" value={sheetUrl} onChange={(e) => setSheetUrl(e.target.value)} placeholder="رابط Google Sheets CSV" className="flex-1 rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                  <button type="button" disabled={sheetLoading} onClick={handleFetchGoogleSheetCsv} className="rounded-xl bg-white px-4 py-2.5 text-xs font-black text-zinc-950">{sheetLoading ? "..." : "جلب"}</button>
                </div>
                <textarea rows={4} value={sheetCsvText} onChange={(e) => setSheetCsvText(e.target.value)} placeholder="الاسم,السعر,سعر الجملة,الكمية,القسم" className="w-full rounded-xl border border-white/15 bg-[#0b0c10] p-3 text-xs text-white" />
                <button type="button" onClick={() => submitSheetToApproval(sheetCsvText)} className="rounded-full bg-white px-6 py-2.5 text-xs font-black text-zinc-950">حفظ كمسودة</button>
              </div>

              {pendingDrafts.length > 0 && (
                <div className="space-y-3 rounded-2xl border border-amber-500/30 bg-[var(--owner-surface,#12141a)] p-5">
                  <h3 className="text-base font-extrabold text-amber-300">مسودات بانتظار الاعتماد ({pendingDrafts.length})</h3>
                  {pendingDrafts.map((d) => (
                    <div key={d.id} className="space-y-2 rounded-xl border border-white/10 bg-[#0b0c10] p-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-white">{d.items.length} صنف • {d.uploadedByName} ({d.createdAt}) {d.deltaHash ? `• #${d.deltaHash}` : ""}</span>
                        {isGM && (
                          <div className="flex gap-2">
                            <button type="button" onClick={() => handleApproveDraft(d)} className="rounded-lg bg-[var(--owner-accent,#34d399)] px-3 py-1.5 font-black text-zinc-950">اعتماد</button>
                            <button type="button" onClick={() => handleRejectDraft(d.id)} className="rounded-lg border border-rose-500/40 px-3 py-1.5 font-bold text-rose-300">رفض</button>
                          </div>
                        )}
                      </div>
                      {d.warnings && d.warnings.length > 0 && (
                        <p className="text-amber-300">تحذيرات حماية: {d.warnings.map((w) => `${w.itemName} (${w.detail})`).join(" | ")}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-4 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5">
                <h3 className="text-base font-extrabold text-white">التحويلات المخزنية</h3>
                <form onSubmit={handleAddTransfer} className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                  <select value={trFromBranch} onChange={(e) => setTrFromBranch(e.target.value)} className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white">{branches.filter((b) => b.id !== "ALL").map((b) => <option key={b.id} value={b.id}>من: {b.name}</option>)}</select>
                  <select value={trToBranch} onChange={(e) => setTrToBranch(e.target.value)} className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white">{branches.filter((b) => b.id !== "ALL").map((b) => <option key={b.id} value={b.id}>إلى: {b.name}</option>)}</select>
                  <input type="text" value={trItemName} onChange={(e) => setTrItemName(e.target.value)} placeholder="اسم الصنف" className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white" />
                  <div className="flex gap-2">
                    <input type="number" value={trQty} onChange={(e) => setTrQty(e.target.value)} className="w-20 rounded-xl border border-white/15 bg-[#0b0c10] px-2 py-2 text-xs text-white" />
                    <button type="submit" className="flex-1 rounded-xl bg-white px-3 py-2 text-xs font-black text-zinc-950">طلب</button>
                  </div>
                </form>
                {transfers.map((tr) => (
                  <div key={tr.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b0c10] p-3 text-xs">
                    <span>{tr.itemName} × {tr.quantity} ({branchNameMap[tr.fromBranchId] || tr.fromBranchId} ← {branchNameMap[tr.toBranchId] || tr.toBranchId})</span>
                    <div className="flex gap-2">
                      {tr.status === "requested" && <button type="button" onClick={() => handleTransferStatus(tr.id, "dispatched")} className="rounded-lg bg-sky-500/20 px-2.5 py-1 text-sky-300">شحن</button>}
                      {tr.status === "dispatched" && <button type="button" onClick={() => handleTransferStatus(tr.id, "received")} className="rounded-lg bg-[var(--owner-accent-hover,rgba(16,185,129,0.2))] px-2.5 py-1 text-[var(--owner-accent,#34d399)]">استلام</button>}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeSection === "sales" && effectivePermissions.canManageSales && (
            <section className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5"><p className="text-xs text-zinc-400">مبيعات الشهر</p><p className="mt-2 text-2xl font-black text-white">{totalMonthSalesAmount} ج.م</p></div>
                <div className="rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5"><p className="text-xs text-zinc-400">العمولات المؤكدة (بعد التارجت)</p><p className="mt-2 text-2xl font-black text-[var(--owner-accent,#34d399)]">{totalMonthCommissions} ج.م</p></div>
                <div className="rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5"><label className="text-xs text-zinc-400">الشهر</label><input type="month" value={selectedMonthKey} onChange={(e) => setSelectedMonthKey(e.target.value)} className="mt-2 w-full rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-sm text-white" /></div>
              </div>

              <div className="space-y-3 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5">
                <h3 className="text-sm font-extrabold text-white">بحث في المتاح (للقراءة فقط)</h3>
                <input type="text" value={salesStockSearch} onChange={(e) => setSalesStockSearch(e.target.value)} placeholder="ابحث عن قطعة غيار أو كابل أو إكسسوار..." className="w-full rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2 text-xs text-white" />
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {salesReadOnlyStock.slice(0, 9).map((it) => (
                    <div key={it.id} className="rounded-xl border border-white/10 bg-[#0b0c10] p-3 text-xs">
                      <p className="font-bold text-white">{it.name}</p>
                      <p className="text-zinc-400">{it.category} • متاح: {it.quantity} • {it.retailPrice} ج.م</p>
                    </div>
                  ))}
                </div>
              </div>

              <form onSubmit={handleAddSale} className="grid grid-cols-1 gap-3 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5 sm:grid-cols-5">
                <input type="text" value={saleItemName} onChange={(e) => setSaleItemName(e.target.value)} placeholder="اسم الصنف" className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2.5 text-sm text-white" />
                <input type="text" value={saleInvoiceNo} onChange={(e) => setSaleInvoiceNo(e.target.value)} placeholder="رقم الفاتورة" className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2.5 text-sm text-white" />
                <input type="number" value={saleAmount} onChange={(e) => setSaleAmount(e.target.value)} placeholder="القيمة (ج.م)" className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2.5 text-sm text-white" />
                <select value={saleCustomerType} onChange={(e) => setSaleCustomerType(e.target.value as "retail" | "wholesale")} className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2.5 text-sm text-white"><option value="retail">قطاعي</option><option value="wholesale">جملة</option></select>
                <button type="submit" className="rounded-xl bg-white px-4 py-2.5 text-xs font-black text-zinc-950">تأكيد بيع</button>
              </form>

              <form onSubmit={handleAddSalesReturn} className="grid grid-cols-1 gap-2.5 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5 sm:grid-cols-5">
                <input type="text" value={retInvoiceInput} onChange={(e) => setRetInvoiceInput(e.target.value)} placeholder="رقم فاتورة المرتجع" className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white" />
                <input type="text" value={retItemInput} onChange={(e) => setRetItemInput(e.target.value)} placeholder="الصنف المرتجع" className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white" />
                <input type="number" value={retQtyInput} onChange={(e) => setRetQtyInput(e.target.value)} placeholder="الكمية" className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white" />
                <input type="text" value={retReasonInput} onChange={(e) => setRetReasonInput(e.target.value)} placeholder="سبب المرتجع" className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white" />
                <button type="submit" className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-black text-amber-200">إرسال مرتجع للمخزن</button>
              </form>

              <div className="space-y-2 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5">
                {monthSales.map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b0c10] p-3.5 text-xs">
                    <div>
                      <p className="font-bold text-white">{s.itemName} — {s.amount} ج.م</p>
                      <p className="text-zinc-400">{s.sellerName} ({s.sellerCode})</p>
                    </div>
                    {isGM && (
                      <button type="button" onClick={() => { toggleSaleStatus(s.id, s.status === "confirmed" ? "pending" : "confirmed"); reloadAllData(); }} className="rounded-full border border-white/15 px-3 py-1 text-zinc-200">
                        {s.status === "confirmed" ? "مؤكدة" : "معلقة"}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeSection === "settings" && (effectivePermissions.canManageSettings || effectivePermissions.canManageBranch) && (
            <section className="space-y-6">
              <div className="flex flex-wrap gap-2">
                {effectivePermissions.canManageSettings && (
                  <>
                    <button type="button" onClick={() => setSettingsSubTab("design")} className={`rounded-full px-5 py-2 text-xs font-extrabold ${settingsSubTab === "design" ? "bg-white text-zinc-950" : "border border-white/15 bg-[var(--owner-surface,#12141a)] text-zinc-300"}`}>استوديو المنسق (متجر / صيانة)</button>
                    <button type="button" onClick={() => setSettingsSubTab("media")} className={`rounded-full px-5 py-2 text-xs font-extrabold ${settingsSubTab === "media" ? "bg-white text-zinc-950" : "border border-white/15 bg-[var(--owner-surface,#12141a)] text-zinc-300"}`}>Intro والتنبيهات واللوجو</button>
                    <button type="button" onClick={() => setSettingsSubTab("branding")} className={`rounded-full px-5 py-2 text-xs font-extrabold ${settingsSubTab === "branding" ? "bg-white text-zinc-950" : "border border-white/15 bg-[var(--owner-surface,#12141a)] text-zinc-300"}`}>الخلفية والأبعاد</button>
                  </>
                )}
                {isGM && <button type="button" onClick={() => setSettingsSubTab("branches")} className={`rounded-full px-5 py-2 text-xs font-extrabold ${settingsSubTab === "branches" ? "bg-white text-zinc-950" : "border border-white/15 bg-[var(--owner-surface,#12141a)] text-zinc-300"}`}>الفروع</button>}
              </div>

              {settingsSubTab === "media" && effectivePermissions.canManageSettings && (
                <AdminMediaStudio />
              )}

              {settingsSubTab === "design" && effectivePermissions.canManageSettings && (
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.05fr_0.95fr]">
                  <form onSubmit={handleSaveSettings} className="space-y-4 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input type="text" value={settings.siteName} onChange={(e) => setSettings({ ...settings, siteName: e.target.value })} placeholder="اسم الموقع" className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-sm text-white" />
                      <label className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs font-bold">
                        <input type="checkbox" checked={draftDesignExt.useLogoInsteadOfName} onChange={(e) => setDraftDesignExt({ ...draftDesignExt, useLogoInsteadOfName: e.target.checked })} />
                        <span>لوجو مكان الاسم</span>
                      </label>
                      <input type="text" value={draftDesignExt.logoUrl} onChange={(e) => setDraftDesignExt({ ...draftDesignExt, logoUrl: e.target.value })} placeholder="رابط اللوجو" className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white" />
                      <label className="cursor-pointer rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs font-bold text-white">
                        <span>رفع لوجو</span>
                        <input type="file" accept="image/*" onChange={handleUploadLogoFile} className="hidden" />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <label className="text-xs text-zinc-300">لون الاسم<input type="color" value={draftDesignExt.siteNameColor} onChange={(e) => setDraftDesignExt({ ...draftDesignExt, siteNameColor: e.target.value })} className="mt-1 h-9 w-full rounded bg-transparent" /></label>
                      <label className="text-xs text-zinc-300">الأيقونات<input type="color" value={draftDesignExt.iconAccentColor} onChange={(e) => setDraftDesignExt({ ...draftDesignExt, iconAccentColor: e.target.value })} className="mt-1 h-9 w-full rounded bg-transparent" /></label>
                      <label className="text-xs text-zinc-300">لون السلة<input type="color" value={draftDesignExt.cartBgColor} onChange={(e) => setDraftDesignExt({ ...draftDesignExt, cartBgColor: e.target.value })} className="mt-1 h-9 w-full rounded bg-transparent" /></label>
                      <label className="text-xs text-zinc-300">شريط التنبيه<input type="color" value={draftDesignExt.announcementStripColor} onChange={(e) => setDraftDesignExt({ ...draftDesignExt, announcementStripColor: e.target.value })} className="mt-1 h-9 w-full rounded bg-transparent" /></label>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <label className="text-xs text-zinc-300">تباين الخلفية ({draftDesignExt.bgContrast}%)<input type="range" min={50} max={160} value={draftDesignExt.bgContrast} onChange={(e) => setDraftDesignExt({ ...draftDesignExt, bgContrast: Number(e.target.value) })} className="w-full" /></label>
                      <label className="text-xs text-zinc-300">تعتيم الخلفية ({draftDesignExt.bgDimness}%)<input type="range" min={10} max={95} value={draftDesignExt.bgDimness} onChange={(e) => setDraftDesignExt({ ...draftDesignExt, bgDimness: Number(e.target.value) })} className="w-full" /></label>
                      <label className="text-xs text-zinc-300">بلور الخلفية ({draftDesignExt.bgBlurPx}px)<input type="range" min={0} max={16} value={draftDesignExt.bgBlurPx} onChange={(e) => setDraftDesignExt({ ...draftDesignExt, bgBlurPx: Number(e.target.value) })} className="w-full" /></label>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <select value={draftDesignExt.siteNameFont} onChange={(e) => setDraftDesignExt({ ...draftDesignExt, siteNameFont: e.target.value })} className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white">
                        <option value="Cairo">Cairo</option>
                        {Object.keys(BRANDING_FONT_CSS).map((k) => <option key={k} value={k}>{k}</option>)}
                        {draftDesignExt.customFonts.map((f) => <option key={f.id} value={f.name}>{f.name}</option>)}
                      </select>
                      <select value={draftDesignExt.trackingLayout} onChange={(e) => setDraftDesignExt({ ...draftDesignExt, trackingLayout: e.target.value as ExtendedDesignSettings["trackingLayout"] })} className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white">
                        <option value="timeline">الصيانة: خط زمني</option>
                        <option value="card">الصيانة: بطاقة</option>
                        <option value="split">الصيانة: عمودان</option>
                      </select>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <input type="text" value={fontNameInput} onChange={(e) => setFontNameInput(e.target.value)} placeholder="اسم الخط" className="rounded-lg border border-white/15 bg-[#0b0c10] px-3 py-1.5 text-xs text-white" />
                      <input type="text" value={fontUrlInput} onChange={(e) => setFontUrlInput(e.target.value)} placeholder="رابط خط أونلاين (HTTPS)" className="flex-1 rounded-lg border border-white/15 bg-[#0b0c10] px-3 py-1.5 text-xs text-white" />
                      <button type="button" onClick={handleAddOnlineFont} className="rounded-lg bg-white px-3 py-1.5 text-xs font-black text-zinc-950">إضافة</button>
                      <label className="cursor-pointer rounded-lg border border-white/20 px-3 py-1.5 text-xs font-bold text-white">رفع ملف خط<input type="file" accept=".ttf,.otf,.woff,.woff2" onChange={handleUploadLocalFont} className="hidden" /></label>
                    </div>

                    <div className="space-y-2 rounded-xl border border-white/10 bg-[#0b0c10] p-3">
                      <p className="text-xs font-extrabold text-white">بيانات التواصل (تظهر في صفحة الصيانة وأزرار الطلب)</p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          value={draftDesignExt.whatsappNumber}
                          onChange={(e) => setDraftDesignExt({ ...draftDesignExt, whatsappNumber: e.target.value })}
                          placeholder="رقم واتساب بالكود الدولي (مثال: 201234567890)"
                          className="rounded-lg border border-white/15 bg-[var(--owner-surface,#12141a)] px-3 py-1.5 text-xs text-white"
                        />
                        <input
                          type="email"
                          value={draftDesignExt.contactEmail}
                          onChange={(e) => setDraftDesignExt({ ...draftDesignExt, contactEmail: e.target.value })}
                          placeholder="البريد الإلكتروني"
                          className="rounded-lg border border-white/15 bg-[var(--owner-surface,#12141a)] px-3 py-1.5 text-xs text-white"
                        />
                        <input
                          type="url"
                          value={draftDesignExt.instagramUrl}
                          onChange={(e) => setDraftDesignExt({ ...draftDesignExt, instagramUrl: e.target.value })}
                          placeholder="رابط إنستجرام"
                          className="rounded-lg border border-white/15 bg-[var(--owner-surface,#12141a)] px-3 py-1.5 text-xs text-white"
                        />
                        <input
                          type="url"
                          value={draftDesignExt.tiktokUrl}
                          onChange={(e) => setDraftDesignExt({ ...draftDesignExt, tiktokUrl: e.target.value })}
                          placeholder="رابط تيك توك"
                          className="rounded-lg border border-white/15 bg-[var(--owner-surface,#12141a)] px-3 py-1.5 text-xs text-white"
                        />
                      </div>
                    </div>

                    <button type="submit" className="rounded-full bg-white px-6 py-2.5 text-xs font-black text-zinc-950">تأكيد التطبيق</button>
                  </form>

                  <LiveDesignPreview
                    siteName={settings.siteName}
                    designExt={draftDesignExt}
                    cardRadiusPx={branding.cardRadiusPx}
                    productImageHeightPx={branding.productImageHeightPx}
                    sampleProducts={products}
                    sampleTicket={sampleTicket}
                    onConfirmApply={applyDesignDraft}
                    hasUnappliedChanges={hasUnappliedDesignChanges}
                  />
                </div>
              )}

              {settingsSubTab === "branding" && effectivePermissions.canManageSettings && (
                <form onSubmit={handleSaveSettings} className="space-y-4 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input type="text" value={settings.bgImage} onChange={(e) => setSettings({ ...settings, bgImage: e.target.value })} placeholder="رابط صورة الخلفية" className="rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                    <select value={branding.categoriesPosition} onChange={(e) => setBranding({ ...branding, categoriesPosition: e.target.value as BrandingLayoutConfig["categoriesPosition"] })} className="rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white">
                      <option value="top">الأقسام علوية</option>
                      <option value="middle">الأقسام في المنتصف</option>
                      <option value="bottom">الأقسام في الأسفل</option>
                    </select>
                  </div>
                  {categories.length > 0 && (
                    <div className="flex items-center gap-3">
                      <select value={selectedStyleCategory} onChange={(e) => setSelectedStyleCategory(e.target.value)} className="rounded-lg border border-white/15 bg-[#0b0c10] px-3 py-1.5 text-xs text-white">{categories.map((c) => <option key={c} value={c}>{c}</option>)}</select>
                      <input type="color" value={branding.categoryStyles?.[selectedStyleCategory]?.color || "#e4e4e7"} onChange={(e) => setBranding({ ...branding, categoryStyles: { ...branding.categoryStyles, [selectedStyleCategory]: { fontFamily: branding.categoryStyles?.[selectedStyleCategory]?.fontFamily || branding.fontFamily, color: e.target.value } } })} className="h-8 w-12 bg-transparent" />
                    </div>
                  )}
                  <button type="submit" className="rounded-full bg-white px-6 py-2.5 text-xs font-black text-zinc-950">حفظ</button>
                </form>
              )}

              {settingsSubTab === "branches" && isGM && (
                <div className="space-y-4 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5">
                  <form onSubmit={handleAddBranch} className="flex flex-wrap gap-2">
                    <input type="text" value={newBranchName} onChange={(e) => setNewBranchName(e.target.value)} placeholder="اسم الفرع" className="flex-1 rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                    <input type="text" value={newBranchLocation} onChange={(e) => setNewBranchLocation(e.target.value)} placeholder="العنوان" className="flex-1 rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                    <button type="submit" className="rounded-xl bg-white px-5 py-2.5 text-xs font-black text-zinc-950">إضافة فرع</button>
                  </form>
                  {branches.map((b) => (
                    <div key={b.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0b0c10] px-4 py-3 text-sm">
                      <div><p className="font-bold text-white">{b.name}</p><p className="text-xs text-zinc-400">{b.id} • {b.location}</p></div>
                      {!b.isMain && <button type="button" onClick={() => handleDeleteBranch(b.id)} className="rounded-lg border border-rose-500/35 px-3 py-1 text-xs text-rose-300">حذف</button>}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeSection === "users" && effectivePermissions.canManageUsers && (
            <section className="space-y-6">
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setUsersSubTab("employees")} className={`rounded-full px-5 py-2 text-xs font-extrabold ${usersSubTab === "employees" ? "bg-white text-zinc-950" : "border border-white/15 bg-[var(--owner-surface,#12141a)] text-zinc-300"}`}>الموظفون</button>
                <button type="button" onClick={() => setUsersSubTab("resets")} className={`rounded-full px-5 py-2 text-xs font-extrabold ${usersSubTab === "resets" ? "bg-white text-zinc-950" : "border border-white/15 bg-[var(--owner-surface,#12141a)] text-zinc-300"}`}>طلبات الاسترجاع</button>
                <button type="button" onClick={() => setUsersSubTab("sessions")} className={`rounded-full px-5 py-2 text-xs font-extrabold ${usersSubTab === "sessions" ? "bg-white text-zinc-950" : "border border-white/15 bg-[var(--owner-surface,#12141a)] text-zinc-300"}`}>سجل الدخول والخروج</button>
              </div>

              {usersSubTab === "employees" && (
                <div className="space-y-6">
                  {isGM && (
                    <form onSubmit={handleSaveStaffUser} className="space-y-4 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <input type="text" value={empCode} onChange={(e) => setEmpCode(e.target.value)} placeholder="الكود (مثال: S1 أو A1)" className="rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                        <input type="text" value={empName} onChange={(e) => setEmpName(e.target.value)} placeholder="الاسم" className="rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                        <input type="text" value={empUsername} onChange={(e) => setEmpUsername(e.target.value)} placeholder="اسم المستخدم" className="rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                        <PasswordInput value={empPassword} onChange={(e) => setEmpPassword(e.target.value)} placeholder={editingStaffId ? "اتركه فارغاً للإبقاء على الحالي" : "الباسورد الافتراضي (123)"} wrapperClassName="relative" className="w-full rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                        <select value={empRole} onChange={(e) => { const r = e.target.value as ExtendedRoleKey; setEmpRole(r); setEmpPerms(buildPermissionsForExtendedRole(r, getPermissionsForRole(r), empSecondaryRoles)); }} className="rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white">{ALL_EXTENDED_ROLES.map((r) => <option key={r} value={r}>{EXTENDED_ROLE_LABELS[r]}</option>)}</select>
                        <select value={empBranchId} onChange={(e) => setEmpBranchId(e.target.value)} className="rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white">{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
                      </div>
                      <div className="space-y-2 rounded-xl border border-white/10 bg-[#0b0c10] p-3">
                        <p className="text-xs font-bold text-zinc-400">أدوار إضافية (تُمنح فوق الدور الأساسي) — دور «المصمم» يمنح الوصول إلى لوحة المصمم</p>
                        <div className="flex flex-wrap gap-2">
                          {ALL_EXTENDED_ROLES.filter((r) => r !== empRole).map((r) => {
                            const picked = empSecondaryRoles.includes(r);
                            return (
                              <button
                                key={r}
                                type="button"
                                onClick={() => {
                                  const next = picked ? empSecondaryRoles.filter((x) => x !== r) : [...empSecondaryRoles, r];
                                  setEmpSecondaryRoles(next);
                                  setEmpPerms(buildPermissionsForExtendedRole(empRole, getPermissionsForRole(empRole), next));
                                }}
                                className={`rounded-full px-3.5 py-1.5 text-[11px] font-bold transition ${picked ? "bg-[var(--owner-accent,#34d399)] text-zinc-950" : "border border-white/15 bg-[var(--owner-surface,#12141a)] text-zinc-300 hover:border-white/30"}`}
                              >
                                {EXTENDED_ROLE_LABELS[r]}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-300">
                        <label className="flex items-center gap-2"><input type="checkbox" checked={empActive} onChange={(e) => setEmpActive(e.target.checked)} /><span>نشط</span></label>
                        <label className="flex items-center gap-2"><input type="checkbox" checked={purgeSessionsOnDelete} onChange={(e) => setPurgeSessionsOnDelete(e.target.checked)} /><span>حذف جلساته عند الحذف</span></label>
                      </div>
                      <div className="flex gap-2">
                        <button type="submit" className="rounded-full bg-white px-6 py-2.5 text-xs font-black text-zinc-950">{editingStaffId ? "تحديث" : "إضافة"}</button>
                        {editingStaffId && <button type="button" onClick={resetStaffForm} className="rounded-full border border-white/15 px-5 py-2.5 text-xs">إلغاء</button>}
                      </div>
                    </form>
                  )}

                  <input type="text" value={staffSearch} onChange={(e) => setStaffSearch(e.target.value)} placeholder="بحث سريع بالكود أو اليوزر أو الاسم..." className="w-full rounded-xl border border-white/15 bg-[var(--owner-surface,#12141a)] px-4 py-2.5 text-sm text-white" />

                  {filteredStaff.map((u) => (
                    <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-4 text-sm">
                      <div>
                        <p className="font-extrabold text-white">{u.name} <span className="font-mono text-xs text-zinc-400">({u.employeeCode})</span></p>
                        <p className="text-xs text-zinc-400">{getStaffDisplayRole(u, staffMetaMap)} • {u.active ? "نشط" : "موقوف"}</p>
                      </div>
                      {isGM && (
                        <div className="flex gap-2">
                          <button type="button" onClick={() => handleToggleStaffActive(u)} className="rounded-lg border border-amber-500/35 px-3 py-1.5 text-xs text-amber-200">{u.active ? "إيقاف" : "تفعيل"}</button>
                          <button type="button" onClick={() => handleStartEditStaff(u)} className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white">تعديل</button>
                          {u.id !== currentUser.id && !isEffectiveGeneralManager(u) && <button type="button" onClick={() => handleDeleteStaff(u)} className="rounded-lg border border-rose-500/35 px-3 py-1.5 text-xs text-rose-300">حذف/أرشفة</button>}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {usersSubTab === "resets" && (
                <div className="space-y-3 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5">
                  {resetRequests.map((r) => (
                    <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0b0c10] p-4 text-xs">
                      <span>{r.employeeCode} ({r.username}) — {r.status}</span>
                      {r.status === "pending" && isGM && (
                        <div className="flex gap-2">
                          <PasswordInput value={resetPasswordsMap[r.id] || ""} onChange={(e) => setResetPasswordsMap((prev) => ({ ...prev, [r.id]: e.target.value }))} placeholder="باسورد جديد" wrapperClassName="relative w-36" className="w-full rounded-lg border border-white/15 bg-[var(--owner-surface,#12141a)] px-3 py-1.5 text-white" />
                          <button type="button" onClick={() => handleResolveReset(r.id)} className="rounded-lg bg-[var(--owner-accent,#34d399)] px-3 py-1.5 font-black text-zinc-950">تعيين</button>
                          <button type="button" onClick={() => handleRejectReset(r.id)} className="rounded-lg border border-rose-500/35 px-3 py-1.5 text-rose-300">رفض</button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {usersSubTab === "sessions" && (
                <div className="space-y-3 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5">
                  {isGM && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input type="month" value={sessionPurgeMonth} onChange={(e) => setSessionPurgeMonth(e.target.value)} className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white" />
                      <button type="button" onClick={handlePurgeSessionsMonthly} className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-bold text-rose-300">مسح سجل الدخول والخروج الشهري</button>
                    </div>
                  )}
                  {cleanedSessions.slice(0, 50).map((s) => (
                    <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b0c10] px-4 py-3 text-xs">
                      <span className="font-bold text-white">{s.staffName} ({s.employeeCode})</span>
                      <span className="text-zinc-400">دخول: {new Date(s.loginAt).toLocaleString("ar-EG")} • المدة: {s.durationMinutes} دقيقة</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeSection === "leaves" && (
            <LeavesSection
              currentUser={currentUser}
              leaves={leaves.filter((l) => matchesBranch(l.branchId))}
              isGM={isGM}
              canApprove={canApproveLeaves}
              onChanged={reloadAllData}
              showToast={showToast}
            />
          )}

          {activeSection === "audit" && effectivePermissions.canViewAuditLog && (
            <section className="space-y-6">
              <div className="flex gap-2">
                <button type="button" onClick={() => setAuditSubTab("logs")} className={`rounded-full px-5 py-2 text-xs font-extrabold ${auditSubTab === "logs" ? "bg-white text-zinc-950" : "border border-white/15 bg-[var(--owner-surface,#12141a)] text-zinc-300"}`}>سجل التحركات</button>
                <button type="button" onClick={() => setAuditSubTab("notes")} className={`rounded-full px-5 py-2 text-xs font-extrabold ${auditSubTab === "notes" ? "bg-white text-zinc-950" : "border border-white/15 bg-[var(--owner-surface,#12141a)] text-zinc-300"}`}>الملاحظات</button>
              </div>
              {auditSubTab === "logs" ? (
                <div className="space-y-4 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5">
                  <div className="flex flex-wrap gap-2">
                    <select value={auditUserFilter} onChange={(e) => setAuditUserFilter(e.target.value)} className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white">
                      <option value="ALL">الكل (بما فيهم الأكواد التاريخية)</option>
                      {staffUsers.map((u) => <option key={u.id} value={u.employeeCode.toUpperCase()}>{u.name} ({u.employeeCode})</option>)}
                    </select>
                    <input type="text" value={auditFilter} onChange={(e) => setAuditFilter(e.target.value)} placeholder="بحث..." className="flex-1 rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2 text-sm text-white" />
                    {isGM && (
                      <>
                        <select value={purgeRange} onChange={(e) => setPurgeRange(e.target.value as AuditPurgeRange)} className="rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2 text-xs text-white">
                          <option value="day">يوم</option>
                          <option value="week">أسبوع</option>
                          <option value="month">شهر</option>
                          <option value="year">سنة</option>
                          <option value="all">الكل</option>
                        </select>
                        <button type="button" onClick={handlePurgeAudit} className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-bold text-rose-300">مسح</button>
                      </>
                    )}
                  </div>
                  {filteredAuditLogs.slice(0, 100).map((log) => (
                    <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b0c10] px-4 py-3 text-xs">
                      <span><strong className="text-white">{log.action}</strong> • {log.target}</span>
                      <span className="text-zinc-400">{log.staffName} ({log.employeeCode}) • {log.createdAt}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-4 rounded-2xl border border-white/10 bg-[var(--owner-surface,#12141a)] p-5">
                  <form onSubmit={handleAddManualNote} className="flex gap-2">
                    <input type="text" value={manualNoteInput} onChange={(e) => setManualNoteInput(e.target.value)} placeholder="ملاحظة..." className="flex-1 rounded-xl border border-white/15 bg-[#0b0c10] px-4 py-2.5 text-sm text-white" />
                    <button type="submit" className="rounded-xl bg-white px-5 py-2.5 text-xs font-black text-zinc-950">حفظ</button>
                  </form>
                  {adminNotes.map((n) => (
                    <div key={n.id} className="rounded-xl border border-white/10 bg-[#0b0c10] px-4 py-3 text-xs">
                      <p className="font-bold text-white">{n.summary}</p>
                      <p className="mt-1 text-zinc-400">{n.staffName} • {n.createdAt}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}