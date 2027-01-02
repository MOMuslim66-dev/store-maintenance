// ============================================================================
// BEBO MASR (بيبو مصر) — Store catalog: types, filters, URL sync, search
//   * Mirrors the SQL in supabase/migrations/20261231120000_bibo_store_catalog.sql
//   * RPC: bibo_search_catalog (products + facet counts in one round-trip)
//   * Works with any SupabaseClient (browser anon or server cookie-bound)
// ============================================================================

import type { SupabaseClient } from "@supabase/supabase-js";

export type BiboKind = "spare_part" | "accessory";
export type BiboQuality = "original" | "service_pack" | "oled" | "copy";
export type BiboSort = "relevance" | "price_asc" | "price_desc" | "newest" | "name";

export const BIBO_PAGE_SIZE = 24;

export interface BiboCatalogProduct {
  id: string;
  sku: string;
  slug: string;
  nameAr: string;
  nameEn: string | null;
  kind: BiboKind;
  price: number;
  stockQty: number;
  imageUrl: string | null;
  quality: BiboQuality | null;
  withFrame: boolean | null;
  warrantyMonths: number | null;
  portType: string | null;
  wattage: number | null;
  color: string | null;
  brandId: string;
  brandNameAr: string;
  brandNameEn: string;
  brandSlug: string;
  modelId: string | null;
  modelNameAr: string | null;
  modelNameEn: string | null;
  modelSlug: string | null;
  /** قسم المنتج (قطع غيار / إكسسوارات / شواحن / سماعات / أي قسم يضيفه الأدمن) */
  category: string | null;
  /** القسم الفرعي الاختياري للمنتج */
  subcategory?: string | null;
}

export interface BiboFacetOption {
  value: string;
  label?: string;
  labelEn?: string;
  slug?: string;
  brandId?: string;
  count: number;
}

export interface BiboPriceFacet {
  min: number | null;
  max: number | null;
}

export interface BiboFacets {
  brands: BiboFacetOption[];
  models: BiboFacetOption[];
  /** أقسام المتجر (قطع غيار / إكسسوارات / شواحن / سماعات / أقسام الإدارة) */
  category: BiboFacetOption[];
  /** الأقسام الفرعية */
  subcategory: BiboFacetOption[];
  quality: BiboFacetOption[];
  withFrame: BiboFacetOption[];
  warranty: BiboFacetOption[];
  portType: BiboFacetOption[];
  wattage: BiboFacetOption[];
  color: BiboFacetOption[];
  price: BiboPriceFacet;
}

export interface BiboCatalogResponse {
  total: number;
  limit: number;
  offset: number;
  products: BiboCatalogProduct[];
  facets: BiboFacets;
}

export interface BiboBrand {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
}

export interface BiboModel {
  id: string;
  brandId: string;
  slug: string;
  nameAr: string;
  nameEn: string;
}

export interface BiboCatalogFilters {
  search: string;
  /** "" = الكل (قطع غيار + إكسسوارات) */
  kind: BiboKind | "";
  /** "" = كل الأقسام؛ وإلا اسم قسم من أقسام المتجر (DesignerStudio/الإدارة) */
  category: string;
  /** "" = كل الفرعيات؛ وإلا اسم القسم الفرعي */
  subcategory: string;
  brandId: string;
  modelId: string;
  quality: BiboQuality[];
  withFrame: boolean | null;
  warranty: number[];
  portType: string[];
  wattage: number[];
  color: string[];
  inStock: boolean;
  minPrice: number | null;
  maxPrice: number | null;
  sort: BiboSort;
  /** 1-based */
  page: number;
}

export const EMPTY_BIBO_FILTERS: BiboCatalogFilters = {
  search: "",
  kind: "",
  category: "",
  subcategory: "",
  brandId: "",
  modelId: "",
  quality: [],
  withFrame: null,
  warranty: [],
  portType: [],
  wattage: [],
  color: [],
  inStock: false,
  minPrice: null,
  maxPrice: null,
  sort: "relevance",
  page: 1,
};

export const EMPTY_BIBO_FACETS: BiboFacets = {
  brands: [],
  models: [],
  category: [],
  subcategory: [],
  quality: [],
  withFrame: [],
  warranty: [],
  portType: [],
  wattage: [],
  color: [],
  price: { min: null, max: null },
};

