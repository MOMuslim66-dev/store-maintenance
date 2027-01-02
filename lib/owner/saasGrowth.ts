// (4) خدمات النمو والأدوات المؤسسية للتجار:
// 14) استرداد السلات المتروكة  15) الولاء والنقاط  16) تجميع الشحن  17) صلاحيات الموظفين الدقيقة  18) فوترة الزيادة والترقية التلقائية

import { getCustomers } from "@/lib/customerAuth";
import { getEffectiveProductPrice, getProducts } from "@/lib/storeStorage";
import {
  OVERAGE_RATES,
  SAAS_TIERS,
  appendImmutableAudit,
  getSaasTier,
  getTierEnforcement,
  setSaasTier,
  type SaasTierId,
} from "@/lib/owner/saasControl";
import {
  cleanStr,
  readSaasJson,
  removeSaasKey,
  roundMoney,
  saasId,
  writeSaasJson,
} from "@/lib/owner/saasStore";

/* ============================ 14) استرداد السلات المتروكة ============================ */

export type RecoveryChannel = "email" | "whatsapp";
export type CartRecoveryStatus = "pending" | "contacted" | "recovered" | "lost";

export interface RecoveryTemplate {
  id: string;
  name: string;
  channel: RecoveryChannel;
  delayHours: number;
  message: string;
  enabled: boolean;
  builtIn?: boolean;
}

export interface AbandonedCartRecord {
  id: string;
  customerName: string;
  contact: string;
  channel: RecoveryChannel;
  itemsCount: number;
  value: number;
  abandonedAtMs: number;
  status: CartRecoveryStatus;
  remindersSent: number;
  lastReminderAtMs: number | null;
  recoveredAtMs: number | null;
}

const RECOVERY_TEMPLATES_KEY = "bebo_saas_recovery_templates_v1";
const ABANDONED_CARTS_KEY = "bebo_saas_abandoned_carts_v1";
const CART_KEY = "bebo_masr_cart_v1";

export const DEFAULT_RECOVERY_TEMPLATES: RecoveryTemplate[] = [
  {
    id: "tpl-email-1h",
    name: "تذكير أول — بريد",
    channel: "email",
    delayHours: 1,
    message: "سلة التسوق في انتظارك 🛒 أكمل طلبك الآن واحصل على شحن مجاني.",
    enabled: true,
    builtIn: true,
  },
  {
    id: "tpl-wa-24h",
    name: "تذكير ثانٍ — واتساب",
    channel: "whatsapp",
    delayHours: 24,
    message: "أهلًا {name} 👋 منتجاتك ما زالت محجوزة. كود الخصم SAVE10 خصم 10% صالح 24 ساعة.",
    enabled: true,
    builtIn: true,
  },
  {
    id: "tpl-email-72h",
    name: "تذكير أخير — بريد",
    channel: "email",
    delayHours: 72,
    message: "آخر فرصة لإكمال طلبك — الكميات محدودة وسنحرر السلة قريبًا.",
    enabled: true,
    builtIn: true,
  },
];

export function getRecoveryTemplates(): RecoveryTemplate[] {
  const raw = readSaasJson<RecoveryTemplate[]>(RECOVERY_TEMPLATES_KEY, []);
  const custom = Array.isArray(raw) ? raw.filter((t) => t && typeof t.id === "string") : [];
  return [...DEFAULT_RECOVERY_TEMPLATES, ...custom];
}

export function saveRecoveryTemplate(input: {
  name: string;
  channel: RecoveryChannel;
  delayHours: number;
  message: string;
}): { ok: boolean; message: string; template?: RecoveryTemplate } {
  const name = cleanStr(input.name, 60);
  const message = cleanStr(input.message, 400);
  if (name.length < 2) return { ok: false, message: "اسم القالب مطلوب." };
  if (message.length < 5) return { ok: false, message: "نص الرسالة قصير جدًا." };
  const template: RecoveryTemplate = {
    id: saasId("tpl"),
    name,
    channel: input.channel === "whatsapp" ? "whatsapp" : "email",
    delayHours: Math.min(720, Math.max(1, Math.round(Number(input.delayHours) || 1))),
    message,
    enabled: true,
  };
  const raw = readSaasJson<RecoveryTemplate[]>(RECOVERY_TEMPLATES_KEY, []);
  const list = Array.isArray(raw) ? raw : [];
  if (!writeSaasJson(RECOVERY_TEMPLATES_KEY, [...list, template])) {
    return { ok: false, message: "تعذّر حفظ القالب." };
  }
  return { ok: true, message: "تمت إضافة قالب الرسالة.", template };
}

export function deleteRecoveryTemplate(id: string): boolean {
  const raw = readSaasJson<RecoveryTemplate[]>(RECOVERY_TEMPLATES_KEY, []);
  const list = Array.isArray(raw) ? raw : [];
  return writeSaasJson(RECOVERY_TEMPLATES_KEY, list.filter((t) => t.id !== id));
}

export function getAbandonedCarts(): AbandonedCartRecord[] {
  const list = readSaasJson<AbandonedCartRecord[]>(ABANDONED_CARTS_KEY, []);
  return Array.isArray(list) ? list : [];
}

function saveAbandonedCarts(list: AbandonedCartRecord[]): boolean {
  return writeSaasJson(ABANDONED_CARTS_KEY, list.slice(0, 150));
}

