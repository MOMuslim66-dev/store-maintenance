
export interface OwnerDesignSettings {
  logoUrl: string;
  useLogoInsteadOfName: boolean;
  siteNameColor: string;
  siteNameSizePx: number;
  themePrimaryColor: string;
  themeSurfaceColor: string;
  headerStripColor: string;
  announcementStripColor: string;
  announcementText: string;
  bgContrast: number;
  bgDimness: number;
  bgBlurPx: number;
}

const DESIGN_EXT_STORAGE_KEY = "bebo_masr_design_studio_v1";

const DEFAULTS: OwnerDesignSettings = {
  logoUrl: "",
  useLogoInsteadOfName: false,
  siteNameColor: "#ffffff",
  siteNameSizePx: 22,
  themePrimaryColor: "#ffffff",
  themeSurfaceColor: "#12141a",
  headerStripColor: "#0b0c10",
  announcementStripColor: "#181b24",
  announcementText: "شحن سريع + متابعة صيانة لحظية برقم التذكرة",
  bgContrast: 100,
  bgDimness: 75,
  bgBlurPx: 0,
};

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function getOwnerDesignSettings(): OwnerDesignSettings {
  if (!canUseStorage()) return DEFAULTS;
  try {
    const raw = window.localStorage.getItem(DESIGN_EXT_STORAGE_KEY);
    if (!raw) return DEFAULTS;
    return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<OwnerDesignSettings>) };
  } catch {
    return DEFAULTS;
  }
}

export function saveOwnerDesignSettings(patch: Partial<OwnerDesignSettings>): void {
  if (!canUseStorage()) return;
  let existing: Record<string, unknown> = {};
  try {
    const raw = window.localStorage.getItem(DESIGN_EXT_STORAGE_KEY);
    if (raw) existing = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    existing = {};
  }
  const next = { ...DEFAULTS, ...existing, ...patch };
  window.localStorage.setItem(DESIGN_EXT_STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event("design-ext-updated"));
}