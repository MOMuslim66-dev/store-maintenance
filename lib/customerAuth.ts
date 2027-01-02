// نظام حسابات العملاء (المتجر + متابعة تذاكر الصيانة).
//
// ⚠️ ملاحظة مهمة عن الأمان:
// هذه الطبقة تعمل حاليًا على localStorage (بيانات محلية في المتصفح) لأن المشروع كله
// يعمل بدون سيرفر. عند الانتقال للاستضافة الكاملة، انقل الدوال التالية إلى API Routes
// مع قاعدة بيانات (مثل Prisma + Postgres) وتشفير كلمات السر بـ bcrypt/argon2.
// كل الدوال هنا مصممة بنفس التوقيع (Promise/متزامن) لتسهيل الاستبدال لاحقًا:
// registerCustomer / loginCustomer / logoutCustomer / getCurrentCustomer
// toggleFavorite / getFavoriteIds / addReview / getProductReviews
// requestCustomerReset / getCustomerResetRequests / resolveCustomerReset
//
// مفاتيح التخزين:
// bebo_masr_customers_v1
// bebo_masr_customer_session_v1
// bebo_masr_customer_reviews_v1
// bebo_masr_customer_reset_requests_v1

import { getCurrentStaff, isEffectiveGeneralManager } from "@/lib/authStorage";

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  favorites: number[];
  ticketCodes: string[];
}

export interface CustomerReview {
  id: string;
  productId: number;
  customerId: string;
  customerName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface CustomerResetRequest {
  id: string;
  customerId: string;
  customerName: string;
  method: "phone" | "email";
  contact: string;
  status: "pending" | "resolved" | "rejected";
  createdAt: string;
  resolvedAt?: string;
  note?: string;
}

export interface CustomerResult {
  ok: boolean;
  message: string;
  customer?: Customer;
}

const CUSTOMERS_KEY = "bebo_masr_customers_v1";
const SESSION_KEY = "bebo_masr_customer_session_v1";
const REVIEWS_KEY = "bebo_masr_customer_reviews_v1";
const RESET_KEY = "bebo_masr_customer_reset_requests_v1";
const GUEST_FAVORITES_KEY = "bebo_masr_guest_favorites_v1";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_PATTERN = /^[0-9+\-\s]{7,20}$/;
const PASSWORD_SALT = "bebo_masr_salt_v1";

function canUseStorage(): boolean {
  return (
    typeof window !== "undefined" && typeof window.localStorage !== "undefined"
  );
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
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    if (eventName) {
      window.dispatchEvent(new Event(eventName));
    }
  } catch {
    // تجاهل امتلاء التخزين
  }
}