export function logAbandonedCart(input: {
  customerName: string;
  contact: string;
  channel: RecoveryChannel;
  itemsCount: number;
  value: number;
  abandonedAtMs?: number;
}): { ok: boolean; message: string; record?: AbandonedCartRecord } {
  const name = cleanStr(input.customerName, 80);
  const contact = cleanStr(input.contact, 120);
  const value = roundMoney(Number(input.value) || 0);
  if (name.length < 2) return { ok: false, message: "اسم العميل مطلوب." };
  if (contact.length < 3) return { ok: false, message: "وسيلة التواصل (بريد/هاتف) مطلوبة." };
  if (value <= 0) return { ok: false, message: "قيمة السلة يجب أن تكون أكبر من صفر." };
  const record: AbandonedCartRecord = {
    id: saasId("cart"),
    customerName: name,
    contact,
    channel: input.channel === "email" ? "email" : "whatsapp",
    itemsCount: Math.max(1, Math.round(Number(input.itemsCount) || 1)),
    value,
    abandonedAtMs: input.abandonedAtMs ?? Date.now(),
    status: "pending",
    remindersSent: 0,
    lastReminderAtMs: null,
    recoveredAtMs: null,
  };
  if (!saveAbandonedCarts([record, ...getAbandonedCarts()])) {
    return { ok: false, message: "تعذّر حفظ السلة." };
  }
  return { ok: true, message: "تم تسجيل السلة المتروكة.", record };
}

/** قراءة سلة المتجر الحالية من localStorage وتحويلها إلى سجل استرداد. */
export function scanStorefrontCart(nowMs = Date.now()): { ok: boolean; message: string; record?: AbandonedCartRecord } {
  let lines: { id: number; qty: number }[] = [];
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return { ok: false, message: "التخزين غير متاح." };
    }
    const raw = window.localStorage.getItem(CART_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) {
      lines = parsed
        .map((l) => {
          const obj = (l || {}) as { id?: unknown; qty?: unknown };
          return { id: Number(obj.id), qty: Math.max(1, Math.round(Number(obj.qty) || 1)) };
        })
        .filter((l) => Number.isFinite(l.id));
    }
  } catch {
    lines = [];
  }
  if (lines.length === 0) return { ok: false, message: "لا توجد سلة نشطة في المتجر حاليًا." };
  const products = getProducts();
  let value = 0;
  for (const line of lines) {
    const p = products.find((x) => x.id === line.id);
    if (p) value += getEffectiveProductPrice(p) * line.qty;
  }
  if (value <= 0) return { ok: false, message: "السلة لا تحتوي منتجات معروفة." };
  const existing = getAbandonedCarts();
  const active = existing.find((c) => c.id === "storefront-cart" && (c.status === "pending" || c.status === "contacted"));
  const record: AbandonedCartRecord = {
    id: "storefront-cart",
    customerName: "زائر المتجر",
    contact: "سلة المتصفح الحالي",
    channel: "whatsapp",
    itemsCount: lines.reduce((s, l) => s + l.qty, 0),
    value: roundMoney(value),
    abandonedAtMs: nowMs,
    status: active ? active.status : "pending",
    remindersSent: active ? active.remindersSent : 0,
    lastReminderAtMs: active ? active.lastReminderAtMs : null,
    recoveredAtMs: null,
  };
  const rest = existing.filter((c) => c.id !== "storefront-cart");
  if (!saveAbandonedCarts([record, ...rest])) return { ok: false, message: "تعذّر حفظ السلة." };
  return {
    ok: true,
    message: active ? "تم تحديث سلة المتجر الحالية." : "تم رصد سلة المتجر وإضافتها لقائمة الاسترداد.",
    record,
  };
}

export function sendCartReminder(id: string, nowMs = Date.now()): { ok: boolean; message: string; record?: AbandonedCartRecord; template?: RecoveryTemplate } {
  const list = getAbandonedCarts();
  const target = list.find((c) => c.id === id);
  if (!target) return { ok: false, message: "السلة غير موجودة." };
  if (target.status === "recovered" || target.status === "lost") {
    return { ok: false, message: "السلة مغلقة بالفعل." };
  }
  const templates = getRecoveryTemplates().filter((t) => t.enabled);
  const template = templates[Math.min(target.remindersSent, templates.length - 1)] || DEFAULT_RECOVERY_TEMPLATES[0];
  const updated: AbandonedCartRecord = {
    ...target,
    status: "contacted",
    remindersSent: target.remindersSent + 1,
    lastReminderAtMs: nowMs,
  };
  if (!saveAbandonedCarts(list.map((c) => (c.id === id ? updated : c)))) {
    return { ok: false, message: "تعذّر تحديث السلة." };
  }
  return {
    ok: true,
    message: `تم إرسال التذكير رقم ${updated.remindersSent} عبر ${template.channel === "email" ? "البريد" : "واتساب"}: ${template.message.replace(/\{name\}/g, target.customerName)}`,
    record: updated,
    template,
  };
}

export function markCartRecovered(id: string, nowMs = Date.now()): boolean {
  const list = getAbandonedCarts();
  const target = list.find((c) => c.id === id);
  if (!target) return false;
  return saveAbandonedCarts(
    list.map((c) => (c.id === id ? { ...c, status: "recovered" as const, recoveredAtMs: nowMs } : c))
  );
}

export function markCartLost(id: string): boolean {
  const list = getAbandonedCarts();
  return saveAbandonedCarts(list.map((c) => (c.id === id ? { ...c, status: "lost" as const } : c)));
}

export function deleteAbandonedCart(id: string): boolean {
  return saveAbandonedCarts(getAbandonedCarts().filter((c) => c.id !== id));
}

export interface CartRecoveryStats {
  total: number;
  open: number;
  recovered: number;
  lost: number;
  recoveredValue: number;
  openValue: number;
  recoveryRatePct: number;
}

