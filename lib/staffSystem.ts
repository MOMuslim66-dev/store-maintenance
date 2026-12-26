import { AdminPermissions, AdminRole, StaffUser } from "@/lib/authStorage";
import { Product } from "@/lib/storeStorage";

export type ExtendedRoleKey =
  | AdminRole
  | "branch_manager"
  | "sales"
  | "storekeeper"
  | "technician";

export type BrandingFontKey =
  | "cairo"
  | "tajawal"
  | "almarai"
  | "amiri"
  | "changa"
  | "poppins"
  | "inter";

export type CategoryPositionKey = "top" | "middle" | "bottom";
export type ImageFitKey = "cover" | "contain" | "fill";
export type TextAlignKey = "right" | "center" | "left";

export interface CategoryStyleConfig {
  fontFamily: BrandingFontKey;
  color: string;
}

export interface BrandingLayoutConfig {
  fontFamily: BrandingFontKey;
  headingAlign: TextAlignKey;
  headingOffsetY: number;
  bodyOffsetX: number;
  categoriesPosition: CategoryPositionKey;
  productImageHeightPx: number;
  cardRadiusPx: number;
  iconScale: number;
  imageFit: ImageFitKey;
  bgOpacity: number;
  bgBlurPx: number;
  bgContrast: number;
  categoryStyles: Record<string, CategoryStyleConfig>;
}

export interface StaffMeta {
  roleKey: ExtendedRoleKey;
  commissionRate: number;
}

export type CustodyStatus =
  | "in_use"
  | "installed"
  | "returned_ok"
  | "defective"
  | "bad_install";

