export type FontFamilyKey = "cairo" | "tajawal" | "almarai" | "ibm";
export type FontSizeKey = "sm" | "md" | "lg" | "xl";

export interface SiteSettings {
  siteName: string;
  bgImage: string;
  fontFamily: FontFamilyKey;
  fontSize: FontSizeKey;
}

export interface IntroConfig {
  enabled: boolean;
  target: "store" | "maintenance" | "both";
  title: string;
  subtitle: string;
  ctaLabel: string;
  mediaUrl: string;
  durationMs: number;
  showOncePerSession: boolean;
}

export type AnnouncementPosition = "top" | "above-header" | "below-header" | "bottom";
export type AnnouncementAnimation =
  | "none"
  | "static"
  | "marquee"
  | "marquee-rtl"
  | "marquee-ltr"
  | "pulse"
  | "fade"
  | "slide"
  | "blink";
export type AnnouncementFontFamily =
  | "inherit"
  | "cairo"
  | "tajawal"
  | "almarai"
  | "ibm"
  | "amiri"
  | "changa"
  | "poppins"
  | "inter";

export interface AnnouncementConfig {
  enabled: boolean;
  text: string;
  speedSeconds: number;
  bgColor: string;
  textColor: string;
  /** شفافية شريط التنبيهات (0.2 - 1). */
  opacity: number;
  /** لون حدود شريط التنبيهات. */
  borderColor: string;
  /** تفعيل الخلفية المتدرجة المتحركة */
  gradientEnabled: boolean;
  /** ألوان التدرج (2 إلى 4 ألوان Hex) */
  gradientColors: string[];
  /** زاوية التدرج بالدرجات (0 - 360) */
  gradientAngleDeg: number;
  /** سرعة حركة التدرج بالثواني */
  gradientSpeedSec: number;
  /** للتوافق القديم: true تعني تأثير الألوان المتحركة (نفس وضع blink). */
  blinkColors: boolean;
  /** مكان ظهور شريط التنبيهات: فوق الهيدر / تحت الهيدر / ثابت أسفل الشاشة. */
  position: AnnouncementPosition;
  /** حركة الشريط: ثابت / متحرك يمين-يسار / يسار-يمين / نبض / تلاشي / انزلاق / ألوان متغيرة. */
  animation: AnnouncementAnimation;
  /** خط نص الشريط ("inherit" = نفس خط الموقع). */
  fontFamily: AnnouncementFontFamily;
  fontSizePx: number;
  fontWeight: number;
  letterSpacingPx: number;
  /** توهج/ظل خفيف حول النص لتحسين الظهور. */
  textShadow: boolean;
}

export interface Product {
  id: number;
  name: string;
  price: number;
  wholesalePrice?: number;
  discountPercent?: number;
  discountPrice?: number;
  quantity?: number;
  minStock?: number;
  category: string;
  /** القسم الفرعي الاختياري داخل القسم الرئيسي */
  subcategory?: string;
  /** الصورة الرئيسية (أول صورة في images). */
  image: string;
  /** معرض صور المنتج (متعددة) — يختار المصمم عددها وترتيبها. */
  images?: string[];
  /** فيديو قصير للمنتج (mp4/webm data URL أو رابط مباشر). */
  videoUrl?: string;
  branchId?: string;
}

export interface StoreCategoryNode {
  name: string;
  subcategories: string[];
}

export const DEFAULT_BG_IMAGE =
  "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1600&q=80";

export const DEFAULT_CATEGORIES = ["إكسسوارات", "شواحن", "سماعات", "قطع غيار"];

export const DEFAULT_SPARE_PART_BRANDS: string[] = [
  "Apple / iPhone",
  "Samsung",
  "Xiaomi / Redmi / POCO",
  "Oppo",
  "Realme",
  "Vivo",
  "Huawei",
  "Honor",
  "Infinix",
  "Tecno",
  "itel",
  "OnePlus",
  "Nothing",
  "Google Pixel",
  "Sony",
  "Motorola",
  "Nokia",
  "Lenovo",
  "Asus ROG",
  "ZTE / Nubia",
];

export const DEFAULT_PRODUCTS: Product[] = [];