export function getCartRecoveryStats(): CartRecoveryStats {
  const list = getAbandonedCarts();
  const open = list.filter((c) => c.status === "pending" || c.status === "contacted");
  const recovered = list.filter((c) => c.status === "recovered");
  const lost = list.filter((c) => c.status === "lost");
  const closed = recovered.length + lost.length;
  return {
    total: list.length,
    open: open.length,
    recovered: recovered.length,
    lost: lost.length,
    recoveredValue: roundMoney(recovered.reduce((s, c) => s + c.value, 0)),
    openValue: roundMoney(open.reduce((s, c) => s + c.value, 0)),
    recoveryRatePct: closed > 0 ? Math.round((recovered.length / closed) * 100) : 0,
  };
}

/* ============================ 15) نظام الولاء والنقاط ============================ */

export interface LoyaltyTier {
  id: "bronze" | "silver" | "gold" | "platinum";
  name: string;
  minPoints: number;
  multiplier: number;
  color: string;
}

export const LOYALTY_TIERS: LoyaltyTier[] = [
  { id: "bronze", name: "برونزي", minPoints: 0, multiplier: 1, color: "#cd7f32" },
  { id: "silver", name: "فضي", minPoints: 500, multiplier: 1.25, color: "#c0c0c0" },
  { id: "gold", name: "ذهبي", minPoints: 2000, multiplier: 1.5, color: "#ffd700" },
  { id: "platinum", name: "بلاتيني", minPoints: 5000, multiplier: 2, color: "#a5f3fc" },
];

export interface LoyaltyConfig {
  enabled: boolean;
  pointsPerEgp: number;
  redeemValueEgp: number;
  minRedeemPoints: number;
}

export const DEFAULT_LOYALTY_CONFIG: LoyaltyConfig = {
  enabled: true,
  pointsPerEgp: 0.1,
  redeemValueEgp: 0.25,
  minRedeemPoints: 100,
};

export interface LoyaltyMember {
  customerId: string;
  points: number;
  lifetimePoints: number;
  updatedAtMs: number;
}

export interface LoyaltyTxn {
  id: string;
  customerId: string;
  type: "earn" | "redeem" | "adjust";
  points: number;
  reason: string;
  atMs: number;
}

const LOYALTY_CONFIG_KEY = "bebo_saas_loyalty_config_v1";
const LOYALTY_MEMBERS_KEY = "bebo_saas_loyalty_members_v1";
const LOYALTY_TXNS_KEY = "bebo_saas_loyalty_txns_v1";

export function getLoyaltyConfig(): LoyaltyConfig {
  const raw = readSaasJson<Partial<LoyaltyConfig>>(LOYALTY_CONFIG_KEY, {});
  return {
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : DEFAULT_LOYALTY_CONFIG.enabled,
    pointsPerEgp: Math.min(10, Math.max(0.001, Number(raw.pointsPerEgp) || DEFAULT_LOYALTY_CONFIG.pointsPerEgp)),
    redeemValueEgp: Math.min(100, Math.max(0.001, Number(raw.redeemValueEgp) || DEFAULT_LOYALTY_CONFIG.redeemValueEgp)),
    minRedeemPoints: Math.max(1, Math.round(Number(raw.minRedeemPoints) || DEFAULT_LOYALTY_CONFIG.minRedeemPoints)),
  };
}

export function saveLoyaltyConfig(patch: Partial<LoyaltyConfig>): { ok: boolean; message: string; config?: LoyaltyConfig } {
  const next = { ...getLoyaltyConfig(), ...patch };
  if (!writeSaasJson(LOYALTY_CONFIG_KEY, next)) return { ok: false, message: "تعذّر حفظ إعدادات الولاء." };
  return { ok: true, message: "تم حفظ إعدادات برنامج الولاء.", config: getLoyaltyConfig() };
}

export function tierForLifetimePoints(lifetimePoints: number): LoyaltyTier {
  let tier = LOYALTY_TIERS[0];
  for (const t of LOYALTY_TIERS) {
    if (lifetimePoints >= t.minPoints) tier = t;
  }
  return tier;
}

export function getLoyaltyMembers(): LoyaltyMember[] {
  const list = readSaasJson<LoyaltyMember[]>(LOYALTY_MEMBERS_KEY, []);
  return Array.isArray(list) ? list : [];
}

function saveLoyaltyMembers(list: LoyaltyMember[]): boolean {
  return writeSaasJson(LOYALTY_MEMBERS_KEY, list);
}

export function getLoyaltyTransactions(customerId?: string): LoyaltyTxn[] {
  const list = readSaasJson<LoyaltyTxn[]>(LOYALTY_TXNS_KEY, []);
  const safe = Array.isArray(list) ? list : [];
  return customerId ? safe.filter((t) => t.customerId === customerId) : safe;
}

function pushLoyaltyTxn(txn: LoyaltyTxn): void {
  writeSaasJson(LOYALTY_TXNS_KEY, [txn, ...getLoyaltyTransactions()].slice(0, 300));
}

