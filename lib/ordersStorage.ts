// سجل طلبات المتجر (يُستخدم في «طلباتي» داخل لوحة حساب العميل).
// حاليًا التخزين محلي في المتصفح (localStorage) مثل باقي النظام، وقابل للنقل
// إلى جدول Orders على السيرفر لاحقًا بنفس الواجهات.

export type PaymentMethod =
  | "cash_on_delivery"
  | "bank_transfer"
  | "vodafone_cash"
  | "instapay"
  | "whatsapp";

export const PAYMENT_METHODS: PaymentMethod[] = [
  "cash_on_delivery",
  "bank_transfer",
  "vodafone_cash",
  "instapay",
  "whatsapp",
];

export const ORDERS_KEY = "bebo_masr_orders_v1";
export const ORDERS_UPDATED_EVENT = "orders-updated";

export type OrderStatus = "new" | "processing" | "completed" | "cancelled";

export interface OrderItem {
  productId: number;
  name: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

export interface StoreOrder {
  id: string;
  orderNumber: string;
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  items: OrderItem[];
  total: number;
  currency: string;
  paymentMethod: PaymentMethod;
  note: string;
  status: OrderStatus;
  createdAt: string;
  createdAtMs: number;
}

export interface CreateOrderInput {
  customerId?: string | null;
  customerName?: string;
  customerPhone?: string;
  items: { productId: number; name: string; qty: number; unitPrice: number }[];
  currency?: string;
  paymentMethod?: PaymentMethod;
  note?: string;
}

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function cleanText(value: unknown, max: number, fallback = ""): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value.replace(/[\r\n]+/g, " ").trim().slice(0, max);
  return cleaned || fallback;
}

function isPaymentMethod(value: unknown): value is PaymentMethod {
  return typeof value === "string" && (PAYMENT_METHODS as string[]).includes(value);
}

function normalizeOrder(raw: unknown): StoreOrder | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Partial<StoreOrder>;
  if (typeof input.id !== "string" || !input.id.trim()) return null;
  const rawItems = Array.isArray(input.items) ? input.items : [];
  const items: OrderItem[] = rawItems
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const it = item as Partial<OrderItem>;
      const qty = Math.max(1, Math.floor(Number(it.qty) || 0));
      const unitPrice = Math.max(0, Number(it.unitPrice) || 0);
      const productId = Number(it.productId);
      if (!Number.isFinite(productId) || !it.name) return null;
      return {
        productId,
        name: cleanText(it.name, 200),
        qty,
        unitPrice,
        lineTotal: unitPrice * qty,
      } satisfies OrderItem;
    })
    .filter((item): item is OrderItem => item !== null);

  const total = items.reduce((sum, it) => sum + it.lineTotal, 0);
  const createdAtMs =
    typeof input.createdAtMs === "number" && Number.isFinite(input.createdAtMs)
      ? input.createdAtMs
      : Date.now();

  return {
    id: cleanText(input.id, 80),
    orderNumber: cleanText(input.orderNumber, 40, input.id),
    customerId: typeof input.customerId === "string" && input.customerId.trim() ? input.customerId : null,
    customerName: cleanText(input.customerName, 120),
    customerPhone: cleanText(input.customerPhone, 40),
    items,
    total,
    currency: cleanText(input.currency, 16, "ج.م"),
    paymentMethod: isPaymentMethod(input.paymentMethod) ? input.paymentMethod : "cash_on_delivery",
    note: cleanText(input.note, 300),
    status: (["new", "processing", "completed", "cancelled"] as const).includes(
      input.status as OrderStatus
    )
      ? (input.status as OrderStatus)
      : "new",
    createdAt: cleanText(input.createdAt, 60, new Date(createdAtMs).toLocaleString("ar-EG")),
    createdAtMs,
  };
}

export function getOrders(): StoreOrder[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeOrder)
      .filter((order): order is StoreOrder => order !== null)
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch {
    return [];
  }
}

function saveOrders(next: StoreOrder[]): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(ORDERS_KEY, JSON.stringify(next.slice(0, 1000)));
    window.dispatchEvent(new Event(ORDERS_UPDATED_EVENT));
  } catch {
    // تجاهل أخطاء امتلاء التخزين
  }
}

export function getOrdersByCustomer(customerId: string | null | undefined): StoreOrder[] {
  if (!customerId) return [];
  return getOrders().filter((order) => order.customerId === customerId);
}

function normalizePhoneDigits(phone: string): string {
  return phone.replace(/[^\d]/g, "");
}

function samePhone(a: string, b: string): boolean {
  const da = normalizePhoneDigits(a);
  const db = normalizePhoneDigits(b);
  if (da.length < 8 || db.length < 8) return false;
  if (da === db) return true;
  return da.slice(-10) === db.slice(-10);
}

/** ربط الطلبات القديمة (اللي اتعملت كزائر) بحساب العميل لما يسجل الدخول بنفس رقم الهاتف. */
export function linkGuestOrdersToCustomer(customer: { id: string; name: string; phone: string }): number {
  if (!canUseStorage() || !customer.id || !customer.phone) return 0;
  const orders = getOrders();
  let linked = 0;
  const next = orders.map((order) => {
    if (!order.customerId && samePhone(order.customerPhone, customer.phone)) {
      linked += 1;
      return { ...order, customerId: customer.id, customerName: customer.name || order.customerName };
    }
    return order;
  });
  if (linked > 0) saveOrders(next);
  return linked;
}

export function createOrder(input: CreateOrderInput): StoreOrder | null {
  const rawItems = Array.isArray(input.items) ? input.items : [];
  const items: OrderItem[] = rawItems
    .map((item) => {
      const productId = Number(item?.productId);
      const qty = Math.max(1, Math.floor(Number(item?.qty) || 0));
      const unitPrice = Math.max(0, Number(item?.unitPrice) || 0);
      if (!Number.isFinite(productId) || !item?.name) return null;
      return {
        productId,
        name: cleanText(item.name, 200),
        qty,
        unitPrice,
        lineTotal: unitPrice * qty,
      } satisfies OrderItem;
    })
    .filter((item): item is OrderItem => item !== null);
  if (items.length === 0) return null;

  const now = Date.now();
  const suffix = Math.random().toString(36).slice(2, 5).toUpperCase();
  const order: StoreOrder = {
    id: `ord-${now}-${Math.random().toString(36).slice(2, 7)}`,
    orderNumber: `ORD-${String(now).slice(-6)}-${suffix}`,
    customerId: input.customerId ?? null,
    customerName: cleanText(input.customerName, 120),
    customerPhone: cleanText(input.customerPhone, 40),
    items,
    total: items.reduce((sum, it) => sum + it.lineTotal, 0),
    currency: cleanText(input.currency, 16, "ج.م"),
    paymentMethod: isPaymentMethod(input.paymentMethod) ? input.paymentMethod : "cash_on_delivery",
    note: cleanText(input.note, 300),
    status: "new",
    createdAt: new Date(now).toLocaleString("ar-EG"),
    createdAtMs: now,
  };

  saveOrders([order, ...getOrders()]);
  return order;
}