export const FONT_FAMILY_MAP: Record<FontFamilyKey, string> = {
  cairo: "var(--font-cairo), 'Cairo', sans-serif",
  tajawal: "var(--font-tajawal), 'Tajawal', sans-serif",
  almarai: "var(--font-almarai), 'Almarai', sans-serif",
  ibm: "var(--font-ibm), 'IBM Plex Sans Arabic', sans-serif",
};

export const FONT_SIZE_MAP: Record<FontSizeKey, string> = {
  sm: "14px",
  md: "16px",
  lg: "17.5px",
  xl: "19px",
};

const SETTINGS_KEY = "bebo_masr_site_settings_v1";
const PRODUCTS_KEY = "bebo_masr_products_v1";
const CATEGORIES_KEY = "bebo_masr_categories_v1";
const CATEGORY_TREE_KEY = "bebo_masr_category_tree_v1";
const INTRO_KEY = "bebo_masr_intro_config_v1";
const ANNOUNCEMENT_KEY = "bebo_masr_announcement_config_v1";
const APPLIED_TRANSFERS_KEY = "bebo_masr_applied_store_transfers_v1";

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteName: "BEBO MASR",
  bgImage: DEFAULT_BG_IMAGE,
  fontFamily: "cairo",
  fontSize: "md",
};

export const DEFAULT_INTRO_CONFIG: IntroConfig = {
  enabled: false,
  target: "both",
  title: "أهلاً بك في BEBO MASR",
  subtitle: "متجر الإكسسوارات ومركز متابعة الصيانة",
  ctaLabel: "دخول",
  mediaUrl: "",
  durationMs: 2500,
  showOncePerSession: true,
};

export const DEFAULT_ANNOUNCEMENT_CONFIG: AnnouncementConfig = {
  enabled: false,
  text: "",
  speedSeconds: 18,
  bgColor: "#18181b",
  textColor: "#ffffff",
  opacity: 0.95,
  borderColor: "#ffffff",
  gradientEnabled: false,
  gradientColors: ["#10b981", "#06b6d4", "#6366f1"],
  gradientAngleDeg: 90,
  gradientSpeedSec: 6,
  blinkColors: false,
  position: "above-header",
  animation: "marquee-rtl",
  fontFamily: "inherit",
  fontSizePx: 13,
  fontWeight: 700,
  letterSpacingPx: 0,
  textShadow: false,
};

const ANNOUNCEMENT_POSITIONS: readonly AnnouncementPosition[] = [
  "top",
  "above-header",
  "below-header",
  "bottom",
];
const ANNOUNCEMENT_ANIMATIONS: readonly AnnouncementAnimation[] = [
  "none",
  "static",
  "marquee",
  "marquee-rtl",
  "marquee-ltr",
  "pulse",
  "fade",
  "slide",
  "blink",
];
const ANNOUNCEMENT_FONT_FAMILIES: readonly AnnouncementFontFamily[] = [
  "inherit",
  "cairo",
  "tajawal",
  "almarai",
  "ibm",
  "amiri",
  "changa",
  "poppins",
  "inter",
];

const HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const SAFE_DATA_RE =
  /^data:(image|video)\/(png|jpe?g|webp|gif|mp4|webm);base64,[a-zA-Z0-9+/=]+$/i;

function canUseStorage(): boolean {
  return (
    typeof window !== "undefined" && typeof window.localStorage !== "undefined"
  );
}

