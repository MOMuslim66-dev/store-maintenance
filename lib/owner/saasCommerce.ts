// (2) قدرات التجارة الإلكترونية المتقدمة:
// 6) Webhooks مع Idempotency  7) API Keys للعملاء  8) تعدد العملات والضرائب الإقليمية  9) محرك التوصيات الذكي

import { getOrders } from "@/lib/ordersStorage";
import { getEffectiveProductPrice, getProducts } from "@/lib/storeStorage";
import { appendImmutableAudit } from "@/lib/owner/saasControl";
import {
  cleanStr,
  fnv1a,
  isHttpsUrl,
  readSaasJson,
  removeSaasKey,
  roundMoney,
  saasId,
  writeSaasJson,
} from "@/lib/owner/saasStore";

/* ============================ 6) Webhooks مع Idempotency ============================ */

export const SAAS_WEBHOOK_EVENTS = [
  "order.created",
  "order.paid",
  "ticket.updated",
  "customer.created",
  "invoice.paid",
  "cart.abandoned",
] as const;

export type SaasWebhookEvent = (typeof SAAS_WEBHOOK_EVENTS)[number];

export interface WebhookRetryEntry {
  atMs: number;
  status: number | null;
  error: string;
}

export interface IdempotentDelivery {
  id: string;
  endpoint: string;
  event: SaasWebhookEvent;
  idempotencyKey: string;
  payload: string;
  status: "pending" | "delivered" | "failed";
  attempts: number;
  maxAttempts: number;
  createdAtMs: number;
  lastAttemptAtMs: number | null;
  lastStatus: number | null;
  lastError: string;
  retryLog: WebhookRetryEntry[];
}

const DELIVERIES_KEY = "bebo_saas_webhook_deliveries_v1";
const MAX_DELIVERIES = 60;

export function getIdempotentDeliveries(): IdempotentDelivery[] {
  const list = readSaasJson<IdempotentDelivery[]>(DELIVERIES_KEY, []);
  return Array.isArray(list) ? list : [];
}

function saveDeliveries(list: IdempotentDelivery[]): boolean {
  return writeSaasJson(DELIVERIES_KEY, list.slice(0, MAX_DELIVERIES));
}

