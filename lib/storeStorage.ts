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

export interface AnnouncementConfig {
  enabled: boolean;
  text: string;
  speedSeconds: number;
  bgColor: string;
  textColor: string;
  blinkColors: boolean;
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
  image: string;
  branchId?: string;
}

export const DEFAULT_BG_IMAGE =
  "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1600&q=80";

export const DEFAULT_CATEGORIES = ["إكسسوارات", "شواحن", "سماعات", "قطع غيار"];

export const DEFAULT_PRODUCTS: Product[] = [
  {
    id: 1,
    name: "شاحن سريع 65W GaN",
    price: 950,
    wholesalePrice: 780,
    quantity: 12,
    minStock: 3,
    category: "شواحن",
    image:
      "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=900&q=80",
    branchId: "ALL",
  },
  {
    id: 2,
    name: "سماعة لاسلكية ANC",
    price: 1650,
    wholesalePrice: 1350,
    quantity: 8,
    minStock: 3,
    category: "سماعات",
    image:
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80",
    branchId: "ALL",
  },
  {
    id: 3,
    name: "كابل Type-C مضفر 2 متر",
    price: 320,
    wholesalePrice: 220,
    quantity: 20,
    minStock: 5,
    category: "إكسسوارات",
    image:
      "https://images.unsplash.com/photo-1589492477829-5e65395b66cc?auto=format&fit=crop&w=900&q=80",
    branchId: "ALL",
  },
];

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
const INTRO_KEY = "bebo_masr_intro_config_v1";
const ANNOUNCEMENT_KEY = "bebo_masr_announcement_config_v1";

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
  blinkColors: true,
};

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function getEffectiveProductPrice(product: Product): number {
  if (
    typeof product.discountPrice === "number" &&
    product.discountPrice > 0 &&
    product.discountPrice < product.price
  ) {
    return product.discountPrice;
  }
  if (
    typeof product.discountPercent === "number" &&
    product.discountPercent > 0 &&
    product.discountPercent < 100
  ) {
    return Math.round(product.price * (1 - product.discountPercent / 100));
  }
  return product.price;
}

export function getSiteSettings(): SiteSettings {
  if (!canUseStorage()) return DEFAULT_SITE_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SITE_SETTINGS;
    return { ...DEFAULT_SITE_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

export function saveSiteSettings(next: SiteSettings): void {
  if (!canUseStorage()) return;
  window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event("store-updated"));
}

export function getIntroConfig(): IntroConfig {
  if (!canUseStorage()) return DEFAULT_INTRO_CONFIG;
  try {
    const raw = window.localStorage.getItem(INTRO_KEY);
    if (!raw) return DEFAULT_INTRO_CONFIG;
    return { ...DEFAULT_INTRO_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_INTRO_CONFIG;
  }
}

export function saveIntroConfig(next: IntroConfig): void {
  if (!canUseStorage()) return;
  window.localStorage.setItem(INTRO_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event("store-updated"));
}

export function getAnnouncementConfig(): AnnouncementConfig {
  if (!canUseStorage()) return DEFAULT_ANNOUNCEMENT_CONFIG;
  try {
    const raw = window.localStorage.getItem(ANNOUNCEMENT_KEY);
    if (!raw) return DEFAULT_ANNOUNCEMENT_CONFIG;
    return { ...DEFAULT_ANNOUNCEMENT_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_ANNOUNCEMENT_CONFIG;
  }
}

export function saveAnnouncementConfig(next: AnnouncementConfig): void {
  if (!canUseStorage()) return;
  window.localStorage.setItem(ANNOUNCEMENT_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event("store-updated"));
}

export function getCategories(): string[] {
  if (!canUseStorage()) return DEFAULT_CATEGORIES;
  try {
    const raw = window.localStorage.getItem(CATEGORIES_KEY);
    if (!raw) {
      window.localStorage.setItem(CATEGORIES_KEY, JSON.stringify(DEFAULT_CATEGORIES));
      return DEFAULT_CATEGORIES;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_CATEGORIES;
  } catch {
    return DEFAULT_CATEGORIES;
  }
}

export function saveCategories(categories: string[]): void {
  if (!canUseStorage()) return;
  const clean = Array.from(new Set(categories.map((c) => c.trim()).filter(Boolean)));
  const finalCats = clean.length > 0 ? clean : DEFAULT_CATEGORIES;
  window.localStorage.setItem(CATEGORIES_KEY, JSON.stringify(finalCats));
  window.dispatchEvent(new Event("store-updated"));
}

export function renameCategory(oldName: string, newName: string): void {
  const cleanNew = newName.trim();
  if (!cleanNew || oldName === cleanNew) return;
  const cats = getCategories().map((c) => (c === oldName ? cleanNew : c));
  saveCategories(cats);
  const prods = getProducts().map((p) =>
    p.category === oldName ? { ...p, category: cleanNew } : p
  );
  saveProducts(prods);
}

export function deleteCategory(categoryName: string): void {
  const remaining = getCategories().filter((c) => c !== categoryName);
  const fallback = remaining[0] || "إكسسوارات";
  saveCategories(remaining.length > 0 ? remaining : [fallback]);
  const prods = getProducts().map((p) =>
    p.category === categoryName ? { ...p, category: fallback } : p
  );
  saveProducts(prods);
}

export function getProducts(): Product[] {
  if (!canUseStorage()) return DEFAULT_PRODUCTS;
  try {
    const raw = window.localStorage.getItem(PRODUCTS_KEY);
    if (!raw) {
      window.localStorage.setItem(PRODUCTS_KEY, JSON.stringify(DEFAULT_PRODUCTS));
      return DEFAULT_PRODUCTS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_PRODUCTS;
  } catch {
    return DEFAULT_PRODUCTS;
  }
}

export function saveProducts(products: Product[]): void {
  if (!canUseStorage()) return;
  window.localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products));
  window.dispatchEvent(new Event("store-updated"));
}

export function upsertProduct(input: Omit<Product, "id"> & { id?: number }): Product {
  const current = getProducts();
  const categories = getCategories();
  const category = categories.includes(input.category)
    ? input.category
    : categories[0] || "إكسسوارات";

  if (input.id) {
    const updated: Product = { ...input, id: input.id, category };
    const next = current.map((p) => (p.id === input.id ? updated : p));
    saveProducts(next);
    return updated;
  }

  const maxId = current.reduce((m, p) => Math.max(m, p.id), 0);
  const created: Product = {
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