function safeSetItem(key: string, value: string): boolean {
  if (!canUseStorage()) return false;
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function dispatchStoreUpdated(): void {
  if (!canUseStorage()) return;
  try {
    window.dispatchEvent(new Event("store-updated"));
  } catch {
    // تجاهل أخطاء البيئة
  }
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

function sanitizeColor(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return HEX_RE.test(trimmed) ? trimmed.toLowerCase() : fallback;
}

const MAX_STORED_MEDIA_DATA_CHARS = 4_200_000;

function sanitizeMediaUrl(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed.slice(0, 500);
  }
  if (SAFE_DATA_RE.test(trimmed)) {
    return trimmed.length <= MAX_STORED_MEDIA_DATA_CHARS ? trimmed : fallback;
  }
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

function sanitizeText(value: unknown, fallback: string, maxLen = 200): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value.replace(/[\r\n]+/g, " ").trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function normalizeProduct(raw: unknown, fallbackId: number): Product | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Partial<Product>;
  const id = Math.max(1, Math.floor(clampNumber(input.id, 1, 999_999_999, fallbackId)));
  const name = sanitizeText(input.name, `منتج #${id}`, 140);
  const price = Math.max(0, clampNumber(input.price, 0, 100_000_000, 0));
  const wholesalePrice =
    input.wholesalePrice === undefined
      ? undefined
      : Math.max(0, clampNumber(input.wholesalePrice, 0, 100_000_000, 0));
  const discountPercent =
    input.discountPercent === undefined
      ? undefined
      : clampNumber(input.discountPercent, 0, 99, 0);
  const discountPrice =
    input.discountPrice === undefined
      ? undefined
      : Math.max(0, clampNumber(input.discountPrice, 0, 100_000_000, 0));

  return {
    id,
    name,
    price,
    wholesalePrice,
    discountPercent,
    discountPrice,
    quantity: Math.max(0, Math.floor(clampNumber(input.quantity, 0, 1_000_000, 0))),
    minStock: Math.max(0, Math.floor(clampNumber(input.minStock, 0, 100_000, 3))),
    category: sanitizeText(input.category, "إكسسوارات", 80),
    subcategory:
      typeof input.subcategory === "string" && input.subcategory.trim()
        ? sanitizeText(input.subcategory, "", 80)
        : undefined,
    image: sanitizeMediaUrl(input.image, ""),
    images: (() => {
      const list = Array.isArray(input.images) ? input.images : [];
      const cleaned = list
        .map((u) => sanitizeMediaUrl(u, ""))
        .filter((u) => Boolean(u))
        .slice(0, 10);
      const main = sanitizeMediaUrl(input.image, "");
      if (cleaned.length === 0) return main ? [main] : [];
      // الصورة الرئيسية تبقى دائمًا أول عنصر في المعرض
      if (main && cleaned[0] !== main) {
        return [main, ...cleaned.filter((u) => u !== main)].slice(0, 10);
      }
      return cleaned;
    })(),
    videoUrl: (() => {
      const v = (input as { videoUrl?: unknown }).videoUrl;
      if (typeof v !== "string") return undefined;
      const trimmed = v.trim();
      if (!trimmed) return undefined;
      // روابط يوتيوب/فيميو أو روابط مباشرة أو data:video
      if (/^data:video\/(mp4|webm);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
        return trimmed.length <= MAX_STORED_MEDIA_DATA_CHARS ? trimmed : undefined;
      }
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === "https:" || parsed.protocol === "http:") {
          return parsed.toString().slice(0, 500);
        }
      } catch {
        return undefined;
      }
      return undefined;
    })(),
    branchId: sanitizeText(input.branchId, "ALL", 40),
  };
}

export function getEffectiveProductPrice(product: Product): number {
  const basePrice = Math.max(0, Number(product.price) || 0);
  if (
    typeof product.discountPrice === "number" &&
    Number.isFinite(product.discountPrice) &&
    product.discountPrice > 0 &&
    product.discountPrice < basePrice
  ) {
    return product.discountPrice;
  }
  if (
    typeof product.discountPercent === "number" &&
    Number.isFinite(product.discountPercent) &&
    product.discountPercent > 0 &&
    product.discountPercent < 100
  ) {
    return Math.round(basePrice * (1 - product.discountPercent / 100));
  }
  return basePrice;
}

export function getSiteSettings(): SiteSettings {
  if (!canUseStorage()) return { ...DEFAULT_SITE_SETTINGS };
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SITE_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<SiteSettings>;
    const fontFamily: FontFamilyKey =
      parsed.fontFamily && parsed.fontFamily in FONT_FAMILY_MAP
        ? parsed.fontFamily
        : DEFAULT_SITE_SETTINGS.fontFamily;
    const fontSize: FontSizeKey =
      parsed.fontSize && parsed.fontSize in FONT_SIZE_MAP
        ? parsed.fontSize
        : DEFAULT_SITE_SETTINGS.fontSize;

    return {
      siteName: sanitizeText(parsed.siteName, DEFAULT_SITE_SETTINGS.siteName, 80),
      bgImage: sanitizeMediaUrl(parsed.bgImage, DEFAULT_BG_IMAGE),
      fontFamily,
      fontSize,
    };
  } catch {
    return { ...DEFAULT_SITE_SETTINGS };
  }
}