// ----------------------------------------------------------------------------
// Labels (Arabic RTL)
// ----------------------------------------------------------------------------

export const BIBO_KIND_LABELS: Record<BiboKind, string> = {
  spare_part: "قطع غيار",
  accessory: "إكسسوارات",
};

export const BIBO_QUALITY_LABELS: Record<BiboQuality, string> = {
  original: "أصلية (Original)",
  service_pack: "سيرفس باك (Service Pack)",
  oled: "OLED (أوليد)",
  copy: "كوبي (Copy)",
};

export const BIBO_QUALITY_OPTIONS: { value: BiboQuality; label: string }[] = [
  { value: "original", label: BIBO_QUALITY_LABELS.original },
  { value: "service_pack", label: BIBO_QUALITY_LABELS.service_pack },
  { value: "oled", label: BIBO_QUALITY_LABELS.oled },
  { value: "copy", label: BIBO_QUALITY_LABELS.copy },
];

export const BIBO_PORT_TYPE_LABELS: Record<string, string> = {
  "usb-c": "USB-C",
  lightning: "Lightning",
  "micro-usb": "Micro USB",
  "usb-a": "USB-A",
  wireless: "لاسلكي (Wireless)",
  "jack-3.5": "منفذ 3.5mm",
  other: "أخرى / ملحقات",
};

export const BIBO_COLOR_LABELS: Record<string, string> = {
  black: "أسود",
  white: "أبيض",
  blue: "أزرق",
  red: "أحمر",
  green: "أخضر",
  gold: "ذهبي",
  silver: "فضي",
  gray: "رمادي",
  purple: "بنفسجي",
  pink: "وردي",
  yellow: "أصفر",
  orange: "برتقالي",
  transparent: "شفاف",
  titanium: "تيتانيوم",
};

export const BIBO_SORT_OPTIONS: { value: BiboSort; label: string }[] = [
  { value: "relevance", label: "الأكثر ملاءمة" },
  { value: "price_asc", label: "السعر: من الأقل للأعلى" },
  { value: "price_desc", label: "السعر: من الأعلى للأقل" },
  { value: "newest", label: "الأحدث" },
  { value: "name", label: "الاسم (أ – ي)" },
];

const QUALITY_VALUES: BiboQuality[] = ["original", "service_pack", "oled", "copy"];
const SORT_VALUES: BiboSort[] = ["relevance", "price_asc", "price_desc", "newest", "name"];

export function biboQualityLabel(value: string): string {
  return BIBO_QUALITY_LABELS[value as BiboQuality] ?? value;
}

export function biboPortTypeLabel(value: string): string {
  return BIBO_PORT_TYPE_LABELS[value] ?? value;
}

export function biboColorLabel(value: string): string {
  return BIBO_COLOR_LABELS[value] ?? value;
}

export function biboWarrantyLabel(months: number): string {
  if (months === 1) return "شهر واحد";
  if (months === 2) return "شهران";
  if (months >= 3 && months <= 10) return `${months} أشهر`;
  return `${months} شهرًا`;
}

export function biboWithFrameLabel(value: boolean): string {
  return value ? "بفريم" : "بدون فريم";
}

const numberFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export function formatBiboNumber(value: number): string {
  return numberFormatter.format(value);
}

/** السعر بالجنيه المصري: 1,850 ج.م */
export function formatBiboPrice(value: number): string {
  return `${numberFormatter.format(value)} ج.م`;
}

export function biboProductDisplayName(product: Pick<BiboCatalogProduct, "nameAr" | "nameEn">): string {
  return product.nameAr || product.nameEn || "";
}

// ----------------------------------------------------------------------------
// Text normalization + Egyptian market synonyms (mirror of SQL functions
// bibo_normalize_text / bibo_search_variants / bibo_search_matches)
// ----------------------------------------------------------------------------

const ARABIC_DIACRITICS_RE = /[\u064B-\u065F\u0670\u0640]/g;

