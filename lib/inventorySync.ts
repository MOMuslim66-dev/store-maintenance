export interface StoreProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  oldPrice?: number;
  image: string;
  description: string;
  physicalStock: number; // المخزون الفعلي بالمستودع (أمين المخزن)
  reservedForDesigner: number; // مسحوب عند المصمم للتصوير/التحديث
  isPublished: boolean;
  updatedAt: string;
  updatedBy?: string;
}

export interface StockTransferLog {
  id: string;
  productId: string;
  productName: string;
  qty: number;
  type:
    | "DRAW_BY_DESIGNER"
    | "RETURN_TO_WAREHOUSE"
    | "WAREHOUSE_ADJUST"
    | "SALE_DEDUCT";
  actorName: string;
  actorCode: string;
  note: string;
  createdAt: string;
}

export const PRODUCTS_KEY = "bebo_masr_products_v2";
export const CATEGORIES_KEY = "bebo_masr_categories_v2";
export const STOCK_LOGS_KEY = "bebo_masr_stock_logs_v2";

const MAX_STOCK_LOGS = 2000;
const SAFE_IMAGE_DATA_RE =
  /^data:image\/(png|jpe?g|webp|gif);base64,[a-zA-Z0-9+/=]+$/i;
const VALID_LOG_TYPES: ReadonlySet<StockTransferLog["type"]> = new Set([
  "DRAW_BY_DESIGNER",
  "RETURN_TO_WAREHOUSE",
  "WAREHOUSE_ADJUST",
  "SALE_DEDUCT",
]);

// مفاتيح صاحب المشروع وجلسات الدخول مستثناة تمامًا من التصدير/الاستيراد،
// حتى ما تتسربش إعدادات /owner أو شريط الحقوق أو جلسات المستخدمين في نسخة احتياطية.
const BLOCKED_BACKUP_KEYS: ReadonlySet<string> = new Set([
  "bebo_owner_session_v1",
  "bebo_owner_lock_v1",
  "bebo_owner_bar_v1",
  "bebo_owner_admin_theme_v1",
  "bebo_masr_owner_session_v1",
  "bebo_masr_owner_panel_ui_v1",
  "bebo_masr_session_v1",
  "bebo_masr_customer_session_v1",
]);

function canUseStorage(): boolean {
  return (
    typeof window !== "undefined" && typeof window.localStorage !== "undefined"
  );
}

function clampNumber(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeText(value: unknown, fallback: string, maxLen = 200): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value.replace(/[\r\n]+/g, " ").trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function sanitizeImageUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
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
    return "";
  }
  return "";
}

function normalizeProduct(raw: unknown, idx: number): StoreProduct | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Partial<StoreProduct>;
  const id = sanitizeText(input.id, `prod_${idx + 1}`, 80);
  const physicalStock = Math.max(
    0,
    Math.floor(clampNumber(input.physicalStock, 0, 1_000_000, 0))
  );
  const reservedForDesigner = Math.min(
    physicalStock,
    Math.max(
      0,
      Math.floor(clampNumber(input.reservedForDesigner, 0, 1_000_000, 0))
    )
  );
  const oldPrice =
    input.oldPrice === undefined
      ? undefined
      : Math.max(0, clampNumber(input.oldPrice, 0, 100_000_000, 0));

  return {
    id,
    sku: sanitizeText(input.sku, `SKU-${idx + 1}`, 60),
    name: sanitizeText(input.name, `منتج #${idx + 1}`, 140),
    category: sanitizeText(input.category, "إلكترونيات", 80),
    price: Math.max(0, clampNumber(input.price, 0, 100_000_000, 0)),
    oldPrice,
    image: sanitizeImageUrl(input.image),
    description: sanitizeText(input.description, "", 600),
    physicalStock,
    reservedForDesigner,
    isPublished:
      typeof input.isPublished === "boolean" ? input.isPublished : true,
    updatedAt:
      typeof input.updatedAt === "string" && input.updatedAt.trim()
        ? input.updatedAt.trim().slice(0, 40)
        : new Date().toISOString(),
    updatedBy: input.updatedBy
      ? sanitizeText(input.updatedBy, "", 80)
      : undefined,
  };
}

