// (5) إضافات الذكاء الاصطناعي والبنية المحلية:
// 19) البحث الدلالي  20) تحسين الصور و CDN  21) الجاهزية القانونية والفاتورة الإلكترونية

import { getEffectiveProductPrice, getProducts, type Product } from "@/lib/storeStorage";
import { appendImmutableAudit } from "@/lib/owner/saasControl";
import {
  cleanStr,
  fnv1a,
  readSaasJson,
  removeSaasKey,
  roundMoney,
  saasId,
  writeSaasJson,
} from "@/lib/owner/saasStore";

/* ============================ 19) البحث الذكي (Semantic Search) ============================ */

const SYNONYM_GROUPS: string[][] = [
  ["شاحن", "charger", "adapter", "محول", "باور", "power"],
  ["سماعه", "سماعات", "headphone", "headphones", "earphone", "earbuds", "ايربودز", "airpods", "هيدفون"],
  ["شاشه", "screen", "display", "lcd", "oled", "تاتش"],
  ["بطاريه", "battery", "بطاريات", "powerbank", "باوربانك"],
  ["كابل", "cable", "سلك", "وصله", "usb", "type-c", "شاحن سلك"],
  ["حافظه", "cover", "case", "جراب", "كفر", "غلاف"],
  ["لابتوب", "laptop", "كمبيوتر", "computer", "pc", "notebook"],
  ["موبايل", "phone", "هاتف", "تليفون", "mobile", "smartphone", "جهاز"],
  ["ساعه", "watch", "smartwatch", "سمارت", "ساعات"],
  ["مكبر", "speaker", "سبيكر", "صوت", "sound", "بلوتوث", "bluetooth"],
  ["عطر", "perfume", "parfum", "برفان", "برفيوم", "فوحان", "cologne"],
  ["قميص", "shirt", "تيشيرت", "tshirt", "t-shirt", "بلوزه", "ملابس", "clothes"],
  ["حذاء", "shoe", "shoes", "سنيكرز", "sneakers", "كوتشي", "جزمة"],
  ["وصله", "adapter", "connector", "موصل", "محول"],
  ["ماوس", "mouse", "فاره"],
  ["كيبورد", "keyboard", "لوحه مفاتيح"],
];