export function awardPoints(
  customerId: string,
  spendEgp: number,
  reason = "شراء"
): { ok: boolean; message: string; points?: number; member?: LoyaltyMember } {
  const cfg = getLoyaltyConfig();
  if (!cfg.enabled) return { ok: false, message: "برنامج الولاء معطّل." };
  const customer = getCustomers().find((c) => c.id === customerId);
  const spend = Number(spendEgp);
  if (!customer) return { ok: false, message: "العميل غير موجود — سجّل حساب عميل أولًا." };
  if (!Number.isFinite(spend) || spend <= 0) return { ok: false, message: "قيمة الشراء يجب أن تكون أكبر من صفر." };
  const members = getLoyaltyMembers();
  const existing = members.find((m) => m.customerId === customerId);
  const tier = tierForLifetimePoints((existing?.lifetimePoints || 0) + spend * cfg.pointsPerEgp);
  const points = Math.max(1, Math.round(spend * cfg.pointsPerEgp * tier.multiplier));
  const updated: LoyaltyMember = {
    customerId,
    points: (existing?.points || 0) + points,
    lifetimePoints: (existing?.lifetimePoints || 0) + points,
    updatedAtMs: Date.now(),
  };
  const next = existing
    ? members.map((m) => (m.customerId === customerId ? updated : m))
    : [...members, updated];
  if (!saveLoyaltyMembers(next)) return { ok: false, message: "تعذّر حفظ النقاط." };
  pushLoyaltyTxn({
    id: saasId("ltx"),
    customerId,
    type: "earn",
    points,
    reason: cleanStr(reason, 120, "شراء"),
    atMs: Date.now(),
  });
  return {
    ok: true,
    message: `تم منح ${points} نقطة لـ ${customer.name} (${tier.name} ×${tier.multiplier}).`,
    points,
    member: updated,
  };
}

export function redeemPoints(
  customerId: string,
  pointsInput: number
): { ok: boolean; message: string; valueEgp?: number; member?: LoyaltyMember } {
  const cfg = getLoyaltyConfig();
  if (!cfg.enabled) return { ok: false, message: "برنامج الولاء معطّل." };
  const points = Math.round(Number(pointsInput));
  if (!Number.isFinite(points) || points <= 0) return { ok: false, message: "عدد النقاط يجب أن يكون أكبر من صفر." };
  if (points < cfg.minRedeemPoints) {
    return { ok: false, message: `الحد الأدنى للاستبدال ${cfg.minRedeemPoints} نقطة.` };
  }
  const members = getLoyaltyMembers();
  const existing = members.find((m) => m.customerId === customerId);
  if (!existing) return { ok: false, message: "لا توجد نقاط لهذا العميل." };
  if (existing.points < points) {
    return { ok: false, message: `الرصيد غير كافٍ (المتاح ${existing.points} نقطة).` };
  }
  const updated: LoyaltyMember = {
    ...existing,
    points: existing.points - points,
    updatedAtMs: Date.now(),
  };
  if (!saveLoyaltyMembers(members.map((m) => (m.customerId === customerId ? updated : m)))) {
    return { ok: false, message: "تعذّر استبدال النقاط." };
  }
  const valueEgp = roundMoney(points * cfg.redeemValueEgp);
  pushLoyaltyTxn({
    id: saasId("ltx"),
    customerId,
    type: "redeem",
    points: -points,
    reason: `استبدال بقيمة ${valueEgp} ج.م`,
    atMs: Date.now(),
  });
  return { ok: true, message: `تم استبدال ${points} نقطة بقيمة ${valueEgp} ج.م.`, valueEgp, member: updated };
}

export function adjustPoints(
  customerId: string,
  deltaInput: number,
  reasonInput: string
): { ok: boolean; message: string; member?: LoyaltyMember } {
  const delta = Math.round(Number(deltaInput));
  if (!Number.isFinite(delta) || delta === 0) return { ok: false, message: "أدخل قيمة تعديل غير صفرية." };
  const members = getLoyaltyMembers();
  const existing = members.find((m) => m.customerId === customerId);
  const current = existing?.points || 0;
  if (current + delta < 0) return { ok: false, message: "لا يمكن أن يصبح الرصيد سالبًا." };
  const updated: LoyaltyMember = {
    customerId,
    points: current + delta,
    lifetimePoints: (existing?.lifetimePoints || 0) + Math.max(0, delta),
    updatedAtMs: Date.now(),
  };
  const next = existing
    ? members.map((m) => (m.customerId === customerId ? updated : m))
    : [...members, updated];
  if (!saveLoyaltyMembers(next)) return { ok: false, message: "تعذّر تعديل النقاط." };
  pushLoyaltyTxn({
    id: saasId("ltx"),
    customerId,
    type: "adjust",
    points: delta,
    reason: cleanStr(reasonInput, 120, "تسوية إدارية"),
    atMs: Date.now(),
  });
  return { ok: true, message: `تم تعديل الرصيد بمقدار ${delta > 0 ? "+" : ""}${delta} نقطة.`, member: updated };
}

export interface LoyaltySummary {
  membersCount: number;
  totalPoints: number;
  lifetimePoints: number;
  redeemedPoints: number;
  redeemedValueEgp: number;
  tierCounts: Record<LoyaltyTier["id"], number>;
}

export function getLoyaltySummary(): LoyaltySummary {
  const members = getLoyaltyMembers();
  const txns = getLoyaltyTransactions();
  const redeemed = txns.filter((t) => t.type === "redeem");
  const redeemedPoints = redeemed.reduce((s, t) => s + Math.abs(t.points), 0);
  const tierCounts: Record<LoyaltyTier["id"], number> = { bronze: 0, silver: 0, gold: 0, platinum: 0 };
  for (const m of members) tierCounts[tierForLifetimePoints(m.lifetimePoints).id]++;
  return {
    membersCount: members.length,
    totalPoints: members.reduce((s, m) => s + m.points, 0),
    lifetimePoints: members.reduce((s, m) => s + m.lifetimePoints, 0),
    redeemedPoints,
    redeemedValueEgp: roundMoney(redeemedPoints * getLoyaltyConfig().redeemValueEgp),
    tierCounts,
  };
}

/* ============================ 16) الربط اللوجستي والشحن ============================ */