function sanitizeText(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value.replace(/[\r\n]+/g, " ").trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function normalizeEmail(email: string): string {
  return String(email || "").trim().toLowerCase().slice(0, 160);
}

function normalizeTicketCode(code: string): string {
  return String(code || "").trim().toUpperCase().replace(/^#/, "").slice(0, 40);
}

// تشفير محلي (ليس بديلًا عن bcrypt/argon2 على السيرفر) — يمنع قراءة كلمة السر كنص صريح
export function hashCustomerPassword(password: string): string {
  const value = `${PASSWORD_SALT}:${String(password ?? "")}`;
  let h1 = 5381;
  let h2 = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    h1 = ((h1 << 5) + h1) ^ code;
    h2 ^= code;
    h2 = Math.imul(h2, 16777619);
  }
  return `h2$${(h1 >>> 0).toString(36)}$${(h2 >>> 0).toString(36)}$${value.length}`;
}

export function getCustomers(): Customer[] {
  const list = readJson<Customer[]>(CUSTOMERS_KEY, []);
  return Array.isArray(list) ? list : [];
}

function saveCustomers(list: Customer[]): void {
  writeJson(CUSTOMERS_KEY, list.slice(0, 2000), "customers-updated");
}

export function normalizePhone(phone: string): string {
  return String(phone || "").replace(/[^\d+]/g, "").slice(0, 20);
}

export function getCurrentCustomer(): Customer | null {
  const session = readJson<{ customerId?: string } | null>(SESSION_KEY, null);
  if (!session?.customerId) return null;
  return getCustomers().find((c) => c.id === session.customerId) ?? null;
}

export function registerCustomer(input: {
  name: string;
  phone: string;
  email: string;
  password: string;
}): CustomerResult {
  const name = sanitizeText(input.name, "", 100);
  const phone = normalizePhone(input.phone);
  const email = normalizeEmail(input.email);
  const password = String(input.password ?? "");

  if (name.length < 2) return { ok: false, message: "الاسم قصير جدًا." };
  if (!PHONE_PATTERN.test(phone)) {
    return { ok: false, message: "رقم الهاتف غير صحيح." };
  }
  if (email && !EMAIL_PATTERN.test(email)) {
    return { ok: false, message: "البريد الإلكتروني غير صحيح." };
  }
  if (password.length < 6) {
    return { ok: false, message: "كلمة السر يجب أن تكون 6 أحرف على الأقل." };
  }

  const customers = getCustomers();
  if (customers.some((c) => c.phone === phone)) {
    return { ok: false, message: "رقم الهاتف مسجّل بالفعل. جرّب تسجيل الدخول." };
  }
  if (email && customers.some((c) => normalizeEmail(c.email) === email)) {
    return { ok: false, message: "البريد الإلكتروني مسجّل بالفعل." };
  }

  const created: Customer = {
    id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    phone,
    email,
    passwordHash: hashCustomerPassword(password),
    createdAt: new Date().toISOString(),
    favorites: [],
    ticketCodes: [],
  };
  saveCustomers([created, ...customers]);
  writeJson(SESSION_KEY, { customerId: created.id }, "customer-session-updated");
  return { ok: true, message: "تم إنشاء الحساب بنجاح.", customer: created };
}

export function loginCustomer(identifier: string, password: string): CustomerResult {
  const key = normalizeEmail(identifier);
  const phoneKey = normalizePhone(identifier);
  if (!key) {
    return { ok: false, message: "أدخل رقم الهاتف أو البريد الإلكتروني." };
  }

  const customer = getCustomers().find(
    (c) => c.phone === phoneKey || (c.email && normalizeEmail(c.email) === key)
  );
  if (!customer) return { ok: false, message: "لا يوجد حساب بهذه البيانات." };
  if (customer.passwordHash !== hashCustomerPassword(String(password ?? ""))) {
    return { ok: false, message: "كلمة السر غير صحيحة." };
  }

  writeJson(SESSION_KEY, { customerId: customer.id }, "customer-session-updated");
  return { ok: true, message: "تم تسجيل الدخول.", customer };
}

export function logoutCustomer(): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.removeItem(SESSION_KEY);
    window.dispatchEvent(new Event("customer-session-updated"));
  } catch {
    // تجاهل أخطاء التخزين
  }
}

export function updateCustomerProfile(
  customerId: string,
  patch: Partial<Pick<Customer, "name" | "phone" | "email">>
): CustomerResult {
  const session = getCurrentCustomer();
  if (!session || session.id !== customerId) {
    return { ok: false, message: "يرجى تسجيل الدخول أولاً." };
  }
  const customers = getCustomers();
  const target = customers.find((c) => c.id === customerId);
  if (!target) return { ok: false, message: "الحساب غير موجود." };

  const nextPhone =
    patch.phone !== undefined ? normalizePhone(patch.phone) : target.phone;
  if (!PHONE_PATTERN.test(nextPhone)) {
    return { ok: false, message: "رقم الهاتف غير صحيح." };
  }
  if (customers.some((c) => c.id !== customerId && c.phone === nextPhone)) {
    return { ok: false, message: "رقم الهاتف مستخدم لحساب آخر." };
  }

  const nextEmail =
    patch.email !== undefined
      ? normalizeEmail(patch.email)
      : normalizeEmail(target.email);
  if (nextEmail && !EMAIL_PATTERN.test(nextEmail)) {
    return { ok: false, message: "البريد الإلكتروني غير صحيح." };
  }
  if (
    nextEmail &&
    customers.some((c) => c.id !== customerId && normalizeEmail(c.email) === nextEmail)
  ) {
    return { ok: false, message: "البريد الإلكتروني مستخدم لحساب آخر." };
  }

  const updated: Customer = {
    ...target,
    name:
      patch.name !== undefined
        ? sanitizeText(patch.name, target.name, 100)
        : target.name,
    phone: nextPhone,
    email: nextEmail,
  };
  saveCustomers(customers.map((c) => (c.id === customerId ? updated : c)));
  return { ok: true, message: "تم تحديث البيانات.", customer: updated };
}