export function saveSiteSettings(next: SiteSettings): void {
  if (!canUseStorage()) return;
  const current = getSiteSettings();
  const normalized: SiteSettings = {
    siteName: sanitizeText(next?.siteName, current.siteName, 80),
    bgImage: sanitizeMediaUrl(next?.bgImage, DEFAULT_BG_IMAGE),
    fontFamily:
      next?.fontFamily && next.fontFamily in FONT_FAMILY_MAP
        ? next.fontFamily
        : current.fontFamily,
    fontSize:
      next?.fontSize && next.fontSize in FONT_SIZE_MAP
        ? next.fontSize
        : current.fontSize,
  };
  safeSetItem(SETTINGS_KEY, JSON.stringify(normalized));
  dispatchStoreUpdated();
}

export function getIntroConfig(): IntroConfig {
  if (!canUseStorage()) return { ...DEFAULT_INTRO_CONFIG };
  try {
    const raw = window.localStorage.getItem(INTRO_KEY);
    if (!raw) return { ...DEFAULT_INTRO_CONFIG };
    const parsed = JSON.parse(raw) as Partial<IntroConfig>;
    const target: IntroConfig["target"] =
      parsed.target === "store" ||
      parsed.target === "maintenance" ||
      parsed.target === "both"
        ? parsed.target
        : DEFAULT_INTRO_CONFIG.target;

    return {
      enabled:
        typeof parsed.enabled === "boolean"
          ? parsed.enabled
          : DEFAULT_INTRO_CONFIG.enabled,
      target,
      title: sanitizeText(parsed.title, DEFAULT_INTRO_CONFIG.title, 120),
      subtitle: sanitizeText(
        parsed.subtitle,
        DEFAULT_INTRO_CONFIG.subtitle,
        220
      ),
      ctaLabel: sanitizeText(parsed.ctaLabel, DEFAULT_INTRO_CONFIG.ctaLabel, 60),
      mediaUrl: sanitizeMediaUrl(parsed.mediaUrl, ""),
      durationMs: Math.round(
        clampNumber(parsed.durationMs, 800, 15000, DEFAULT_INTRO_CONFIG.durationMs)
      ),
      showOncePerSession:
        typeof parsed.showOncePerSession === "boolean"
          ? parsed.showOncePerSession
          : DEFAULT_INTRO_CONFIG.showOncePerSession,
    };
  } catch {
    return { ...DEFAULT_INTRO_CONFIG };
  }
}

export function saveIntroConfig(next: IntroConfig): void {
  if (!canUseStorage()) return;
  const current = getIntroConfig();
  const normalized: IntroConfig = {
    enabled: typeof next?.enabled === "boolean" ? next.enabled : current.enabled,
    target:
      next?.target === "store" ||
      next?.target === "maintenance" ||
      next?.target === "both"
        ? next.target
        : current.target,
    title: sanitizeText(next?.title, current.title, 120),
    subtitle: sanitizeText(next?.subtitle, current.subtitle, 220),
    ctaLabel: sanitizeText(next?.ctaLabel, current.ctaLabel, 60),
    mediaUrl: sanitizeMediaUrl(next?.mediaUrl, ""),
    durationMs: Math.round(
      clampNumber(next?.durationMs, 800, 15000, current.durationMs)
    ),
    showOncePerSession:
      typeof next?.showOncePerSession === "boolean"
        ? next.showOncePerSession
        : current.showOncePerSession,
  };
  safeSetItem(INTRO_KEY, JSON.stringify(normalized));
  dispatchStoreUpdated();
}

function normalizeAnnouncementWeight(value: unknown, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(900, Math.max(400, Math.round(n / 100) * 100));
}

