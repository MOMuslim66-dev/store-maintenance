// أدوات ألوان مشتركة لكل المشروع (بدل تكرارها في أكثر من ملف).

export const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/** يوسّع #abc إلى #aabbcc ويحوّل الأحرف لصغيرة. */
export function expandHex(hex: string): string {
  if (hex.length === 4) {
    return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`.toLowerCase();
  }
  return hex.toLowerCase();
}

/** يقبل hex فقط (3 أو 6 خانات) وإلا يرجع القيمة الاحتياطية. */
export function sanitizeHexColor(
  value: unknown,
  fallback: string,
  allowEmpty = false,
): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed) return allowEmpty ? "" : fallback;
  return HEX_COLOR_RE.test(trimmed) ? expandHex(trimmed) : fallback;
}

/** يفك hex (#rgb / #rrggbb) إلى مكوّنات RGB. يرجع null لو القيمة غير صالحة. */
export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  if (typeof hex !== "string") return null;
  const trimmed = hex.trim();
  let value = "";
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    value = expandHex(trimmed).slice(1);
  } else if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    value = trimmed.slice(1);
  } else {
    return null;
  }
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  };
}

/** يحوّل hex إلى rgba مع قصّ الشفافية بين 0 و1. */
export function hexToRgba(hex: string, alpha: number, fallback = "#12141a"): string {
  const rgb = hexToRgb(hex) ?? hexToRgb(fallback) ?? { r: 18, g: 20, b: 26 };
  const a = Math.min(1, Math.max(0, Number.isFinite(alpha) ? alpha : 1));
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${Number(a.toFixed(3))})`;
}

/** "r, g, b" لتسهيل بناء rgba داخل CSS variables. */
export function rgbTriplet(hex: string, fallback = "#12141a"): string {
  const rgb = hexToRgb(hex) ?? hexToRgb(fallback) ?? { r: 18, g: 20, b: 26 };
  return `${rgb.r}, ${rgb.g}, ${rgb.b}`;
}

/** يختار لون نص مقروء فوق لون خلفية معيّن (أسود أو أبيض). */
export function readableTextColor(backgroundHex: string): "#09090b" | "#ffffff" {
  const rgb = hexToRgb(backgroundHex);
  if (!rgb) return "#09090b";
  // صيغة الإضاءة النسبية التقريبية (sRGB)
  const channel = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const luminance = 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
  return luminance > 0.5 ? "#09090b" : "#ffffff";
}
