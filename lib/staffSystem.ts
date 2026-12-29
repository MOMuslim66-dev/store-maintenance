import {
  AdminPermissions,
  AdminRole,
  StaffUser,
  mergePermissionsWithSecondaryRoles,
  normalizeAdminRole,
} from "@/lib/authStorage";
import { Product } from "@/lib/storeStorage";

export type ExtendedRoleKey =
  | "general_manager"
  | "branch_manager"
  | "maintenance_supervisor"
  | "warehouse_keeper"
  | "sales"
  | "website_coordinator"
  | "designer"
  | "custom";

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
  secondaryRoles?: ExtendedRoleKey[];
  branchId?: string;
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
  branchId?: string;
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
  branchId?: string;
  name: string;
  retailPrice: number;
  wholesalePrice: number;
  quantity: number;
  category: string;
  image: string;
  minStock: number;
  bufferStock?: number;
  updatedAt: string;
}

export interface SheetProtectionWarning {
  itemName: string;
  type: "price_jump" | "zero_stock" | "low_buffer";
  detail: string;
}

export interface PendingSheetDraft {
  id: string;
  branchId?: string;
  target: "spare_parts" | "accessories" | "tools";
  mode: "merge" | "replace";
  uploadedByCode: string;
  uploadedByName: string;
  createdAt: string;
  deltaHash?: string;
  warnings?: SheetProtectionWarning[];
  diffs: string[];
  items: InventorySheetItem[];
}

export interface StockTransferRequest {
  id: string;
  fromBranchId: string;
  toBranchId: string;
  itemName: string;
  quantity: number;
  requestedByCode: string;
  requestedByName: string;
  status: "requested" | "dispatched" | "received" | "rejected";
  createdAt: string;
  updatedAt?: string;
}

export interface SalesEntry {
  id: string;
  branchId?: string;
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
const TOOLS_INVENTORY_KEY = "bebo_masr_tools_inventory_v1";
const PENDING_DRAFTS_STORAGE_KEY = "bebo_masr_pending_drafts_v1";
const STOCK_TRANSFERS_STORAGE_KEY = "bebo_masr_stock_transfers_v1";
const SALES_LEDGER_STORAGE_KEY = "bebo_masr_sales_ledger_v1";

export const BRANDING_FONT_CSS: Record<BrandingFontKey, string> = {
  cairo: "var(--font-cairo), 'Cairo', sans-serif",
  tajawal: "var(--font-tajawal), 'Tajawal', sans-serif",
  almarai: "var(--font-almarai), 'Almarai', sans-serif",
  amiri: "var(--font-amiri), 'Amiri', 'Cairo', serif",
  changa: "var(--font-changa), 'Changa', 'Cairo', sans-serif",
  poppins: "var(--font-poppins), 'Poppins', 'Cairo', sans-serif",
  inter: "var(--font-inter), 'Inter', 'Cairo', sans-serif",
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
  bgOpacity: 0.55,
  bgBlurPx: 8,
  bgContrast: 100,
  categoryStyles: {},
};

export const EXTENDED_ROLE_LABELS: Record<ExtendedRoleKey, string> = {
  general_manager: "المدير العام",
  branch_manager: "مدير فرع",
  maintenance_supervisor: "مشرف الصيانة",
  warehouse_keeper: "أمين المخزن",
  sales: "السيلز والعمولات",
  website_coordinator: "منسق الموقع والمحتوى",
  designer: "المصمم",
  custom: "صلاحيات مخصصة",
};

export const CUSTODY_STATUS_LABELS: Record<CustodyStatus, string> = {
  in_use: "قيد الصيانة / بعهدة المشرف",
  installed: "تم التركيب بنجاح",
  returned_ok: "مرتجعة سليمة للمخزن",
  defective: "مرتجعة عيب مصنع",
  bad_install: "مرتجعة سوء تركيب",
};

const DEFAULT_ROLE_BY_CODE: Record<string, ExtendedRoleKey> = {
  "EMP-001": "general_manager",
  "EMP-002": "website_coordinator",
  "EMP-003": "maintenance_supervisor",
  "EMP-004": "branch_manager",
  "EMP-005": "warehouse_keeper",
  "EMP-006": "maintenance_supervisor",
  "EMP-007": "maintenance_supervisor",
  "EMP-008": "maintenance_supervisor",
  "EMP-009": "sales",
  "EMP-010": "designer",
};

const SAFE_IMAGE_DATA_RE =
  /^data:image\/(png|jpe?g|webp|gif);base64,[a-zA-Z0-9+/=]+$/i;

function canUseStorage(): boolean {
  return (
    typeof window !== "undefined" && typeof window.localStorage !== "undefined"
  );
}

function sanitizeImageInput(value: string, fallback: string): string {
  const trimmed = String(value || "").trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed.slice(0, 500);
  }
  if (SAFE_IMAGE_DATA_RE.test(trimmed)) return trimmed.slice(0, 1_000_000);
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString().slice(0, 500);
    }
  } catch {
    return fallback;
  }
  return fallback;
}

