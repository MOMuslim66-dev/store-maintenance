// إعدادات المصمم: المصدر الوحيد لكل ما يراه العميل في المتجر وصفحة تذاكر الصيانة.
// هذا الملف منفصل تمامًا عن لوحة الإدارة (app/admin) وعن صلاحيات الموظفين.
// كل ما يعدّله المصمم من لوحة /designer (أو تبويب المصمم داخل الإدارة) يُحفظ هنا ويقرأه app/page.tsx مباشرة.

export type DesignerImageFit = "cover" | "contain" | "fill";
export type DesignerCategoriesPosition = "top" | "middle" | "bottom";
export type DesignerCategoriesDisplay = "bar" | "sidebar";
export type DesignerContactChannel = "whatsapp" | "email" | "instagram" | "tiktok";
export type DesignerContactColumns = 1 | 2 | 4;
export type DesignerStoreSectionId = "hero" | "categories" | "filters" | "products";
export type DesignerMaintenanceSectionId = "hero" | "ticket" | "contact";
export type DesignerTextAlign = "right" | "center" | "left";
export type DesignerFontKey =
  | "cairo"
  | "tajawal"
  | "almarai"
  | "amiri"
  | "changa"
  | "poppins"
  | "inter";

export interface DesignerTexts {
  // التبويبات والهيدر
  storeTabLabel: string;
  maintenanceTabLabel: string;
  cartButtonLabel: string;

  // واجهة المتجر
  storeKickerSuffix: string;
  storeTitleFallback: string;
  searchPlaceholder: string;
  categoriesTitle: string;
  allCategoriesLabel: string;
  emptyProductsText: string;
  previewBadge: string;
  discountBadge: string;
  outOfStockLabel: string;
  availableLabel: string;
  addToCartLabel: string;
  unavailableLabel: string;
  priceCurrency: string;

  // السلة
  cartTitle: string;
  cartEmptyText: string;
  cartTotalLabel: string;
  checkoutWhatsAppLabel: string;
  closeLabel: string;
  removeLabel: string;
  perPieceLabel: string;

  // المفضلة والتقييمات
  favoritesTitle: string;
  favoritesEmptyText: string;
  addToFavoritesLabel: string;
  removeFromFavoritesLabel: string;
  reviewsTitle: string;
  reviewPlaceholder: string;
  reviewSubmitLabel: string;
  reviewEmptyText: string;
  reviewThanksText: string;
  ratingLabel: string;

  // صفحة الصيانة
  maintenanceKickerSuffix: string;
  maintenanceTitle: string;
  maintenanceSubtitle: string;
  ticketPlaceholder: string;
  ticketSearchLabel: string;
  ticketNotFoundPrefix: string;
  ticketBranchLabel: string;
  ticketWarrantyLabel: string;
  ticketCostLabel: string;
  ticketUpdatedLabel: string;
  ticketStatusLabel: string;
  contactTitlePrefix: string;
  dayUnitLabel: string;

  // حساب العميل
  accountButtonLabel: string;
  accountLoginTitle: string;
  accountIdentifierLabel: string;
  accountRegisterTitle: string;
  accountNameLabel: string;
  accountPhoneLabel: string;
  accountEmailLabel: string;
  accountPasswordLabel: string;
  accountLoginButton: string;
  accountLoginSubmit: string;
  accountRegisterButton: string;
  accountRegisterSubmit: string;
  accountGoRegister: string;
  accountGoLogin: string;
  accountGoForgot: string;
  accountLogoutButton: string;
  accountLogoutLabel: string;
  accountForgotLabel: string;
  accountResetTitle: string;
  accountResetButton: string;
  accountResetSubmit: string;
  accountResetDoneText: string;
  accountWelcomePrefix: string;
}

export type DesignerButtonIconMode = "text" | "icon" | "both";

export interface DesignerTheme {
  // اللوجو والاسم
  logoUrl: string;
  logoSizePx: number;
  useLogoInsteadOfName: boolean;
  siteNameColor: string;
  siteNameSizePx: number;

  // الألوان
  themePrimaryColor: string;
  themeSurfaceColor: string;
  headerStripColor: string;
  announcementStripColor: string;
  announcementTextColor: string;
  iconAccentColor: string;
  cartBgColor: string;
  cartTextColor: string;
  trackingAccentColor: string;
  trackingBgColor: string;

