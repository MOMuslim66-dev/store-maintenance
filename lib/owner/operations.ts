// أدوات المالك التشغيلية (الوحدات 1–6):
// 1) نبض اليوم: صافي ربح حقيقي ومقارنات + كاش الخزنة مقابل المحافظ.
// 2) الخزنة والمصروفات النثرية.
// 3) رادار الصيانة والضمان.
// 4) ذكاء المخزون وقطع الغيار (تنبيهات الحد الأدنى + الراكد + خصم القطع المستهلكة).
// 5) CRM مبسّط (عملاء VIP + فلتر العملاء المنقطعين).
// 6) أدوات المالك اليومية (سجل الإجراءات الحساسة + تقرير نهاية الوردية + حاسبة التسعير).
//
// كل الدوال تقرأ من نفس مفاتيح localStorage التي تستخدمها لوحة الإدارة والمتجر
// (بدون تعديلها) حتى يمكن نقلها لاحقًا إلى API/DB بنفس العقود.

import { getOrders } from "@/lib/ordersStorage";
import { getSalesLedger, getSparePartsInventory, saveSparePartsInventory, getAccessoriesInventory } from "@/lib/staffSystem";
import { getProducts } from "@/lib/storeStorage";
import { getAllTickets, type Ticket } from "@/lib/ticketsStorage";
import { getCustomers } from "@/lib/customerAuth";
import { getAuditLogs, getStaffUsers, getWorkSessions, type AuditLogEntry } from "@/lib/authStorage";
import { getDesignerConfig } from "@/lib/designerConfig";
import { isPiiMaskingEnabled } from "@/lib/owner/architecture";

const EXPENSES_KEY = "bebo_masr_expenses_v1";
const EXPENSES_EVENT = "expenses-updated";
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
export const LATE_TICKET_HOURS = 48;
export const DEAD_STOCK_DAYS = 60;
export const LAPSED_CUSTOMER_DAYS = 45;

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function readJson<T>(key: string, fallback: T): T {
  if (!canUseStorage()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown, eventName?: string): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    if (eventName) window.dispatchEvent(new Event(eventName));
  } catch {
    // تجاهل امتلاء التخزين
  }
}

function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

/** تحويل الأرقام العربية والأرقام الهندية إلى أرقام لاتينية. */
export function toLatinDigits(value: string): string {
  return String(value || "")
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/** تحليل مرن للتواريخ المخزنة (ISO / YYYY-MM-DD / DD/MM/YYYY / نص عربي ar-EG). */
export function parseFlexibleDate(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;
  let text = toLatinDigits(value).trim();
  if (!text) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const ms = Date.parse(`${text}T12:00:00`);
    return Number.isFinite(ms) ? ms : null;
  }
  text = text
    .replace(/ص\b/g, "AM")
    .replace(/م\b/g, "PM")
    .replace(/،/g, ",")
    .replace(/\u200f|\u200e/g, "");
  // صيغة ar-EG الشائعة: D/M/YYYY [, HH:MM[:SS] [AM|PM]]
  const dmy = text.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s*,?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i
  );
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    let hour = dmy[4] ? Number(dmy[4]) : 12;
    const min = dmy[5] ? Number(dmy[5]) : 0;
    const sec = dmy[6] ? Number(dmy[6]) : 0;
    const ampm = dmy[7]?.toUpperCase();
    if (ampm === "PM" && hour < 12) hour += 12;
    if (ampm === "AM" && hour === 12) hour = 0;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const dt = new Date(year, month - 1, day, hour, min, sec);
      const ms = dt.getTime();
      if (Number.isFinite(ms)) return ms;
    }
  }
  const ms = Date.parse(text);
  return Number.isFinite(ms) ? ms : null;
}