function sanitizeAnnouncementConfig(
  parsed: Partial<AnnouncementConfig> | null | undefined,
  fallback: AnnouncementConfig
): AnnouncementConfig {
  const p: Partial<AnnouncementConfig> =
    parsed && typeof parsed === "object" ? parsed : {};
  const hasAnimation = ANNOUNCEMENT_ANIMATIONS.includes(
    p.animation as AnnouncementAnimation
  );
  const animation: AnnouncementAnimation = hasAnimation
    ? (p.animation as AnnouncementAnimation)
    : typeof p.animation === "undefined" && typeof p.blinkColors === "boolean"
      ? p.blinkColors
        ? "blink"
        : "marquee"
      : fallback.animation;
  return {
    enabled:
      typeof p.enabled === "boolean" ? p.enabled : fallback.enabled,
    text: sanitizeText(p.text, "", 240),
    speedSeconds: Math.round(
      clampNumber(p.speedSeconds, 4, 120, fallback.speedSeconds)
    ),
    bgColor: sanitizeColor(p.bgColor, fallback.bgColor),
    textColor: sanitizeColor(p.textColor, fallback.textColor),
    opacity: Math.round(clampNumber(p.opacity, 0.2, 1, fallback.opacity) * 100) / 100,
    borderColor: sanitizeColor(p.borderColor, fallback.borderColor),
    gradientEnabled:
      typeof p.gradientEnabled === "boolean"
        ? p.gradientEnabled
        : fallback.gradientEnabled,
    gradientColors: (() => {
      const raw = Array.isArray(p.gradientColors) ? p.gradientColors : fallback.gradientColors;
      const cleaned = raw
        .map((c) => sanitizeColor(c, ""))
        .filter(Boolean)
        .slice(0, 4);
      return cleaned.length >= 2 ? cleaned : [...fallback.gradientColors];
    })(),
    gradientAngleDeg: Math.round(
      clampNumber(p.gradientAngleDeg, 0, 360, fallback.gradientAngleDeg)
    ),
    gradientSpeedSec: Math.round(
      clampNumber(p.gradientSpeedSec, 2, 30, fallback.gradientSpeedSec)
    ),
    blinkColors: animation === "blink",
    position: ANNOUNCEMENT_POSITIONS.includes(p.position as AnnouncementPosition)
      ? (p.position === "top" ? "above-header" : (p.position as AnnouncementPosition))
      : fallback.position,
    animation,
    fontFamily: ANNOUNCEMENT_FONT_FAMILIES.includes(
      p.fontFamily as AnnouncementFontFamily
    )
      ? (p.fontFamily as AnnouncementFontFamily)
      : fallback.fontFamily,
    fontSizePx: Math.round(clampNumber(p.fontSizePx, 10, 40, fallback.fontSizePx)),
    fontWeight: normalizeAnnouncementWeight(p.fontWeight, fallback.fontWeight),
    letterSpacingPx:
      Math.round(
        clampNumber(p.letterSpacingPx, 0, 8, fallback.letterSpacingPx) * 10
      ) / 10,
    textShadow:
      typeof p.textShadow === "boolean" ? p.textShadow : fallback.textShadow,
  };
}

export function getAnnouncementConfig(): AnnouncementConfig {
  if (!canUseStorage()) return { ...DEFAULT_ANNOUNCEMENT_CONFIG };
  try {
    const raw = window.localStorage.getItem(ANNOUNCEMENT_KEY);
    if (!raw) return { ...DEFAULT_ANNOUNCEMENT_CONFIG };
    const parsed = JSON.parse(raw) as Partial<AnnouncementConfig> | null;
    return sanitizeAnnouncementConfig(parsed, DEFAULT_ANNOUNCEMENT_CONFIG);
  } catch {
    return { ...DEFAULT_ANNOUNCEMENT_CONFIG };
  }
}

export function saveAnnouncementConfig(next: AnnouncementConfig): void {
  if (!canUseStorage()) return;
  const current = getAnnouncementConfig();
  const normalized = sanitizeAnnouncementConfig(next, current);
  safeSetItem(ANNOUNCEMENT_KEY, JSON.stringify(normalized));
  dispatchStoreUpdated();
}

