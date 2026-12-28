// إعدادات المصمم: المصدر الوحيد لكل ما يراه العميل في المتجر وصفحة تذاكر الصيانة.
// هذا الملف منفصل تمامًا عن لوحة الإدارة (app/admin) وعن صلاحيات الموظفين.
// كل ما يعدّله المصمم من لوحة /designer يُحفظ هنا ويقرأه app/page.tsx مباشرة.

export type DesignerImageFit = "cover" | "contain" | "fill";
export type DesignerCategoriesPosition = "top" | "middle" | "bottom";
export type DesignerTextAlign = "right" | "center" | "left";
export type DesignerFontKey = "cairo" | "tajawal" | "almarai" | "amiri" | "changa" | "poppins" | "inter";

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
  accountRegisterTitle: string;
  accountNameLabel: string;
  accountPhoneLabel: string;
  accountEmailLabel: string;
  accountPasswordLabel: string;
  accountLoginButton: string;
  accountRegisterButton: string;
  accountLogoutButton: string;
  accountForgotLabel: string;
  accountResetTitle: string;
  accountResetButton: string;
  accountResetDoneText: string;
  accountWelcomePrefix: string;
}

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

  // الخلفية
  bgImage: string;
  bgContrast: number;
  bgDimness: number;
  bgBlurPx: number;
  bgOpacity: number;

  // التخطيط
  categoriesPosition: DesignerCategoriesPosition;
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
  accountRegisterTitle: "إنشاء حساب جديد",
  accountNameLabel: "الاسم",
  accountPhoneLabel: "رقم الهاتف",
  accountEmailLabel: "البريد الإلكتروني",
  accountPasswordLabel: "كلمة السر",
  accountLoginButton: "دخول",
  accountRegisterButton: "تسجيل",
  accountLogoutButton: "خروج",
  accountForgotLabel: "نسيت كلمة السر؟",
  accountResetTitle: "طلب استعادة كلمة السر",
  accountResetButton: "إرسال الطلب",
  accountResetDoneText: "تم إرسال طلب الاستعادة، سيتم التواصل معك.",
  accountWelcomePrefix: "أهلًا",
};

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

  bgImage: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1600&q=80",
  bgContrast: 100,
  bgDimness: 75,
  bgBlurPx: 0,
  bgOpacity: 1,

  categoriesPosition: "top",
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

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function mergeTexts(raw: Partial<DesignerTexts> | undefined): DesignerTexts {
  return { ...DEFAULT_DESIGNER_TEXTS, ...(raw || {}) };
}

function mergeTheme(raw: Partial<DesignerTheme> | undefined): DesignerTheme {
  const merged = { ...DEFAULT_DESIGNER_THEME, ...(raw || {}) };
  merged.bgDimness = clamp(Number(merged.bgDimness) || 0, 0, 100);
  merged.bgContrast = clamp(Number(merged.bgContrast) || 100, 50, 200);
  merged.bgBlurPx = clamp(Number(merged.bgBlurPx) || 0, 0, 40);
  merged.bgOpacity = clamp(Number(merged.bgOpacity) || 1, 0.1, 1);
  merged.logoSizePx = clamp(Number(merged.logoSizePx) || 36, 16, 220);
  merged.siteNameSizePx = clamp(Number(merged.siteNameSizePx) || 22, 12, 72);
  merged.cardRadiusPx = clamp(Number(merged.cardRadiusPx) || 16, 0, 48);
  merged.productImageHeightPx = clamp(Number(merged.productImageHeightPx) || 208, 100, 520);
  return merged;
}

function mergeIntro(raw: Partial<DesignerIntro> | undefined, fallback: DesignerIntro): DesignerIntro {
  const merged = { ...fallback, ...(raw || {}) };
  merged.durationMs = clamp(Number(merged.durationMs) || 2500, 800, 15000);
  return merged;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function getDesignerConfig(): DesignerConfig {
  if (!canUseStorage()) return DEFAULT_DESIGNER_CONFIG;
  try {
    const raw = window.localStorage.getItem(DESIGNER_CONFIG_KEY);
    if (!raw) return DEFAULT_DESIGNER_CONFIG;
    const parsed = JSON.parse(raw) as Partial<DesignerConfig>;
    return {
      texts: mergeTexts(parsed.texts),
      theme: mergeTheme(parsed.theme),
      introStore: mergeIntro(parsed.introStore, DEFAULT_INTRO_STORE),
      introMaintenance: mergeIntro(parsed.introMaintenance, DEFAULT_INTRO_MAINTENANCE),
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return DEFAULT_DESIGNER_CONFIG;
  }
}

export function saveDesignerConfig(patch: Partial<DesignerConfig>): DesignerConfig {
  const current = getDesignerConfig();
  const next: DesignerConfig = {
    texts: { ...current.texts, ...(patch.texts || {}) },
    theme: { ...current.theme, ...(patch.theme || {}) },
    introStore: { ...current.introStore, ...(patch.introStore || {}) },
    introMaintenance: { ...current.introMaintenance, ...(patch.introMaintenance || {}) },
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
  if (canUseStorage()) {
    window.localStorage.removeItem(DESIGNER_CONFIG_KEY);
    window.dispatchEvent(new Event(DESIGNER_CONFIG_EVENT));
  }
  return DEFAULT_DESIGNER_CONFIG;
}

// تحويل نسبة التعتيق (0-100) إلى شفافية (0-1) لاستخدامها في الـ CSS
export function dimnessToAlpha(dimness: number): number {
  const value = Number(dimness);
  if (!Number.isFinite(value)) return 0.65;
  const normalized = value > 1 ? value / 100 : value;
  return clamp(normalized, 0.05, 0.95);
}