export function changeCustomerPassword(
  customerId: string,
  oldPassword: string,
  newPassword: string
): CustomerResult {
  const session = getCurrentCustomer();
  if (!session || session.id !== customerId) {
    return { ok: false, message: "يرجى تسجيل الدخول أولاً." };
  }
  const nextPass = String(newPassword ?? "");
  if (nextPass.length < 6) {
    return {
      ok: false,
      message: "كلمة السر الجديدة يجب أن تكون 6 أحرف على الأقل.",
    };
  }
  const customers = getCustomers();
  const target = customers.find((c) => c.id === customerId);
  if (!target) return { ok: false, message: "الحساب غير موجود." };
  if (target.passwordHash !== hashCustomerPassword(String(oldPassword ?? ""))) {
    return { ok: false, message: "كلمة السر الحالية غير صحيحة." };
  }
  const updated: Customer = {
    ...target,
    passwordHash: hashCustomerPassword(nextPass),
  };
  saveCustomers(customers.map((c) => (c.id === customerId ? updated : c)));
  return { ok: true, message: "تم تغيير كلمة السر.", customer: updated };
}

// ---------- المفضلة ----------

export function getGuestFavoriteIds(): number[] {
  const list = readJson<unknown>(GUEST_FAVORITES_KEY, []);
  if (!Array.isArray(list)) return [];
  return list.filter((id): id is number => typeof id === "number" && Number.isFinite(id));
}

export function toggleGuestFavorite(productId: number): { added: boolean; ids: number[] } {
  const cleanId = Number(productId);
  if (!Number.isFinite(cleanId)) return { added: false, ids: getGuestFavoriteIds() };
  const current = getGuestFavoriteIds();
  const exists = current.includes(cleanId);
  const ids = exists ? current.filter((id) => id !== cleanId) : [cleanId, ...current];
  writeJson(GUEST_FAVORITES_KEY, ids, "customer-session-updated");
  return { added: !exists, ids };
}

export function mergeGuestFavoritesToCustomer(customerId: string): number[] {
  const guest = getGuestFavoriteIds();
  if (guest.length === 0) return getFavoriteIds(customerId);
  const customers = getCustomers();
  const target = customers.find((c) => c.id === customerId);
  if (!target) return [];
  const current = Array.isArray(target.favorites) ? target.favorites : [];
  const merged = Array.from(new Set([...guest, ...current])).filter(
    (id) => typeof id === "number" && Number.isFinite(id)
  );
  saveCustomers(
    customers.map((c) => (c.id === customerId ? { ...c, favorites: merged } : c))
  );
  writeJson(GUEST_FAVORITES_KEY, [], "customer-session-updated");
  return merged;
}

export function getFavoriteIds(customerId: string | null): number[] {
  if (!customerId) return getGuestFavoriteIds();
  const customer = getCustomers().find((c) => c.id === customerId);
  if (!customer || !Array.isArray(customer.favorites)) return [];
  return customer.favorites.filter((id) => typeof id === "number" && Number.isFinite(id));
}

export function toggleFavorite(
  customerId: string,
  productId: number
): { added: boolean; ids: number[] } {
  const cleanProductId = Number(productId);
  if (!Number.isFinite(cleanProductId)) return { added: false, ids: [] };
  const session = getCurrentCustomer();
  if (!session || session.id !== customerId) return { added: false, ids: [] };

  const customers = getCustomers();
  const target = customers.find((c) => c.id === customerId);
  if (!target) return { added: false, ids: [] };
  const current = Array.isArray(target.favorites) ? target.favorites : [];
  const exists = current.includes(cleanProductId);
  const ids = exists
    ? current.filter((id) => id !== cleanProductId)
    : [cleanProductId, ...current];
  saveCustomers(
    customers.map((c) => (c.id === customerId ? { ...c, favorites: ids } : c))
  );
  return { added: !exists, ids };
}