export function getCategories(): string[] {
  if (!canUseStorage()) return [...DEFAULT_CATEGORIES];
  try {
    const raw = window.localStorage.getItem(CATEGORIES_KEY);
    if (!raw) {
      safeSetItem(CATEGORIES_KEY, JSON.stringify(DEFAULT_CATEGORIES));
      return [...DEFAULT_CATEGORIES];
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [...DEFAULT_CATEGORIES];
    const clean = Array.from(
      new Set(
        parsed
          .map((c) => sanitizeText(c, "", 80))
          .filter(Boolean)
      )
    );
    return clean.length > 0 ? clean : [...DEFAULT_CATEGORIES];
  } catch {
    return [...DEFAULT_CATEGORIES];
  }
}

export function saveCategories(categories: string[]): void {
  if (!canUseStorage()) return;
  const clean = Array.from(
    new Set(
      (Array.isArray(categories) ? categories : [])
        .map((c) => sanitizeText(c, "", 80))
        .filter(Boolean)
    )
  );
  const finalCats = clean.length > 0 ? clean : [...DEFAULT_CATEGORIES];
  safeSetItem(CATEGORIES_KEY, JSON.stringify(finalCats));
  // مزامنة شجرة الأقسام والفرعيات مع قائمة الأقسام الرئيسية
  const existingTree = getCategoryTree();
  const subMap = new Map(existingTree.map((n) => [n.name, n.subcategories]));
  const nextTree: StoreCategoryNode[] = finalCats.map((name) => ({
    name,
    subcategories: subMap.get(name) ?? [],
  }));
  safeSetItem(CATEGORY_TREE_KEY, JSON.stringify(nextTree));
  dispatchStoreUpdated();
}

function normalizeCategoryKey(value: string): string {
  return String(value || "")
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim();
}

function dedupeNormalizedList(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const clean = sanitizeText(raw, "", 80);
    const key = normalizeCategoryKey(clean);
    if (!clean || !key || seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

function defaultSubcategoriesFor(categoryName: string): string[] {
  return normalizeCategoryKey(categoryName) === normalizeCategoryKey("قطع غيار")
    ? [...DEFAULT_SPARE_PART_BRANDS]
    : [];
}

export function getCategoryTree(): StoreCategoryNode[] {
  const cats = getCategories();
  if (!canUseStorage()) {
    return cats.map((name) => ({ name, subcategories: defaultSubcategoriesFor(name) }));
  }
  try {
    const raw = window.localStorage.getItem(CATEGORY_TREE_KEY);
    if (!raw) {
      return cats.map((name) => ({ name, subcategories: defaultSubcategoriesFor(name) }));
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return cats.map((name) => ({ name, subcategories: defaultSubcategoriesFor(name) }));
    }
    const subMap = new Map<string, string[]>();
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const node = item as Partial<StoreCategoryNode>;
      const name = sanitizeText(node.name, "", 80);
      if (!name) continue;
      const subs = Array.isArray(node.subcategories)
        ? dedupeNormalizedList(node.subcategories)
        : [];
      subMap.set(normalizeCategoryKey(name), subs);
    }
    return cats.map((name) => {
      const key = normalizeCategoryKey(name);
      const savedSubs = subMap.get(key);
      return {
        name,
        subcategories: savedSubs !== undefined ? savedSubs : defaultSubcategoriesFor(name),
      };
    });
  } catch {
    return cats.map((name) => ({ name, subcategories: defaultSubcategoriesFor(name) }));
  }
}

export function saveCategoryTree(tree: StoreCategoryNode[]): void {
  if (!canUseStorage()) return;
  const seen = new Set<string>();
  const cleanTree: StoreCategoryNode[] = [];
  for (const node of Array.isArray(tree) ? tree : []) {
    const name = sanitizeText(node?.name, "", 80);
    const key = normalizeCategoryKey(name);
    if (!name || !key || seen.has(key)) continue;
    seen.add(key);
    const subs = Array.isArray(node?.subcategories)
      ? dedupeNormalizedList(node.subcategories)
      : [];
    cleanTree.push({ name, subcategories: subs });
  }
  if (cleanTree.length === 0) {
    for (const name of DEFAULT_CATEGORIES) {
      cleanTree.push({ name, subcategories: defaultSubcategoriesFor(name) });
    }
  }
  safeSetItem(
    CATEGORIES_KEY,
    JSON.stringify(cleanTree.map((n) => n.name))
  );
  safeSetItem(CATEGORY_TREE_KEY, JSON.stringify(cleanTree));
  dispatchStoreUpdated();
}

export function renameCategory(oldName: string, newName: string): void {
  const cleanOld = sanitizeText(oldName, "", 80);
  const cleanNew = sanitizeText(newName, "", 80);
  if (!cleanNew || !cleanOld || cleanOld === cleanNew) return;
  const tree = getCategoryTree().map((n) =>
    n.name === cleanOld ? { ...n, name: cleanNew } : n
  );
  saveCategoryTree(tree);
  const prods = getProducts().map((p) =>
    p.category === cleanOld ? { ...p, category: cleanNew } : p
  );
  saveProducts(prods);
}

export function deleteCategory(categoryName: string): void {
  const cleanName = sanitizeText(categoryName, "", 80);
  if (!cleanName) return;
  const remainingTree = getCategoryTree().filter((n) => n.name !== cleanName);
  const fallback = remainingTree[0]?.name || "إكسسوارات";
  saveCategoryTree(
    remainingTree.length > 0 ? remainingTree : [{ name: fallback, subcategories: [] }]
  );
  const prods = getProducts().map((p) =>
    p.category === cleanName ? { ...p, category: fallback, subcategory: undefined } : p
  );
  saveProducts(prods);
}

export function getProducts(): Product[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(PRODUCTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item, idx) => normalizeProduct(item, idx + 1))
      .filter((item): item is Product => item !== null);
  } catch {
    return [];
  }
}