function readStorageJson<T>(key: string, fallback: T): T {
  if (!canUseStorage()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorageJson(key: string, value: unknown, eventName?: string): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    if (eventName) window.dispatchEvent(new Event(eventName));
  } catch {
    // تجاهل امتلاء التخزين أو القيود المحلية
  }
}

export function getCurrentMonthKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function normalizeRoleKey(roleKey?: string): ExtendedRoleKey {
  if (!roleKey) return "sales";
  if (roleKey === "super_admin" || roleKey === "general_manager") return "general_manager";
  if (roleKey === "branch_manager") return "branch_manager";
  if (
    roleKey === "tickets_admin" ||
    roleKey === "maintenance_supervisor" ||
    roleKey === "technician"
  ) {
    return "maintenance_supervisor";
  }
  if (roleKey === "storekeeper" || roleKey === "warehouse_keeper") return "warehouse_keeper";
  if (roleKey === "store_admin" || roleKey === "website_coordinator") return "website_coordinator";
  if (roleKey === "sales" || roleKey === "reception" || roleKey === "cashier") return "sales";
  if (roleKey === "designer") return "designer";
  if (roleKey === "custom") return "custom";
  return "sales";
}

export function resolveRoleKeyForUser(
  user: Pick<StaffUser, "employeeCode" | "role">,
  metaMap: Record<string, StaffMeta>
): ExtendedRoleKey {
  const code = user.employeeCode.toUpperCase();
  const metaRole = metaMap[code]?.roleKey;
  if (metaRole) return normalizeRoleKey(metaRole);
  if (user.role) return normalizeRoleKey(user.role);
  if (DEFAULT_ROLE_BY_CODE[code]) return DEFAULT_ROLE_BY_CODE[code];
  return "sales";
}