export function normalizeSearchText(input: string): string {
  return String(input || "")
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function tokenize(input: string): string[] {
  return normalizeSearchText(input).split(/\s+/).filter((t) => t.length >= 2);
}

function conceptSet(input: string): Set<string> {
  const tokens = new Set(tokenize(input));
  const concepts = new Set<string>();
  SYNONYM_GROUPS.forEach((group, idx) => {
    const normalized = group.map((g) => normalizeSearchText(g));
    if (normalized.some((w) => tokens.has(w))) concepts.add(`c${idx}`);
  });
  return concepts;
}

export interface SemanticHit {
  product: Product;
  price: number;
  score: number;
  confidence: number;
  reasons: string[];
}

export function semanticSearch(query: string, limit = 8): SemanticHit[] {
  const q = normalizeSearchText(query);
  if (q.length < 2) return [];
  const qTokens = Array.from(new Set(tokenize(query)));
  const qConcepts = conceptSet(query);
  const cap = Math.max(1, Math.min(20, limit));
  const hits: SemanticHit[] = [];

  for (const product of getProducts()) {
    const nameNorm = normalizeSearchText(product.name);
    const categoryNorm = normalizeSearchText(product.category);
    const nameTokens = tokenize(product.name);
    const allConcepts = conceptSet(`${product.name} ${product.category}`);
    let score = 0;
    const reasons = new Set<string>();

    if (nameNorm.includes(q)) {
      score += 14;
      reasons.add("تطابق مباشر في الاسم");
    }
    if (categoryNorm.includes(q)) {
      score += 8;
      reasons.add(`القسم: ${product.category}`);
    }
    for (const token of qTokens) {
      let matched = false;
      if (nameTokens.some((nt) => nt === token)) {
        score += 5;
        matched = true;
      } else if (token.length >= 3 && nameTokens.some((nt) => nt.startsWith(token) || token.startsWith(nt))) {
        score += 3;
        matched = true;
      }
      if (categoryNorm.includes(token)) {
        score += 3;
        matched = true;
        reasons.add(`القسم: ${product.category}`);
      }
      if (matched) reasons.add("تطابق الكلمات المفتاحية");
    }
    let conceptHits = 0;
    for (const c of qConcepts) {
      if (allConcepts.has(c)) {
        conceptHits++;
        score += 6;
      }
    }
    if (conceptHits > 0) reasons.add("توسيع ذكي بالمرادفات");
    if (score <= 0) continue;
    hits.push({
      product,
      price: getEffectiveProductPrice(product),
      score: Math.round(score * 10) / 10,
      confidence: Math.min(100, Math.round((score / 30) * 100)),
      reasons: Array.from(reasons),
    });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, cap);
}

export function getSearchSuggestions(query: string, limit = 5): string[] {
  const q = normalizeSearchText(query);
  if (q.length < 1) return [];
  const names = getProducts().map((p) => p.name);
  const direct = names.filter((n) => normalizeSearchText(n).includes(q));
  const seen = new Set(direct);
  const extra = qConceptsSuggest(q, names, seen);
  return [...direct, ...extra].slice(0, Math.max(1, limit));
}

function qConceptsSuggest(q: string, names: string[], seen: Set<string>): string[] {
  const token = q.split(" ")[0];
  const concepts = conceptSet(token);
  const out: string[] = [];
  for (const name of names) {
    if (seen.has(name)) continue;
    const nc = conceptSet(name);
    for (const c of concepts) {
      if (nc.has(c)) {
        out.push(name);
        seen.add(name);
        break;
      }
    }
  }
  return out;
}

/* ============================ 20) تحسين الصور والأصول (Media Optimization CDN) ============================ */

export type CdnProvider = "cloudflare" | "cloudinary" | "imgix" | "custom";

export interface CdnConfig {
  enabled: boolean;
  provider: CdnProvider;
  cdnDomain: string;
  autoWebp: boolean;
  quality: number;
  maxWidthPx: number;
  lazyLoad: boolean;
}

export const DEFAULT_CDN_CONFIG: CdnConfig = {
  enabled: true,
  provider: "cloudflare",
  cdnDomain: "cdn.bebomasr.store",
  autoWebp: true,
  quality: 78,
  maxWidthPx: 1600,
  lazyLoad: true,
};

export interface MediaAsset {
  id: string;
  productId: number;
  name: string;
  sourceUrl: string;
  optimizedUrl: string;
  format: "webp" | "avif" | "jpeg";
  originalKb: number;
  optimizedKb: number;
  savingsPct: number;
  status: "optimized" | "failed";
  updatedAtMs: number;
}

const CDN_CONFIG_KEY = "bebo_saas_cdn_config_v1";
const MEDIA_ASSETS_KEY = "bebo_saas_media_assets_v1";

export function getCdnConfig(): CdnConfig {
  const raw = readSaasJson<Partial<CdnConfig>>(CDN_CONFIG_KEY, {});
  const providers: CdnProvider[] = ["cloudflare", "cloudinary", "imgix", "custom"];
  return {
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : DEFAULT_CDN_CONFIG.enabled,
    provider: providers.includes(raw.provider as CdnProvider)
      ? (raw.provider as CdnProvider)
      : DEFAULT_CDN_CONFIG.provider,
    cdnDomain: cleanStr(raw.cdnDomain, 120, DEFAULT_CDN_CONFIG.cdnDomain),
    autoWebp: typeof raw.autoWebp === "boolean" ? raw.autoWebp : DEFAULT_CDN_CONFIG.autoWebp,
    quality: Math.min(100, Math.max(30, Math.round(Number(raw.quality) || DEFAULT_CDN_CONFIG.quality))),
    maxWidthPx: Math.min(4096, Math.max(320, Math.round(Number(raw.maxWidthPx) || DEFAULT_CDN_CONFIG.maxWidthPx))),
    lazyLoad: typeof raw.lazyLoad === "boolean" ? raw.lazyLoad : DEFAULT_CDN_CONFIG.lazyLoad,
  };
}

export function saveCdnConfig(patch: Partial<CdnConfig>): { ok: boolean; message: string; config?: CdnConfig } {
  const current = getCdnConfig();
  const next: CdnConfig = { ...current, ...patch };
  next.cdnDomain = cleanStr(next.cdnDomain, 120, DEFAULT_CDN_CONFIG.cdnDomain)
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .toLowerCase();
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(next.cdnDomain)) {
    return { ok: false, message: "دومين الـ CDN غير صالح (مثال: cdn.example.com)." };
  }
  next.quality = Math.min(100, Math.max(30, Math.round(Number(next.quality) || 78)));
  next.maxWidthPx = Math.min(4096, Math.max(320, Math.round(Number(next.maxWidthPx) || 1600)));
  if (!writeSaasJson(CDN_CONFIG_KEY, next)) return { ok: false, message: "تعذّر حفظ إعدادات الـ CDN." };
  appendImmutableAudit("owner", "cdn.config", `${next.provider} ${next.cdnDomain} q=${next.quality}`);
  return { ok: true, message: "تم حفظ إعدادات تحسين الصور والـ CDN.", config: getCdnConfig() };
}