export function normalizeBiboText(input: string): string {
  return (input || "")
    .toLowerCase()
    .replace(ARABIC_DIACRITICS_RE, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

/** كلمات لا تؤثر على البحث: في / من / على / إلى / أو / و / ال */
export const BIBO_SEARCH_STOPWORDS = new Set(["في", "من", "علي", "الي", "او", "و", "ال"]);

/** مرادفات السوق المصرية — المفتاح مطبَّع (بعد normalizeBiboText) */
export const BIBO_SEARCH_SYNONYMS: Record<string, string[]> = {
  فلاته: ["سوكيت", "فليكس", "flex", "ribbon"],
  فليكس: ["فلاته", "سوكيت", "flex"],
  سوكيت: ["فلاته", "فليكس", "flex", "ribbon"],
  باغه: ["بطاريه", "battery"],
  بطاريه: ["باغه", "battery"],
  شاشه: ["سكرين", "screen", "display", "lcd"],
  سكرين: ["شاشه", "screen", "display"],
  فريم: ["اطار", "frame"],
  بفريم: ["اطار"],
  شاحن: ["charger", "adapter", "محول"],
  سريع: ["fast", "quick"],
  سماعه: ["هيدفون", "headphone", "headset", "earphone", "ايربودز"],
  ايربودز: ["earbuds", "earphone", "headset", "سماعه"],
  كابل: ["سلك", "وصله", "cable", "wire"],
  سلك: ["كابل", "وصله", "cable"],
  وصله: ["كابل", "سلك", "cable"],
  جراب: ["كفر", "كيس", "case", "cover"],
  كفر: ["جراب", "كيس", "case", "cover"],
  سكرينه: ["حمايه", "زجاج", "protector", "glass"],
  // اتجاه عكسي: إنجليزي -> عربي (بحث ثنائي اللغة)
  flex: ["فلاته", "سوكيت", "فليكس"],
  ribbon: ["فلاته", "سوكيت", "فليكس"],
  battery: ["بطاريه", "باغه"],
  screen: ["شاشه", "سكرين"],
  display: ["شاشه", "سكرين"],
  lcd: ["شاشه", "سكرين"],
  frame: ["فريم", "اطار", "بفريم"],
  charger: ["شاحن"],
  adapter: ["شاحن"],
  fast: ["سريع"],
  quick: ["سريع"],
  headphone: ["سماعه", "ايربودز", "هيدفون"],
  headset: ["سماعه", "ايربودز", "هيدفون"],
  earphone: ["سماعه", "ايربودز"],
  earbuds: ["سماعه", "ايربودز"],
  cable: ["كابل", "سلك", "وصله"],
  wire: ["كابل", "سلك", "وصله"],
  case: ["جراب", "كفر", "كيس"],
  cover: ["جراب", "كفر", "كيس"],
  protector: ["سكرينه", "حمايه", "زجاج"],
  glass: ["سكرينه", "حمايه", "زجاج"],
};

/** يرجع التوكن المطبَّع + بديلاته (بدون "ال" التعريف + مرادفات السوق) */
export function expandBiboSearchToken(token: string): string[] {
  const norm = normalizeBiboText(token);
  if (!norm) return [];
  const key = norm.startsWith("ال") && norm.length > 4 ? norm.slice(2) : norm;
  const out = new Set<string>([norm, key]);
  for (const syn of BIBO_SEARCH_SYNONYMS[key] ?? []) out.add(syn);
  return Array.from(out).filter(Boolean);
}

export function tokenizeBiboSearch(query: string): string[] {
  return normalizeBiboText(query)
    .split(" ")
    .filter((t) => t.length > 0 && !BIBO_SEARCH_STOPWORDS.has(t));
}

/**
 * بحث محلي سريع على نص المنتج (نفس منطق SQL):
 * كل التوكنات مطلوبة، وكل توكن يكفي أن يطابق نفسه أو أحد مرادفاته.
 */
export function matchesBiboSearch(productText: string, query: string): boolean {
  const tokens = tokenizeBiboSearch(query);
  if (tokens.length === 0) return true;
  const haystack = normalizeBiboText(productText);
  return tokens.every((tok) => expandBiboSearchToken(tok).some((variant) => haystack.includes(variant)));
}

export function hasBiboSearchQuery(query: string): boolean {
  return tokenizeBiboSearch(query).length > 0 || normalizeBiboText(query).length > 0;
}

// ----------------------------------------------------------------------------
// Filters normalization + URL query params
// ----------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * تحويل أي لون HEX / rgb / rgba إلى rgba مع شفافية محددة (0..1).
 * تُستخدم لتطبيق «شفافية اللوحات» من استوديو التصميم على لون السطح المختار
 * بدل أصناف Tailwind الديناميكية غير المدعومة.
 */
export function withAlphaColor(color: string, alpha: number): string {
  const a = Math.max(0, Math.min(1, Number.isFinite(alpha) ? alpha : 1));
  const raw = (color || "").trim();
  const hex = raw.startsWith("#") ? raw.slice(1) : "";
  if (/^[0-9a-fA-F]{3,4}$/.test(hex)) {
    const r = parseInt(hex[0] + hex[0], 16);
    const g = parseInt(hex[1] + hex[1], 16);
    const b = parseInt(hex[2] + hex[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }
  if (/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(hex)) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }
  const fn = raw.match(/^rgba?\(([^)]+)\)$/i);
  if (fn) {
    const parts = fn[1].split(/[,\s/]+/).filter(Boolean);
    const nums = parts.slice(0, 3).map((p) => Number(p.replace("%", "")));
    if (nums.length === 3 && nums.every((n) => Number.isFinite(n))) {
      return `rgba(${nums[0]}, ${nums[1]}, ${nums[2]}, ${a})`;
    }
  }
  return `rgba(18, 20, 26, ${a})`;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function uniqueStrings(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  for (const item of input) {
    const s = typeof item === "string" ? item.trim() : "";
    if (s && !out.includes(s)) out.push(s);
  }
  return out;
}

function uniqueNumbers(input: unknown): number[] {
  if (!Array.isArray(input)) return [];
  const out: number[] = [];
  for (const item of input) {
    const n = asNumber(item);
    if (n !== null && n >= 0 && !out.includes(n)) out.push(n);
  }
  return out;
}

function splitList(raw: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * تنظيف الفلاتر وفرض الاتساق:
 *  - الموديل لا يوجد بدون ماركة
 *  - قطع الغيار: quality / withFrame / warranty فقط
 *  - الإكسسوارات: portType / wattage / color فقط
 */
export function normalizeBiboFilters(input: Partial<BiboCatalogFilters>): BiboCatalogFilters {
  const kind: BiboKind | "" =
    input.kind === "spare_part" || input.kind === "accessory" ? input.kind : "";
  const brandId = asString(input.brandId).trim();
  const modelId = brandId ? asString(input.modelId).trim() : "";
  const sort: BiboSort = SORT_VALUES.includes(input.sort as BiboSort)
    ? (input.sort as BiboSort)
    : "relevance";
  const quality = uniqueStrings(input.quality).filter((q): q is BiboQuality =>
    (QUALITY_VALUES as string[]).includes(q),
  );

  let minPrice = asNumber(input.minPrice);
  let maxPrice = asNumber(input.maxPrice);
  if (minPrice !== null && minPrice < 0) minPrice = 0;
  if (maxPrice !== null && maxPrice < 0) maxPrice = 0;
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    [minPrice, maxPrice] = [maxPrice, minPrice];
  }

  const kindIsSpare = kind === "spare_part";
  const kindIsAccessory = kind === "accessory";
  const pageNum = asNumber(input.page) ?? 1;
  const category = asString(input.category).trim();
  const subcategory = category ? asString(input.subcategory).trim() : "";

  return {
    search: asString(input.search),
    kind,
    category,
    subcategory,
    brandId,
    modelId,
    quality: kindIsAccessory ? [] : quality,
    withFrame:
      kindIsAccessory || typeof input.withFrame !== "boolean" ? null : input.withFrame,
    warranty: kindIsAccessory ? [] : uniqueNumbers(input.warranty),
    portType: kindIsSpare ? [] : uniqueStrings(input.portType),
    wattage: kindIsSpare ? [] : uniqueNumbers(input.wattage),
    color: kindIsSpare ? [] : uniqueStrings(input.color),
    inStock: input.inStock === true,
    minPrice,
    maxPrice,
    sort,
    page: Math.max(1, Math.trunc(pageNum)),
  };
}

export interface BiboQueryParamsReader {
  get(name: string): string | null;
}

/** قراءة الفلاتر من URLSearchParams (المتوافق مع Next.js searchParams) */
export function parseBiboFilters(params: BiboQueryParamsReader): BiboCatalogFilters {
  const get = (key: string) => params.get(key);
  const kindRaw = get("kind");
  const frameRaw = get("frame");
  const sortRaw = get("sort");
  const minRaw = get("min");
  const maxRaw = get("max");

  return normalizeBiboFilters({
    search: get("q") ?? "",
    kind: kindRaw === "spare_part" || kindRaw === "accessory" ? kindRaw : "",
    category: get("cat") ?? "",
    subcategory: get("subcat") ?? "",
    brandId: get("brand") ?? "",
    modelId: get("model") ?? "",
    quality: splitList(get("quality")).filter((q): q is BiboQuality =>
      (QUALITY_VALUES as string[]).includes(q),
    ),
    withFrame:
      frameRaw === "with" || frameRaw === "1"
        ? true
        : frameRaw === "without" || frameRaw === "0"
          ? false
          : null,
    warranty: splitList(get("warranty")).map(Number).filter((n) => Number.isFinite(n)),
    portType: splitList(get("port")),
    wattage: splitList(get("wattage")).map(Number).filter((n) => Number.isFinite(n)),
    color: splitList(get("color")),
    inStock: get("stock") === "1" || get("stock") === "true",
    minPrice: minRaw !== null && minRaw.trim() !== "" ? Number(minRaw) : null,
    maxPrice: maxRaw !== null && maxRaw.trim() !== "" ? Number(maxRaw) : null,
    sort: SORT_VALUES.includes(sortRaw as BiboSort) ? (sortRaw as BiboSort) : "relevance",
    page: Number(get("page") ?? "1") || 1,
  });
}

/** بناء query string مختصر (بدون القيم الافتراضية) للمزامنة مع الرابط */
export function serializeBiboFilters(input: Partial<BiboCatalogFilters>): string {
  const f = normalizeBiboFilters(input);
  const sp = new URLSearchParams();
  const search = f.search.trim();
  if (search) sp.set("q", search);
  if (f.kind) sp.set("kind", f.kind);
  if (f.category) sp.set("cat", f.category);
  if (f.category && f.subcategory) sp.set("subcat", f.subcategory);
  if (f.brandId) sp.set("brand", f.brandId);
  if (f.brandId && f.modelId) sp.set("model", f.modelId);
  if (f.quality.length) sp.set("quality", f.quality.join(","));
  if (f.withFrame !== null) sp.set("frame", f.withFrame ? "with" : "without");
  if (f.warranty.length) sp.set("warranty", f.warranty.join(","));
  if (f.portType.length) sp.set("port", f.portType.join(","));
  if (f.wattage.length) sp.set("wattage", f.wattage.join(","));
  if (f.color.length) sp.set("color", f.color.join(","));
  if (f.inStock) sp.set("stock", "1");
  if (f.minPrice !== null) sp.set("min", String(f.minPrice));
  if (f.maxPrice !== null) sp.set("max", String(f.maxPrice));
  if (f.sort !== "relevance") sp.set("sort", f.sort);
  if (f.page > 1) sp.set("page", String(f.page));
  return sp.toString();
}

// ----------------------------------------------------------------------------
// RPC: bibo_search_catalog (products + facets from Supabase)
// ----------------------------------------------------------------------------

export function filtersToRpcArgs(input: Partial<BiboCatalogFilters>, limit = BIBO_PAGE_SIZE) {
  const f = normalizeBiboFilters(input);
  const safeLimit = Math.max(1, Math.min(60, Math.trunc(limit)));
  return {
    p_search: f.search.trim() || null,
    p_kind: f.kind || null,
    // ملاحظة: يُرسل فقط عند اختيار قسم؛ الدوال القديمة تتجاهله، والدالة المحدّثة
    // (migration 20270101090000) تستخدمه لتصفية النتائج من السيرفر.
    ...(f.category ? { p_category: f.category } : {}),
    ...(f.category && f.subcategory ? { p_subcategory: f.subcategory } : {}),
    p_brand_id: f.brandId || null,
    p_model_id: f.brandId && f.modelId ? f.modelId : null,
    p_quality: f.quality.length ? f.quality : null,
    p_with_frame: f.withFrame,
    p_warranty: f.warranty.length ? f.warranty : null,
    p_port_type: f.portType.length ? f.portType : null,
    p_wattage: f.wattage.length ? f.wattage : null,
    p_color: f.color.length ? f.color : null,
    p_in_stock: f.inStock,
    p_min_price: f.minPrice,
    p_max_price: f.maxPrice,
    p_sort: f.sort,
    p_limit: safeLimit,
    p_offset: (f.page - 1) * safeLimit,
  };
}

function mapFacetOptions(raw: unknown): BiboFacetOption[] {
  if (!Array.isArray(raw)) return [];
  const out: BiboFacetOption[] = [];
  const indexByValue = new Map<string, number>();
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const rawValue = item.value;
    const value =
      typeof rawValue === "string" || typeof rawValue === "number" || typeof rawValue === "boolean"
        ? String(rawValue)
        : "";
    if (!value) continue;
    const option: BiboFacetOption = {
      value,
      count: Math.max(0, Math.trunc(asNumber(item.count) ?? 0)),
      label: typeof item.label === "string" ? item.label : undefined,
      labelEn: typeof item.labelEn === "string" ? item.labelEn : undefined,
      slug: typeof item.slug === "string" ? item.slug : undefined,
      brandId: typeof item.brandId === "string" ? item.brandId : undefined,
    };
    const existing = indexByValue.get(value);
    if (existing === undefined) {
      indexByValue.set(value, out.length);
      out.push(option);
    } else {
      // نفس المعرف مكرر في النتيجة: لا نكرره في الواجهة
      out[existing] = { ...out[existing], ...option };
    }
  }
  return out;
}

function mapProduct(raw: unknown): BiboCatalogProduct | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id);
  const kind: BiboKind | null =
    raw.kind === "spare_part" ? "spare_part" : raw.kind === "accessory" ? "accessory" : null;
  if (!id || !kind) return null;
  const qualityRaw = asString(raw.quality);
  const warranty = asNumber(raw.warranty_months);
  return {
    id,
    sku: asString(raw.sku),
    slug: asString(raw.slug),
    nameAr: asString(raw.name_ar),
    nameEn: asString(raw.name_en) || null,
    kind,
    price: asNumber(raw.price) ?? 0,
    stockQty: Math.max(0, Math.trunc(asNumber(raw.stock_qty) ?? 0)),
    imageUrl: asString(raw.image_url) || null,
    quality: (QUALITY_VALUES as string[]).includes(qualityRaw) ? (qualityRaw as BiboQuality) : null,
    withFrame: typeof raw.with_frame === "boolean" ? raw.with_frame : null,
    warrantyMonths: warranty !== null ? Math.trunc(warranty) : null,
    portType: asString(raw.port_type) || null,
    wattage: asNumber(raw.wattage),
    color: asString(raw.color) || null,
    brandId: asString(raw.brand_id),
    brandNameAr: asString(raw.brand_name_ar),
    brandNameEn: asString(raw.brand_name_en),
    brandSlug: asString(raw.brand_slug),
    modelId: asString(raw.model_id) || null,
    modelNameAr: asString(raw.model_name_ar) || null,
    modelNameEn: asString(raw.model_name_en) || null,
    modelSlug: asString(raw.model_slug) || null,
    category:
      asString(raw.category) ||
      deriveBiboCategory({
        kind,
        nameAr: asString(raw.name_ar),
        nameEn: asString(raw.name_en),
      }),
    subcategory: asString(raw.subcategory) || null,
  };
}