export function getStaffMetaMap(): Record<string, StaffMeta> {
  const raw = readStorageJson<Record<string, StaffMeta>>(STAFF_META_STORAGE_KEY, {});
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const normalized: Record<string, StaffMeta> = {};
  for (const [code, meta] of Object.entries(raw)) {
    const upper = code.toUpperCase();
    normalized[upper] = {
      ...meta,
      roleKey: normalizeRoleKey(meta?.roleKey || DEFAULT_ROLE_BY_CODE[upper]),
      secondaryRoles: (meta?.secondaryRoles || []).map((r) => normalizeRoleKey(r)),
      branchId: meta?.branchId || "BR-01",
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
    secondaryRoles: (meta.secondaryRoles || []).map((r) => normalizeRoleKey(r)),
    branchId: meta.branchId || current[upper]?.branchId || "BR-01",
    commissionRate: Math.max(0, Math.min(100, Number(meta.commissionRate) || 0)),
  };
  writeStorageJson(STAFF_META_STORAGE_KEY, current, "staff-updated");
}

export function deleteStaffMeta(employeeCode: string): void {
  const current = getStaffMetaMap();
  const upper = employeeCode.toUpperCase();
  if (!(upper in current)) return;
  delete current[upper];
  writeStorageJson(STAFF_META_STORAGE_KEY, current, "staff-updated");
}

export function getBrandingLayout(): BrandingLayoutConfig {
  const raw = readStorageJson<Partial<BrandingLayoutConfig>>(BRANDING_LAYOUT_STORAGE_KEY, {});
  return {
    ...DEFAULT_BRANDING_LAYOUT,
    ...(raw && typeof raw === "object" ? raw : {}),
    categoryStyles:
      raw && typeof raw.categoryStyles === "object" && !Array.isArray(raw.categoryStyles)
        ? raw.categoryStyles
        : {},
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

export function getToolsInventory(): InventorySheetItem[] {
  const list = readStorageJson<InventorySheetItem[]>(TOOLS_INVENTORY_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveToolsInventory(list: InventorySheetItem[]): void {
  writeStorageJson(TOOLS_INVENTORY_KEY, list, "inventory-updated");
}

export function getPendingSheetDrafts(): PendingSheetDraft[] {
  const list = readStorageJson<PendingSheetDraft[]>(PENDING_DRAFTS_STORAGE_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function savePendingSheetDrafts(list: PendingSheetDraft[]): void {
  writeStorageJson(PENDING_DRAFTS_STORAGE_KEY, list.slice(0, 100), "inventory-updated");
}

export function getStockTransfers(): StockTransferRequest[] {
  const list = readStorageJson<StockTransferRequest[]>(STOCK_TRANSFERS_STORAGE_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveStockTransfers(list: StockTransferRequest[]): void {
  writeStorageJson(STOCK_TRANSFERS_STORAGE_KEY, list.slice(0, 200), "inventory-updated");
}

export function createDesignerDrawRequest(params: {
  fromBranchId: string;
  toBranchId?: string;
  itemName: string;
  quantity: number;
  actor: StaffUser;
}): StockTransferRequest {
  const qty = Math.max(1, Math.floor(Number(params.quantity) || 1));
  const entry: StockTransferRequest = {
    id: `trf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    fromBranchId: params.fromBranchId || "BR-01",
    toBranchId: params.toBranchId || "DESIGNER-STUDIO",
    itemName: String(params.itemName || "").trim().slice(0, 140) || "منتج",
    quantity: qty,
    requestedByCode: params.actor.employeeCode,
    requestedByName: params.actor.name,
    status: "requested",
    createdAt: new Date().toLocaleString("ar-EG"),
  };
  saveStockTransfers([entry, ...getStockTransfers()]);
  return entry;
}

export function updateStockTransferStatus(
  transferId: string,
  status: StockTransferRequest["status"]
): void {
  const next = getStockTransfers().map((t) =>
    t.id === transferId
      ? { ...t, status, updatedAt: new Date().toLocaleString("ar-EG") }
      : t
  );
  saveStockTransfers(next);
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
    branchId: actor.branchId || "BR-01",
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

export function toggleSaleStatus(saleId: string, status: "confirmed" | "pending"): void {
  const next = getSalesLedger().map((s) => (s.id === saleId ? { ...s, status } : s));
  writeStorageJson(SALES_LEDGER_STORAGE_KEY, next, "sales-updated");
}

export function mapExtendedRoleToBase(roleKey: ExtendedRoleKey): AdminRole {
  return normalizeAdminRole(roleKey);
}

export function buildPermissionsForExtendedRole(
  roleKey: ExtendedRoleKey,
  basePerms: AdminPermissions,
  secondaryRoles: ExtendedRoleKey[] = []
): AdminPermissions {
  const key = normalizeRoleKey(roleKey);
  return mergePermissionsWithSecondaryRoles(key, secondaryRoles, basePerms);
}

export function getEffectivePermissions(
  user: StaffUser,
  metaMap: Record<string, StaffMeta>
): AdminPermissions {
  const roleKey = resolveRoleKeyForUser(user, metaMap);
  const secondary = metaMap[user.employeeCode.toUpperCase()]?.secondaryRoles || [];
  if (!roleKey || roleKey === "custom") return user.permissions;
  return buildPermissionsForExtendedRole(roleKey, user.permissions, secondary);
}

export function getStaffDisplayRole(
  user: StaffUser,
  metaMap: Record<string, StaffMeta>
): string {
  const roleKey = resolveRoleKeyForUser(user, metaMap);
  const primaryLabel = EXTENDED_ROLE_LABELS[roleKey] || user.role;
  const secondary = metaMap[user.employeeCode.toUpperCase()]?.secondaryRoles || [];
  if (secondary.length === 0) return primaryLabel;
  const secLabels = secondary.map((r) => EXTENDED_ROLE_LABELS[r]).filter(Boolean);
  return `${primaryLabel} + ${secLabels.join(" + ")}`;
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
  fallbackImage: string,
  branchId = "BR-01"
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
  const safeFallbackImage = sanitizeImageInput(fallbackImage, "");
  const parsed: InventorySheetItem[] = [];

  dataLines.forEach((line, idx) => {
    const cols = splitCsvLine(line, delimiter);
    const name = (cols[0] || "").replace(/^"|"$/g, "").trim();
    const retailPrice = Number((cols[1] || "0").replace(/[^0-9.]/g, "")) || 0;
    const wholesalePrice =
      Number((cols[2] || String(retailPrice)).replace(/[^0-9.]/g, "")) || retailPrice;
    const quantity = Math.max(0, Number((cols[3] || "1").replace(/[^0-9.]/g, "")) || 0);
    const category = (cols[4] || defaultCategory).replace(/^"|"$/g, "").trim();
    const rawImage = (cols[5] || "").replace(/^"|"$/g, "").trim();
    const image = sanitizeImageInput(rawImage, safeFallbackImage);
    const minStock = Math.max(0, Number((cols[6] || "3").replace(/[^0-9.]/g, "")) || 3);
    const bufferStock = Math.max(0, Number((cols[7] || "1").replace(/[^0-9.]/g, "")) || 1);

    if (!name) return;
    parsed.push({
      id: `inv-${baseId}-${idx}`,
      branchId,
      name,
      retailPrice,
      wholesalePrice,
      quantity,
      category: category || defaultCategory,
      image,
      minStock,
      bufferStock,
      updatedAt: nowStr,
    });
  });

  return parsed;
}

export function computeSheetDeltaHash(items: InventorySheetItem[]): string {
  const sig = items
    .map((i) => `${i.name.trim().toLowerCase()}:${i.retailPrice}:${i.quantity}`)
    .sort()
    .join("|");
  let hash = 2166136261;
  for (let i = 0; i < sig.length; i++) {
    hash ^= sig.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

export function evaluateSheetProtectionWarnings(
  oldList: InventorySheetItem[],
  newList: InventorySheetItem[],
  priceJumpThresholdPct = 40
): SheetProtectionWarning[] {
  const oldMap = new Map(oldList.map((i) => [i.name.trim().toLowerCase(), i]));
  const warnings: SheetProtectionWarning[] = [];

  for (const item of newList) {
    const prev = oldMap.get(item.name.trim().toLowerCase());
    if (prev && prev.retailPrice > 0) {
      const pctChange =
        (Math.abs(item.retailPrice - prev.retailPrice) / prev.retailPrice) * 100;
      if (pctChange >= priceJumpThresholdPct) {
        warnings.push({
          itemName: item.name,
          type: "price_jump",
          detail: `قفزة سعر ${Math.round(pctChange)}% (من ${prev.retailPrice} إلى ${item.retailPrice} ج.م)`,
        });
      }
      if (prev.quantity > 0 && item.quantity === 0) {
        warnings.push({
          itemName: item.name,
          type: "zero_stock",
          detail: `تصفير الكمية (كانت ${prev.quantity})`,
        });
      }
    }
    const buffer = item.bufferStock ?? 1;
    if (item.quantity > 0 && item.quantity <= buffer) {
      warnings.push({
        itemName: item.name,
        type: "low_buffer",
        detail: `الكمية (${item.quantity}) وصلت لحد الأمان (${buffer})`,
      });
    }
  }
  return warnings.slice(0, 30);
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

let lastProductIdBase = 0;

export function inventoryToStoreProducts(items: InventorySheetItem[]): Product[] {
  // نضمن معرّفات فريدة ومتزايدة حتى لو تم الاستدعاء أكثر من مرة في نفس المللي ثانية.
  const now = Date.now();
  const base = Math.max(now, lastProductIdBase + items.length + 1);
  lastProductIdBase = base;
  return items.map((item, idx) => ({
    id: base + idx,
    name: item.name,
    price: item.retailPrice,
    wholesalePrice: item.wholesalePrice,
    quantity: item.quantity,
    minStock: item.minStock,
    category: item.category || "إكسسوارات",
    image: sanitizeImageInput(item.image, ""),
    branchId: item.branchId || "ALL",
  }));
}

export function toGoogleSheetsCsvUrl(inputUrl: string): string {
  const trimmed = String(inputUrl || "").trim();
  if (!trimmed) return "";

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return "";
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return "";
  }

  if (
    trimmed.includes("output=csv") ||
    trimmed.includes("export?format=csv")
  ) {
    return parsed.toString();
  }
  const match = parsed.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) {
    const gidMatch = parsed.search.match(/[?&]gid=([0-9]+)/);
    const gid = gidMatch ? gidMatch[1] : "0";
    return `https://docs.google.com/spreadsheets/d/${match[1]}/export?format=csv&gid=${gid}`;
  }
  return parsed.toString();
}