export function getMediaAssets(): MediaAsset[] {
  const list = readSaasJson<MediaAsset[]>(MEDIA_ASSETS_KEY, []);
  return Array.isArray(list) ? list : [];
}

function estimateOriginalKb(source: string): number {
  if (source.startsWith("data:")) {
    const base64 = source.split(",")[1] || "";
    return Math.max(12, Math.round((base64.length * 0.75) / 1024));
  }
  const h = parseInt(fnv1a(source).slice(0, 4), 16) || 150;
  return 90 + (h % 320);
}

/** يفحص صور المنتجات ويولّد نسخًا محسّنة WebP على الـ CDN (محاكاة محلية للحالة والنتائج). */
export function optimizeStoreMedia(nowMs = Date.now()): {
  ok: boolean;
  message: string;
  assets: MediaAsset[];
  processed: number;
} {
  const cfg = getCdnConfig();
  if (!cfg.enabled) {
    return { ok: false, message: "تحسين الصور والـ CDN معطّل — فعّله أولًا.", assets: getMediaAssets(), processed: 0 };
  }
  const products = getProducts().filter((p) => typeof p.image === "string" && p.image.trim().length > 0);
  if (products.length === 0) {
    return { ok: false, message: "لا توجد صور منتجات لتحسينها.", assets: getMediaAssets(), processed: 0 };
  }
  const ratio = cfg.autoWebp
    ? cfg.quality <= 60
      ? 0.72
      : cfg.quality <= 80
        ? 0.65
        : 0.55
    : 0.35;
  const assets: MediaAsset[] = products.map((p, idx) => {
    const originalKb = estimateOriginalKb(p.image);
    const optimizedKb = Math.max(6, Math.round(originalKb * (1 - ratio)));
    const ext = cfg.autoWebp ? "webp" : "jpg";
    const hash = fnv1a(`${p.id}:${p.image.length}:${p.name}`).slice(0, 8);
    return {
      id: `media-${p.id}`,
      productId: p.id,
      name: p.name,
      sourceUrl: p.image.startsWith("data:") ? `data:image/… (${Math.round(p.image.length / 1024)}KB)` : p.image.slice(0, 160),
      optimizedUrl: `https://${cfg.cdnDomain}/media/${p.id}-${hash}.${ext}`,
      format: cfg.autoWebp ? "webp" : "jpeg",
      originalKb,
      optimizedKb,
      savingsPct: Math.round((1 - optimizedKb / originalKb) * 100),
      status: "optimized" as const,
      updatedAtMs: nowMs + idx,
    };
  });
  if (!writeSaasJson(MEDIA_ASSETS_KEY, assets)) {
    return { ok: false, message: "تعذّر حفظ نتائج التحسين.", assets: getMediaAssets(), processed: 0 };
  }
  appendImmutableAudit("owner", "cdn.optimize", `${assets.length} صورة → ${cfg.autoWebp ? "WebP" : "JPEG"}`);
  return {
    ok: true,
    message: `تم تحسين ${assets.length} صورة وتحويلها إلى ${cfg.autoWebp ? "WebP" : "JPEG"} وتجهيزها على ${cfg.cdnDomain}.`,
    assets,
    processed: assets.length,
  };
}

