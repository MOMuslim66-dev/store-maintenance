
export type OwnerBarPosition = "top" | "bottom";
export type OwnerBarAlign = "left" | "center" | "right";
export type OwnerBarAnimation = "static" | "marquee" | "fade";
export type OwnerBarFont = "cairo" | "tajawal" | "almarai" | "ibm" | "geist";

export interface OwnerBarSettings {
  enabled: boolean;
  text: string;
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

export const DEFAULT_OWNER_BAR: OwnerBarSettings = {
  enabled: true,
  text: "جميع الحقوق محفوظة لصاحب المشروع",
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

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function getOwnerBarSettings(): OwnerBarSettings {
  if (!canUseStorage()) return DEFAULT_OWNER_BAR;
  try {
    const raw = window.localStorage.getItem(OWNER_BAR_KEY);
    if (!raw) return DEFAULT_OWNER_BAR;
    return { ...DEFAULT_OWNER_BAR, ...(JSON.parse(raw) as Partial<OwnerBarSettings>) };
  } catch {
    return DEFAULT_OWNER_BAR;
  }
}

export function saveOwnerBarSettings(next: OwnerBarSettings): void {
  if (!canUseStorage()) return;
  window.localStorage.setItem(OWNER_BAR_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event("owner-bar-updated"));
}