export type ShippingZone = "EG_CITY" | "EG_DELTA" | "GULF" | "INTL";

export const SHIPPING_ZONES: { key: ShippingZone; label: string; multiplier: number }[] = [
  { key: "EG_CITY", label: "القاهرة والجيزة", multiplier: 1 },
  { key: "EG_DELTA", label: "الدلتا والصعيد", multiplier: 1.25 },
  { key: "GULF", label: "دول الخليج", multiplier: 2.2 },
  { key: "INTL", label: "شحن دولي", multiplier: 4 },
];

export interface ShippingCarrier {
  id: string;
  name: string;
  code: string;
  baseRate: number;
  perKg: number;
  codFeePct: number;
  etaDays: string;
  enabled: boolean;
}

export const DEFAULT_CARRIERS: ShippingCarrier[] = [
  { id: "bosta", name: "بوسطة Bosta", code: "BST", baseRate: 45, perKg: 8, codFeePct: 1, etaDays: "1-2 يوم", enabled: true },
  { id: "aramex", name: "أرامكس Aramex", code: "ARX", baseRate: 60, perKg: 10, codFeePct: 1.5, etaDays: "1-3 أيام", enabled: true },
  { id: "mylerz", name: "مايلرز Mylerz", code: "MLZ", baseRate: 50, perKg: 9, codFeePct: 1.2, etaDays: "2-3 أيام", enabled: true },
  { id: "dhl", name: "DHL Express", code: "DHL", baseRate: 120, perKg: 35, codFeePct: 0, etaDays: "3-7 أيام", enabled: true },
];

export interface ShippingQuote {
  carrier: ShippingCarrier;
  zone: ShippingZone;
  weightKg: number;
  baseCost: number;
  codFee: number;
  total: number;
  etaDays: string;
}

export interface ShipmentTrackingEvent {
  atMs: number;
  status: Shipment["status"];
  label: string;
  location: string;
}

export interface Shipment {
  id: string;
  awb: string;
  orderId: string;
  carrierId: string;
  carrierName: string;
  customerName: string;
  city: string;
  zone: ShippingZone;
  weightKg: number;
  codAmount: number;
  shippingCost: number;
  status: "created" | "picked_up" | "in_transit" | "delivered" | "returned";
  createdAtMs: number;
  updatedAtMs: number;
  trackingEvents: ShipmentTrackingEvent[];
}

const CARRIERS_KEY = "bebo_saas_carriers_v1";
const SHIPMENTS_KEY = "bebo_saas_shipments_v1";

export function getShippingCarriers(): ShippingCarrier[] {
  const raw = readSaasJson<ShippingCarrier[]>(CARRIERS_KEY, []);
  if (Array.isArray(raw) && raw.length >= DEFAULT_CARRIERS.length) return raw;
  return DEFAULT_CARRIERS;
}

export function toggleShippingCarrier(id: string): boolean {
  const list = getShippingCarriers();
  const next = list.map((c) => (c.id === id ? { ...c, enabled: !c.enabled } : c));
  return writeSaasJson(CARRIERS_KEY, next);
}

export function getShipments(): Shipment[] {
  const list = readSaasJson<Shipment[]>(SHIPMENTS_KEY, []);
  return Array.isArray(list) ? list : [];
}

function saveShipments(list: Shipment[]): boolean {
  return writeSaasJson(SHIPMENTS_KEY, list.slice(0, 150));
}

function zoneMultiplier(zone: ShippingZone): number {
  return SHIPPING_ZONES.find((z) => z.key === zone)?.multiplier || 1;
}

export function quoteShipping(input: {
  carrierId: string;
  zone: ShippingZone;
  weightKg: number;
  codAmount?: number;
}): ShippingQuote | null {
  const carrier = getShippingCarriers().find((c) => c.id === input.carrierId);
  if (!carrier) return null;
  const weightKg = Math.min(100, Math.max(0.1, Number(input.weightKg) || 0.5));
  const cod = Math.max(0, Number(input.codAmount) || 0);
  const mult = zoneMultiplier(input.zone);
  const baseCost = roundMoney((carrier.baseRate + carrier.perKg * weightKg) * mult);
  const codFee = roundMoney((cod * carrier.codFeePct) / 100);
  return {
    carrier,
    zone: input.zone,
    weightKg,
    baseCost,
    codFee,
    total: roundMoney(baseCost + codFee),
    etaDays: carrier.etaDays,
  };
}

export function compareShippingQuotes(
  zone: ShippingZone,
  weightKg: number,
  codAmount = 0
): ShippingQuote[] {
  return getShippingCarriers()
    .filter((c) => c.enabled)
    .map((c) => quoteShipping({ carrierId: c.id, zone, weightKg, codAmount }))
    .filter((q): q is ShippingQuote => q !== null)
    .sort((a, b) => a.total - b.total);
}