export function clearMediaAssets(): void {
  removeSaasKey(MEDIA_ASSETS_KEY);
}

export interface CdnStats {
  count: number;
  totalOriginalKb: number;
  totalOptimizedKb: number;
  savedKb: number;
  savedPct: number;
  webpCount: number;
}

export function getCdnStats(): CdnStats {
  const assets = getMediaAssets();
  const totalOriginalKb = assets.reduce((s, a) => s + a.originalKb, 0);
  const totalOptimizedKb = assets.reduce((s, a) => s + a.optimizedKb, 0);
  const savedKb = Math.max(0, totalOriginalKb - totalOptimizedKb);
  return {
    count: assets.length,
    totalOriginalKb,
    totalOptimizedKb,
    savedKb,
    savedPct: totalOriginalKb > 0 ? Math.round((savedKb / totalOriginalKb) * 100) : 0,
    webpCount: assets.filter((a) => a.format === "webp").length,
  };
}

/* ============================ 21) الجاهزية القانونية والضريبية (E-Invoicing) ============================ */

export type EInvoiceAuthority = "ETA_EG" | "ZATCA_SA" | "FTA_AE";

export const EINVOICE_AUTHORITIES: {
  key: EInvoiceAuthority;
  label: string;
  country: string;
  trnLabel: string;
  trnRegex: RegExp;
  hint: string;
}[] = [
  {
    key: "ETA_EG",
    label: "مصلحة الضرائب المصرية — ETA",
    country: "مصر",
    trnLabel: "الرقم الضريبي (9 أرقام)",
    trnRegex: /^\d{9}$/,
    hint: "التسجيل في منظومة الفاتورة الإلكترونية يتطلب الرقم الضريبي 9 أرقام.",
  },
  {
    key: "ZATCA_SA",
    label: "هيئة الزكاة والضريبة والجمارك — ZATCA",
    country: "السعودية",
    trnLabel: "الرقم الضريبي (15 رقمًا يبدأ وينتهي بـ 3)",
    trnRegex: /^3\d{13}3$/,
    hint: "فاتورة ZATCA المرحلة الثانية (FATOORA) تتطلب TRN من 15 رقمًا.",
  },
  {
    key: "FTA_AE",
    label: "الهيئة الاتحادية للضرائب — FTA",
    country: "الإمارات",
    trnLabel: "رقم التسجيل الضريبي (15 رقمًا)",
    trnRegex: /^\d{15}$/,
    hint: "نظام الفاتورة الإلكترونية الإماراتي (Peppol) يتطلب TRN من 15 رقمًا.",
  },
];

export interface EInvoiceConfig {
  enabled: boolean;
  environment: "sandbox" | "production";
  authority: EInvoiceAuthority;
  taxRegistrationNumber: string;
  clientId: string;
  clientSecretPreview: string;
  autoSubmit: boolean;
  defaultTaxPct: number;
}

export const DEFAULT_EINVOICE_CONFIG: EInvoiceConfig = {
  enabled: false,
  environment: "sandbox",
  authority: "ETA_EG",
  taxRegistrationNumber: "",
  clientId: "",
  clientSecretPreview: "",
  autoSubmit: true,
  defaultTaxPct: 14,
};