  // ألوان النصوص والأزرار (تغطي كل عناصر المتجر وصفحة الصيانة)
  textColor: string;
  mutedTextColor: string;
  accentColor: string;
  buttonBgColor: string;
  buttonTextColor: string;

  // أيقونات أزرار السلة والحساب في الهيدر
  cartIconMode: DesignerButtonIconMode;
  cartIconUrl: string;
  cartIconSizePx: number;
  accountIconMode: DesignerButtonIconMode;
  accountIconUrl: string;
  accountIconSizePx: number;

  // الخلفية
  bgImage: string;
  bgContrast: number;
  bgDimness: number;
  bgBlurPx: number;
  bgOpacity: number;

  // التخطيط
  categoriesPosition: DesignerCategoriesPosition;
  // شكل قائمة الأقسام: شريط أفقي (bar) أو قائمة جانبية (sidebar)
  categoriesDisplay: DesignerCategoriesDisplay;
  // ترتيب أقسام الصفحة وإظهارها/إخفاؤها (تحكم كامل في أماكن عناصر الواجهة)
  storeSectionOrder: DesignerStoreSectionId[];
  hiddenStoreSections: DesignerStoreSectionId[];
  maintenanceSectionOrder: DesignerMaintenanceSectionId[];
  hiddenMaintenanceSections: DesignerMaintenanceSectionId[];
  cardRadiusPx: number;
  productImageHeightPx: number;
  imageFit: DesignerImageFit;
  headingAlign: DesignerTextAlign;
  fontFamily: DesignerFontKey;

  // صفحة الصيانة (فارغ = يستخدم نفس القيم العامة)
  ticketsBgImage: string;
  ticketsSurfaceColor: string;
  ticketsAccentColor: string;
  ticketsLogoUrl: string;

  // بيانات التواصل
  whatsappNumber: string;
  contactEmail: string;
  instagramUrl: string;
  tiktokUrl: string;

  // أيقونات التواصل على صفحة متابعة الصيانة وتقسيمها
  contactChannels: DesignerContactChannel[];
  contactHiddenChannels: DesignerContactChannel[];
  contactColumns: DesignerContactColumns;
  contactIconSizePx: number;
  contactIcons: Record<DesignerContactChannel, string>;
}

export interface DesignerIntro {
  enabled: boolean;
  title: string;
  subtitle: string;
  ctaLabel: string;
  mediaUrl: string;
  durationMs: number;
  showOncePerSession: boolean;
}

export interface DesignerConfig {
  texts: DesignerTexts;
  theme: DesignerTheme;
  introStore: DesignerIntro;
  introMaintenance: DesignerIntro;
  updatedAt?: string;
}

export const DESIGNER_CONFIG_KEY = "bebo_masr_designer_v1";
export const DESIGNER_CONFIG_EVENT = "designer-updated";