/**
 * استنتاج قسم المنتج من نوعه واسمه (نفس المنطق المستخدم في بيانات العرض المحلية
 * وفي SQL migration) لربط أقسام المتجر في استوديو التصميم بالكتالوج.
 */
export function deriveBiboCategory(input: {
  kind: BiboKind;
  nameAr?: string | null;
  nameEn?: string | null;
  category?: string | null;
}): string {
  const explicit = (input.category || "").trim();
  if (explicit) return explicit;
  if (input.kind === "spare_part") return "قطع غيار";
  const text = normalizeBiboText(`${input.nameAr || ""} ${input.nameEn || ""}`);
  if (/(شاحن|charger|adapter|gan|power bank|باور بانك)/.test(text)) return "شواحن";
  if (/(سماعه|سماعة|هيدفون|headphone|headset|earbuds|earphone|ايربودز)/.test(text)) {
    return "سماعات";
  }
  return "إكسسوارات";
}

/** تحويل JSON الناتج من RPC إلى أنواع الواجهة (مع تجاهل أي قيم غير صالحة) */
export function mapBiboCatalogResponse(raw: unknown): BiboCatalogResponse {
  const root = isRecord(raw) ? raw : {};
  const facetsRaw = isRecord(root.facets) ? root.facets : {};
  const priceRaw = isRecord(facetsRaw.price) ? facetsRaw.price : {};
  return {
    total: Math.max(0, Math.trunc(asNumber(root.total) ?? 0)),
    limit: Math.max(1, Math.trunc(asNumber(root.limit) ?? BIBO_PAGE_SIZE)),
    offset: Math.max(0, Math.trunc(asNumber(root.offset) ?? 0)),
    products: Array.isArray(root.products)
      ? root.products.map(mapProduct).filter((p): p is BiboCatalogProduct => p !== null)
      : [],
    facets: {
      brands: mapFacetOptions(facetsRaw.brands),
      models: mapFacetOptions(facetsRaw.models),
      category: mapFacetOptions(facetsRaw.category),
      subcategory: mapFacetOptions(facetsRaw.subcategory),
      quality: mapFacetOptions(facetsRaw.quality),
      withFrame: mapFacetOptions(facetsRaw.withFrame),
      warranty: mapFacetOptions(facetsRaw.warranty),
      portType: mapFacetOptions(facetsRaw.portType),
      wattage: mapFacetOptions(facetsRaw.wattage),
      color: mapFacetOptions(facetsRaw.color),
      price: { min: asNumber(priceRaw.min), max: asNumber(priceRaw.max) },
    },
  };
}