async function postWebhook(
  url: string,
  body: string,
  key: string,
  event: string,
  timeoutMs = 6000
): Promise<{ status: number | null; error: string; ok: boolean }> {
  if (typeof fetch !== "function") return { status: null, error: "fetch غير متاح", ok: false };
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Bebo-Event": event,
        "Idempotency-Key": key,
      },
      body,
      signal: controller ? controller.signal : undefined,
    });
    return { status: res.status, error: res.ok ? "" : `HTTP ${res.status}`, ok: res.ok };
  } catch (err) {
    return { status: null, error: err instanceof Error ? err.message : "فشل الاتصال", ok: false };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function sendIdempotentWebhook(input: {
  endpoint: string;
  event: SaasWebhookEvent;
  payload: Record<string, unknown>;
  idempotencyKey?: string;
}): Promise<{ ok: boolean; duplicate: boolean; message: string; delivery?: IdempotentDelivery }> {
  const endpoint = cleanStr(input.endpoint, 500);
  if (!isHttpsUrl(endpoint)) {
    return { ok: false, duplicate: false, message: "رابط الـ Webhook يجب أن يبدأ بـ https:// صالح." };
  }
  if (!(SAAS_WEBHOOK_EVENTS as readonly string[]).includes(input.event)) {
    return { ok: false, duplicate: false, message: "نوع الحدث غير مدعوم." };
  }
  const key = cleanStr(input.idempotencyKey, 80) || `idem_${saasId("evt")}`;
  const list = getIdempotentDeliveries();
  const existing = list.find((d) => d.idempotencyKey === key);
  if (existing) {
    return {
      ok: existing.status !== "failed",
      duplicate: true,
      message: "طلب مكرر (Idempotency Key مستخدم) — تم إرجاع النتيجة السابقة بدون إرسال جديد.",
      delivery: existing,
    };
  }
  const delivery: IdempotentDelivery = {
    id: saasId("whd"),
    endpoint,
    event: input.event,
    idempotencyKey: key,
    payload: JSON.stringify(input.payload ?? {}).slice(0, 20000),
    status: "pending",
    attempts: 0,
    maxAttempts: 5,
    createdAtMs: Date.now(),
    lastAttemptAtMs: null,
    lastStatus: null,
    lastError: "",
    retryLog: [],
  };
  const result = await postWebhook(endpoint, delivery.payload, key, input.event);
  delivery.attempts = 1;
  delivery.lastAttemptAtMs = Date.now();
  delivery.lastStatus = result.status;
  delivery.lastError = result.error;
  delivery.status = result.ok ? "delivered" : "failed";
  delivery.retryLog.push({ atMs: Date.now(), status: result.status, error: result.error });
  saveDeliveries([delivery, ...list]);
  appendImmutableAudit("owner", "webhook.send", `${input.event} → ${endpoint} (${delivery.status})`);
  return {
    ok: result.ok,
    duplicate: false,
    message: result.ok
      ? "تم إرسال الـ Webhook بنجاح (HTTP " + result.status + ")."
      : `فشل الإرسال: ${result.error}. يمكن إعادة المحاولة من سجل التسليم.`,
    delivery,
  };
}

export async function retryIdempotentDelivery(id: string): Promise<{ ok: boolean; message: string; delivery?: IdempotentDelivery }> {
  const list = getIdempotentDeliveries();
  const current = list.find((d) => d.id === id);
  if (!current) return { ok: false, message: "التسليم غير موجود." };
  if (current.status === "delivered") return { ok: true, message: "التسليم ناجح بالفعل.", delivery: current };
  if (current.attempts >= current.maxAttempts) {
    return { ok: false, message: `تم استنفاد الحد الأقصى للمحاولات (${current.maxAttempts}).`, delivery: current };
  }
  const result = await postWebhook(current.endpoint, current.payload, current.idempotencyKey, current.event);
  const updated: IdempotentDelivery = {
    ...current,
    attempts: current.attempts + 1,
    lastAttemptAtMs: Date.now(),
    lastStatus: result.status,
    lastError: result.error,
    status: result.ok ? "delivered" : "failed",
    retryLog: [...current.retryLog, { atMs: Date.now(), status: result.status, error: result.error }].slice(-10),
  };
  saveDeliveries(list.map((d) => (d.id === id ? updated : d)));
  return {
    ok: result.ok,
    message: result.ok ? `نجحت المحاولة رقم ${updated.attempts}.` : `المحاولة ${updated.attempts} فشلت: ${result.error}`,
    delivery: updated,
  };
}

export function deleteIdempotentDelivery(id: string): boolean {
  const list = getIdempotentDeliveries();
  return saveDeliveries(list.filter((d) => d.id !== id));
}

export function clearIdempotentDeliveries(): void {
  removeSaasKey(DELIVERIES_KEY);
}

/* ============================ 7) إدارة الـ API والـ Webhooks للعملاء ============================ */

export const API_SCOPES = [
  { key: "orders:read", label: "قراءة الطلبات" },
  { key: "orders:write", label: "إنشاء/تحديث الطلبات" },
  { key: "products:read", label: "قراءة المنتجات" },
  { key: "products:write", label: "تعديل المنتجات" },
  { key: "customers:read", label: "قراءة العملاء" },
  { key: "webhooks:manage", label: "إدارة الويبهوكس" },
  { key: "reports:read", label: "قراءة التقارير" },
] as const;

export type ApiScope = (typeof API_SCOPES)[number]["key"];

export interface ApiKeyRecord {
  id: string;
  label: string;
  prefix: string;
  preview: string;
  keyHash: string;
  scopes: ApiScope[];
  createdAtMs: number;
  lastUsedAtMs: number | null;
  active: boolean;
  revokedAtMs: number | null;
}

const API_KEYS_KEY = "bebo_saas_api_keys_v1";

function randomToken(length: number): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < length; i++) out += alphabet[bytes[i] % alphabet.length];
    return out;
  }
  for (let i = 0; i < length; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

export function getApiKeys(): ApiKeyRecord[] {
  const list = readSaasJson<ApiKeyRecord[]>(API_KEYS_KEY, []);
  return Array.isArray(list) ? list : [];
}

function saveApiKeys(list: ApiKeyRecord[]): boolean {
  return writeSaasJson(API_KEYS_KEY, list);
}

export function createApiKey(
  labelInput: string,
  scopesInput: ApiScope[]
): { ok: boolean; message: string; plainKey?: string; record?: ApiKeyRecord } {
  const label = cleanStr(labelInput, 60);
  if (label.length < 2) return { ok: false, message: "اسم المفتاح مطلوب (حرفان على الأقل)." };
  const validScopes = API_SCOPES.map((s) => s.key).filter((s) => scopesInput.includes(s));
  if (validScopes.length === 0) return { ok: false, message: "اختر صلاحية واحدة على الأقل للمفتاح." };
  const secret = randomToken(28);
  const prefix = `bk_${saasId("live").replace(/[^a-z0-9]/g, "").slice(-4)}`;
  const plainKey = `${prefix}_${secret}`;
  const record: ApiKeyRecord = {
    id: saasId("key"),
    label,
    prefix,
    preview: `${prefix}_${secret.slice(0, 4)}…${secret.slice(-4)}`,
    keyHash: fnv1a(`${prefix}:${secret}`),
    scopes: validScopes,
    createdAtMs: Date.now(),
    lastUsedAtMs: null,
    active: true,
    revokedAtMs: null,
  };
  if (!saveApiKeys([record, ...getApiKeys()])) {
    return { ok: false, message: "تعذّر حفظ المفتاح." };
  }
  appendImmutableAudit("owner", "api_key.create", `${label} [${validScopes.join(", ")}]`);
  return {
    ok: true,
    message: "تم إنشاء المفتاح. انسخه الآن — لن يظهر كاملًا مرة أخرى.",
    plainKey,
    record,
  };
}

export function revokeApiKey(id: string): { ok: boolean; message: string } {
  const list = getApiKeys();
  const target = list.find((k) => k.id === id);
  if (!target) return { ok: false, message: "المفتاح غير موجود." };
  const next = list.map((k) =>
    k.id === id ? { ...k, active: false, revokedAtMs: Date.now() } : k
  );
  if (!saveApiKeys(next)) return { ok: false, message: "تعذّر إلغاء المفتاح." };
  appendImmutableAudit("owner", "api_key.revoke", target.label);
  return { ok: true, message: "تم إلغاء المفتاح نهائيًا." };
}

export function deleteApiKey(id: string): boolean {
  return saveApiKeys(getApiKeys().filter((k) => k.id !== id));
}

/** التحقق من مفتاح API وتحديث آخر استخدام (للـ API مستقبلًا). */
export function verifyApiKey(plainKey: string, requiredScope?: ApiScope): ApiKeyRecord | null {
  const parts = cleanStr(plainKey, 160).split("_");
  if (parts.length < 3) return null;
  const prefix = `${parts[0]}_${parts[1]}`;
  const secret = parts.slice(2).join("_");
  const hash = fnv1a(`${prefix}:${secret}`);
  const list = getApiKeys();
  const found = list.find((k) => k.keyHash === hash && k.active);
  if (!found) return null;
  if (requiredScope && !found.scopes.includes(requiredScope)) return null;
  const next = list.map((k) => (k.id === found.id ? { ...k, lastUsedAtMs: Date.now() } : k));
  saveApiKeys(next);
  return { ...found, lastUsedAtMs: Date.now() };
}

export function clearApiKeys(): void {
  removeSaasKey(API_KEYS_KEY);
}

/* ============================ 8) العملات المتعددة والضرائب الإقليمية ============================ */

export interface CurrencyDef {
  code: string;
  name: string;
  symbol: string;
  /** قيمة الوحدة الواحدة بالجنيه المصري (العملة الأساسية). */
  rateToEgp: number;
  enabled: boolean;
}

export interface TaxRegion {
  code: string;
  name: string;
  country: string;
  ratePct: number;
  enabled: boolean;
}

export interface CurrencyTaxConfig {
  baseCurrency: string;
  pricesIncludeTax: boolean;
  autoDetectByLocation: boolean;
  currencies: CurrencyDef[];
  regions: TaxRegion[];
}

export const DEFAULT_CURRENCY_TAX_CONFIG: CurrencyTaxConfig = {
  baseCurrency: "EGP",
  pricesIncludeTax: false,
  autoDetectByLocation: true,
  currencies: [
    { code: "EGP", name: "جنيه مصري", symbol: "ج.م", rateToEgp: 1, enabled: true },
    { code: "USD", name: "دولار أمريكي", symbol: "$", rateToEgp: 48.5, enabled: true },
    { code: "EUR", name: "يورو", symbol: "€", rateToEgp: 52.8, enabled: true },
    { code: "SAR", name: "ريال سعودي", symbol: "ر.س", rateToEgp: 12.93, enabled: true },
    { code: "AED", name: "درهم إماراتي", symbol: "د.إ", rateToEgp: 13.2, enabled: true },
  ],
  regions: [
    { code: "EG", name: "مصر (VAT)", country: "مصر", ratePct: 14, enabled: true },
    { code: "SA", name: "السعودية (VAT)", country: "السعودية", ratePct: 15, enabled: true },
    { code: "AE", name: "الإمارات (VAT)", country: "الإمارات", ratePct: 5, enabled: true },
    { code: "GB", name: "بريطانيا (VAT)", country: "بريطانيا", ratePct: 20, enabled: true },
    { code: "EU", name: "الاتحاد الأوروبي (VAT)", country: "أوروبا", ratePct: 19, enabled: true },
  ],
};

const CURRENCY_TAX_KEY = "bebo_saas_currency_tax_v1";

export function getCurrencyTaxConfig(): CurrencyTaxConfig {
  const raw = readSaasJson<Partial<CurrencyTaxConfig>>(CURRENCY_TAX_KEY, {});
  const def = DEFAULT_CURRENCY_TAX_CONFIG;
  const currencies = Array.isArray(raw.currencies) ? raw.currencies : [];
  const regions = Array.isArray(raw.regions) ? raw.regions : [];
  return {
    baseCurrency: "EGP",
    pricesIncludeTax: typeof raw.pricesIncludeTax === "boolean" ? raw.pricesIncludeTax : def.pricesIncludeTax,
    autoDetectByLocation:
      typeof raw.autoDetectByLocation === "boolean" ? raw.autoDetectByLocation : def.autoDetectByLocation,
    currencies: def.currencies.map((d) => {
      const found = currencies.find((c) => c && c.code === d.code);
      return {
        ...d,
        rateToEgp:
          found && Number.isFinite(Number(found.rateToEgp)) && Number(found.rateToEgp) > 0
            ? Number(found.rateToEgp)
            : d.rateToEgp,
        enabled: found && typeof found.enabled === "boolean" ? found.enabled : d.enabled,
      };
    }),
    regions: def.regions.map((d) => {
      const found = regions.find((r) => r && r.code === d.code);
      return {
        ...d,
        ratePct:
          found && Number.isFinite(Number(found.ratePct)) && Number(found.ratePct) >= 0
            ? Math.min(100, Number(found.ratePct))
            : d.ratePct,
        enabled: found && typeof found.enabled === "boolean" ? found.enabled : d.enabled,
      };
    }),
  };
}

export function saveCurrencyTaxConfig(patch: Partial<CurrencyTaxConfig>): { ok: boolean; message: string; config?: CurrencyTaxConfig } {
  const current = getCurrencyTaxConfig();
  const next: CurrencyTaxConfig = {
    ...current,
    ...(typeof patch.pricesIncludeTax === "boolean" ? { pricesIncludeTax: patch.pricesIncludeTax } : {}),
    ...(typeof patch.autoDetectByLocation === "boolean"
      ? { autoDetectByLocation: patch.autoDetectByLocation }
      : {}),
    currencies: Array.isArray(patch.currencies)
      ? current.currencies.map((c) => {
          const p = patch.currencies?.find((x) => x.code === c.code);
          if (!p) return c;
          return {
            ...c,
            enabled: typeof p.enabled === "boolean" ? p.enabled : c.enabled,
            rateToEgp: Number(p.rateToEgp) > 0 ? Number(p.rateToEgp) : c.rateToEgp,
          };
        })
      : current.currencies,
    regions: Array.isArray(patch.regions)
      ? current.regions.map((r) => {
          const p = patch.regions?.find((x) => x.code === r.code);
          if (!p) return r;
          const rate = Number(p.ratePct);
          return {
            ...r,
            enabled: typeof p.enabled === "boolean" ? p.enabled : r.enabled,
            ratePct: Number.isFinite(rate) ? Math.min(100, Math.max(0, rate)) : r.ratePct,
          };
        })
      : current.regions,
  };
  if (!writeSaasJson(CURRENCY_TAX_KEY, next)) return { ok: false, message: "تعذّر حفظ إعدادات العملات والضرائب." };
  appendImmutableAudit("owner", "currency_tax.save", `base=${next.baseCurrency}`);
  return { ok: true, message: "تم حفظ إعدادات العملات والضرائب.", config: next };
}

export function convertCurrency(amountEgp: number, toCode: string, config = getCurrencyTaxConfig()): number | null {
  const to = config.currencies.find((c) => c.code === toCode);
  if (!to) return null;
  return Math.round(((Number(amountEgp) || 0) / to.rateToEgp) * 100) / 100;
}

export function calcRegionalTax(
  amountBase: number,
  regionCode: string,
  config = getCurrencyTaxConfig()
): { region: TaxRegion; net: number; taxAmount: number; total: number } | null {
  const region = config.regions.find((r) => r.code === regionCode);
  if (!region) return null;
  const amount = Math.max(0, Number(amountBase) || 0);
  if (config.pricesIncludeTax) {
    const net = amount / (1 + region.ratePct / 100);
    const taxAmount = amount - net;
    return { region, net: roundMoney(net), taxAmount: roundMoney(taxAmount), total: roundMoney(amount) };
  }
  const taxAmount = (amount * region.ratePct) / 100;
  return { region, net: roundMoney(amount), taxAmount: roundMoney(taxAmount), total: roundMoney(amount + taxAmount) };
}

/* ============================ 9) محرك التوصيات الذكي (AI Merchandising) ============================ */

export type MerchStrategy = "hybrid" | "similar" | "complementary" | "bestsellers";

export interface MerchSettings {
  enabled: boolean;
  strategy: MerchStrategy;
  maxItems: number;
  minConfidence: number;
  showReasons: boolean;
}

export const DEFAULT_MERCH_SETTINGS: MerchSettings = {
  enabled: true,
  strategy: "hybrid",
  maxItems: 4,
  minConfidence: 20,
  showReasons: true,
};

const MERCH_KEY = "bebo_saas_merch_settings_v1";

export function getMerchSettings(): MerchSettings {
  const raw = readSaasJson<Partial<MerchSettings>>(MERCH_KEY, {});
  const strategies: MerchStrategy[] = ["hybrid", "similar", "complementary", "bestsellers"];
  return {
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : DEFAULT_MERCH_SETTINGS.enabled,
    strategy: strategies.includes(raw.strategy as MerchStrategy)
      ? (raw.strategy as MerchStrategy)
      : DEFAULT_MERCH_SETTINGS.strategy,
    maxItems: Math.min(8, Math.max(1, Math.round(Number(raw.maxItems) || DEFAULT_MERCH_SETTINGS.maxItems))),
    minConfidence: Math.min(100, Math.max(0, Number(raw.minConfidence) || 0)),
    showReasons: typeof raw.showReasons === "boolean" ? raw.showReasons : DEFAULT_MERCH_SETTINGS.showReasons,
  };
}

export function saveMerchSettings(patch: Partial<MerchSettings>): MerchSettings {
  const next = { ...getMerchSettings(), ...patch };
  writeSaasJson(MERCH_KEY, next);
  return getMerchSettings();
}

export interface BestSellerRow {
  productId: number;
  name: string;
  qty: number;
  revenue: number;
}

export function getBestSellers(limit = 6): BestSellerRow[] {
  const map = new Map<number, BestSellerRow>();
  for (const order of getOrders()) {
    if (order.status === "cancelled") continue;
    for (const item of order.items) {
      const cur = map.get(item.productId) || {
        productId: item.productId,
        name: item.name,
        qty: 0,
        revenue: 0,
      };
      cur.qty += item.qty;
      cur.revenue += item.lineTotal || item.qty * item.unitPrice;
      cur.name = item.name || cur.name;
      map.set(item.productId, cur);
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue)
    .slice(0, limit);
}

export interface MerchRecommendation {
  productId: number;
  productName: string;
  price: number;
  category: string;
  score: number;
  confidence: number;
  source: "complementary" | "similar" | "bestseller";
  reason: string;
}

function coOccurrence(productId: number): Map<number, number> {
  const map = new Map<number, number>();
  for (const order of getOrders()) {
    if (order.status === "cancelled") continue;
    if (!order.items.some((i) => i.productId === productId)) continue;
    for (const item of order.items) {
      if (item.productId === productId) continue;
      map.set(item.productId, (map.get(item.productId) || 0) + 1);
    }
  }
  return map;
}

export function getRecommendationsForProduct(productId: number, limitInput?: number): MerchRecommendation[] {
  const settings = getMerchSettings();
  if (!settings.enabled) return [];
  const limit = Math.max(1, Math.min(8, limitInput ?? settings.maxItems));
  const products = getProducts();
  const base = products.find((p) => p.id === productId);
  if (!base) return [];
  const orders = getOrders().filter((o) => o.status !== "cancelled");
  const co = coOccurrence(productId);
  const soldQty = new Map<number, number>();
  const soldOrders = new Map<number, number>();
  for (const o of orders) {
    const seen = new Set<number>();
    for (const it of o.items) {
      soldQty.set(it.productId, (soldQty.get(it.productId) || 0) + it.qty);
      if (!seen.has(it.productId)) {
        soldOrders.set(it.productId, (soldOrders.get(it.productId) || 0) + 1);
        seen.add(it.productId);
      }
    }
  }
  const maxCo = Math.max(1, ...Array.from(co.values()));
  const maxQty = Math.max(1, ...Array.from(soldQty.values()));
  const basePrice = getEffectiveProductPrice(base);
  const list: MerchRecommendation[] = [];

  for (const p of products) {
    if (p.id === productId) continue;
    const pPrice = getEffectiveProductPrice(p);
    const sameCategory = p.category === base.category;
    const coCount = co.get(p.id) || 0;
    const qty = soldQty.get(p.id) || 0;
    let score = 0;
    let source: MerchRecommendation["source"] = "bestseller";
    let reason = "من الأكثر طلبًا في المتجر";

    const useComplementary = settings.strategy === "hybrid" || settings.strategy === "complementary";
    const useSimilar = settings.strategy === "hybrid" || settings.strategy === "similar";
    const useBest = settings.strategy === "hybrid" || settings.strategy === "bestsellers";

    if (useComplementary && coCount > 0) {
      score += 35 + (coCount / maxCo) * 40;
      source = "complementary";
      reason = `يُشترى مع «${base.name}» في ${coCount} طلب`;
    }
    if (useSimilar && sameCategory) {
      const priceDiffPct = basePrice > 0 ? Math.abs(pPrice - basePrice) / basePrice : 0;
      const closeness = Math.max(0, 1 - Math.min(1, priceDiffPct));
      score += 22 + closeness * 15;
      if (source !== "complementary") {
        source = "similar";
        reason = `من نفس القسم «${p.category}» وبسعر قريب`;
      }
    }
    if (useBest && qty > 0) {
      score += 10 + (qty / maxQty) * 20;
      if (source === "bestseller") reason = `الأكثر مبيعًا (${qty} قطعة)` + (sameCategory ? ` في «${p.category}»` : "");
    }
    if (source === "bestseller" && qty === 0 && !sameCategory) continue;
    const confidence = Math.min(100, Math.round(score));
    if (confidence < settings.minConfidence) continue;
    list.push({
      productId: p.id,
      productName: p.name,
      price: pPrice,
      category: p.category,
      score: Math.round(score * 10) / 10,
      confidence,
      source,
      reason,
    });
  }
  return list.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function getCartRecommendations(productIds: number[], limit = 4): MerchRecommendation[] {
  const inCart = new Set(productIds);
  const merged = new Map<number, MerchRecommendation>();
  for (const id of productIds) {
    for (const rec of getRecommendationsForProduct(id, 8)) {
      if (inCart.has(rec.productId)) continue;
      const prev = merged.get(rec.productId);
      if (prev) {
        merged.set(rec.productId, {
          ...prev,
          score: prev.score + rec.score,
          confidence: Math.min(100, prev.confidence + Math.round(rec.confidence / 2)),
          reason: rec.reason,
        });
      } else {
        merged.set(rec.productId, { ...rec });
      }
    }
  }
  return Array.from(merged.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, Math.min(8, limit)));
}

export function resetSaasCommerceState(): void {
  removeSaasKey(DELIVERIES_KEY);
  removeSaasKey(API_KEYS_KEY);
  removeSaasKey(CURRENCY_TAX_KEY);
  removeSaasKey(MERCH_KEY);
}
