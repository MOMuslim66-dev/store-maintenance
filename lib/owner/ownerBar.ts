// إعدادات شريط صاحب المشروع (الحقوق / رقم التواصل / التنبيه).
// مفتاح مستقل تمامًا عن مفاتيح المتجر والصيانة، فمدير الموقع لا يكتب فيه أبدًا.

export type OwnerBarPosition = "top" | "bottom";
export type OwnerBarAlign = "left" | "center" | "right";
export type OwnerBarAnimation = "static" | "marquee" | "fade";
export type OwnerBarFont = "cairo" | "tajawal" | "almarai" | "ibm" | "geist";

export interface OwnerBarSettings {
  enabled: boolean;
  text: string;
  linkUrl: string; // اختياري: رابط واتساب / tel: / رابط الحقوق
  position: OwnerBarPosition;
  align: OwnerBarAlign;
  animation: OwnerBarAnimation;
  speedSec: number;
  fontFamily: OwnerBarFont;
  fontSizePx: number;
  textColor: string;
  bgColor: string;
}

export const OWNER_BAR_KEY = "bebo_owner_bar_v1";
export const OWNER_BAR_UPDATED_EVENT = "owner-bar-updated";

export const DEFAULT_OWNER_BAR: OwnerBarSettings = {
  enabled: true,
  text: "جميع الحقوق محفوظة لصاحب المشروع",
  linkUrl: "",
  position: "bottom",
  align: "center",
  animation: "static",
  speedSec: 14,
  fontFamily: "cairo",
  fontSizePx: 13,
  textColor: "#ffffff",
  bgColor: "#0b0c10",
};

export const FONT_VAR_MAP: Record<OwnerBarFont, string> = {
  cairo: "var(--font-cairo)",
  tajawal: "var(--font-tajawal)",
  almarai: "var(--font-almarai)",
  ibm: "var(--font-ibm)",
  geist: "var(--font-geist-sans)",
};

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const VALID_POSITIONS: ReadonlySet<OwnerBarPosition> = new Set(["top", "bottom"]);
const VALID_ALIGNS: ReadonlySet<OwnerBarAlign> = new Set(["left", "center", "right"]);
const VALID_ANIMATIONS: ReadonlySet<OwnerBarAnimation> = new Set([
  "static",
  "marquee",
  "fade",
]);
const VALID_FONTS: ReadonlySet<OwnerBarFont> = new Set([
  "cairo",
  "tajawal",
  "almarai",
  "ibm",
  "geist",
]);

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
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

function sanitizeText(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value.replace(/[\r\n]+/g, " ").trim().slice(0, 200);
  return cleaned || fallback;
}

function sanitizeLinkUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim().slice(0, 300);
  if (!trimmed) return "";
  if (/^(tel:|mailto:|https:\/\/|http:\/\/)/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.startsWith("/\\")) {
    return trimmed;
  }
  return "";
}

export function normalizeOwnerBar(
  raw: unknown,
  base: OwnerBarSettings = DEFAULT_OWNER_BAR
): OwnerBarSettings {
  const input =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Partial<OwnerBarSettings>)
      : {};

  const position =
    typeof input.position === "string" && VALID_POSITIONS.has(input.position as OwnerBarPosition)
      ? (input.position as OwnerBarPosition)
      : base.position;

  const align =
    typeof input.align === "string" && VALID_ALIGNS.has(input.align as OwnerBarAlign)
      ? (input.align as OwnerBarAlign)
      : base.align;

  const animation =
    typeof input.animation === "string" &&
    VALID_ANIMATIONS.has(input.animation as OwnerBarAnimation)
      ? (input.animation as OwnerBarAnimation)
      : base.animation;

  const fontFamily =
    typeof input.fontFamily === "string" && VALID_FONTS.has(input.fontFamily as OwnerBarFont)
      ? (input.fontFamily as OwnerBarFont)
      : base.fontFamily;

  return {
    enabled: typeof input.enabled === "boolean" ? input.enabled : base.enabled,
    text: sanitizeText(input.text, base.text),
    linkUrl: sanitizeLinkUrl(input.linkUrl ?? base.linkUrl ?? ""),
    position,
    align,
    animation,
    speedSec: clampNumber(input.speedSec, 3, 60, base.speedSec),
    fontFamily,
    fontSizePx: Math.round(clampNumber(input.fontSizePx, 10, 32, base.fontSizePx)),
    textColor: sanitizeHexColor(input.textColor, base.textColor),
    bgColor: sanitizeHexColor(input.bgColor, base.bgColor),
  };
}

/** قراءة آمنة من نص JSON خام (يستخدمه الشريط مع useSyncExternalStore). */
export function parseOwnerBarSettings(raw: string | null): OwnerBarSettings {
  if (!raw) return { ...DEFAULT_OWNER_BAR };
  try {
    return normalizeOwnerBar(JSON.parse(raw) as unknown, DEFAULT_OWNER_BAR);
  } catch {
    return { ...DEFAULT_OWNER_BAR };
  }
}

export function getOwnerBarSettings(): OwnerBarSettings {
  if (!canUseStorage()) return { ...DEFAULT_OWNER_BAR };
  try {
    return parseOwnerBarSettings(window.localStorage.getItem(OWNER_BAR_KEY));
  } catch {
    return { ...DEFAULT_OWNER_BAR };
  }
}

export function saveOwnerBarSettings(next: OwnerBarSettings | Partial<OwnerBarSettings>): void {
  if (!canUseStorage()) return;
  try {
    const current = getOwnerBarSettings();
    const normalized = normalizeOwnerBar({ ...current, ...next }, current);
    window.localStorage.setItem(OWNER_BAR_KEY, JSON.stringify(normalized));
    window.dispatchEvent(new Event(OWNER_BAR_UPDATED_EVENT));
  } catch {
    // تجاهل أخطاء امتلاء التخزين أو القيود المحلية
  }
}