export function createShipment(input: {
  orderId?: string;
  carrierId: string;
  customerName: string;
  city: string;
  zone: ShippingZone;
  weightKg: number;
  codAmount: number;
}): { ok: boolean; message: string; shipment?: Shipment } {
  const name = cleanStr(input.customerName, 80);
  const city = cleanStr(input.city, 60);
  if (name.length < 2) return { ok: false, message: "اسم المستلم مطلوب." };
  if (city.length < 2) return { ok: false, message: "المدينة مطلوبة." };
  const quote = quoteShipping({
    carrierId: input.carrierId,
    zone: input.zone,
    weightKg: input.weightKg,
    codAmount: input.codAmount,
  });
  if (!quote) return { ok: false, message: "شركة الشحن غير موجودة." };
  if (!quote.carrier.enabled) return { ok: false, message: "شركة الشحن معطّلة حاليًا." };
  const now = Date.now();
  const digits = String(Math.floor(100000 + Math.random() * 900000));
  const shipment: Shipment = {
    id: saasId("shp"),
    awb: `${quote.carrier.code}-${digits}`,
    orderId: cleanStr(input.orderId, 40),
    carrierId: quote.carrier.id,
    carrierName: quote.carrier.name,
    customerName: name,
    city,
    zone: input.zone,
    weightKg: quote.weightKg,
    codAmount: roundMoney(Math.max(0, Number(input.codAmount) || 0)),
    shippingCost: quote.total,
    status: "created",
    createdAtMs: now,
    updatedAtMs: now,
    trackingEvents: [
      { atMs: now, status: "created", label: `تم إنشاء بوليصة الشحن ${`${quote.carrier.code}-${digits}`}`, location: city },
    ],
  };
  if (!saveShipments([shipment, ...getShipments()])) return { ok: false, message: "تعذّر حفظ البوليصة." };
  return { ok: true, message: `تم إصدار بوليصة ${shipment.awb} عبر ${quote.carrier.name} بتكلفة ${quote.total} ج.م.`, shipment };
}

const SHIPMENT_FLOW: Shipment["status"][] = ["created", "picked_up", "in_transit", "delivered"];
const SHIPMENT_LABELS: Record<Shipment["status"], string> = {
  created: "تم إنشاء البوليصة",
  picked_up: "تم استلام الشحنة من التاجر",
  in_transit: "الشحنة في الطريق إلى العميل",
  delivered: "تم تسليم الشحنة للعميل",
  returned: "مرتجعة إلى المرسل",
};

export function advanceShipment(id: string): { ok: boolean; message: string; shipment?: Shipment } {
  const list = getShipments();
  const target = list.find((s) => s.id === id);
  if (!target) return { ok: false, message: "الشحنة غير موجودة." };
  const idx = SHIPMENT_FLOW.indexOf(target.status);
  if (target.status === "returned") return { ok: false, message: "الشحنة مرتجعة." };
  if (idx < 0 || idx >= SHIPMENT_FLOW.length - 1) return { ok: false, message: "تم تسليم الشحنة بالفعل." };
  const nextStatus = SHIPMENT_FLOW[idx + 1];
  const now = Date.now();
  const updated: Shipment = {
    ...target,
    status: nextStatus,
    updatedAtMs: now,
    trackingEvents: [
      ...target.trackingEvents,
      { atMs: now, status: nextStatus, label: SHIPMENT_LABELS[nextStatus], location: target.city },
    ],
  };
  if (!saveShipments(list.map((s) => (s.id === id ? updated : s)))) {
    return { ok: false, message: "تعذّر تحديث الشحنة." };
  }
  return { ok: true, message: `${updated.awb}: ${SHIPMENT_LABELS[nextStatus]}.`, shipment: updated };
}

export function returnShipment(id: string): boolean {
  const list = getShipments();
  const target = list.find((s) => s.id === id);
  if (!target || target.status === "delivered") return false;
  const now = Date.now();
  return saveShipments(
    list.map((s) =>
      s.id === id
        ? {
            ...s,
            status: "returned" as const,
            updatedAtMs: now,
            trackingEvents: [
              ...s.trackingEvents,
              { atMs: now, status: "returned" as const, label: SHIPMENT_LABELS.returned, location: s.city },
            ],
          }
        : s
    )
  );
}

export function deleteShipment(id: string): boolean {
  return saveShipments(getShipments().filter((s) => s.id !== id));
}

/* ============================ 17) صلاحيات الموظفين الدقيقة ============================ */

export type GranularRole = "owner" | "manager" | "cashier" | "warehouse" | "sales" | "technician";

export const GRANULAR_ROLES: { key: GranularRole; label: string; icon: string }[] = [
  { key: "owner", label: "صاحب المشروع", icon: "👑" },
  { key: "manager", label: "مدير الفرع", icon: "🏢" },
  { key: "cashier", label: "كاشير", icon: "🧾" },
  { key: "warehouse", label: "أمين مخزن", icon: "📦" },
  { key: "sales", label: "مبيعات", icon: "🛍️" },
  { key: "technician", label: "فني صيانة", icon: "🔧" },
];

export type GranularCapability =
  | "pos.discount"
  | "pos.refund"
  | "pos.void"
  | "inventory.adjust"
  | "inventory.transfer"
  | "reports.export"
  | "customers.viewPII"
  | "customers.delete"
  | "settings.appearance"
  | "staff.manage"
  | "backup.restore"
  | "api.keys";

export const GRANULAR_CAPABILITIES: { key: GranularCapability; label: string; group: string }[] = [
  { key: "pos.discount", label: "منح خصم على الفاتورة", group: "نقطة البيع" },
  { key: "pos.refund", label: "استرداد مبلغ للعميل", group: "نقطة البيع" },
  { key: "pos.void", label: "إلغاء فاتورة / مرتجع", group: "نقطة البيع" },
  { key: "inventory.adjust", label: "تعديل كميات المخزون", group: "المخزون" },
  { key: "inventory.transfer", label: "تحويل مخزون بين الفروع", group: "المخزون" },
  { key: "reports.export", label: "تصدير التقارير", group: "التقارير" },
  { key: "customers.viewPII", label: "عرض بيانات العملاء كاملة", group: "العملاء" },
  { key: "customers.delete", label: "حذف حسابات العملاء", group: "العملاء" },
  { key: "settings.appearance", label: "تعديل إعدادات المظهر", group: "الإعدادات" },
  { key: "staff.manage", label: "إدارة الموظفين والصلاحيات", group: "الإعدادات" },
  { key: "backup.restore", label: "استعادة النسخ الاحتياطية", group: "الإعدادات" },
  { key: "api.keys", label: "إدارة مفاتيح API", group: "الإعدادات" },
];