function normalizeStockLog(raw: unknown, idx: number): StockTransferLog | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Partial<StockTransferLog>;
  const type: StockTransferLog["type"] =
    typeof input.type === "string" &&
    VALID_LOG_TYPES.has(input.type as StockTransferLog["type"])
      ? (input.type as StockTransferLog["type"])
      : "WAREHOUSE_ADJUST";

  return {
    id: sanitizeText(input.id, `stk_${idx + 1}`, 80),
    productId: sanitizeText(input.productId, "", 80),
    productName: sanitizeText(input.productName, "منتج", 140),
    qty: Math.max(0, Math.floor(clampNumber(input.qty, 0, 1_000_000, 0))),
    type,
    actorName: sanitizeText(input.actorName, "نظام", 80),
    actorCode: sanitizeText(input.actorCode, "SYS", 40),
    note: sanitizeText(input.note, "", 240),
    createdAt:
      typeof input.createdAt === "string" && input.createdAt.trim()
        ? input.createdAt.trim().slice(0, 40)
        : new Date().toISOString(),
  };
}

// الرصيد المتاح للعرض والبيع في المتجر (يمنع تضارب المخزون)
export function getAvailableOnlineStock(p: StoreProduct): number {
  const physical = Math.max(0, Number(p.physicalStock) || 0);
  const reserved = Math.max(0, Number(p.reservedForDesigner) || 0);
  return Math.max(0, physical - reserved);
}

export function loadProducts(): StoreProduct[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(PRODUCTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item, idx) => normalizeProduct(item, idx))
      .filter((item): item is StoreProduct => item !== null);
  } catch {
    return [];
  }
}

export function saveProducts(list: StoreProduct[]) {
  if (!canUseStorage()) return;
  try {
    const safeList = (Array.isArray(list) ? list : [])
      .map((item, idx) => normalizeProduct(item, idx))
      .filter((item): item is StoreProduct => item !== null);
    window.localStorage.setItem(PRODUCTS_KEY, JSON.stringify(safeList));
    window.dispatchEvent(new Event("bebo:products-updated"));
  } catch {
    // تجاهل أخطاء امتلاء التخزين
  }
}

export function loadCategories(): string[] {
  if (!canUseStorage()) return ["إلكترونيات", "إكسسوارات", "قطع غيار", "عروض"];
  try {
    const raw = window.localStorage.getItem(CATEGORIES_KEY);
    if (!raw) return ["إلكترونيات", "إكسسوارات", "قطع غيار", "عروض"];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return ["إلكترونيات", "إكسسوارات"];
    const clean = Array.from(
      new Set(parsed.map((c) => sanitizeText(c, "", 80)).filter(Boolean))
    );
    return clean.length ? clean : ["إلكترونيات", "إكسسوارات"];
  } catch {
    return ["إلكترونيات", "إكسسوارات"];
  }
}

export function saveCategories(categories: string[]) {
  if (!canUseStorage()) return;
  try {
    const clean = Array.from(
      new Set(
        (Array.isArray(categories) ? categories : [])
          .map((c) => sanitizeText(c, "", 80))
          .filter(Boolean)
      )
    );
    window.localStorage.setItem(CATEGORIES_KEY, JSON.stringify(clean));
    window.dispatchEvent(new Event("bebo:categories-updated"));
  } catch {
    // تجاهل أخطاء امتلاء التخزين
  }
}

export function loadStockLogs(): StockTransferLog[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(STOCK_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item, idx) => normalizeStockLog(item, idx))
      .filter((item): item is StockTransferLog => item !== null);
  } catch {
    return [];
  }
}