/** جلب المنتجات + عدادات الفلاتر الديناميكية من Supabase عبر RPC واحدة */
export async function searchBiboCatalog(
  supabase: SupabaseClient,
  filters: Partial<BiboCatalogFilters>,
  limit = BIBO_PAGE_SIZE,
): Promise<BiboCatalogResponse> {
  const { data, error } = await supabase.rpc("bibo_search_catalog", filtersToRpcArgs(filters, limit));
  if (error) {
    throw new Error(error.message || "تعذر تحميل المنتجات من Supabase");
  }
  return mapBiboCatalogResponse(data);
}

/** شجرة الفلاتر: الماركات + كل الموديلات (للموديلات المعتمدة على الماركة) */
export async function fetchBiboFilterTree(
  supabase: SupabaseClient,
): Promise<{ brands: BiboBrand[]; models: BiboModel[] }> {
  const [brandsRes, modelsRes] = await Promise.all([
    supabase
      .from("bibo_brands")
      .select("id, slug, name_ar, name_en")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("name_ar", { ascending: true }),
    supabase
      .from("bibo_models")
      .select("id, brand_id, slug, name_ar, name_en")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("name_ar", { ascending: true }),
  ]);
  if (brandsRes.error) throw new Error(brandsRes.error.message || "تعذر تحميل الماركات");
  if (modelsRes.error) throw new Error(modelsRes.error.message || "تعذر تحميل الموديلات");

  const brands: BiboBrand[] = (brandsRes.data ?? []).map((row) => ({
    id: String(row.id),
    slug: String(row.slug ?? ""),
    nameAr: String(row.name_ar ?? ""),
    nameEn: String(row.name_en ?? ""),
  }));
  const models: BiboModel[] = (modelsRes.data ?? []).map((row) => ({
    id: String(row.id),
    brandId: String(row.brand_id),
    slug: String(row.slug ?? ""),
    nameAr: String(row.name_ar ?? ""),
    nameEn: String(row.name_en ?? ""),
  }));
  return { brands, models };
}