export function startOfDayMs(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function dateKeyOf(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/* ============================ 2) الخزنة والمصروفات النثرية ============================ */

export interface ExpenseEntry {
  id: string;
  label: string;
  amount: number;
  category: string;
  note: string;
  createdAtMs: number;
  createdAt: string;
}

export const EXPENSE_CATEGORIES = [
  "مستلزمات",
  "مواصلات",
  "كهرباء وفواتير",
  "ضيافة",
  "صيانة",
  "أخرى",
] as const;

export function getExpenses(): ExpenseEntry[] {
  const raw = readJson<unknown>(EXPENSES_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const e = item as Partial<ExpenseEntry>;
      const amount = Math.max(0, Number(e.amount) || 0);
      const createdAtMs =
        typeof e.createdAtMs === "number" && Number.isFinite(e.createdAtMs)
          ? e.createdAtMs
          : parseFlexibleDate(e.createdAt) ?? Date.now();
      return {
        id: typeof e.id === "string" && e.id ? e.id : `exp-${createdAtMs}`,
        label: String(e.label || "مصروف").slice(0, 120),
        amount,
        category: String(e.category || "أخرى").slice(0, 60),
        note: String(e.note || "").slice(0, 240),
        createdAtMs,
        createdAt:
          typeof e.createdAt === "string" && e.createdAt
            ? e.createdAt
            : new Date(createdAtMs).toLocaleString("ar-EG"),
      } satisfies ExpenseEntry;
    })
    .filter((e): e is ExpenseEntry => e !== null)
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export function addExpense(input: {
  label: string;
  amount: number;
  category?: string;
  note?: string;
  createdAtMs?: number;
}): ExpenseEntry | null {
  const label = String(input.label || "").trim().slice(0, 120);
  const amount = Math.max(0, Number(input.amount) || 0);
  if (!label || amount <= 0) return null;
  const now = input.createdAtMs ?? Date.now();
  const entry: ExpenseEntry = {
    id: `exp-${now}-${Math.random().toString(36).slice(2, 6)}`,
    label,
    amount: round2(amount),
    category: EXPENSE_CATEGORIES.includes(input.category as (typeof EXPENSE_CATEGORIES)[number])
      ? String(input.category)
      : "أخرى",
    note: String(input.note || "").trim().slice(0, 240),
    createdAtMs: now,
    createdAt: new Date(now).toLocaleString("ar-EG"),
  };
  writeJson(EXPENSES_KEY, [entry, ...getExpenses()].slice(0, 2000), EXPENSES_EVENT);
  // إشعار الويبهوكس (إن وُجد ويبهوك مفعّل مشترك في حدث المصروفات)
  if (typeof window !== "undefined") {
    void import("@/lib/owner/architecture")
      .then((mod) =>
        mod.enqueueWebhookEvent("expense.added", {
          label: entry.label,
          amount: entry.amount,
          category: entry.category,
        })
      )
      .catch(() => {});
  }
  return entry;
}

export function deleteExpense(id: string): void {
  writeJson(
    EXPENSES_KEY,
    getExpenses().filter((e) => e.id !== id),
    EXPENSES_EVENT
  );
}

export function expensesInRange(fromMs: number, toMs: number): ExpenseEntry[] {
  return getExpenses().filter((e) => e.createdAtMs >= fromMs && e.createdAtMs <= toMs);
}

export function monthlyExpenseReport(monthKey: string): {
  monthKey: string;
  total: number;
  count: number;
  byCategory: { category: string; total: number; count: number }[];
} {
  const entries = getExpenses().filter((e) => dateKeyOf(e.createdAtMs).startsWith(monthKey));
  const map = new Map<string, { total: number; count: number }>();
  let total = 0;
  for (const e of entries) {
    total += e.amount;
    const cur = map.get(e.category) || { total: 0, count: 0 };
    cur.total += e.amount;
    cur.count += 1;
    map.set(e.category, cur);
  }
  return {
    monthKey,
    total: round2(total),
    count: entries.length,
    byCategory: Array.from(map.entries())
      .map(([category, v]) => ({ category, total: round2(v.total), count: v.count }))
      .sort((a, b) => b.total - a.total),
  };
}

/* ============================ 1) نبض اليوم ============================ */

export interface DayStats {
  dateKey: string;
  sales: number;
  maintenance: number;
  revenue: number;
  cogs: number;
  commissions: number;
  returnsCount: number;
  returnsValue: number;
  expenses: number;
  netProfit: number;
  ordersCount: number;
  deliveredTickets: number;
  cashInDrawer: number;
  wallets: number;
}

function productCostMap(): Map<string, number> {
  const map = new Map<string, number>();
  for (const p of getProducts()) {
    const cost =
      typeof p.wholesalePrice === "number" && p.wholesalePrice > 0
        ? p.wholesalePrice
        : p.price * 0.75;
    map.set(String(p.id), cost);
    map.set(p.name.trim().toLowerCase(), cost);
  }
  return map;
}

export function computeDayStats(dayMs: number): DayStats {
  const from = startOfDayMs(dayMs);
  const to = from + DAY_MS - 1;
  const inRange = (ms: number | null) => ms !== null && ms >= from && ms <= to;
  const costs = productCostMap();

  // طلبات المتجر
  let sales = 0;
  let ordersCogs = 0;
  let ordersCount = 0;
  let cashInDrawer = 0;
  let wallets = 0;
  for (const order of getOrders()) {
    if (order.status === "cancelled") continue;
    if (!inRange(order.createdAtMs)) continue;
    ordersCount += 1;
    sales += order.total;
    for (const item of order.items) {
      const cost =
        costs.get(String(item.productId)) ??
        costs.get(item.name.trim().toLowerCase()) ??
        item.unitPrice * 0.75;
      ordersCogs += cost * item.qty;
    }
    if (order.paymentMethod === "cash_on_delivery") cashInDrawer += order.total;
    else wallets += order.total;
  }

  // سجل المبيعات (سيلز / عمولات)
  let ledgerSales = 0;
  let ledgerCogs = 0;
  let commissions = 0;
  for (const entry of getSalesLedger()) {
    const ms = parseFlexibleDate(entry.createdAt);
    if (!inRange(ms)) continue;
    ledgerSales += Number(entry.amount) || 0;
    ledgerCogs += (Number(entry.amount) || 0) * 0.75;
    if (entry.status === "confirmed") commissions += Number(entry.commissionAmount) || 0;
    cashInDrawer += Number(entry.amount) || 0;
  }

  // صيانة: التذاكر المسلّمة في هذا اليوم
  let maintenance = 0;
  let deliveredTickets = 0;
  for (const t of Object.values(getAllTickets())) {
    if (!String(t.status || "").includes("تم التسليم")) continue;
    const ms = parseFlexibleDate(t.updatedAt);
    if (!inRange(ms)) continue;
    deliveredTickets += 1;
    maintenance += Math.max(0, Number(t.repairCost) || 0);
  }
  cashInDrawer += maintenance;

  // مرتجعات المبيعات (ليس لها قيمة نقدية مسجّلة حاليًا؛ تُحسب عددًا فقط)
  let returnsCount = 0;
  const returnsRaw = readJson<unknown[]>("bebo_masr_sales_returns_v1", []);
  if (Array.isArray(returnsRaw)) {
    for (const r of returnsRaw) {
      if (!r || typeof r !== "object") continue;
      const rec = r as { createdAt?: string };
      if (inRange(parseFlexibleDate(rec.createdAt))) returnsCount += 1;
    }
  }

  // مصروفات نثرية
  let expenses = 0;
  for (const e of getExpenses()) {
    if (inRange(e.createdAtMs)) expenses += e.amount;
  }

  const revenue = sales + ledgerSales + maintenance;
  const cogs = ordersCogs + ledgerCogs;
  const returnsValue = 0;
  const netProfit = revenue - (cogs + commissions + returnsValue + expenses);
  // الكاش بالخزنة بعد خصم المصروفات النثرية (المدفوعة نقدًا)
  const cashNet = cashInDrawer - expenses;

  return {
    dateKey: dateKeyOf(from),
    sales: round2(sales + ledgerSales),
    maintenance: round2(maintenance),
    revenue: round2(revenue),
    cogs: round2(cogs),
    commissions: round2(commissions),
    returnsCount,
    returnsValue,
    expenses: round2(expenses),
    netProfit: round2(netProfit),
    ordersCount,
    deliveredTickets,
    cashInDrawer: round2(cashNet),
    wallets: round2(wallets),
  };
}

export function pctChange(current: number, previous: number): number | null {
  if (!Number.isFinite(previous) || previous === 0) return null;
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}

export interface DailyPulse {
  today: DayStats;
  yesterday: DayStats;
  lastWeek: DayStats;
  netDeltaVsYesterday: number | null;
  netDeltaVsLastWeek: number | null;
  revenueDeltaVsYesterday: number | null;
  revenueDeltaVsLastWeek: number | null;
}

export function getDailyPulse(nowMs = Date.now()): DailyPulse {
  const today = computeDayStats(nowMs);
  const yesterday = computeDayStats(nowMs - DAY_MS);
  const lastWeek = computeDayStats(nowMs - 7 * DAY_MS);
  return {
    today,
    yesterday,
    lastWeek,
    netDeltaVsYesterday: pctChange(today.netProfit, yesterday.netProfit),
    netDeltaVsLastWeek: pctChange(today.netProfit, lastWeek.netProfit),
    revenueDeltaVsYesterday: pctChange(today.revenue, yesterday.revenue),
    revenueDeltaVsLastWeek: pctChange(today.revenue, lastWeek.revenue),
  };
}

/* ============================ 3) رادار الصيانة والضمان ============================ */

export interface RadarTicket {
  id: string;
  device: string;
  status: string;
  branchId: string;
  technicianCode: string;
  serialOrImei: string;
  note: string;
  updatedAt: string;
  repairCost: number;
  ageHours: number;
  overdue: boolean;
  readyForPickup: boolean;
  whatsappUrl: string;
}

function ticketWhatsappUrl(t: Ticket): string {
  const name = getDesignerConfig().theme.whatsappNumber;
  const text = encodeURIComponent(
    `مرحبًا، جهازك ${t.device} (تذكرة #${t.id}) جاهز للاستلام من مركز الصيانة.`
  );
  const digits = String(name || "").replace(/[^\d]/g, "");
  // لو رقم المتجر غير مضبوط نستخدم wa.me بدون رقم لاختيار جهة الاتصال.
  return digits && digits !== "201000000000"
    ? `https://wa.me/${digits}?text=${text}`
    : `https://wa.me/?text=${text}`;
}

function ticketAgeHours(updatedAt: string, nowMs: number): number {
  const ms = parseFlexibleDate(updatedAt);
  if (ms === null) return 0;
  return Math.max(0, (nowMs - ms) / HOUR_MS);
}

export function buildMaintenanceRadar(nowMs = Date.now()): {
  lateTickets: RadarTicket[];
  readyForPickup: RadarTicket[];
  openTicketsCount: number;
} {
  const all = Object.values(getAllTickets());
  const items: RadarTicket[] = all.map((t) => {
    const age = ticketAgeHours(t.updatedAt, nowMs);
    const delivered = String(t.status || "").includes("تم التسليم");
    const ready = String(t.status || "").includes("جاهز");
    return {
      id: t.id,
      device: t.device,
      status: t.status,
      branchId: t.branchId || "BR-01",
      technicianCode: t.technicianCode || "-",
      serialOrImei: t.serialOrImei || "",
      note: t.note || "",
      updatedAt: t.updatedAt || "",
      repairCost: Math.max(0, Number(t.repairCost) || 0),
      ageHours: Math.round(age),
      overdue: !delivered && !ready && age > LATE_TICKET_HOURS,
      readyForPickup: ready && !delivered,
      whatsappUrl: ticketWhatsappUrl(t),
    };
  });
  return {
    lateTickets: items.filter((t) => t.overdue).sort((a, b) => b.ageHours - a.ageHours),
    readyForPickup: items.filter((t) => t.readyForPickup).sort((a, b) => b.ageHours - a.ageHours),
    openTicketsCount: items.filter((t) => !String(t.status).includes("تم التسليم")).length,
  };
}

export interface WarrantyLookupResult {
  ticketId: string;
  device: string;
  serialOrImei: string;
  status: string;
  updatedAt: string;
  warrantyDays: number;
  remainingDays: number | null;
  warrantyStatus: "active" | "expired" | "unknown";
}

export function lookupWarranty(query: string, nowMs = Date.now()): WarrantyLookupResult[] {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return [];
  const qDigits = q.replace(/\D/g, "");
  const results: WarrantyLookupResult[] = [];
  for (const t of Object.values(getAllTickets())) {
    const hay = `${t.id} ${t.device} ${t.serialOrImei || ""} ${t.technicianCode || ""}`.toLowerCase();
    const serialDigits = (t.serialOrImei || "").replace(/\D/g, "");
    const phoneMatch = qDigits.length >= 7 && serialDigits && serialDigits.includes(qDigits);
    if (!hay.includes(q) && !phoneMatch && t.id.toLowerCase() !== q) continue;
    const days = Math.max(0, Number(t.warrantyDays) || 0);
    const updatedMs = parseFlexibleDate(t.updatedAt);
    let remainingDays: number | null = null;
    let warrantyStatus: WarrantyLookupResult["warrantyStatus"] = "unknown";
    if (days > 0 && updatedMs !== null) {
      const elapsed = Math.floor((nowMs - updatedMs) / DAY_MS);
      remainingDays = days - elapsed;
      warrantyStatus = remainingDays >= 0 ? "active" : "expired";
    }
    results.push({
      ticketId: t.id,
      device: t.device,
      serialOrImei: t.serialOrImei || "",
      status: t.status,
      updatedAt: t.updatedAt || "",
      warrantyDays: days,
      remainingDays,
      warrantyStatus,
    });
  }
  return results.sort((a, b) => a.ticketId.localeCompare(b.ticketId));
}

/* ============================ 4) ذكاء المخزون وقطع الغيار ============================ */

export interface LowStockRow {
  name: string;
  category: string;
  quantity: number;
  minStock: number;
  source: "قطع غيار" | "إكسسوارات" | "المتجر";
}

export interface DeadStockRow {
  name: string;
  category: string;
  quantity: number;
  unitValue: number;
  stockValue: number;
  lastSoldAt: number | null;
  daysIdle: number | null;
}

export function buildInventoryInsights(nowMs = Date.now()): {
  lowStock: LowStockRow[];
  deadStock: DeadStockRow[];
  deadStockValue: number;
  totalLowStock: number;
} {
  const lowStock: LowStockRow[] = [];
  const pushLow = (
    name: string,
    category: string,
    quantity: number,
    minStock: number,
    source: LowStockRow["source"]
  ) => {
    const min = minStock > 0 ? minStock : 3;
    if (quantity <= min) {
      lowStock.push({ name, category: category || "غير مصنّف", quantity, minStock: min, source });
    }
  };
  for (const item of getSparePartsInventory()) {
    pushLow(item.name, item.category, Number(item.quantity) || 0, Number(item.minStock) || 0, "قطع غيار");
  }
  for (const item of getAccessoriesInventory()) {
    pushLow(item.name, item.category, Number(item.quantity) || 0, Number(item.minStock) || 0, "إكسسوارات");
  }
  for (const p of getProducts()) {
    pushLow(p.name, p.category, Number(p.quantity) || 0, Number(p.minStock) || 0, "المتجر");
  }
  lowStock.sort((a, b) => a.quantity - b.quantity || a.name.localeCompare(b.name, "ar"));

  // آخر عملية بيع لكل صنف (طلبات المتجر + سجل المبيعات)
  const lastSold = new Map<string, number>();
  const norm = (s: string) => s.trim().toLowerCase();
  for (const order of getOrders()) {
    if (order.status === "cancelled") continue;
    for (const item of order.items) {
      const key = norm(item.name);
      const prev = lastSold.get(key) ?? 0;
      if (order.createdAtMs > prev) lastSold.set(key, order.createdAtMs);
    }
  }
  for (const sale of getSalesLedger()) {
    const ms = parseFlexibleDate(sale.createdAt);
    if (ms === null) continue;
    const key = norm(sale.itemName);
    const prev = lastSold.get(key) ?? 0;
    if (ms > prev) lastSold.set(key, ms);
  }

  // الأصناف الراكدة: موجودة بكمية > 0 ولم تُبع خلال DEAD_STOCK_DAYS يومًا
  const deadMap = new Map<string, DeadStockRow>();
  const consider = (name: string, category: string, quantity: number, unitValue: number) => {
    if (quantity <= 0) return;
    const key = norm(name);
    const last = lastSold.get(key) ?? null;
    const daysIdle = last === null ? null : Math.floor((nowMs - last) / DAY_MS);
    if (daysIdle !== null && daysIdle < DEAD_STOCK_DAYS) return;
    const existing = deadMap.get(key);
    if (existing) {
      existing.quantity += quantity;
      existing.stockValue = round2(existing.quantity * existing.unitValue);
      return;
    }
    deadMap.set(key, {
      name,
      category: category || "غير مصنّف",
      quantity,
      unitValue: round2(unitValue),
      stockValue: round2(quantity * unitValue),
      lastSoldAt: last,
      daysIdle,
    });
  };
  for (const item of getAccessoriesInventory()) {
    consider(item.name, item.category, Number(item.quantity) || 0, Number(item.wholesalePrice) || Number(item.retailPrice) || 0);
  }
  for (const item of getSparePartsInventory()) {
    consider(item.name, item.category, Number(item.quantity) || 0, Number(item.wholesalePrice) || Number(item.retailPrice) || 0);
  }
  for (const p of getProducts()) {
    const value = Number(p.wholesalePrice) || Number(p.price) * 0.75 || 0;
    consider(p.name, p.category, Number(p.quantity) || 0, value);
  }

  const deadStock = Array.from(deadMap.values()).sort((a, b) => b.stockValue - a.stockValue);
  return {
    lowStock,
    deadStock,
    deadStockValue: round2(deadStock.reduce((sum, d) => sum + d.stockValue, 0)),
    totalLowStock: lowStock.length,
  };
}

export interface PartDeductionResult {
  name: string;
  requested: number;
  deducted: number;
  remaining: number;
  matched: boolean;
}

/**
 * خصم قطع الغيار المستهلكة تلقائيًا من مخزون قطع الغيار عند حفظ تذكرة صيانة.
 * نص القطع المدعوم: "شاشة iPhone 13 x1, بطارية x2" أو "شاشة * 1 + بطارية".
 */
export function deductSparePartsFromText(partsText: string, reference = ""): PartDeductionResult[] {
  const text = String(partsText || "").trim();
  if (!text) return [];
  const inventory = getSparePartsInventory();
  if (inventory.length === 0) return [];

  const tokens = text
    .split(/[,،\n+]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const results: PartDeductionResult[] = [];
  const nextInventory = inventory.map((it) => ({ ...it }));
  let changed = false;

  for (const token of tokens) {
    const m = /^(.*?)(?:\s*[xX×*]\s*)(\d+)\s*$/.exec(token);
    const rawName = (m ? m[1] : token).replace(/\s+/g, " ").trim();
    const qty = Math.max(1, Math.floor(Number(m?.[2] || 1)));
    if (!rawName) continue;
    const key = rawName.toLowerCase();
    const match =
      nextInventory.find((it) => it.name.trim().toLowerCase() === key) ||
      nextInventory.find(
        (it) =>
          it.name.trim().toLowerCase().includes(key) ||
          key.includes(it.name.trim().toLowerCase())
      );
    if (!match) {
      results.push({ name: rawName, requested: qty, deducted: 0, remaining: 0, matched: false });
      continue;
    }
    const before = Math.max(0, Math.floor(Number(match.quantity) || 0));
    const deducted = Math.min(before, qty);
    match.quantity = before - deducted;
    match.updatedAt = new Date().toLocaleString("ar-EG");
    if (deducted > 0) changed = true;
    results.push({
      name: match.name,
      requested: qty,
      deducted,
      remaining: match.quantity,
      matched: true,
    });
  }

  if (changed) {
    saveSparePartsInventory(nextInventory);
    if (typeof window !== "undefined" && reference) {
      try {
        const logs = readJson<unknown[]>("bebo_masr_stock_deductions_v1", []);
        const list = Array.isArray(logs) ? logs : [];
        list.unshift({
          at: new Date().toLocaleString("ar-EG"),
          atMs: Date.now(),
          reference,
          parts: results.filter((r) => r.deducted > 0),
        });
        writeJson("bebo_masr_stock_deductions_v1", list.slice(0, 300));
      } catch {
        // تجاهل
      }
    }
  }
  return results;
}

/* ============================ 5) CRM مبسّط ============================ */

export interface CustomerInsight {
  id: string;
  name: string;
  phone: string;
  email: string;
  ordersCount: number;
  totalSpend: number;
  repairsCount: number;
  lastActivityMs: number | null;
  daysSinceLastActivity: number | null;
  tier: "VIP" | "منقطع" | "جديد" | "عادي";
  isVip: boolean;
  isLapsed: boolean;
}

export function buildCustomerInsights(nowMs = Date.now()): {
  customers: CustomerInsight[];
  vipCustomers: CustomerInsight[];
  lapsedCustomers: CustomerInsight[];
} {
  const orders = getOrders();
  const allTickets = getAllTickets();
  const mask = isPiiMaskingEnabled();
  const list: CustomerInsight[] = getCustomers().map((c) => {
    const phoneDigits = c.phone.replace(/\D/g, "");
    const myOrders = orders.filter(
      (o) =>
        o.status !== "cancelled" &&
        (o.customerId === c.id ||
          (phoneDigits.length >= 7 && o.customerPhone.replace(/\D/g, "").endsWith(phoneDigits)))
    );
    const totalSpend = myOrders.reduce((sum, o) => sum + o.total, 0);
    const ordersLast = myOrders.reduce((max, o) => Math.max(max, o.createdAtMs), 0);
    const ticketDates = (c.ticketCodes || [])
      .map((code) => allTickets[code])
      .filter(Boolean)
      .map((t) => parseFlexibleDate(t.updatedAt) ?? 0);
    const repairsLast = ticketDates.reduce((max, ms) => Math.max(max, ms), 0);
    const createdMs = parseFlexibleDate(c.createdAt) ?? 0;
    const lastActivityMs = Math.max(ordersLast, repairsLast, createdMs) || null;
    const daysSince = lastActivityMs ? Math.floor((nowMs - lastActivityMs) / DAY_MS) : null;
    const repairsCount = (c.ticketCodes || []).length;
    const isVip = totalSpend >= 5000 || repairsCount >= 3 || totalSpend + repairsCount * 800 >= 8000;
    const isLapsed =
      !isVip && daysSince !== null && daysSince >= LAPSED_CUSTOMER_DAYS && (myOrders.length > 0 || repairsCount > 0);
    const tier: CustomerInsight["tier"] = isVip
      ? "VIP"
      : isLapsed
        ? "منقطع"
        : myOrders.length === 0 && repairsCount === 0
          ? "جديد"
          : "عادي";
    return {
      id: c.id,
      name: c.name,
      phone: mask ? maskPhone(c.phone) : c.phone,
      email: mask ? maskEmail(c.email) : c.email,
      ordersCount: myOrders.length,
      totalSpend: round2(totalSpend),
      repairsCount,
      lastActivityMs,
      daysSinceLastActivity: daysSince,
      tier,
      isVip,
      isLapsed,
    };
  });
  return {
    customers: list.sort((a, b) => b.totalSpend - a.totalSpend),
    vipCustomers: list.filter((c) => c.isVip).sort((a, b) => b.totalSpend - a.totalSpend),
    lapsedCustomers: list
      .filter((c) => c.isLapsed)
      .sort((a, b) => (b.daysSinceLastActivity ?? 0) - (a.daysSinceLastActivity ?? 0)),
  };
}

/* ============================ 6) أدوات المالك اليومية ============================ */

export type SensitiveCategory = "price_edit" | "delete" | "status_change" | "design" | "other";

export interface SensitiveActionRow {
  id: string;
  category: SensitiveCategory;
  categoryLabel: string;
  action: string;
  target: string;
  staffName: string;
  employeeCode: string;
  createdAt: string;
  ts: number;
}

const SENSITIVE_LABELS: Record<SensitiveCategory, string> = {
  price_edit: "تعديل سعر/منتج",
  delete: "حذف بيانات",
  status_change: "تغيير حالة",
  design: "تعديل تصميم/هوية",
  other: "إجراء حساس",
};

export function classifySensitiveAction(action: string): SensitiveCategory | null {
  const a = String(action || "");
  if (/حذف|مسح|إزالة/.test(a)) return "delete";
  if (/سعر|منتج|خصم|عرض سعر/.test(a)) return "price_edit";
  if (/حالة|تذكرة|اعتماد|رفض|مرتجع|عمولة|وردية/.test(a)) return "status_change";
  if (/تصميم|هوية|شعار|لون|خلفية|نشر/.test(a)) return "design";
  return null;
}

export function getSensitiveActions(limit = 100): SensitiveActionRow[] {
  const rows: SensitiveActionRow[] = [];
  for (const entry of getAuditLogs() as AuditLogEntry[]) {
    const cat = classifySensitiveAction(entry.action);
    if (!cat) continue;
    const ts = typeof entry.ts === "number" ? entry.ts : parseFlexibleDate(entry.createdAt) ?? 0;
    rows.push({
      id: entry.id,
      category: cat,
      categoryLabel: SENSITIVE_LABELS[cat],
      action: entry.action,
      target: entry.target,
      staffName: entry.staffName,
      employeeCode: entry.employeeCode,
      createdAt: entry.createdAt,
      ts,
    });
  }
  return rows.sort((a, b) => b.ts - a.ts).slice(0, Math.max(1, limit));
}

export interface ShiftReport {
  generatedAt: string;
  dateKey: string;
  stats: DayStats;
  openTickets: number;
  lateTickets: number;
  readyTickets: number;
  lowStockCount: number;
  sensitiveActionsCount: number;
  activeSessions: { staffName: string; employeeCode: string; loginAt: string; durationMinutes: number }[];
  totalStaff: number;
  totalBranches: number;
  text: string;
  csv: string;
}

export function buildShiftReport(nowMs = Date.now()): ShiftReport {
  const stats = computeDayStats(nowMs);
  const radar = buildMaintenanceRadar(nowMs);
  const inventory = buildInventoryInsights(nowMs);
  const actions = getSensitiveActions(200).filter((a) => a.ts >= startOfDayMs(nowMs));
  const sessions = getWorkSessions()
    .filter((s) => s.status === "active")
    .map((s) => ({
      staffName: s.staffName,
      employeeCode: s.employeeCode,
      loginAt: s.loginAt,
      durationMinutes: s.durationMinutes,
    }));
  const staff = getStaffUsers();

  const lines = [
    `تقرير نهاية الوردية — ${stats.dateKey}`,
    `وقت الإنشاء: ${new Date(nowMs).toLocaleString("ar-EG")}`,
    "",
    "— الملخص المالي —",
    `مبيعات المتجر + السيلز: ${stats.sales} ج.م (طلبات: ${stats.ordersCount})`,
    `إيراد الصيانة (تذاكر مسلّمة): ${stats.maintenance} ج.م (${stats.deliveredTickets} تذكرة)`,
    `إجمالي الإيراد: ${stats.revenue} ج.م`,
    `تكلفة البضاعة/القطع: ${stats.cogs} ج.م`,
    `العمولات المستحقة: ${stats.commissions} ج.م`,
    `المصروفات النثرية: ${stats.expenses} ج.م`,
    `صافي الربح: ${stats.netProfit} ج.م`,
    `الكاش بالخزنة (بعد المصروفات): ${stats.cashInDrawer} ج.م`,
    `المحافظ والتحويلات: ${stats.wallets} ج.م`,
    `مرتجعات مسجّلة اليوم: ${stats.returnsCount}`,
    "",
    "— الصيانة —",
    `تذاكر مفتوحة: ${radar.openTicketsCount} • متأخرة > 48 ساعة: ${radar.lateTickets.length} • جاهزة للاستلام: ${radar.readyForPickup.length}`,
    "",
    "— المخزون —",
    `أصناف تحت الحد الأدنى: ${inventory.lowStock.length} • قيمة المخزون الراكد: ${inventory.deadStockValue} ج.م`,
    "",
    "— الفريق —",
    `إجمالي الموظفين: ${staff.length} • الفروع: ${getBranchesCount()} • جلسات نشطة الآن: ${sessions.length}`,
    ...sessions.map((s) => `  • ${s.staffName} (${s.employeeCode}) — دخول ${s.loginAt}`),
    "",
    "— الإجراءات الحساسة اليوم —",
    `العدد: ${actions.length}`,
    ...actions.slice(0, 15).map((a) => `  • [${a.categoryLabel}] ${a.staffName}: ${a.action} — ${a.target}`),
  ];

  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csvRows: string[][] = [
    ["البند", "القيمة"],
    ["التاريخ", stats.dateKey],
    ["مبيعات المتجر والسيلز", String(stats.sales)],
    ["إيراد الصيانة", String(stats.maintenance)],
    ["إجمالي الإيراد", String(stats.revenue)],
    ["تكلفة البضاعة والقطع", String(stats.cogs)],
    ["العمولات", String(stats.commissions)],
    ["المصروفات النثرية", String(stats.expenses)],
    ["صافي الربح", String(stats.netProfit)],
    ["الكاش بالخزنة", String(stats.cashInDrawer)],
    ["المحافظ والتحويلات", String(stats.wallets)],
    ["تذاكر مفتوحة", String(radar.openTicketsCount)],
    ["تذاكر متأخرة", String(radar.lateTickets.length)],
    ["جاهزة للاستلام", String(radar.readyForPickup.length)],
    ["أصناف تحت الحد الأدنى", String(inventory.lowStock.length)],
    ["قيمة المخزون الراكد", String(inventory.deadStockValue)],
    ["إجراءات حساسة اليوم", String(actions.length)],
  ];

  return {
    generatedAt: new Date(nowMs).toLocaleString("ar-EG"),
    dateKey: stats.dateKey,
    stats,
    openTickets: radar.openTicketsCount,
    lateTickets: radar.lateTickets.length,
    readyTickets: radar.readyForPickup.length,
    lowStockCount: inventory.lowStock.length,
    sensitiveActionsCount: actions.length,
    activeSessions: sessions,
    totalStaff: staff.length,
    totalBranches: getBranchesCount(),
    text: lines.join("\n"),
    csv: "\uFEFF" + csvRows.map((r) => r.map(esc).join(",")).join("\r\n"),
  };
}

function getBranchesCount(): number {
  const raw = readJson<unknown[]>("bebo_masr_branches_v1", []);
  if (!Array.isArray(raw)) return 0;
  return raw.filter((b) => b && typeof b === "object" && (b as { id?: string }).id !== "ALL").length;
}

/* ------------------------------ حاسبة التسعير ------------------------------ */

export interface PricingInput {
  wholesale: number;
  commissionPct: number;
  otherExpenses: number;
  marginPct: number;
}

export interface PricingResult {
  sellingPrice: number;
  commissionAmount: number;
  totalCost: number;
  netProfit: number;
  effectiveMarginPct: number;
  breakEvenPrice: number;
  valid: boolean;
}

/**
 * حاسبة التسعير: تحسب سعر البيع الذي يحقق هامش الربح المطلوب بعد العمولة والمصروفات.
 * sellingPrice = (wholesale + otherExpenses) / (1 - margin% - commission%)
 */
export function calcPricing(input: PricingInput): PricingResult {
  const wholesale = Math.max(0, Number(input.wholesale) || 0);
  const commissionPct = Math.min(95, Math.max(0, Number(input.commissionPct) || 0));
  const otherExpenses = Math.max(0, Number(input.otherExpenses) || 0);
  const marginPct = Math.min(95, Math.max(0, Number(input.marginPct) || 0));
  const denom = 1 - (commissionPct + marginPct) / 100;
  const valid = denom > 0.01 && wholesale + otherExpenses > 0;
  const sellingPrice = valid ? (wholesale + otherExpenses) / denom : 0;
  const commissionAmount = (sellingPrice * commissionPct) / 100;
  const baseCost = wholesale + otherExpenses;
  const netProfit = sellingPrice - baseCost - commissionAmount;
  const breakEvenPrice = commissionPct < 100 ? baseCost / (1 - commissionPct / 100) : 0;
  return {
    sellingPrice: Math.ceil(sellingPrice),
    commissionAmount: round2(commissionAmount),
    totalCost: round2(baseCost + commissionAmount),
    netProfit: round2(netProfit),
    effectiveMarginPct: sellingPrice > 0 ? Math.round((netProfit / sellingPrice) * 1000) / 10 : 0,
    breakEvenPrice: Math.ceil(breakEvenPrice),
    valid,
  };
}

/* ------------------------------ PII Masking ------------------------------ */

export function maskPhone(phone: string): string {
  const digits = String(phone || "").replace(/\s+/g, "");
  if (digits.length <= 4) return digits ? "••••" : "";
  return `${digits.slice(0, 4)}••••${digits.slice(-2)}`;
}

export function maskEmail(email: string): string {
  const value = String(email || "").trim();
  const at = value.indexOf("@");
  if (at <= 1) return value ? "•••" : "";
  return `${value.slice(0, 2)}•••${value.slice(at)}`;
}

export { EXPENSES_EVENT, EXPENSES_KEY };