function appendStockLog(entry: Omit<StockTransferLog, "id" | "createdAt">) {
  if (!canUseStorage()) return;
  try {
    const logs = loadStockLogs();
    const nextLogs: StockTransferLog[] = [
      {
        ...entry,
        productName: sanitizeText(entry.productName, "منتج", 140),
        actorName: sanitizeText(entry.actorName, "نظام", 80),
        actorCode: sanitizeText(entry.actorCode, "SYS", 40),
        note: sanitizeText(entry.note, "", 240),
        id: `stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      },
      ...logs,
    ].slice(0, MAX_STOCK_LOGS);
    window.localStorage.setItem(STOCK_LOGS_KEY, JSON.stringify(nextLogs));
    window.dispatchEvent(new Event("bebo:stock-logs-updated"));
  } catch {
    // تجاهل أخطاء امتلاء التخزين
  }
}

// سحب المصمم قطعة/كمية من المخزن للتحديث أو التصوير
export function designerDrawFromWarehouse(params: {
  productId: string;
  qty: number;
  actorName: string;
  actorCode: string;
  note?: string;
}): { ok: boolean; error?: string } {
  const qty = Math.floor(Number(params.qty));
  if (!qty || qty <= 0)
    return { ok: false, error: "أدخل كمية صحيحة أكبر من صفر." };

  const products = loadProducts();
  const idx = products.findIndex((p) => p.id === params.productId);
  if (idx === -1) return { ok: false, error: "المنتج غير موجود." };

  const item = products[idx];
  const available = getAvailableOnlineStock(item);
  if (qty > available) {
    return {
      ok: false,
      error: `الكمية المتاحة بالمخزن (${available}) أقل من المطلوب سحبه (${qty}).`,
    };
  }

  products[idx] = {
    ...item,
    reservedForDesigner: (item.reservedForDesigner || 0) + qty,
    updatedAt: new Date().toISOString(),
    updatedBy: sanitizeText(params.actorName, "مصمم", 80),
  };

  saveProducts(products);
  appendStockLog({
    productId: item.id,
    productName: item.name,
    qty,
    type: "DRAW_BY_DESIGNER",
    actorName: params.actorName,
    actorCode: params.actorCode,
    note: params.note || "سحب للتصوير وتحديث بيانات المنتج",
  });

  return { ok: true };
}

// إرجاع العهدة من المصمم إلى المخزن
export function designerReturnToWarehouse(params: {
  productId: string;
  qty: number;
  actorName: string;
  actorCode: string;
  note?: string;
}): { ok: boolean; error?: string } {
  const qty = Math.floor(Number(params.qty));
  if (!qty || qty <= 0)
    return { ok: false, error: "أدخل كمية صحيحة أكبر من صفر." };

  const products = loadProducts();
  const idx = products.findIndex((p) => p.id === params.productId);
  if (idx === -1) return { ok: false, error: "المنتج غير موجود." };

  const item = products[idx];
  if (qty > (item.reservedForDesigner || 0)) {
    return {
      ok: false,
      error: `الكمية المسحوبة حالياً (${item.reservedForDesigner || 0}) أقل من المرتجع.`,
    };
  }

  products[idx] = {
    ...item,
    reservedForDesigner: item.reservedForDesigner - qty,
    updatedAt: new Date().toISOString(),
    updatedBy: sanitizeText(params.actorName, "مصمم", 80),
  };

  saveProducts(products);
  appendStockLog({
    productId: item.id,
    productName: item.name,
    qty,
    type: "RETURN_TO_WAREHOUSE",
    actorName: params.actorName,
    actorCode: params.actorCode,
    note: params.note || "إرجاع المنتج للمخزن بعد انتهاء التحديث",
  });

  return { ok: true };
}

// تسوية الرصيد الفعلي في المستودع مع ضمان عدم نزول physicalStock تحت عهدة المصمم
export function adjustWarehouseStock(params: {
  productId: string;
  newPhysicalStock: number;
  actorName: string;
  actorCode: string;
  note?: string;
}): { ok: boolean; error?: string } {
  const nextPhysical = Math.floor(Number(params.newPhysicalStock));
  if (!Number.isFinite(nextPhysical) || nextPhysical < 0) {
    return { ok: false, error: "أدخل رصيدًا فعليًا صحيحًا." };
  }

  const products = loadProducts();
  const idx = products.findIndex((p) => p.id === params.productId);
  if (idx === -1) return { ok: false, error: "المنتج غير موجود." };

  const item = products[idx];
  const reserved = Math.max(0, Number(item.reservedForDesigner) || 0);
  if (nextPhysical < reserved) {
    return {
      ok: false,
      error: `الرصيد الفعلي (${nextPhysical}) لا يمكن أن يقل عن الكمية المسحوبة للمصمم (${reserved}).`,
    };
  }

  const diff = Math.abs(nextPhysical - (item.physicalStock || 0));
  products[idx] = {
    ...item,
    physicalStock: nextPhysical,
    updatedAt: new Date().toISOString(),
    updatedBy: sanitizeText(params.actorName, "أمين المخزن", 80),
  };

  saveProducts(products);
  appendStockLog({
    productId: item.id,
    productName: item.name,
    qty: diff,
    type: "WAREHOUSE_ADJUST",
    actorName: params.actorName,
    actorCode: params.actorCode,
    note: params.note || `تسوية رصيد المستودع إلى ${nextPhysical}`,
  });

  return { ok: true };
}

// خصم ذري عند البيع من الرصيد المتاح للعرض فقط (دون المساس بعهدة المصمم)
export function deductStockForSale(params: {
  productId: string;
  qty: number;
  actorName: string;
  actorCode: string;
  note?: string;
}): { ok: boolean; error?: string } {
  const qty = Math.floor(Number(params.qty));
  if (!qty || qty <= 0) {
    return { ok: false, error: "أدخل كمية صحيحة أكبر من صفر." };
  }

  const products = loadProducts();
  const idx = products.findIndex((p) => p.id === params.productId);
  if (idx === -1) return { ok: false, error: "المنتج غير موجود." };

  const item = products[idx];
  const available = getAvailableOnlineStock(item);
  if (qty > available) {
    return {
      ok: false,
      error: `الرصيد المتاح للبيع (${available}) أقل من الكمية المطلوبة (${qty}).`,
    };
  }

  products[idx] = {
    ...item,
    physicalStock: Math.max(0, (item.physicalStock || 0) - qty),
    updatedAt: new Date().toISOString(),
    updatedBy: sanitizeText(params.actorName, "نظام المبيعات", 80),
  };

  saveProducts(products);
  appendStockLog({
    productId: item.id,
    productName: item.name,
    qty,
    type: "SALE_DEDUCT",
    actorName: params.actorName,
    actorCode: params.actorCode,
    note: params.note || "خصم تلقائي بعد تأكيد البيع",
  });

  return { ok: true };
}

// تصدير واستيراد نسخة احتياطية كاملة تمهيداً للانتقال لقاعدة بيانات
export function exportAllStorageBackup(): string {
  if (!canUseStorage()) {
    return JSON.stringify({ exportedAt: new Date().toISOString(), data: {} }, null, 2);
  }
  const dump: Record<string, unknown> = {};
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith("bebo_masr_") && !BLOCKED_BACKUP_KEYS.has(key)) {
        const val = window.localStorage.getItem(key);
        try {
          dump[key] = val ? JSON.parse(val) : val;
        } catch {
          dump[key] = val;
        }
      }
    }
  } catch {
    // تجاهل أخطاء القراءة
  }
  return JSON.stringify(
    { exportedAt: new Date().toISOString(), data: dump },
    null,
    2
  );
}

export function importAllStorageBackup(
  jsonText: string
): { ok: boolean; error?: string } {
  if (!canUseStorage()) {
    return { ok: false, error: "التخزين المحلي غير متاح." };
  }
  try {
    const parsed = JSON.parse(jsonText) as { data?: unknown } | null;
    const data = parsed?.data;
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return { ok: false, error: "صيغة ملف النسخة الاحتياطية غير صحيحة." };
    }
    Object.entries(data as Record<string, unknown>).forEach(([key, value]) => {
      if (key.startsWith("bebo_masr_") && !BLOCKED_BACKUP_KEYS.has(key)) {
        try {
          window.localStorage.setItem(
            key,
            typeof value === "string" ? value : JSON.stringify(value)
          );
        } catch {
          // تجاهل أخطاء الكتابة لمفتاح فردي
        }
      }
    });
    window.dispatchEvent(new Event("bebo:products-updated"));
    window.dispatchEvent(new Event("bebo:categories-updated"));
    window.dispatchEvent(new Event("bebo:stock-logs-updated"));
    return { ok: true };
  } catch {
    return { ok: false, error: "فشل قراءة ملف JSON." };
  }
}