export interface SparePartCustody {
  id: string;
  ticketId: string;
  partName: string;
  quantity: number;
  technicianCode: string;
  technicianUsername?: string;
  technicianName: string;
  status: CustodyStatus;
  returnConfirmed?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface InventorySheetItem {
  id: string;
  name: string;
  retailPrice: number;
  wholesalePrice: number;
  quantity: number;
  category: string;
  image: string;
  minStock: number;
  updatedAt: string;
}

export interface PendingSheetDraft {
  id: string;
  target: "spare_parts" | "accessories";
  mode: "merge" | "replace";
  uploadedByCode: string;
  uploadedByName: string;
  createdAt: string;
  diffs: string[];
  items: InventorySheetItem[];
}

export interface SalesEntry {
  id: string;
  sellerCode: string;
  sellerName: string;
  itemName: string;
  amount: number;
  commissionRate: number;
  commissionAmount: number;
  customerType: "retail" | "wholesale";
  status: "confirmed" | "pending";
  monthKey: string;
  createdAt: string;
}

const STAFF_META_STORAGE_KEY = "bebo_masr_staff_meta_v1";
const BRANDING_LAYOUT_STORAGE_KEY = "bebo_masr_branding_layout_v1";
const SPARE_CUSTODY_STORAGE_KEY = "bebo_masr_spare_custody_v1";
const SPARE_PARTS_INVENTORY_KEY = "bebo_masr_spare_inventory_v1";
const ACCESSORIES_INVENTORY_KEY = "bebo_masr_acc_inventory_v1";
const PENDING_DRAFTS_STORAGE_KEY = "bebo_masr_pending_drafts_v1";
const SALES_LEDGER_STORAGE_KEY = "bebo_masr_sales_ledger_v1";

export const BRANDING_FONT_CSS: Record<BrandingFontKey, string> = {
  cairo: "var(--font-cairo), 'Cairo', sans-serif",
  tajawal: "var(--font-tajawal), 'Tajawal', sans-serif",
  almarai: "var(--font-almarai), 'Almarai', sans-serif",
  amiri: "'Amiri', 'Cairo', serif",
  changa: "'Changa', 'Cairo', sans-serif",
  poppins: "'Poppins', 'Cairo', sans-serif",
  inter: "'Inter', 'Cairo', sans-serif",
};

export const DEFAULT_BRANDING_LAYOUT: BrandingLayoutConfig = {
  fontFamily: "cairo",
  headingAlign: "right",
  headingOffsetY: 0,
  bodyOffsetX: 0,
  categoriesPosition: "top",
  productImageHeightPx: 176,
  cardRadiusPx: 16,
  iconScale: 1,
  imageFit: "cover",
  bgOpacity: 0.35,
  bgBlurPx: 0,
  bgContrast: 100,
  categoryStyles: {},
};

export const EXTENDED_ROLE_LABELS: Record<ExtendedRoleKey, string> = {
  super_admin: "مدير عام / صاحب المكان",
  store_admin: "منسق المتجر والبراندنج",
  tickets_admin: "مشرف الصيانة والعهدة",
  branch_manager: "سيلز وعمولات",
  sales: "سيلز وعمولات",
  storekeeper: "أمين مخزن",
  technician: "فني صيانة",
  custom: "صلاحيات مخصصة",
};

export const CUSTODY_STATUS_LABELS: Record<CustodyStatus, string> = {
  in_use: "قيد التركيب / بعهدة الفني",
  installed: "تم التركيب بنجاح",
  returned_ok: "مرتجعة سليمة للمخزن",
  defective: "مرتجعة عيب مصنع",
  bad_install: "مرتجعة سوء تركيب",
};

const DEFAULT_ROLE_BY_CODE: Record<string, ExtendedRoleKey> = {
  "EMP-001": "super_admin",
  "EMP-002": "store_admin",
  "EMP-003": "tickets_admin",
  "EMP-005": "storekeeper",
  "EMP-006": "technician",
  "EMP-007": "technician",
  "EMP-008": "technician",
  "EMP-009": "sales",
};

function readStorageJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorageJson(key: string, value: unknown, eventName?: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
  if (eventName) window.dispatchEvent(new Event(eventName));
}

export function getCurrentMonthKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function normalizeRoleKey(roleKey?: string): ExtendedRoleKey {
  if (
    !roleKey ||
    roleKey === "reception" ||
    roleKey === "cashier" ||
    roleKey === "branch_manager"
  ) {
    return roleKey === "branch_manager" ? "sales" : "technician";
  }
  return roleKey as ExtendedRoleKey;
}

export function resolveRoleKeyForUser(
  user: Pick<StaffUser, "employeeCode" | "role">,
  metaMap: Record<string, StaffMeta>
): ExtendedRoleKey {
  const code = user.employeeCode.toUpperCase();
  const metaRole = metaMap[code]?.roleKey;
  if (metaRole) return normalizeRoleKey(metaRole);
  if (DEFAULT_ROLE_BY_CODE[code]) return DEFAULT_ROLE_BY_CODE[code];
  if (user.role === "super_admin") return "super_admin";
  if (user.role === "store_admin") return "store_admin";
  if (user.role === "tickets_admin") return "tickets_admin";
  return "technician";
}

export function getStaffMetaMap(): Record<string, StaffMeta> {
  const raw = readStorageJson<Record<string, StaffMeta>>(
    STAFF_META_STORAGE_KEY,
    {}
  );
  const normalized: Record<string, StaffMeta> = {};
  for (const [code, meta] of Object.entries(raw)) {
    const upper = code.toUpperCase();
    if (upper === "EMP-004") continue;
    normalized[upper] = {
      ...meta,
      roleKey: normalizeRoleKey(meta?.roleKey || DEFAULT_ROLE_BY_CODE[upper]),
      commissionRate: Number(meta?.commissionRate) || 0,
    };
  }
  return normalized;
}

export function saveStaffMeta(employeeCode: string, meta: StaffMeta): void {
  const current = getStaffMetaMap();
  const upper = employeeCode.toUpperCase();
  current[upper] = {
    ...meta,
    roleKey: normalizeRoleKey(meta.roleKey || DEFAULT_ROLE_BY_CODE[upper]),
    commissionRate: Math.max(0, Math.min(100, Number(meta.commissionRate) || 0)),
  };
  writeStorageJson(STAFF_META_STORAGE_KEY, current, "staff-updated");
}

export function getBrandingLayout(): BrandingLayoutConfig {
  const raw = readStorageJson<Partial<BrandingLayoutConfig>>(
    BRANDING_LAYOUT_STORAGE_KEY,
    {}
  );
  return {
    ...DEFAULT_BRANDING_LAYOUT,
    ...raw,
    categoryStyles: raw.categoryStyles || {},
  };
}

export function saveBrandingLayout(config: BrandingLayoutConfig): void {
  writeStorageJson(BRANDING_LAYOUT_STORAGE_KEY, config, "store-updated");
}

export function getSpareCustodyList(): SparePartCustody[] {
  const list = readStorageJson<SparePartCustody[]>(SPARE_CUSTODY_STORAGE_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveSpareCustodyList(list: SparePartCustody[]): void {
  writeStorageJson(SPARE_CUSTODY_STORAGE_KEY, list, "tickets-updated");
}

export function getSparePartsInventory(): InventorySheetItem[] {
  const list = readStorageJson<InventorySheetItem[]>(SPARE_PARTS_INVENTORY_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveSparePartsInventory(list: InventorySheetItem[]): void {
  writeStorageJson(SPARE_PARTS_INVENTORY_KEY, list, "inventory-updated");
}

export function getAccessoriesInventory(): InventorySheetItem[] {
  const list = readStorageJson<InventorySheetItem[]>(ACCESSORIES_INVENTORY_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveAccessoriesInventory(list: InventorySheetItem[]): void {
  writeStorageJson(ACCESSORIES_INVENTORY_KEY, list, "inventory-updated");
}

export function getPendingSheetDrafts(): PendingSheetDraft[] {
  const list = readStorageJson<PendingSheetDraft[]>(PENDING_DRAFTS_STORAGE_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function savePendingSheetDrafts(list: PendingSheetDraft[]): void {
  writeStorageJson(PENDING_DRAFTS_STORAGE_KEY, list.slice(0, 100), "inventory-updated");
}

export function getSalesLedger(): SalesEntry[] {
  const list = readStorageJson<SalesEntry[]>(SALES_LEDGER_STORAGE_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function recordSaleEntry(
  actor: StaffUser,
  itemName: string,
  amount: number,
  commissionRate: number,
  customerType: "retail" | "wholesale" = "retail",
  status: "confirmed" | "pending" = "confirmed"
): SalesEntry {
  const cleanAmount = Math.max(0, Number(amount) || 0);
  const cleanRate = Math.max(0, Math.min(100, Number(commissionRate) || 0));
  const entry: SalesEntry = {
    id: `sale-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sellerCode: actor.employeeCode,
    sellerName: actor.name,
    itemName: itemName.trim() || "عملية بيع",
    amount: cleanAmount,
    commissionRate: cleanRate,
    commissionAmount: Number(((cleanAmount * cleanRate) / 100).toFixed(2)),
    customerType,
    status,
    monthKey: getCurrentMonthKey(),
    createdAt: new Date().toLocaleString("ar-EG"),
  };
  const next = [entry, ...getSalesLedger()].slice(0, 800);
  writeStorageJson(SALES_LEDGER_STORAGE_KEY, next, "sales-updated");
  return entry;
}

export function toggleSaleStatus(
  saleId: string,
  status: "confirmed" | "pending"
): void {
  const next = getSalesLedger().map((s) =>
    s.id === saleId ? { ...s, status } : s
  );
  writeStorageJson(SALES_LEDGER_STORAGE_KEY, next, "sales-updated");
}

export function mapExtendedRoleToBase(roleKey: ExtendedRoleKey): AdminRole {
  const key = normalizeRoleKey(roleKey);
  if (key === "super_admin") return "super_admin";
  if (key === "store_admin") return "store_admin";
  if (key === "tickets_admin" || key === "technician") return "tickets_admin";
  return "custom";
}

export function buildPermissionsForExtendedRole(
  roleKey: ExtendedRoleKey,
  basePerms: AdminPermissions
): AdminPermissions {
  const key = normalizeRoleKey(roleKey);
  if (key === "super_admin") {
    return {
      canManageSettings: true,
      canManageStore: true,
      canManageTickets: true,
      canManageUsers: true,
      canViewAuditLog: true,
    };
  }
  if (key === "store_admin") {
    return {
      canManageSettings: true,
      canManageStore: true,
      canManageTickets: false,
      canManageUsers: false,
      canViewAuditLog: false,
    };
  }
  if (key === "storekeeper" || key === "sales") {
    return {
      canManageSettings: false,
      canManageStore: false,
      canManageTickets: false,
      canManageUsers: false,
      canViewAuditLog: false,
    };
  }
  if (key === "technician" || key === "tickets_admin") {
    return {
      canManageSettings: false,
      canManageStore: false,
      canManageTickets: true,
      canManageUsers: false,
      canViewAuditLog: false,
    };
  }
  return basePerms;
}

export function getEffectivePermissions(
  user: StaffUser,
  metaMap: Record<string, StaffMeta>
): AdminPermissions {
  const roleKey = resolveRoleKeyForUser(user, metaMap);
  if (!roleKey || roleKey === "custom") return user.permissions;
  return buildPermissionsForExtendedRole(roleKey, user.permissions);
}

export function getStaffDisplayRole(
  user: StaffUser,
  metaMap: Record<string, StaffMeta>
): string {
  const roleKey = resolveRoleKeyForUser(user, metaMap);
  return EXTENDED_ROLE_LABELS[roleKey] || EXTENDED_ROLE_LABELS[user.role] || user.role;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseSheetToInventory(
  rawText: string,
  defaultCategory: string,
  fallbackImage: string
): InventorySheetItem[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const delimiter = lines[0].includes("\t") ? "\t" : ",";
  const firstCols = splitCsvLine(lines[0], delimiter).map((c) => c.toLowerCase());
  const hasHeader =
    firstCols.includes("name") ||
    firstCols.includes("price") ||
    firstCols.includes("الاسم") ||
    firstCols.includes("السعر");

  const dataLines = hasHeader ? lines.slice(1) : lines;
  const nowStr = new Date().toLocaleString("ar-EG");
  const baseId = Date.now();
  const parsed: InventorySheetItem[] = [];

  dataLines.forEach((line, idx) => {
    const cols = splitCsvLine(line, delimiter);
    const name = (cols[0] || "").replace(/^"|"$/g, "");
    const retailPrice = Number((cols[1] || "0").replace(/[^0-9.]/g, "")) || 0;
    const wholesalePrice =
      Number((cols[2] || String(retailPrice)).replace(/[^0-9.]/g, "")) ||
      retailPrice;
    const quantity = Math.max(0, Number((cols[3] || "1").replace(/[^0-9.]/g, "")) || 0);
    const category = (cols[4] || defaultCategory).replace(/^"|"$/g, "");
    const image = (cols[5] || fallbackImage).replace(/^"|"$/g, "");
    const minStock = Math.max(0, Number((cols[6] || "3").replace(/[^0-9.]/g, "")) || 3);

    if (!name) return;
    parsed.push({
      id: `inv-${baseId}-${idx}`,
      name,
      retailPrice,
      wholesalePrice,
      quantity,
      category: category || defaultCategory,
      image: image || fallbackImage,
      minStock,
      updatedAt: nowStr,
    });
  });

  return parsed;
}

export function computePriceDiffs(
  oldList: InventorySheetItem[],
  newList: InventorySheetItem[]
): string[] {
  const oldMap = new Map(oldList.map((i) => [i.name.trim().toLowerCase(), i]));
  const diffs: string[] = [];

  for (const item of newList) {
    const prev = oldMap.get(item.name.trim().toLowerCase());
    if (!prev) {
      diffs.push(`جديد: ${item.name} (${item.retailPrice} ج.م)`);
    } else if (prev.retailPrice !== item.retailPrice) {
      diffs.push(
        `تغير سعر ${item.name}: من ${prev.retailPrice} إلى ${item.retailPrice} ج.م`
      );
    }
  }
  return diffs.slice(0, 20);
}

export function inventoryToStoreProducts(
  items: InventorySheetItem[]
): Product[] {
  const base = Date.now();
  return items.map((item, idx) => ({
    id: base + idx,
    name: item.name,
    price: item.retailPrice,
    wholesalePrice: item.wholesalePrice,
    quantity: item.quantity,
    minStock: item.minStock,
    category: item.category || "إكسسوارات",
    image: item.image || "",
  }));
}

export function toGoogleSheetsCsvUrl(inputUrl: string): string {
  const trimmed = inputUrl.trim();
  if (!trimmed) return "";
  if (trimmed.includes("output=csv") || trimmed.includes("export?format=csv")) {
    return trimmed;
  }
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) {
    const gidMatch = trimmed.match(/[?&]gid=([0-9]+)/);
    const gid = gidMatch ? gidMatch[1] : "0";
    return `https://docs.google.com/spreadsheets/d/${match[1]}/export?format=csv&gid=${gid}`;
  }
  return trimmed;
}