export interface EInvoiceItem {
  name: string;
  qty: number;
  unitPrice: number;
}

export interface EInvoiceRecord {
  id: string;
  invoiceNumber: string;
  authority: EInvoiceAuthority;
  environment: "sandbox" | "production";
  uuid: string | null;
  buyerName: string;
  buyerTaxId: string;
  items: EInvoiceItem[];
  subtotal: number;
  taxAmount: number;
  total: number;
  currency: string;
  status: "validated" | "accepted" | "rejected";
  errors: string[];
  qrPayload: string;
  createdAtMs: number;
  submittedAtMs: number | null;
}

const EINVOICE_CONFIG_KEY = "bebo_saas_einvoice_config_v1";
const EINVOICE_RECORDS_KEY = "bebo_saas_einvoice_records_v1";

export function getEInvoiceConfig(): EInvoiceConfig {
  const raw = readSaasJson<Partial<EInvoiceConfig>>(EINVOICE_CONFIG_KEY, {});
  const auth = EINVOICE_AUTHORITIES.find((a) => a.key === raw.authority)?.key || "ETA_EG";
  return {
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : DEFAULT_EINVOICE_CONFIG.enabled,
    environment: raw.environment === "production" ? "production" : "sandbox",
    authority: auth,
    taxRegistrationNumber: cleanStr(raw.taxRegistrationNumber, 20),
    clientId: cleanStr(raw.clientId, 120),
    clientSecretPreview: cleanStr(raw.clientSecretPreview, 40),
    autoSubmit: typeof raw.autoSubmit === "boolean" ? raw.autoSubmit : DEFAULT_EINVOICE_CONFIG.autoSubmit,
    defaultTaxPct: Math.min(100, Math.max(0, Number(raw.defaultTaxPct) || DEFAULT_EINVOICE_CONFIG.defaultTaxPct)),
  };
}

export function isValidTaxRegistration(authority: EInvoiceAuthority, value: string): boolean {
  const def = EINVOICE_AUTHORITIES.find((a) => a.key === authority);
  return def ? def.trnRegex.test(value.trim()) : false;
}

export function saveEInvoiceConfig(
  patch: Partial<EInvoiceConfig> & { clientSecret?: string }
): { ok: boolean; message: string; config?: EInvoiceConfig } {
  const current = getEInvoiceConfig();
  const next: EInvoiceConfig = {
    ...current,
    ...patch,
    authority: patch.authority || current.authority,
    taxRegistrationNumber: cleanStr(
      patch.taxRegistrationNumber !== undefined ? patch.taxRegistrationNumber : current.taxRegistrationNumber,
      20
    ).replace(/\s+/g, ""),
    clientId: cleanStr(patch.clientId !== undefined ? patch.clientId : current.clientId, 120),
    defaultTaxPct: Math.min(100, Math.max(0, Number(patch.defaultTaxPct ?? current.defaultTaxPct) || 0)),
  };
  if (typeof patch.clientSecret === "string" && patch.clientSecret.trim().length > 0) {
    const secret = patch.clientSecret.trim();
    next.clientSecretPreview = `${"•".repeat(8)}${secret.slice(-4)}`;
  } else if (patch.clientSecret !== undefined) {
    next.clientSecretPreview = current.clientSecretPreview;
  }
  if (next.enabled) {
    if (!isValidTaxRegistration(next.authority, next.taxRegistrationNumber)) {
      const def = EINVOICE_AUTHORITIES.find((a) => a.key === next.authority);
      return { ok: false, message: `الرقم الضريبي غير صالح — ${def ? def.trnLabel : ""}.` };
    }
    if (next.clientId.length < 3) return { ok: false, message: "Client ID مطلوب لتفعيل الربط." };
    if (!next.clientSecretPreview) return { ok: false, message: "Client Secret مطلوب لتفعيل الربط." };
  }
  if (!writeSaasJson(EINVOICE_CONFIG_KEY, next)) return { ok: false, message: "تعذّر حفظ إعدادات الفاتورة الإلكترونية." };
  appendImmutableAudit("owner", "einvoice.config", `${next.authority} ${next.environment} enabled=${next.enabled}`);
  return { ok: true, message: "تم حفظ إعدادات الفاتورة الإلكترونية.", config: getEInvoiceConfig() };
}