// ----------------------------------------------------------------------------
// Active chips
// ----------------------------------------------------------------------------

export type BiboChipGroup =
  | "search"
  | "kind"
  | "category"
  | "subcategory"
  | "brand"
  | "model"
  | "quality"
  | "withFrame"
  | "warranty"
  | "portType"
  | "wattage"
  | "color"
  | "inStock"
  | "price";

export interface BiboActiveChip {
  id: string;
  group: BiboChipGroup;
  value: string;
  label: string;
}

export function buildBiboActiveChips(
  input: Partial<BiboCatalogFilters>,
  facets: BiboFacets = EMPTY_BIBO_FACETS,
  brands: BiboBrand[] = [],
  models: BiboModel[] = [],
): BiboActiveChip[] {
  const f = normalizeBiboFilters(input);
  const chips: BiboActiveChip[] = [];
  const push = (group: BiboChipGroup, value: string, label: string) => {
    chips.push({ id: `${group}:${value}`, group, value, label });
  };

  const search = f.search.trim();
  if (search) push("search", search, `بحث: ${search}`);
  if (f.kind) push("kind", f.kind, BIBO_KIND_LABELS[f.kind]);
  if (f.category) push("category", f.category, `القسم: ${f.category}`);
  if (f.category && f.subcategory) push("subcategory", f.subcategory, `الفرعي: ${f.subcategory}`);
  if (f.brandId) {
    const label =
      facets.brands.find((b) => b.value === f.brandId)?.label ||
      brands.find((b) => b.id === f.brandId)?.nameAr ||
      "ماركة";
    push("brand", f.brandId, `الماركة: ${label}`);
  }
  if (f.modelId) {
    const label =
      facets.models.find((m) => m.value === f.modelId)?.label ||
      models.find((m) => m.id === f.modelId)?.nameAr ||
      "موديل";
    push("model", f.modelId, `الموديل: ${label}`);
  }
  for (const q of f.quality) push("quality", q, biboQualityLabel(q));
  if (f.withFrame !== null) push("withFrame", String(f.withFrame), biboWithFrameLabel(f.withFrame));
  for (const w of f.warranty) push("warranty", String(w), `ضمان ${biboWarrantyLabel(w)}`);
  for (const p of f.portType) push("portType", p, `المنفذ: ${biboPortTypeLabel(p)}`);
  for (const w of f.wattage) push("wattage", String(w), `${formatBiboNumber(w)} واط`);
  for (const c of f.color) push("color", c, `اللون: ${biboColorLabel(c)}`);
  if (f.inStock) push("inStock", "1", "المتوفر فقط");
  if (f.minPrice !== null || f.maxPrice !== null) {
    const min = f.minPrice !== null ? formatBiboNumber(f.minPrice) : "0";
    const max = f.maxPrice !== null ? formatBiboNumber(f.maxPrice) : "∞";
    push("price", "range", `السعر: ${min} – ${max} ج.م`);
  }
  return chips;
}