export type GranularMatrix = Record<GranularRole, Record<GranularCapability, boolean>>;

export const DEFAULT_GRANULAR_MATRIX: GranularMatrix = {
  owner: {
    "pos.discount": true, "pos.refund": true, "pos.void": true, "inventory.adjust": true,
    "inventory.transfer": true, "reports.export": true, "customers.viewPII": true, "customers.delete": true,
    "settings.appearance": true, "staff.manage": true, "backup.restore": true, "api.keys": true,
  },
  manager: {
    "pos.discount": true, "pos.refund": true, "pos.void": true, "inventory.adjust": true,
    "inventory.transfer": true, "reports.export": true, "customers.viewPII": true, "customers.delete": false,
    "settings.appearance": true, "staff.manage": true, "backup.restore": false, "api.keys": false,
  },
  cashier: {
    "pos.discount": true, "pos.refund": false, "pos.void": false, "inventory.adjust": false,
    "inventory.transfer": false, "reports.export": false, "customers.viewPII": true, "customers.delete": false,
    "settings.appearance": false, "staff.manage": false, "backup.restore": false, "api.keys": false,
  },
  warehouse: {
    "pos.discount": false, "pos.refund": false, "pos.void": false, "inventory.adjust": true,
    "inventory.transfer": true, "reports.export": true, "customers.viewPII": false, "customers.delete": false,
    "settings.appearance": false, "staff.manage": false, "backup.restore": false, "api.keys": false,
  },
  sales: {
    "pos.discount": true, "pos.refund": true, "pos.void": false, "inventory.adjust": false,
    "inventory.transfer": false, "reports.export": false, "customers.viewPII": true, "customers.delete": false,
    "settings.appearance": false, "staff.manage": false, "backup.restore": false, "api.keys": false,
  },
  technician: {
    "pos.discount": false, "pos.refund": false, "pos.void": false, "inventory.adjust": true,
    "inventory.transfer": false, "reports.export": false, "customers.viewPII": true, "customers.delete": false,
    "settings.appearance": false, "staff.manage": false, "backup.restore": false, "api.keys": false,
  },
};

const GRANULAR_KEY = "bebo_saas_granular_perms_v1";

export function getGranularMatrix(): GranularMatrix {
  const raw = readSaasJson<Partial<Record<GranularRole, Partial<Record<GranularCapability, boolean>>>>>(GRANULAR_KEY, {});
  const out = {} as GranularMatrix;
  for (const role of GRANULAR_ROLES) {
    const patch = raw && typeof raw === "object" ? raw[role.key] : undefined;
    const row = { ...DEFAULT_GRANULAR_MATRIX[role.key] };
    if (patch && typeof patch === "object") {
      for (const cap of GRANULAR_CAPABILITIES) {
        if (typeof patch[cap.key] === "boolean") row[cap.key] = patch[cap.key] as boolean;
      }
    }
    if (role.key === "owner") {
      for (const cap of GRANULAR_CAPABILITIES) row[cap.key] = true;
    }
    out[role.key] = row;
  }
  return out;
}

export function setGranularPermission(
  role: GranularRole,
  cap: GranularCapability,
  allowed: boolean
): { ok: boolean; message: string; matrix: GranularMatrix } {
  if (role === "owner" && !allowed) {
    return { ok: false, message: "لا يمكن سحب الصلاحيات الأساسية من صاحب المشروع.", matrix: getGranularMatrix() };
  }
  const current = getGranularMatrix();
  const next = { ...current, [role]: { ...current[role], [cap]: allowed } };
  if (!writeSaasJson(GRANULAR_KEY, next)) {
    return { ok: false, message: "تعذّر حفظ الصلاحيات.", matrix: current };
  }
  return { ok: true, message: "تم تحديث الصلاحية.", matrix: getGranularMatrix() };
}

export function resetGranularMatrix(): GranularMatrix {
  removeSaasKey(GRANULAR_KEY);
  return getGranularMatrix();
}

/* ============================ 18) فوترة الزيادة والترقية التلقائية ============================ */

export interface OverageConfig {
  autoUpgrade: boolean;
  hardCap: boolean;
  billingCycle: "monthly" | "annual";
  notifyAtPct: number;
}

export const DEFAULT_OVERAGE_CONFIG: OverageConfig = {
  autoUpgrade: true,
  hardCap: false,
  billingCycle: "monthly",
  notifyAtPct: 80,
};

export interface OverageLine {
  key: string;
  label: string;
  used: number;
  limit: number;
  units: number;
  unitPrice: number;
  total: number;
}

export interface OverageQuote {
  tierId: SaasTierId;
  tierName: string;
  basePrice: number;
  lines: OverageLine[];
  overageTotal: number;
  grandTotal: number;
  suggestedPlanId: SaasTierId | null;
  suggestedPlanName: string | null;
  suggestedPlanPrice: number | null;
  nextInvoiceDateMs: number;
}

export interface TierUpgradeRecord {
  id: string;
  fromTier: string;
  toTier: string;
  reason: string;
  atMs: number;
}

const OVERAGE_CONFIG_KEY = "bebo_owner_saas_overage_config_v1";
const UPGRADE_HISTORY_KEY = "bebo_owner_saas_tier_upgrades_v1";

