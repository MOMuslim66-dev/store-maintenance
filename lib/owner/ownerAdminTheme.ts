// شكل لوحة الإدارة الخاص بصاحب المشروع — مفتاح تخزين مستقل تمامًا عن
// المتجر والصيانة، فأي تعديل هنا بيأثر على /admin فقط ولا يوصل أبدًا
// لصفحة المتجر اللي بيشوفها العميل، ومدير الموقع مش بيكتب في المفتاح ده.

export type OwnerAdminFont = "cairo" | "tajawal" | "poppins" | "inter";

export const OWNER_ADMIN_FONT_OPTIONS: { key: OwnerAdminFont; label: string }[] = [
  { key: "cairo", label: "Cairo (عربي)" },
  { key: "tajawal", label: "Tajawal (عربي)" },
  { key: "poppins", label: "Poppins (لاتيني)" },
  { key: "inter", label: "Inter (لاتيني)" },
];

export const OWNER_ADMIN_FONT_MAP: Record<OwnerAdminFont, string> = {
  cairo: "var(--font-cairo), 'Cairo', sans-serif",
  tajawal: "var(--font-tajawal), 'Tajawal', sans-serif",
  poppins: "var(--font-poppins), 'Poppins', sans-serif",
  inter: "var(--font-inter), 'Inter', sans-serif",
};

const VALID_ADMIN_FONTS: ReadonlySet<OwnerAdminFont> = new Set([
  "cairo",
  "tajawal",
  "poppins",
  "inter",
]);

export interface OwnerAdminTheme {
  enabled: boolean;
  bgColor: string;
  bgImage: string;
  surfaceColor: string;
  accentColor: string;
  headerBgColor: string;
  fontFamily: OwnerAdminFont;
  /** نسبة تعتيم صورة الخلفية (0 - 90) لتحسين وضوح المحتوى. */
  bgDimPercent: number;
}

export const OWNER_ADMIN_THEME_KEY = "bebo_owner_admin_theme_v1";
export const OWNER_ADMIN_THEME_EVENT = "owner-admin-theme-updated";

export const DEFAULT_OWNER_ADMIN_THEME: OwnerAdminTheme = {
  enabled: false,
  bgColor: "#0b0c10",
  bgImage: "",
  surfaceColor: "#12141a",
  accentColor: "#34d399",
  headerBgColor: "#0b0c10",
  fontFamily: "cairo",
  bgDimPercent: 35,
};

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function expandHex(hex: string): string {
  if (hex.length === 4) {
    return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`.toLowerCase();
  }
  return hex.toLowerCase();
}

function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? expandHex(trimmed) : fallback;
}

const SAFE_IMAGE_DATA_RE =
  /^data:image\/(png|jpe?g|webp|gif);base64,[a-zA-Z0-9+/=]+$/i;

function sanitizeBgImage(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  // صورة مرفوعة محليًا (base64) بعد ضغطها من readImageFile — بحد أقصى آمن للتخزين المحلي.
  if (trimmed.length <= 1_000_000 && SAFE_IMAGE_DATA_RE.test(trimmed)) return trimmed;
  if (trimmed.length > 500) return "";
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return "";
  }
  return "";
}

export function normalizeOwnerAdminTheme(raw: unknown): OwnerAdminTheme {
  const input =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Partial<OwnerAdminTheme>)
      : {};
  return {
    enabled: typeof input.enabled === "boolean" ? input.enabled : DEFAULT_OWNER_ADMIN_THEME.enabled,
    bgColor: sanitizeHexColor(input.bgColor, DEFAULT_OWNER_ADMIN_THEME.bgColor),
    bgImage: sanitizeBgImage(input.bgImage),
    surfaceColor: sanitizeHexColor(input.surfaceColor, DEFAULT_OWNER_ADMIN_THEME.surfaceColor),
    accentColor: sanitizeHexColor(input.accentColor, DEFAULT_OWNER_ADMIN_THEME.accentColor),
    headerBgColor: sanitizeHexColor(input.headerBgColor, DEFAULT_OWNER_ADMIN_THEME.headerBgColor),
    fontFamily:
      typeof input.fontFamily === "string" &&
      VALID_ADMIN_FONTS.has(input.fontFamily as OwnerAdminFont)
        ? (input.fontFamily as OwnerAdminFont)
        : DEFAULT_OWNER_ADMIN_THEME.fontFamily,
    bgDimPercent: Math.round(
      Math.min(
        90,
        Math.max(0, Number(input.bgDimPercent ?? DEFAULT_OWNER_ADMIN_THEME.bgDimPercent) || 0)
      )
    ),
  };
}

export function getOwnerAdminTheme(): OwnerAdminTheme {
  if (!canUseStorage()) return { ...DEFAULT_OWNER_ADMIN_THEME };
  try {
    const raw = window.localStorage.getItem(OWNER_ADMIN_THEME_KEY);
    if (!raw) return { ...DEFAULT_OWNER_ADMIN_THEME };
    return normalizeOwnerAdminTheme(JSON.parse(raw) as unknown);
  } catch {
    return { ...DEFAULT_OWNER_ADMIN_THEME };
  }
}

export function saveOwnerAdminTheme(patch: Partial<OwnerAdminTheme>): OwnerAdminTheme {
  if (!canUseStorage()) return { ...DEFAULT_OWNER_ADMIN_THEME };
  const next = normalizeOwnerAdminTheme({ ...getOwnerAdminTheme(), ...patch });
  window.localStorage.setItem(OWNER_ADMIN_THEME_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(OWNER_ADMIN_THEME_EVENT));
  return next;
}

// تحويل الإعدادات لستايل CSS جاهز يتحط على الـ div الرئيسي في app/admin/page.tsx فقط.
// المتغيرات تتحكم في الخلفية والكروت والأزرار وشريط العنوان بدون لمس المتجر.
export function ownerAdminThemeToStyle(theme: OwnerAdminTheme): Record<string, string> {
  if (!theme.enabled) return {};
  const style: Record<string, string> = {
    "--owner-surface": theme.surfaceColor,
    "--owner-accent": theme.accentColor,
    "--owner-accent-hover-solid": `color-mix(in srgb, ${theme.accentColor} 70%, white)`,
    "--owner-accent-soft": `color-mix(in srgb, ${theme.accentColor} 15%, transparent)`,
    "--owner-accent-softer": `color-mix(in srgb, ${theme.accentColor} 10%, transparent)`,
    "--owner-accent-hover": `color-mix(in srgb, ${theme.accentColor} 20%, transparent)`,
    "--owner-accent-border": `color-mix(in srgb, ${theme.accentColor} 40%, transparent)`,
    "--owner-header-bg": `color-mix(in srgb, ${theme.headerBgColor} 95%, transparent)`,
    backgroundColor: theme.bgColor,
    backgroundSize: "cover",
    backgroundPosition: "center",
    backgroundAttachment: "fixed",
    fontFamily: OWNER_ADMIN_FONT_MAP[theme.fontFamily],
  };
  if (theme.bgImage) {
    const dim = Math.min(0.9, Math.max(0, theme.bgDimPercent / 100));
    style.backgroundImage = `linear-gradient(rgba(0,0,0,${dim}), rgba(0,0,0,${dim})), url("${theme.bgImage.replace(/"/g, "")}")`;
  }
  return style;
}