export function saveProducts(products: Product[]): void {
  if (!canUseStorage()) return;
  const normalized = (Array.isArray(products) ? products : [])
    .map((item, idx) => normalizeProduct(item, idx + 1))
    .filter((item): item is Product => item !== null);
  safeSetItem(PRODUCTS_KEY, JSON.stringify(normalized));
  dispatchStoreUpdated();
}

export function upsertProduct(
  input: Omit<Product, "id"> & { id?: number }
): Product {
  const current = getProducts();
  const categories = getCategories();
  const category = categories.includes(input.category)
    ? input.category
    : categories[0] || "إكسسوارات";

  if (input.id) {
    const normalized = normalizeProduct({ ...input, category }, input.id) ?? {
      ...input,
      id: input.id,
      category,
    };
    const next = current.map((p) => (p.id === input.id ? normalized : p));
    saveProducts(next);
    return normalized;
  }

  const maxId = current.reduce((m, p) => Math.max(m, p.id), 0);
  const created = normalizeProduct(
    {
      ...input,
      id: maxId + 1,
      category,
      quantity: input.quantity ?? 10,
      minStock: input.minStock ?? 3,
      branchId: input.branchId ?? "ALL",
    },
    maxId + 1
  ) ?? {
    ...input,
    id: maxId + 1,
    category,
    quantity: input.quantity ?? 10,
    minStock: input.minStock ?? 3,
    branchId: input.branchId ?? "ALL",
  };
  saveProducts([created, ...current]);
  return created;
}

export function deleteProduct(id: number): void {
  const next = getProducts().filter((p) => p.id !== id);
  saveProducts(next);
}

/**
 * تطبيق حركة سحب معتمدة من المخزن إلى رصيد المتجر الظاهر مرة واحدة فقط (Idempotent)
 * لمنع تعارض كميات العرض مع المستودع.
 */
export function applyApprovedStoreTransfer(params: {
  transferId: string;
  productId: number;
  quantity: number;
  branchId?: string;
}): boolean {
  if (!canUseStorage()) return false;
  const transferId = sanitizeText(params.transferId, "", 100);
  const qty = Math.max(0, Math.floor(Number(params.quantity) || 0));
  if (!transferId || qty <= 0) return false;

  try {
    const rawApplied = window.localStorage.getItem(APPLIED_TRANSFERS_KEY);
    const applied = rawApplied ? (JSON.parse(rawApplied) as string[]) : [];
    const appliedSet = new Set(Array.isArray(applied) ? applied : []);
    if (appliedSet.has(transferId)) return false;

    const products = getProducts();
    const nextProducts = products.map((p) =>
      p.id === params.productId
        ? {
            ...p,
            quantity: Math.max(0, (Number(p.quantity) || 0) + qty),
            branchId: params.branchId || p.branchId || "ALL",
          }
        : p
    );
    saveProducts(nextProducts);

    appliedSet.add(transferId);
    safeSetItem(
      APPLIED_TRANSFERS_KEY,
      JSON.stringify(Array.from(appliedSet).slice(-500))
    );
    return true;
  } catch {
    return false;
  }
}

export function getStoreAvailableQuantity(
  product: Product,
  reservedQty = 0
): number {
  const qty = Math.max(0, Number(product.quantity) || 0);
  const reserved = Math.max(0, Number(reservedQty) || 0);
  return Math.max(0, qty - reserved);
}