export function removeBiboActiveChip(
  input: BiboCatalogFilters,
  chip: Pick<BiboActiveChip, "group" | "value">,
): BiboCatalogFilters {
  const next: BiboCatalogFilters = { ...normalizeBiboFilters(input), page: 1 };
  switch (chip.group) {
    case "search":
      next.search = "";
      break;
    case "kind":
      next.kind = "";
      break;
    case "category":
      next.category = "";
      next.subcategory = "";
      break;
    case "subcategory":
      next.subcategory = "";
      break;
    case "brand":
      next.brandId = "";
      next.modelId = "";
      break;
    case "model":
      next.modelId = "";
      break;
    case "quality":
      next.quality = next.quality.filter((q) => String(q) !== chip.value);
      break;
    case "withFrame":
      next.withFrame = null;
      break;
    case "warranty":
      next.warranty = next.warranty.filter((w) => String(w) !== chip.value);
      break;
    case "portType":
      next.portType = next.portType.filter((p) => p !== chip.value);
      break;
    case "wattage":
      next.wattage = next.wattage.filter((w) => String(w) !== chip.value);
      break;
    case "color":
      next.color = next.color.filter((c) => c !== chip.value);
      break;
    case "inStock":
      next.inStock = false;
      break;
    case "price":
      next.minPrice = null;
      next.maxPrice = null;
      break;
  }
  return normalizeBiboFilters(next);
}

/** هل هناك أي فلتر نشط؟ (الترتيب والصفحة لا يُحسبان) */
export function hasActiveBiboFilters(input: Partial<BiboCatalogFilters>): boolean {
  const f = normalizeBiboFilters(input);
  return Boolean(
    f.search.trim() ||
      f.kind ||
      f.category ||
      f.subcategory ||
      f.brandId ||
      f.modelId ||
      f.quality.length ||
      f.withFrame !== null ||
      f.warranty.length ||
      f.portType.length ||
      f.wattage.length ||
      f.color.length ||
      f.inStock ||
      f.minPrice !== null ||
      f.maxPrice !== null,
  );
}

/** مسح كل الفلاتر مع الاحتفاظ بترتيب العرض المختار */
export function clearBiboFilters(input: Partial<BiboCatalogFilters>): BiboCatalogFilters {
  return normalizeBiboFilters({ ...EMPTY_BIBO_FILTERS, sort: input.sort ?? "relevance" });
}

export function toggleBiboListValue<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}