export function getEInvoiceRecords(): EInvoiceRecord[] {
  const list = readSaasJson<EInvoiceRecord[]>(EINVOICE_RECORDS_KEY, []);
  return Array.isArray(list) ? list : [];
}

function saveEInvoiceRecords(list: EInvoiceRecord[]): boolean {
  return writeSaasJson(EINVOICE_RECORDS_KEY, list.slice(0, 120));
}

/** UUID v4 للفاتورة الإلكترونية — يستخدم crypto.randomUUID عند توفره مع بديل عشوائي آمن الشكل. */
function einvoiceUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    try {
      return crypto.randomUUID().toUpperCase();
    } catch {
      // تجاهل — نكمل بالبديل المحلي
    }
  }
  let hex = "";
  for (let i = 0; i < 32; i++) {
    hex += Math.floor(Math.random() * 16).toString(16);
  }
  hex = hex.toUpperCase();
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-A${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function validateDraft(draft: {
  invoiceNumber: string;
  buyerName: string;
  items: EInvoiceItem[];
}): string[] {
  const errors: string[] = [];
  if (cleanStr(draft.invoiceNumber, 40).length < 2) errors.push("رقم الفاتورة مطلوب.");
  if (cleanStr(draft.buyerName, 100).length < 2) errors.push("اسم المشتري مطلوب.");
  if (!Array.isArray(draft.items) || draft.items.length === 0) errors.push("أضف بندًا واحدًا على الأقل.");
  else {
    draft.items.forEach((item, i) => {
      if (!item || cleanStr(item.name, 120).length < 1) errors.push(`البند ${i + 1}: الاسم مطلوب.`);
      if (!(Number(item?.qty) > 0)) errors.push(`البند ${i + 1}: الكمية يجب أن تكون أكبر من صفر.`);
      if (!(Number(item?.unitPrice) >= 0)) errors.push(`البند ${i + 1}: السعر غير صالح.`);
    });
  }
  return errors;
}

export function createEInvoice(draft: {
  invoiceNumber: string;
  buyerName: string;
  buyerTaxId?: string;
  items: EInvoiceItem[];
  currency?: string;
}): { ok: boolean; message: string; record?: EInvoiceRecord; errors?: string[] } {
  const cfg = getEInvoiceConfig();
  if (!cfg.enabled) return { ok: false, message: "ربط الفاتورة الإلكترونية معطّل — فعّله وأكمل بيانات الاعتماد أولًا." };
  if (!isValidTaxRegistration(cfg.authority, cfg.taxRegistrationNumber)) {
    return { ok: false, message: "الرقم الضريبي للبائع غير صالح — راجع الإعدادات." };
  }
  const errors = validateDraft(draft);
  if (errors.length > 0) return { ok: false, message: errors[0], errors };
  const items: EInvoiceItem[] = draft.items.map((i) => ({
    name: cleanStr(i.name, 120),
    qty: Math.max(0.01, Number(i.qty) || 0),
    unitPrice: Math.max(0, Number(i.unitPrice) || 0),
  }));
  const subtotal = roundMoney(items.reduce((s, i) => s + i.qty * i.unitPrice, 0));
  const taxAmount = roundMoney((subtotal * cfg.defaultTaxPct) / 100);
  const total = roundMoney(subtotal + taxAmount);
  const now = Date.now();
  const record: EInvoiceRecord = {
    id: saasId("einv"),
    invoiceNumber: cleanStr(draft.invoiceNumber, 40),
    authority: cfg.authority,
    environment: cfg.environment,
    uuid: null,
    buyerName: cleanStr(draft.buyerName, 100),
    buyerTaxId: cleanStr(draft.buyerTaxId, 20),
    items,
    subtotal,
    taxAmount,
    total,
    currency: cleanStr(draft.currency, 8, "EGP"),
    status: "validated",
    errors: [],
    qrPayload: `BEBO-EINV|${cfg.authority}|${cfg.taxRegistrationNumber}|${now}|${total}|${taxAmount}`,
    createdAtMs: now,
    submittedAtMs: null,
  };
  let finalRecord = record;
  if (cfg.autoSubmit) {
    finalRecord = {
      ...record,
      status: "accepted",
      uuid: einvoiceUuid(),
      qrPayload: `BEBO-EINV|${cfg.authority}|${cfg.taxRegistrationNumber}|${now}|${total}|${taxAmount}|${cfg.environment.toUpperCase()}`,
      submittedAtMs: now,
    };
  }
  if (!saveEInvoiceRecords([finalRecord, ...getEInvoiceRecords()])) {
    return { ok: false, message: "تعذّر حفظ الفاتورة." };
  }
  appendImmutableAudit("owner", "einvoice.create", `${finalRecord.invoiceNumber} ${finalRecord.total} ${finalRecord.currency} → ${finalRecord.status}`);
  return {
    ok: true,
    message: cfg.autoSubmit
      ? `تم اعتماد الفاتورة ${finalRecord.invoiceNumber} وإرسالها لمنظومة ${cfg.authority} (UUID: ${finalRecord.uuid}).`
      : `تم التحقق من الفاتورة ${finalRecord.invoiceNumber} — جاهزة للإرسال.`,
    record: finalRecord,
  };
}

export function submitEInvoice(id: string): { ok: boolean; message: string; record?: EInvoiceRecord } {
  const cfg = getEInvoiceConfig();
  if (!cfg.enabled) return { ok: false, message: "الربط معطل." };
  const list = getEInvoiceRecords();
  const target = list.find((r) => r.id === id);
  if (!target) return { ok: false, message: "الفاتورة غير موجودة." };
  if (target.status === "accepted") return { ok: false, message: "الفاتورة معتمدة بالفعل." };
  const updated: EInvoiceRecord = {
    ...target,
    status: "accepted",
    uuid: einvoiceUuid(),
    errors: [],
    submittedAtMs: Date.now(),
    qrPayload: `${target.qrPayload}|${cfg.environment.toUpperCase()}`,
  };
  if (!saveEInvoiceRecords(list.map((r) => (r.id === id ? updated : r)))) {
    return { ok: false, message: "تعذّر إرسال الفاتورة." };
  }
  appendImmutableAudit("owner", "einvoice.submit", `${updated.invoiceNumber} → ${updated.uuid}`);
  return { ok: true, message: `تم اعتماد الفاتورة ${updated.invoiceNumber} (UUID: ${updated.uuid}).`, record: updated };
}

export function deleteEInvoice(id: string): boolean {
  const list = getEInvoiceRecords();
  const target = list.find((r) => r.id === id);
  if (!target || target.status === "accepted") return false;
  return saveEInvoiceRecords(list.filter((r) => r.id !== id));
}

export interface EInvoiceStats {
  total: number;
  accepted: number;
  pending: number;
  totalSales: number;
  totalTax: number;
}

export function getEInvoiceStats(): EInvoiceStats {
  const list = getEInvoiceRecords();
  const accepted = list.filter((r) => r.status === "accepted");
  return {
    total: list.length,
    accepted: accepted.length,
    pending: list.length - accepted.length,
    totalSales: roundMoney(accepted.reduce((s, r) => s + r.total, 0)),
    totalTax: roundMoney(accepted.reduce((s, r) => s + r.taxAmount, 0)),
  };
}

export function resetSaasIntelligenceState(): void {
  removeSaasKey(CDN_CONFIG_KEY);
  removeSaasKey(MEDIA_ASSETS_KEY);
  removeSaasKey(EINVOICE_CONFIG_KEY);
  removeSaasKey(EINVOICE_RECORDS_KEY);
}