export function getOverageConfig(): OverageConfig {
  const raw = readSaasJson<Partial<OverageConfig>>(OVERAGE_CONFIG_KEY, {});
  return {
    autoUpgrade: typeof raw.autoUpgrade === "boolean" ? raw.autoUpgrade : DEFAULT_OVERAGE_CONFIG.autoUpgrade,
    hardCap: typeof raw.hardCap === "boolean" ? raw.hardCap : DEFAULT_OVERAGE_CONFIG.hardCap,
    billingCycle: raw.billingCycle === "annual" ? "annual" : "monthly",
    notifyAtPct: Math.min(100, Math.max(50, Math.round(Number(raw.notifyAtPct) || 80))),
  };
}

export function setOverageConfig(patch: Partial<OverageConfig>): { ok: boolean; message: string; config?: OverageConfig } {
  const next = { ...getOverageConfig(), ...patch };
  if (!writeSaasJson(OVERAGE_CONFIG_KEY, next)) return { ok: false, message: "تعذّر حفظ الإعدادات." };
  return { ok: true, message: "تم حفظ إعدادات الفوترة.", config: getOverageConfig() };
}

export function computeOverageQuote(nowMs = Date.now()): OverageQuote {
  const enforcement = getTierEnforcement(nowMs);
  const tier = getSaasTier();
  const lines: OverageLine[] = enforcement.rows
    .filter((r) => r.overageUnits > 0)
    .map((r) => ({
      key: r.key,
      label: r.label,
      used: r.used,
      limit: r.limit,
      units: r.overageUnits,
      unitPrice: OVERAGE_RATES[r.key],
      total: r.overageCost,
    }));
  const overageTotal = roundMoney(lines.reduce((s, l) => s + l.total, 0));
  const basePrice = tier.priceMonthly;
  const idx = SAAS_TIERS.findIndex((t) => t.id === tier.id);
  const nextTier = idx >= 0 && idx < SAAS_TIERS.length - 1 ? SAAS_TIERS[idx + 1] : null;
  const usage = enforcement.rows.reduce<Record<string, number>>((acc, r) => {
    acc[r.key] = r.used;
    return acc;
  }, {});
  // لا تُقترح الترقية إلا عند وجود تجاوز فعلي للحدود تستطيع الشريحة الأعلى استيعابه.
  const shouldUpgrade =
    lines.length > 0 &&
    nextTier !== null &&
    Object.entries(usage).every(([k, used]) => used <= nextTier.limits[k as keyof typeof nextTier.limits]);
  const d = new Date(nowMs);
  const nextInvoiceDateMs = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
  return {
    tierId: tier.id,
    tierName: tier.name,
    basePrice,
    lines,
    overageTotal,
    grandTotal: roundMoney(basePrice + overageTotal),
    suggestedPlanId: shouldUpgrade && nextTier ? nextTier.id : null,
    suggestedPlanName: shouldUpgrade && nextTier ? nextTier.name : null,
    suggestedPlanPrice: shouldUpgrade && nextTier ? nextTier.priceMonthly : null,
    nextInvoiceDateMs,
  };
}

export function getTierUpgradeHistory(): TierUpgradeRecord[] {
  const list = readSaasJson<TierUpgradeRecord[]>(UPGRADE_HISTORY_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function applyAutoUpgrade(nowMs = Date.now()): { ok: boolean; message: string; upgradedTo?: SaasTierId; record?: TierUpgradeRecord } {
  const cfg = getOverageConfig();
  if (!cfg.autoUpgrade) {
    return { ok: false, message: "الترقية التلقائية معطّلة — فعّلها من الإعدادات." };
  }
  const quote = computeOverageQuote(nowMs);
  if (!quote.suggestedPlanId) {
    return {
      ok: false,
      message:
        quote.lines.length === 0
          ? "الاستهلاك داخل حدود الشريحة — لا حاجة لترقية."
          : "الاستهلاك يتجاوز حتى الشريحة الأعلى — راجع الموارد يدويًا.",
    };
  }
  const res = setSaasTier(quote.suggestedPlanId);
  if (!res.ok) return { ok: false, message: res.message };
  const record: TierUpgradeRecord = {
    id: saasId("upg"),
    fromTier: quote.tierName,
    toTier: quote.suggestedPlanName || quote.suggestedPlanId,
    reason: `تجاوز الحدود: ${quote.lines.map((l) => `${l.label} +${l.units}`).join("، ")}`,
    atMs: nowMs,
  };
  writeSaasJson(UPGRADE_HISTORY_KEY, [record, ...getTierUpgradeHistory()].slice(0, 40));
  appendImmutableAudit("owner", "tier.auto_upgrade", `${record.fromTier} → ${record.toTier} (${record.reason})`);
  return {
    ok: true,
    message: `تمت الترقية تلقائيًا إلى ${record.toTier} بسعر ${quote.suggestedPlanPrice} ج.م/شهر بدل فوترة زيادة ${quote.overageTotal} ج.م.`,
    upgradedTo: quote.suggestedPlanId,
    record,
  };
}

export function resetSaasGrowthState(): void {
  removeSaasKey(RECOVERY_TEMPLATES_KEY);
  removeSaasKey(ABANDONED_CARTS_KEY);
  removeSaasKey(LOYALTY_CONFIG_KEY);
  removeSaasKey(LOYALTY_MEMBERS_KEY);
  removeSaasKey(LOYALTY_TXNS_KEY);
  removeSaasKey(CARRIERS_KEY);
  removeSaasKey(SHIPMENTS_KEY);
  removeSaasKey(GRANULAR_KEY);
  removeSaasKey(OVERAGE_CONFIG_KEY);
  removeSaasKey(UPGRADE_HISTORY_KEY);
}