export const DEFAULT_DESIGNER_TEXTS: DesignerTexts = {
  storeTabLabel: "المتجر",
  maintenanceTabLabel: "تتبع الصيانة",
  cartButtonLabel: "السلة",

  storeKickerSuffix: "STORE",
  storeTitleFallback: "المنتجات",
  searchPlaceholder: "ابحث عن منتج أو قسم...",
  categoriesTitle: "الأقسام",
  allCategoriesLabel: "الكل",
  emptyProductsText: "لا توجد منتجات مطابقة للبحث أو القسم المختار.",
  previewBadge: "معاينة",
  discountBadge: "خصم",
  outOfStockLabel: "نفد المخزون",
  availableLabel: "متاح",
  addToCartLabel: "أضف للسلة",
  unavailableLabel: "غير متاح",
  priceCurrency: "ج.م",

  cartTitle: "سلة التسوق",
  cartEmptyText: "السلة فارغة.",
  cartTotalLabel: "الإجمالي",
  checkoutWhatsAppLabel: "إتمام الطلب عبر واتساب",
  closeLabel: "إغلاق",
  removeLabel: "حذف",
  perPieceLabel: "للقطعة",

  favoritesTitle: "المفضلة",
  favoritesEmptyText: "لا توجد منتجات في المفضلة بعد.",
  addToFavoritesLabel: "أضف للمفضلة",
  removeFromFavoritesLabel: "إزالة من المفضلة",
  reviewsTitle: "تقييمات العملاء",
  reviewPlaceholder: "اكتب تعليقك عن المنتج...",
  reviewSubmitLabel: "إرسال التقييم",
  reviewEmptyText: "لا توجد تقييمات بعد. كن أول من يقيّم.",
  reviewThanksText: "تم إرسال تقييمك، شكرًا لك.",
  ratingLabel: "التقييم",

  maintenanceKickerSuffix: "SERVICE",
  maintenanceTitle: "تتبع الصيانة",
  maintenanceSubtitle: "أدخل رقم الإيصال لعرض حالة الجهاز.",
  ticketPlaceholder: "مثال: M-105 أو REP-1024",
  ticketSearchLabel: "بحث",
  ticketNotFoundPrefix: "لا يوجد سجل مطابق للرقم",
  ticketBranchLabel: "الفرع",
  ticketWarrantyLabel: "الضمان",
  ticketCostLabel: "التكلفة",
  ticketUpdatedLabel: "آخر تحديث",
  ticketStatusLabel: "الحالة",
  contactTitlePrefix: "تواصل مع",
  dayUnitLabel: "يوم",

  accountButtonLabel: "حسابي",
  accountLoginTitle: "تسجيل الدخول",
  accountIdentifierLabel: "رقم الهاتف أو البريد الإلكتروني",
  accountRegisterTitle: "إنشاء حساب جديد",
  accountNameLabel: "الاسم",
  accountPhoneLabel: "رقم الهاتف",
  accountEmailLabel: "البريد الإلكتروني",
  accountPasswordLabel: "كلمة السر",
  accountLoginButton: "دخول",
  accountLoginSubmit: "تسجيل الدخول",
  accountRegisterButton: "تسجيل",
  accountRegisterSubmit: "إنشاء حساب",
  accountGoRegister: "ليس لديك حساب؟ أنشئ حسابًا",
  accountGoLogin: "لديك حساب؟ تسجيل الدخول",
  accountGoForgot: "نسيت كلمة السر؟",
  accountLogoutButton: "خروج",
  accountLogoutLabel: "تسجيل الخروج",
  accountForgotLabel: "نسيت كلمة السر؟",
  accountResetTitle: "طلب استعادة كلمة السر",
  accountResetButton: "إرسال الطلب",
  accountResetSubmit: "إرسال طلب الاستعادة",
  accountResetDoneText: "تم إرسال طلب الاستعادة، سيتم التواصل معك.",
  accountWelcomePrefix: "أهلًا",
};

export const DEFAULT_STORE_SECTIONS: DesignerStoreSectionId[] = [
  "hero",
  "categories",
  "filters",
  "products",
];

export const DEFAULT_MAINTENANCE_SECTIONS: DesignerMaintenanceSectionId[] = [
  "hero",
  "ticket",
  "contact",
];

export const ALL_CONTACT_CHANNELS: DesignerContactChannel[] = [
  "whatsapp",
  "email",
  "instagram",
  "tiktok",
];