export function attachTicketToCustomer(
  customerId: string,
  ticketCode: string
): void {
  const code = normalizeTicketCode(ticketCode);
  if (!code) return;
  const customers = getCustomers();
  const target = customers.find((c) => c.id === customerId);
  if (!target) return;
  const current = Array.isArray(target.ticketCodes)
    ? target.ticketCodes.map(normalizeTicketCode).filter(Boolean)
    : [];
  if (current.includes(code)) return;
  saveCustomers(
    customers.map((c) =>
      c.id === customerId ? { ...c, ticketCodes: [code, ...current] } : c
    )
  );
}

// ---------- التقييمات ----------

export function getCustomerReviews(): CustomerReview[] {
  const list = readJson<CustomerReview[]>(REVIEWS_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function getProductReviews(productId: number): CustomerReview[] {
  return getCustomerReviews().filter((r) => r.productId === productId);
}

export function getProductRating(
  productId: number
): { average: number; count: number } {
  const reviews = getProductReviews(productId);
  if (reviews.length === 0) return { average: 0, count: 0 };
  const total = reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0);
  return {
    average: Math.round((total / reviews.length) * 10) / 10,
    count: reviews.length,
  };
}

export function addReview(input: {
  productId: number;
  customerId: string;
  customerName: string;
  rating: number;
  comment: string;
}): CustomerResult {
  const session = getCurrentCustomer();
  if (!session || session.id !== input.customerId) {
    return { ok: false, message: "يرجى تسجيل الدخول لإضافة تقييم." };
  }
  const rating = Math.max(0, Math.min(5, Math.round(Number(input.rating) || 0)));
  const comment = sanitizeText(input.comment, "", 600);
  if (rating < 1) return { ok: false, message: "اختر تقييمًا من 1 إلى 5." };

  const reviews = getCustomerReviews();
  const already = reviews.find(
    (r) => r.productId === input.productId && r.customerId === input.customerId
  );
  const entry: CustomerReview = {
    id: already?.id || `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    productId: input.productId,
    customerId: input.customerId,
    customerName: sanitizeText(session.name, "عميل", 80),
    rating,
    comment,
    createdAt: new Date().toLocaleString("ar-EG"),
  };
  const next = already
    ? reviews.map((r) => (r.id === already.id ? entry : r))
    : [entry, ...reviews];
  writeJson(REVIEWS_KEY, next.slice(0, 3000), "reviews-updated");
  return { ok: true, message: "تم إرسال التقييم." };
}

export function deleteReview(reviewId: string): boolean {
  const session = getCurrentCustomer();
  const staff = getCurrentStaff();
  const reviews = getCustomerReviews();
  const target = reviews.find((r) => r.id === reviewId);
  if (!target) return false;
  const isOwner = Boolean(session && session.id === target.customerId);
  if (!isOwner && !isEffectiveGeneralManager(staff)) return false;
  writeJson(
    REVIEWS_KEY,
    reviews.filter((r) => r.id !== reviewId),
    "reviews-updated"
  );
  return true;
}

// ---------- طلبات استعادة كلمة السر ----------

export function getCustomerResetRequests(): CustomerResetRequest[] {
  const list = readJson<CustomerResetRequest[]>(RESET_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function requestCustomerReset(input: {
  contact: string;
  method: "phone" | "email";
}): CustomerResult {
  const method: "phone" | "email" =
    input.method === "email" ? "email" : "phone";
  const contact =
    method === "phone"
      ? normalizePhone(input.contact)
      : normalizeEmail(input.contact);
  if (!contact) {
    return { ok: false, message: "أدخل رقم الهاتف أو البريد الإلكتروني." };
  }

  const customer = getCustomers().find((c) =>
    method === "phone" ? c.phone === contact : normalizeEmail(c.email) === contact
  );
  if (!customer) {
    // لا نكشف وجود الحساب من عدمه لأسباب أمنية
    return { ok: true, message: "إذا كانت البيانات مسجّلة سيتم التواصل معك." };
  }

  const pending = getCustomerResetRequests().find(
    (r) => r.customerId === customer.id && r.status === "pending"
  );
  if (pending) {
    return { ok: true, message: "لديك طلب قائم بالفعل، سيتم التواصل معك." };
  }

  const entry: CustomerResetRequest = {
    id: `creset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    customerId: customer.id,
    customerName: customer.name,
    method,
    contact,
    status: "pending",
    createdAt: new Date().toLocaleString("ar-EG"),
  };
  writeJson(
    RESET_KEY,
    [entry, ...getCustomerResetRequests()].slice(0, 500),
    "customer-reset-updated"
  );
  return { ok: true, message: "تم إرسال الطلب." };
}

export function resolveCustomerReset(
  requestId: string,
  status: "resolved" | "rejected",
  note = ""
): void {
  if (!isEffectiveGeneralManager(getCurrentStaff())) return;
  const cleanNote = sanitizeText(note, "", 240);
  const next = getCustomerResetRequests().map((r) =>
    r.id === requestId
      ? {
          ...r,
          status,
          resolvedAt: new Date().toLocaleString("ar-EG"),
          note: cleanNote,
        }
      : r
  );
  writeJson(RESET_KEY, next, "customer-reset-updated");
}

export function resetCustomerPasswordByRequest(
  requestId: string,
  newPassword: string
): CustomerResult {
  if (!isEffectiveGeneralManager(getCurrentStaff())) {
    return { ok: false, message: "هذه العملية متاحة للمدير العام فقط." };
  }
  const nextPass = String(newPassword ?? "");
  if (nextPass.length < 6) {
    return {
      ok: false,
      message: "كلمة السر يجب أن تكون 6 أحرف على الأقل.",
    };
  }
  const request = getCustomerResetRequests().find((r) => r.id === requestId);
  if (!request) return { ok: false, message: "الطلب غير موجود." };
  const customers = getCustomers();
  const target = customers.find((c) => c.id === request.customerId);
  if (!target) return { ok: false, message: "الحساب غير موجود." };
  saveCustomers(
    customers.map((c) =>
      c.id === target.id
        ? { ...c, passwordHash: hashCustomerPassword(nextPass) }
        : c
    )
  );
  resolveCustomerReset(requestId, "resolved", "تم تغيير كلمة السر");
  return { ok: true, message: "تم تغيير كلمة السر." };
}

/* --------------------------------------------------------------------------
 * أدوات صيانة حسابات العملاء (تُستخدم من لوحة المالك المحلية فقط)
 * ملاحظة: الحسابات محفوظة في localStorage على متصفح العميل/المالك؛ لا يمكن
 * قراءتها من جهاز آخر قبل الترحيل إلى API/قاعدة بيانات.
 * -------------------------------------------------------------------------- */

function clearCustomerSessionIf(customerId?: string): void {
  if (!canUseStorage()) return;
  const session = readJson<{ customerId?: string } | null>(SESSION_KEY, null);
  if (!customerId || !session || session.customerId === customerId) {
    try {
      window.localStorage.removeItem(SESSION_KEY);
      window.dispatchEvent(new Event("customer-session-updated"));
    } catch {
      // تجاهل
    }
  }
}

/** تعيين كلمة سر جديدة لحساب عميل مباشرة (بدون طلب استرجاع). */
export function setCustomerPasswordById(customerId: string, newPassword: string): CustomerResult {
  const nextPass = String(newPassword ?? "");
  if (nextPass.length < 6) {
    return { ok: false, message: "كلمة السر يجب أن تكون 6 أحرف على الأقل." };
  }
  const customers = getCustomers();
  const target = customers.find((c) => c.id === customerId);
  if (!target) return { ok: false, message: "الحساب غير موجود." };
  saveCustomers(
    customers.map((c) =>
      c.id === customerId ? { ...c, passwordHash: hashCustomerPassword(nextPass) } : c
    )
  );
  return { ok: true, message: "تم تعيين كلمة السر الجديدة.", customer: target };
}

/** حذف حساب عميل واحد (ومسح جلسته إن كانت مفتوحة). */
export function deleteCustomerAccount(customerId: string): boolean {
  const customers = getCustomers();
  const next = customers.filter((c) => c.id !== customerId);
  if (next.length === customers.length) return false;
  saveCustomers(next);
  clearCustomerSessionIf(customerId);
  return true;
}

/** حذف كل حسابات العملاء المحفوظة محليًا. */
export function clearAllCustomerAccounts(): void {
  saveCustomers([]);
  clearCustomerSessionIf();
}