export const DEFAULT_DESIGNER_THEME: DesignerTheme = {
  logoUrl: "",
  logoSizePx: 36,
  useLogoInsteadOfName: false,
  siteNameColor: "#ffffff",
  siteNameSizePx: 22,

  themePrimaryColor: "#ffffff",
  themeSurfaceColor: "#12141a",
  headerStripColor: "#0b0c10",
  announcementStripColor: "#181b24",
  announcementTextColor: "#ffffff",
  iconAccentColor: "#34d399",
  cartBgColor: "#12141a",
  cartTextColor: "#f4f4f5",
  trackingAccentColor: "#34d399",
  trackingBgColor: "#0b0c10",

  textColor: "#f4f4f5",
  mutedTextColor: "#a1a1aa",
  accentColor: "#34d399",
  buttonBgColor: "#ffffff",
  buttonTextColor: "#09090b",

  cartIconMode: "icon",
  cartIconUrl: "",
  cartIconSizePx: 22,
  accountIconMode: "icon",
  accountIconUrl: "",
  accountIconSizePx: 22,

  bgImage:
    "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1600&q=80",
  bgContrast: 100,
  bgDimness: 75,
  bgBlurPx: 0,
  bgOpacity: 1,

  categoriesPosition: "top",
  categoriesDisplay: "sidebar",
  storeSectionOrder: [...DEFAULT_STORE_SECTIONS],
  hiddenStoreSections: [],
  maintenanceSectionOrder: [...DEFAULT_MAINTENANCE_SECTIONS],
  hiddenMaintenanceSections: [],
  cardRadiusPx: 16,
  productImageHeightPx: 208,
  imageFit: "cover",
  headingAlign: "right",
  fontFamily: "cairo",

  ticketsBgImage: "",
  ticketsSurfaceColor: "",
  ticketsAccentColor: "",
  ticketsLogoUrl: "",

  whatsappNumber: "201000000000",
  contactEmail: "center@example.com",
  instagramUrl: "https://instagram.com/your_center",
  tiktokUrl: "https://tiktok.com/@your_center",

  contactChannels: [...ALL_CONTACT_CHANNELS],
  contactHiddenChannels: [],
  contactColumns: 2,
  contactIconSizePx: 24,
  contactIcons: { whatsapp: "", email: "", instagram: "", tiktok: "" },
};

export const DEFAULT_INTRO_STORE: DesignerIntro = {
  enabled: false,
  title: "أهلًا بك في BEBO MASR",
  subtitle: "متجر الإكسسوارات ومركز متابعة الصيانة",
  ctaLabel: "دخول",
  mediaUrl: "",
  durationMs: 2500,
  showOncePerSession: true,
};

export const DEFAULT_INTRO_MAINTENANCE: DesignerIntro = {
  enabled: false,
  title: "مركز متابعة الصيانة",
  subtitle: "تابع حالة جهازك برقم الإيصال في أي وقت",
  ctaLabel: "متابعة",
  mediaUrl: "",
  durationMs: 2500,
  showOncePerSession: true,
};

export const DEFAULT_DESIGNER_CONFIG: DesignerConfig = {
  texts: DEFAULT_DESIGNER_TEXTS,
  theme: DEFAULT_DESIGNER_THEME,
  introStore: DEFAULT_INTRO_STORE,
  introMaintenance: DEFAULT_INTRO_MAINTENANCE,
};

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const SAFE_MEDIA_DATA_RE =
  /^data:(image|video)\/(png|jpe?g|webp|gif|svg\+xml|mp4|webm);base64,[a-zA-Z0-9+/=]+$/i;

const VALID_IMAGE_FITS: ReadonlySet<DesignerImageFit> = new Set([
  "cover",
  "contain",
  "fill",
]);
const VALID_CATEGORIES_POSITIONS: ReadonlySet<DesignerCategoriesPosition> = new Set([
  "top",
  "middle",
  "bottom",
]);
const VALID_TEXT_ALIGNS: ReadonlySet<DesignerTextAlign> = new Set([
  "right",
  "center",
  "left",
]);
const VALID_FONTS: ReadonlySet<DesignerFontKey> = new Set([
  "cairo",
  "tajawal",
  "almarai",
  "amiri",
  "changa",
  "poppins",
  "inter",
]);
const VALID_ICON_MODES: ReadonlySet<DesignerButtonIconMode> = new Set([
  "text",
  "icon",
  "both",
]);
const VALID_CATEGORIES_DISPLAY: ReadonlySet<DesignerCategoriesDisplay> = new Set([
  "bar",
  "sidebar",
]);
const VALID_CONTACT_COLUMNS: ReadonlySet<number> = new Set([1, 2, 4]);
const VALID_CONTACT_CHANNELS: ReadonlySet<DesignerContactChannel> = new Set([
  ...ALL_CONTACT_CHANNELS,
]);
const VALID_STORE_SECTIONS: ReadonlySet<DesignerStoreSectionId> = new Set([
  ...DEFAULT_STORE_SECTIONS,
]);
const VALID_MAINTENANCE_SECTIONS: ReadonlySet<DesignerMaintenanceSectionId> = new Set([
  ...DEFAULT_MAINTENANCE_SECTIONS,
]);

function canUseStorage(): boolean {
  return (
    typeof window !== "undefined" && typeof window.localStorage !== "undefined"
  );
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function expandHex(hex: string): string {
  if (hex.length === 4) {
    return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`.toLowerCase();
  }
  return hex.toLowerCase();
}

function sanitizeHexColor(
  value: unknown,
  fallback: string,
  allowEmpty = false
): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed) return allowEmpty ? "" : fallback;
  return HEX_COLOR_RE.test(trimmed) ? expandHex(trimmed) : fallback;
}

// أقصى طول لصورة base64 مخزنة في localStorage (بدون قصّ — القص يفسد الصورة).
const MAX_DATA_URL_CHARS = 1_000_000;

function sanitizeUrl(value: unknown, fallback = ""): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/")) return trimmed.slice(0, 500);
  if (SAFE_MEDIA_DATA_RE.test(trimmed)) {
    return trimmed.length <= MAX_DATA_URL_CHARS ? trimmed : fallback;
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

function sanitizeText(value: unknown, fallback: string, maxLen = 240): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value.replace(/[\r\n]+/g, " ").trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function sanitizePhone(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const digits = value.replace(/[^\d+]/g, "").slice(0, 20);
  return digits || fallback;
}

function sanitizeSectionOrder<T extends string>(
  value: unknown,
  valid: ReadonlySet<T>,
  fallback: T[]
): T[] {
  if (!Array.isArray(value)) return [...fallback];
  const out: T[] = [];
  for (const item of value) {
    if (typeof item === "string" && valid.has(item as T) && !out.includes(item as T)) {
      out.push(item as T);
    }
  }
  for (const id of fallback) if (!out.includes(id)) out.push(id);
  return out;
}

function sanitizeSectionHidden<T extends string>(
  value: unknown,
  valid: ReadonlySet<T>
): T[] {
  if (!Array.isArray(value)) return [];
  const out: T[] = [];
  for (const item of value) {
    if (typeof item === "string" && valid.has(item as T) && !out.includes(item as T)) {
      out.push(item as T);
    }
  }
  return out;
}

function legacyStoreOrder(raw: Partial<DesignerTheme>): DesignerStoreSectionId[] {
  if (raw.categoriesPosition === "bottom") {
    return ["hero", "filters", "products", "categories"];
  }
  if (raw.categoriesPosition === "middle") {
    return ["hero", "categories", "filters", "products"];
  }
  return [...DEFAULT_STORE_SECTIONS];
}

function sanitizeContactIcons(raw: unknown): Record<DesignerContactChannel, string> {
  const input =
    raw && typeof raw === "object" ? (raw as Partial<Record<string, unknown>>) : {};
  const out: Record<DesignerContactChannel, string> = {
    whatsapp: "",
    email: "",
    instagram: "",
    tiktok: "",
  };
  for (const ch of ALL_CONTACT_CHANNELS) out[ch] = sanitizeUrl(input[ch], "");
  return out;
}

function cloneDefaultConfig(): DesignerConfig {
  return {
    texts: { ...DEFAULT_DESIGNER_TEXTS },
    theme: { ...DEFAULT_DESIGNER_THEME },
    introStore: { ...DEFAULT_INTRO_STORE },
    introMaintenance: { ...DEFAULT_INTRO_MAINTENANCE },
  };
}

function mergeTexts(raw: Partial<DesignerTexts> | undefined): DesignerTexts {
  const input = raw && typeof raw === "object" ? raw : {};
  const merged = { ...DEFAULT_DESIGNER_TEXTS };
  (Object.keys(DEFAULT_DESIGNER_TEXTS) as (keyof DesignerTexts)[]).forEach(
    (key) => {
      merged[key] = sanitizeText(input[key], DEFAULT_DESIGNER_TEXTS[key], 200);
    }
  );
  return merged;
}

function mergeTheme(raw: Partial<DesignerTheme> | undefined): DesignerTheme {
  const input = raw && typeof raw === "object" ? raw : {};
  const merged: DesignerTheme = {
    ...DEFAULT_DESIGNER_THEME,
    logoUrl: sanitizeUrl(input.logoUrl, DEFAULT_DESIGNER_THEME.logoUrl),
    logoSizePx: clamp(
      Number(input.logoSizePx ?? DEFAULT_DESIGNER_THEME.logoSizePx),
      16,
      220
    ),
    useLogoInsteadOfName:
      typeof input.useLogoInsteadOfName === "boolean"
        ? input.useLogoInsteadOfName
        : DEFAULT_DESIGNER_THEME.useLogoInsteadOfName,
    siteNameColor: sanitizeHexColor(
      input.siteNameColor,
      DEFAULT_DESIGNER_THEME.siteNameColor
    ),
    siteNameSizePx: clamp(
      Number(input.siteNameSizePx ?? DEFAULT_DESIGNER_THEME.siteNameSizePx),
      12,
      72
    ),

    themePrimaryColor: sanitizeHexColor(
      input.themePrimaryColor,
      DEFAULT_DESIGNER_THEME.themePrimaryColor
    ),
    themeSurfaceColor: sanitizeHexColor(
      input.themeSurfaceColor,
      DEFAULT_DESIGNER_THEME.themeSurfaceColor
    ),
    headerStripColor: sanitizeHexColor(
      input.headerStripColor,
      DEFAULT_DESIGNER_THEME.headerStripColor
    ),
    announcementStripColor: sanitizeHexColor(
      input.announcementStripColor,
      DEFAULT_DESIGNER_THEME.announcementStripColor
    ),
    announcementTextColor: sanitizeHexColor(
      input.announcementTextColor,
      DEFAULT_DESIGNER_THEME.announcementTextColor
    ),
    iconAccentColor: sanitizeHexColor(
      input.iconAccentColor,
      DEFAULT_DESIGNER_THEME.iconAccentColor
    ),
    cartBgColor: sanitizeHexColor(
      input.cartBgColor,
      DEFAULT_DESIGNER_THEME.cartBgColor
    ),
    cartTextColor: sanitizeHexColor(
      input.cartTextColor,
      DEFAULT_DESIGNER_THEME.cartTextColor
    ),
    trackingAccentColor: sanitizeHexColor(
      input.trackingAccentColor,
      DEFAULT_DESIGNER_THEME.trackingAccentColor
    ),
    trackingBgColor: sanitizeHexColor(
      input.trackingBgColor,
      DEFAULT_DESIGNER_THEME.trackingBgColor
    ),
    textColor: sanitizeHexColor(input.textColor, DEFAULT_DESIGNER_THEME.textColor),
    mutedTextColor: sanitizeHexColor(
      input.mutedTextColor,
      DEFAULT_DESIGNER_THEME.mutedTextColor
    ),
    accentColor: sanitizeHexColor(input.accentColor, DEFAULT_DESIGNER_THEME.accentColor),
    buttonBgColor: sanitizeHexColor(
      input.buttonBgColor,
      DEFAULT_DESIGNER_THEME.buttonBgColor
    ),
    buttonTextColor: sanitizeHexColor(
      input.buttonTextColor,
      DEFAULT_DESIGNER_THEME.buttonTextColor
    ),
    cartIconMode: VALID_ICON_MODES.has(input.cartIconMode as DesignerButtonIconMode)
      ? (input.cartIconMode as DesignerButtonIconMode)
      : DEFAULT_DESIGNER_THEME.cartIconMode,
    cartIconUrl: sanitizeUrl(input.cartIconUrl, ""),
    cartIconSizePx: clamp(
      Number(input.cartIconSizePx ?? DEFAULT_DESIGNER_THEME.cartIconSizePx),
      16,
      64
    ),
    accountIconMode: VALID_ICON_MODES.has(input.accountIconMode as DesignerButtonIconMode)
      ? (input.accountIconMode as DesignerButtonIconMode)
      : DEFAULT_DESIGNER_THEME.accountIconMode,
    accountIconUrl: sanitizeUrl(input.accountIconUrl, ""),
    accountIconSizePx: clamp(
      Number(input.accountIconSizePx ?? DEFAULT_DESIGNER_THEME.accountIconSizePx),
      16,
      64
    ),

    bgImage: sanitizeUrl(input.bgImage, DEFAULT_DESIGNER_THEME.bgImage),
    bgContrast: clamp(
      Number(input.bgContrast ?? DEFAULT_DESIGNER_THEME.bgContrast),
      50,
      200
    ),
    bgDimness: clamp(
      Number(input.bgDimness ?? DEFAULT_DESIGNER_THEME.bgDimness),
      0,
      100
    ),
    bgBlurPx: clamp(
      Number(input.bgBlurPx ?? DEFAULT_DESIGNER_THEME.bgBlurPx),
      0,
      40
    ),
    bgOpacity: clamp(
      Number(input.bgOpacity ?? DEFAULT_DESIGNER_THEME.bgOpacity),
      0.1,
      1
    ),

    categoriesPosition:
      typeof input.categoriesPosition === "string" &&
      VALID_CATEGORIES_POSITIONS.has(
        input.categoriesPosition as DesignerCategoriesPosition
      )
        ? (input.categoriesPosition as DesignerCategoriesPosition)
        : DEFAULT_DESIGNER_THEME.categoriesPosition,
    categoriesDisplay: VALID_CATEGORIES_DISPLAY.has(
      input.categoriesDisplay as DesignerCategoriesDisplay
    )
      ? (input.categoriesDisplay as DesignerCategoriesDisplay)
      : input.categoriesPosition === "middle" || input.categoriesPosition === "bottom"
        ? "bar"
        : DEFAULT_DESIGNER_THEME.categoriesDisplay,
    storeSectionOrder: sanitizeSectionOrder(
      input.storeSectionOrder,
      VALID_STORE_SECTIONS,
      legacyStoreOrder(input)
    ),
    hiddenStoreSections: sanitizeSectionHidden(
      input.hiddenStoreSections,
      VALID_STORE_SECTIONS
    ),
    maintenanceSectionOrder: sanitizeSectionOrder(
      input.maintenanceSectionOrder,
      VALID_MAINTENANCE_SECTIONS,
      DEFAULT_MAINTENANCE_SECTIONS
    ),
    hiddenMaintenanceSections: sanitizeSectionHidden(
      input.hiddenMaintenanceSections,
      VALID_MAINTENANCE_SECTIONS
    ),
    cardRadiusPx: clamp(
      Number(input.cardRadiusPx ?? DEFAULT_DESIGNER_THEME.cardRadiusPx),
      0,
      48
    ),
    productImageHeightPx: clamp(
      Number(
        input.productImageHeightPx ?? DEFAULT_DESIGNER_THEME.productImageHeightPx
      ),
      100,
      520
    ),
    imageFit:
      typeof input.imageFit === "string" &&
      VALID_IMAGE_FITS.has(input.imageFit as DesignerImageFit)
        ? (input.imageFit as DesignerImageFit)
        : DEFAULT_DESIGNER_THEME.imageFit,
    headingAlign:
      typeof input.headingAlign === "string" &&
      VALID_TEXT_ALIGNS.has(input.headingAlign as DesignerTextAlign)
        ? (input.headingAlign as DesignerTextAlign)
        : DEFAULT_DESIGNER_THEME.headingAlign,
    fontFamily:
      typeof input.fontFamily === "string" &&
      VALID_FONTS.has(input.fontFamily as DesignerFontKey)
        ? (input.fontFamily as DesignerFontKey)
        : DEFAULT_DESIGNER_THEME.fontFamily,

    ticketsBgImage: sanitizeUrl(input.ticketsBgImage, ""),
    ticketsSurfaceColor: sanitizeHexColor(
      input.ticketsSurfaceColor,
      "",
      true
    ),
    ticketsAccentColor: sanitizeHexColor(input.ticketsAccentColor, "", true),
    ticketsLogoUrl: sanitizeUrl(input.ticketsLogoUrl, ""),

    whatsappNumber: sanitizePhone(
      input.whatsappNumber,
      DEFAULT_DESIGNER_THEME.whatsappNumber
    ),
    contactEmail: sanitizeText(
      input.contactEmail,
      DEFAULT_DESIGNER_THEME.contactEmail,
      120
    ),
    instagramUrl: sanitizeUrl(
      input.instagramUrl,
      DEFAULT_DESIGNER_THEME.instagramUrl
    ),
    tiktokUrl: sanitizeUrl(input.tiktokUrl, DEFAULT_DESIGNER_THEME.tiktokUrl),

    contactChannels: sanitizeSectionOrder(
      input.contactChannels,
      VALID_CONTACT_CHANNELS,
      ALL_CONTACT_CHANNELS
    ),
    contactHiddenChannels: sanitizeSectionHidden(
      input.contactHiddenChannels,
      VALID_CONTACT_CHANNELS
    ),
    contactColumns: VALID_CONTACT_COLUMNS.has(Number(input.contactColumns))
      ? (Number(input.contactColumns) as DesignerContactColumns)
      : DEFAULT_DESIGNER_THEME.contactColumns,
    contactIconSizePx: clamp(
      Number(input.contactIconSizePx ?? DEFAULT_DESIGNER_THEME.contactIconSizePx),
      16,
      40
    ),
    contactIcons: sanitizeContactIcons(input.contactIcons),
  };

  return merged;
}

function mergeIntro(
  raw: Partial<DesignerIntro> | undefined,
  fallback: DesignerIntro
): DesignerIntro {
  const input = raw && typeof raw === "object" ? raw : {};
  return {
    enabled:
      typeof input.enabled === "boolean" ? input.enabled : fallback.enabled,
    title: sanitizeText(input.title, fallback.title, 120),
    subtitle: sanitizeText(input.subtitle, fallback.subtitle, 220),
    ctaLabel: sanitizeText(input.ctaLabel, fallback.ctaLabel, 60),
    mediaUrl: sanitizeUrl(input.mediaUrl, fallback.mediaUrl),
    durationMs: clamp(
      Number(input.durationMs ?? fallback.durationMs),
      800,
      15000
    ),
    showOncePerSession:
      typeof input.showOncePerSession === "boolean"
        ? input.showOncePerSession
        : fallback.showOncePerSession,
  };
}

export function getDesignerConfig(): DesignerConfig {
  if (!canUseStorage()) return cloneDefaultConfig();
  try {
    const raw = window.localStorage.getItem(DESIGNER_CONFIG_KEY);
    if (!raw) return cloneDefaultConfig();
    const parsed = JSON.parse(raw) as Partial<DesignerConfig> | null;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return cloneDefaultConfig();
    }
    return {
      texts: mergeTexts(parsed.texts),
      theme: mergeTheme(parsed.theme),
      introStore: mergeIntro(parsed.introStore, DEFAULT_INTRO_STORE),
      introMaintenance: mergeIntro(
        parsed.introMaintenance,
        DEFAULT_INTRO_MAINTENANCE
      ),
      updatedAt:
        typeof parsed.updatedAt === "string" ? parsed.updatedAt : undefined,
    };
  } catch {
    return cloneDefaultConfig();
  }
}

export function saveDesignerConfig(
  patch: Partial<DesignerConfig>
): DesignerConfig {
  const current = getDesignerConfig();
  const next: DesignerConfig = {
    texts: mergeTexts({ ...current.texts, ...(patch.texts || {}) }),
    theme: mergeTheme({ ...current.theme, ...(patch.theme || {}) }),
    introStore: mergeIntro(
      { ...current.introStore, ...(patch.introStore || {}) },
      DEFAULT_INTRO_STORE
    ),
    introMaintenance: mergeIntro(
      { ...current.introMaintenance, ...(patch.introMaintenance || {}) },
      DEFAULT_INTRO_MAINTENANCE
    ),
    updatedAt: new Date().toISOString(),
  };

  if (canUseStorage()) {
    try {
      window.localStorage.setItem(DESIGNER_CONFIG_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(DESIGNER_CONFIG_EVENT));
    } catch {
      // تجاهل امتلاء التخزين
    }
  }
  return next;
}

export function resetDesignerConfig(): DesignerConfig {
  const fresh = cloneDefaultConfig();
  if (canUseStorage()) {
    try {
      window.localStorage.removeItem(DESIGNER_CONFIG_KEY);
      window.dispatchEvent(new Event(DESIGNER_CONFIG_EVENT));
    } catch {
      // تجاهل أخطاء التخزين
    }
  }
  return fresh;
}

// تحويل نسبة التعتيق (0-100) إلى شفافية (0-1) لاستخدامها في الـ CSS
export function dimnessToAlpha(dimness: number): number {
  const value = Number(dimness);
  if (!Number.isFinite(value)) return 0.65;
  const normalized = value > 1 ? value / 100 : value;
  return clamp(normalized, 0.05, 0.95);
}
