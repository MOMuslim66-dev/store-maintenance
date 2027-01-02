"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Ticket, getAllTickets, normalizeTicketId } from "@/lib/ticketsStorage";
import {
  AnnouncementConfig,
  DEFAULT_ANNOUNCEMENT_CONFIG,
  DEFAULT_BG_IMAGE,
  DEFAULT_INTRO_CONFIG,
  FONT_FAMILY_MAP,
  FONT_SIZE_MAP,
  IntroConfig,
  Product,
  SiteSettings,
  getAnnouncementConfig,
  getCategories,
  getCategoryTree,
  getEffectiveProductPrice,
  getIntroConfig,
  getProducts,
  getSiteSettings,
  saveProducts,
  type StoreCategoryNode,
} from "@/lib/storeStorage";
import {
  BRANDING_FONT_CSS,
  BrandingLayoutConfig,
  DEFAULT_BRANDING_LAYOUT,
  getBrandingLayout,
} from "@/lib/staffSystem";
import {
  ALL_CONTACT_CHANNELS,
  DEFAULT_DESIGNER_CONFIG,
  DEFAULT_MAINTENANCE_SECTIONS,
  DESIGNER_CONFIG_EVENT,
  DESIGNER_CONFIG_KEY,
  DesignerConfig,
  DesignerContactChannel,
  DesignerFontKey,
  DesignerMaintenanceSectionId,
  dimnessToAlpha,
  getDesignerConfig,
} from "@/lib/designerConfig";
import { isSafeImageUrl, isSafeMediaUrl } from "@/lib/mediaInput";
import {
  Customer,
  attachTicketToCustomer,
  getCurrentCustomer,
  getFavoriteIds,
  toggleFavorite,
  toggleGuestFavorite,
} from "@/lib/customerAuth";
import { CustomerPanel, ProductReviewsSection } from "@/components/CustomerPanel";
import {
  ORDERS_UPDATED_EVENT,
  PaymentMethod,
  StoreOrder,
  createOrder,
  getOrders,
  linkGuestOrdersToCustomer,
} from "@/lib/ordersStorage";
import {
  LANGUAGE_UPDATED_EVENT,
  LANGUAGES,
  Language,
  getLanguageDir,
  getStoredLanguage,
  localizeDesignerTexts,
  saveLanguage,
  translate,
} from "@/lib/i18n";
import {
  DEFAULT_FEATURE_FLAGS,
  OWNER_ARCH_EVENT,
  enqueueWebhookEvent,
  getFeatureFlags,
} from "@/lib/owner/architecture";
import {
  getCurrencyTaxConfig,
  getCartRecommendations,
  getMerchSettings,
  getRecommendationsForProduct,
} from "@/lib/owner/saasCommerce";
import { roundMoney } from "@/lib/owner/saasStore";
import { useSaasTick } from "@/components/owner/saas/SaasUi";
import dynamic from "next/dynamic";
import { withAlphaColor, type BiboCatalogProduct } from "@/lib/storefront/biboCatalog";

const BiboStoreCatalog = dynamic(() => import("@/components/store/BiboStoreCatalog"), {
  ssr: false,
  loading: () => (
    <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-10 text-center text-xs font-bold backdrop-blur-xl">
      جارٍ تحميل الكتالوج...
    </div>
  ),
});

const SAAS_UI_TEXT: Record<string, Record<Language, string>> = {
  subtotal: { ar: "المجموع الفرعي", en: "Subtotal", fr: "Sous-total", de: "Zwischensumme", es: "Subtotal", tr: "Ara toplam" },
  tax: { ar: "الضريبة", en: "Tax", fr: "Taxe", de: "Steuer", es: "Impuesto", tr: "Vergi" },
  taxIncluded: { ar: "مشمولة", en: "included", fr: "incluse", de: "enthalten", es: "incluida", tr: "dahil" },
  recommendations: { ar: "مقترحات لك", en: "Recommended for you", fr: "Recommandé pour vous", de: "Für Sie empfohlen", es: "Recomendado para ti", tr: "Sizin için önerilen" },
  smartSearch: { ar: "بحث ذكي", en: "Smart search", fr: "Recherche intelligente", de: "Intelligente Suche", es: "Búsqueda inteligente", tr: "Akıllı arama" },
};

function saasLabel(key: string, lang: Language): string {
  return SAAS_UI_TEXT[key]?.[lang] || SAAS_UI_TEXT[key]?.ar || key;
}

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=900&q=80";

const DESIGN_EXT_KEY = "bebo_masr_design_studio_v1";
const INTRO_SESSION_KEY = "bebo_masr_intro_seen_v1";
const CART_STORAGE_KEY = "bebo_masr_cart_v1";
const ALL_CATEGORY = "الكل";

function catalogIdToNumber(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 2147483646) + 1;
}

function catalogProductToStoreProduct(item: BiboCatalogProduct): Product {
  return {
    id: catalogIdToNumber(item.id),
    name: item.nameAr || item.nameEn || item.sku,
    price: item.price,
    quantity: item.stockQty,
    category: item.category || (item.kind === "spare_part" ? "قطع غيار" : "إكسسوارات"),
    image: item.imageUrl || FALLBACK_IMAGE,
    branchId: "ALL",
  };
}

const CONTACT_GRID_CLASS: Record<1 | 2 | 4, string> = {
  1: "grid grid-cols-1 gap-3",
  2: "grid grid-cols-1 gap-3 sm:grid-cols-2",
  4: "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4",
};

const EMPTY_CONTACT_ICONS: Record<DesignerContactChannel, string> = {
  whatsapp: "",
  email: "",
  instagram: "",
  tiktok: "",
};

const DESIGNER_FONT_CSS: Record<DesignerFontKey, string> = {
  cairo: "var(--font-cairo), 'Cairo', sans-serif",
  tajawal: "var(--font-tajawal), 'Tajawal', sans-serif",
  almarai: "var(--font-almarai), 'Almarai', sans-serif",
  amiri: "var(--font-amiri), 'Amiri', serif",
  changa: "var(--font-changa), 'Changa', sans-serif",
  poppins: "var(--font-poppins), 'Poppins', sans-serif",
  inter: "var(--font-inter), 'Inter', sans-serif",
};

const ANNOUNCEMENT_FONT_CSS: Record<string, string> = {
  cairo: "var(--font-cairo), 'Cairo', sans-serif",
  tajawal: "var(--font-tajawal), 'Tajawal', sans-serif",
  almarai: "var(--font-almarai), 'Almarai', sans-serif",
  ibm: "var(--font-ibm), 'IBM Plex Sans Arabic', sans-serif",
  amiri: "var(--font-amiri), 'Amiri', serif",
  changa: "var(--font-changa), 'Changa', sans-serif",
  poppins: "var(--font-poppins), 'Poppins', sans-serif",
  inter: "var(--font-inter), 'Inter', sans-serif",
};

interface CustomFontAsset {
  id: string;
  name: string;
  source: "online" | "local";
  urlOrData: string;
}

interface PublicDesignExt {
  logoUrl?: string;
  useLogoInsteadOfName?: boolean;
  siteNameColor?: string;
  siteNameSizePx?: number;
  themePrimaryColor?: string;
  themeSurfaceColor?: string;
  headerStripColor?: string;
  announcementStripColor?: string;
  announcementTextColor?: string;
  announcementText?: string;
  cartBgColor?: string;
  cartTextColor?: string;
  iconAccentColor?: string;
  trackingAccentColor?: string;
  trackingBgColor?: string;
  bgContrast?: number;
  bgDimness?: number;
  bgBlurPx?: number;
  customFonts?: CustomFontAsset[];
  whatsappNumber?: string;
  contactEmail?: string;
  instagramUrl?: string;
  tiktokUrl?: string;
}

const FALLBACK_CONTACT = {
  whatsappNumber: "201000000000",
  email: "center@example.com",
  instagram: "https://instagram.com/your_center",
  tiktok: "https://tiktok.com/@your_center",
};

const SAFE_FONT_URL = /^(https:\/\/|data:font\/)/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeFontFamily(name: string): string {
  return name.replace(/[^a-zA-Z0-9\u0600-\u06FF _-]/g, "").trim();
}

function isSafeFontUrl(url: string): boolean {
  return SAFE_FONT_URL.test(url.trim());
}

function getProductImages(product: Product): string[] {
  const list: string[] = [];
  if (Array.isArray(product.images)) {
    for (const img of product.images) {
      if (typeof img === "string" && img.trim() && isSafeMediaUrl(img.trim())) list.push(img.trim());
    }
  }
  if (list.length === 0 && product.image && isSafeMediaUrl(product.image.trim())) {
    list.push(product.image.trim());
  }
  return list.length > 0 ? list : [FALLBACK_IMAGE];
}

function getVideoEmbedUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      const id = parsed.pathname.replace(/^\//, "").split("/")[0];
      return /^[\w-]{6,20}$/.test(id) ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (host === "youtube.com" || host === "m.youtube.com") {
      const v = parsed.searchParams.get("v");
      if (v && /^[\w-]{6,20}$/.test(v)) return `https://www.youtube.com/embed/${v}`;
      const parts = parsed.pathname.split("/").filter(Boolean);
      if ((parts[0] === "embed" || parts[0] === "shorts") && parts[1] && /^[\w-]{6,20}$/.test(parts[1])) {
        return `https://www.youtube.com/embed/${parts[1]}`;
      }
      return null;
    }
    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const id = parsed.pathname.split("/").filter(Boolean).pop();
      return id && /^\d{5,15}$/.test(id) ? `https://player.vimeo.com/video/${id}` : null;
    }
  } catch {
    return null;
  }
  return null;
}

function buildPublicFontsCss(fonts: CustomFontAsset[] | undefined): string {
  if (!Array.isArray(fonts)) return "";
  return fonts
    .map((f) => {
      const family = sanitizeFontFamily(f?.name || "");
      const url = (f?.urlOrData || "").trim();
      if (!family || !isSafeFontUrl(url)) return "";
      return `@font-face { font-family: '${family}'; src: url('${encodeURI(url)}'); font-display: swap; }`;
    })
    .filter(Boolean)
    .join("\n");
}

function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

function safeExternalUrl(value: string, fallback: string): string {
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}

function WhatsAppIcon({ sizePx = 20 }: { sizePx?: number } = {}) {
  return (
    <svg viewBox="0 0 24 24" style={{ width: sizePx, height: sizePx }} className="fill-current" aria-hidden="true">
      <path d="M20.52 3.48A11.82 11.82 0 0 0 12.06 0C5.48 0 .12 5.35.12 11.93c0 2.1.55 4.15 1.6 5.96L0 24l6.28-1.65a11.9 11.9 0 0 0 5.77 1.47h.01c6.58 0 11.93-5.35 11.93-11.93 0-3.19-1.24-6.19-3.47-8.41ZM12.06 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.73.98 1-3.63-.24-.37a9.86 9.86 0 0 1-1.51-5.25c0-5.45 4.44-9.88 9.9-9.88 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.89 7c0 5.45-4.44 9.87-9.9 9.87Zm5.43-7.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.05 1.02-1.05 2.5s1.07 2.9 1.22 3.1c.15.2 2.11 3.22 5.11 4.52.71.31 1.27.49 1.7.63.72.23 1.37.2 1.89.12.58-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

function EmailIcon({ sizePx = 20 }: { sizePx?: number } = {}) {
  return (
    <svg viewBox="0 0 24 24" style={{ width: sizePx, height: sizePx }} className="fill-current" aria-hidden="true">
      <path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2Zm0 4-8 5-8-5V6l8 5 8-5v2Z" />
    </svg>
  );
}

function InstagramIcon({ sizePx = 20 }: { sizePx?: number } = {}) {
  return (
    <svg viewBox="0 0 24 24" style={{ width: sizePx, height: sizePx }} className="fill-current" aria-hidden="true">
      <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2Zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5Zm8.93 1.35a1.13 1.13 0 1 1 0 2.26 1.13 1.13 0 0 1 0-2.26ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 1.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4Z" />
    </svg>
  );
}

function TikTokIcon({ sizePx = 20 }: { sizePx?: number } = {}) {
  return (
    <svg viewBox="0 0 24 24" style={{ width: sizePx, height: sizePx }} className="fill-current" aria-hidden="true">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1.04-.1Z" />
    </svg>
  );
}

function CartIcon({ sizePx }: { sizePx: number }) {
  return (
    <svg viewBox="0 0 24 24" style={{ width: sizePx, height: sizePx }} className="shrink-0 fill-current" aria-hidden="true">
      <path d="M7 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM7.16 14h9.7a2 2 0 0 0 1.95-1.56L21 6H6.21l-.94-3H2v2h2.28l3.1 10.35A2 2 0 0 0 9.3 17h8.7" />
    </svg>
  );
}

function AccountIcon({ sizePx }: { sizePx: number }) {
  return (
    <svg viewBox="0 0 24 24" style={{ width: sizePx, height: sizePx }} className="shrink-0 fill-current" aria-hidden="true">
      <path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-4.42 0-8 2.24-8 5v3h16v-3c0-2.76-3.58-5-8-5Z" />
    </svg>
  );
}

function ButtonIcon({
  customUrl,
  sizePx,
  label,
  fallback,
}: {
  customUrl: string;
  sizePx: number;
  label: string;
  fallback: (size: number) => React.ReactNode;
}) {
  if (customUrl && isSafeImageUrl(customUrl)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={customUrl}
        alt={label}
        style={{ width: sizePx, height: sizePx }}
        className="shrink-0 object-contain"
      />
    );
  }
  return <>{fallback(sizePx)}</>;
}

function readDesignExt(): PublicDesignExt {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(DESIGN_EXT_KEY);
    return raw ? (JSON.parse(raw) as PublicDesignExt) : {};
  } catch {
    return {};
  }
}

function hasSavedDesignerConfig(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Boolean(window.localStorage.getItem(DESIGNER_CONFIG_KEY));
  } catch {
    return false;
  }
}

export default function StoreAndMaintenancePage() {
  useSaasTick();
  const [activeTab, setActiveTab] = useState<"store" | "maintenance">("store");

  const [settings, setSettings] = useState<SiteSettings>({
    siteName: "BEBO MASR",
    bgImage: DEFAULT_BG_IMAGE,
    fontFamily: "cairo",
    fontSize: "md",
  });
  const [branding, setBranding] = useState<BrandingLayoutConfig>(DEFAULT_BRANDING_LAYOUT);
  const [designExt, setDesignExt] = useState<PublicDesignExt>({});
  const [designer, setDesigner] = useState<DesignerConfig>(DEFAULT_DESIGNER_CONFIG);
  const [designerSaved, setDesignerSaved] = useState(false);
  const [introConfig, setIntroConfig] = useState<IntroConfig>(DEFAULT_INTRO_CONFIG);
  const [announcement, setAnnouncement] = useState<AnnouncementConfig>(DEFAULT_ANNOUNCEMENT_CONFIG);
  const [showIntro, setShowIntro] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [categoryTree, setCategoryTree] = useState<StoreCategoryNode[]>([]);
  const [, setSelectedCategory] = useState<string>(ALL_CATEGORY);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [, setSalesCounts] = useState<Record<number, number>>({});

  const [cart, setCart] = useState<{ product: Product; qty: number }[]>([]);
  const cartHydratedRef = useRef(false);
  const cartPersistReadyRef = useRef(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);
  const [previewImageIndex, setPreviewImageIndex] = useState(0);
  const [previewShowVideo, setPreviewShowVideo] = useState(false);

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [isAccountOpen, setIsAccountOpen] = useState(false);

  const [lang, setLang] = useState<Language>("ar");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash_on_delivery");
  const [lastOrder, setLastOrder] = useState<StoreOrder | null>(null);
  const [flags, setFlags] = useState(DEFAULT_FEATURE_FLAGS);

  useEffect(() => {
    const applyFlags = () => {
      const next = getFeatureFlags();
      if (!next.store && !next.maintenance) {
        setFlags({ ...next, store: true, maintenance: true });
        return;
      }
      setFlags(next);
    };
    applyFlags();
    window.addEventListener(OWNER_ARCH_EVENT, applyFlags);
    window.addEventListener("owner-feature-flags-updated", applyFlags);
    window.addEventListener("storage", applyFlags);
    return () => {
      window.removeEventListener(OWNER_ARCH_EVENT, applyFlags);
      window.removeEventListener("owner-feature-flags-updated", applyFlags);
      window.removeEventListener("storage", applyFlags);
    };
  }, []);

  const storeEnabled = flags.store !== false;
  const maintenanceEnabled = flags.maintenance !== false;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!storeEnabled && activeTab === "store") setActiveTab("maintenance");
      else if (!maintenanceEnabled && activeTab === "maintenance") setActiveTab("store");
    }, 0);
    return () => window.clearTimeout(timer);
  }, [storeEnabled, maintenanceEnabled, activeTab]);

  useEffect(() => {
    const applyLang = () => setLang(getStoredLanguage());
    applyLang();
    window.addEventListener(LANGUAGE_UPDATED_EVENT, applyLang);
    window.addEventListener("storage", applyLang);
    if (!window.localStorage.getItem("bebo_masr_language_v1")) {
      saveLanguage(getStoredLanguage());
    }
    return () => {
      window.removeEventListener(LANGUAGE_UPDATED_EVENT, applyLang);
      window.removeEventListener("storage", applyLang);
    };
  }, []);

  const [ticketInput, setTicketInput] = useState("");
  const [currentTicket, setCurrentTicket] = useState<Ticket | null>(null);
  const [notFoundId, setNotFoundId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPreviewImageIndex(0);
      setPreviewShowVideo(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [previewProduct?.id]);

  useEffect(() => {
    const loadStore = () => {
      const loadedSettings = getSiteSettings();
      const loadedBranding = getBrandingLayout();
      const loadedExt = readDesignExt();
      const loadedDesigner = getDesignerConfig();
      const loadedIntro = getIntroConfig();
      const loadedAnnouncement = getAnnouncementConfig();
      const loadedProducts = getProducts();
      const loadedCategories = getCategories();
      const loadedCategoryTree = getCategoryTree();
      const loadedCustomer = getCurrentCustomer();

      const counts: Record<number, number> = {};
      for (const order of getOrders()) {
        if (order.status === "cancelled") continue;
        for (const item of order.items) {
          counts[item.productId] =
            (counts[item.productId] || 0) + Math.max(0, Number(item.qty) || 0);
        }
      }
      setSalesCounts(counts);

      setSettings(loadedSettings);
      setBranding(loadedBranding);
      setDesignExt(loadedExt);
      setDesigner(loadedDesigner);
      setDesignerSaved(hasSavedDesignerConfig());
      setIntroConfig(loadedIntro);
      setAnnouncement(loadedAnnouncement);
      setProducts(loadedProducts);
      setCategories(loadedCategories);
      setCategoryTree(loadedCategoryTree);
      setCustomer(loadedCustomer);
      setFavorites(getFavoriteIds(loadedCustomer?.id ?? null));

      if (!cartHydratedRef.current && typeof window !== "undefined") {
        cartHydratedRef.current = true;
        try {
          const rawCart = window.localStorage.getItem(CART_STORAGE_KEY);
          const parsedCart = rawCart
            ? (JSON.parse(rawCart) as { id?: number; qty?: number }[])
            : [];
          if (Array.isArray(parsedCart) && parsedCart.length > 0) {
            const restored: { product: Product; qty: number }[] = [];
            for (const line of parsedCart) {
              const product = loadedProducts.find((p) => p.id === Number(line.id));
              if (!product) continue;
              const limit =
                typeof product.quantity === "number"
                  ? Math.max(0, product.quantity)
                  : Number.POSITIVE_INFINITY;
              const qty = Math.min(Math.max(1, Number(line.qty) || 1), limit);
              if (qty <= 0) continue;
              restored.push({ product, qty });
            }
            if (restored.length > 0) setCart(restored);
          }
        } catch {
          // تجاهل بيانات السلة التالفة
        }
      }
      setSelectedCategory((prev) =>
        prev === ALL_CATEGORY || loadedCategories.includes(prev) ? prev : ALL_CATEGORY
      );
    };

    loadStore();
    window.addEventListener("storage", loadStore);
    window.addEventListener("store-updated", loadStore);
    window.addEventListener("design-ext-updated", loadStore);
    window.addEventListener(DESIGNER_CONFIG_EVENT, loadStore);
    window.addEventListener("customers-updated", loadStore);
    window.addEventListener("customer-session-updated", loadStore);
    window.addEventListener(ORDERS_UPDATED_EVENT, loadStore);
    return () => {
      window.removeEventListener("storage", loadStore);
      window.removeEventListener("store-updated", loadStore);
      window.removeEventListener("design-ext-updated", loadStore);
      window.removeEventListener(DESIGNER_CONFIG_EVENT, loadStore);
      window.removeEventListener("customers-updated", loadStore);
      window.removeEventListener("customer-session-updated", loadStore);
      window.removeEventListener(ORDERS_UPDATED_EVENT, loadStore);
    };
  }, []);

  // تحديث بيانات SEO (العنوان والوصف والكلمات المفتاحية) في head الصفحة
  useEffect(() => {
    if (typeof document === "undefined") return;
    const seoTitle = designer.texts.seoTitle?.trim();
    const seoDescription = designer.texts.seoDescription?.trim();
    const seoKeywords = designer.texts.seoKeywords?.trim();
    if (seoTitle) document.title = seoTitle;

    const upsertMeta = (name: string, content: string) => {
      if (!content) return;
      let tag = document.querySelector(`meta[name="${name}"]`);
      if (!tag) {
        tag = document.createElement("meta");
        tag.setAttribute("name", name);
        document.head.appendChild(tag);
      }
      tag.setAttribute("content", content);
    };
    upsertMeta("description", seoDescription || "");
    upsertMeta("keywords", seoKeywords || "");
  }, [designer.texts.seoTitle, designer.texts.seoDescription, designer.texts.seoKeywords]);

  useEffect(() => {
    let q = "";
    try {
      q = new URLSearchParams(window.location.search).get("q") || "";
    } catch {
      q = "";
    }
    if (!q) return;
    const timer = window.setTimeout(() => setSearchQuery(q), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    let tab = "";
    try {
      tab = new URLSearchParams(window.location.search).get("tab") || "";
    } catch {
      tab = "";
    }
    if (tab !== "maintenance" && tab !== "store") return;
    const timer = window.setTimeout(() => setActiveTab(tab), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const activeIntro = useMemo(() => {
    if (designerSaved) {
      return activeTab === "store" ? designer.introStore : designer.introMaintenance;
    }
    const matches = introConfig.target === "both" || introConfig.target === activeTab;
    return matches ? introConfig : { ...introConfig, enabled: false };
  }, [designerSaved, activeTab, designer.introStore, designer.introMaintenance, introConfig]);

  useEffect(() => {
    if (!activeIntro.enabled) return;
    const key = `${INTRO_SESSION_KEY}_${activeTab}`;
    const seen = window.sessionStorage.getItem(key) === "1";
    if (activeIntro.showOncePerSession && seen) return;
    const timer = window.setTimeout(() => setShowIntro(true), 0);
    return () => window.clearTimeout(timer);
  }, [activeIntro, activeTab]);

  const dismissIntro = useCallback(() => {
    setShowIntro(false);
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(`${INTRO_SESSION_KEY}_${activeTab}`, "1");
    }
  }, [activeTab]);

  useEffect(() => {
    if (!showIntro || !activeIntro.enabled) return;
    const duration = Math.max(800, Number(activeIntro.durationMs) || 2500);
    const timer = window.setTimeout(() => dismissIntro(), duration);
    return () => window.clearTimeout(timer);
  }, [showIntro, activeIntro, dismissIntro]);

  useEffect(() => {
    if (!cartHydratedRef.current || typeof window === "undefined") return;
    if (!cartPersistReadyRef.current) {
      cartPersistReadyRef.current = true;
      return;
    }
    try {
      window.localStorage.setItem(
        CART_STORAGE_KEY,
        JSON.stringify(cart.map((line) => ({ id: line.product.id, qty: line.qty })))
      );
    } catch {
      // storage may be full or unavailable
    }
  }, [cart]);

  const stockLimit = (product: Product): number =>
    typeof product.quantity === "number" ? Math.max(0, product.quantity) : Number.POSITIVE_INFINITY;

  const handleAddToCart = (product: Product) => {
    const limit = stockLimit(product);
    if (limit <= 0) return;
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, qty: Math.min(limit, item.qty + 1) } : item
        );
      }
      return [...prev, { product, qty: 1 }];
    });
  };

  const handleUpdateQty = (productId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const limit = stockLimit(item.product);
          return { ...item, qty: Math.min(limit, item.qty + delta) };
        })
        .filter((item) => item.qty > 0)
    );
  };

  const handleRemoveFromCart = (productId: number) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handleToggleFavoriteId = useCallback(
    (productId: number) => {
      if (!Number.isFinite(productId)) return;
      if (customer) {
        const res = toggleFavorite(customer.id, productId);
        setFavorites(res.ids);
        return;
      }
      const res = toggleGuestFavorite(productId);
      setFavorites(res.ids);
      setIsAccountOpen(true);
    },
    [customer],
  );

  const handleToggleCatalogFavorite = useCallback(
    (item: BiboCatalogProduct) => {
      const numericId = catalogIdToNumber(item.id);
      handleToggleFavoriteId(numericId);
    },
    [handleToggleFavoriteId],
  );

  const handleSelectCatalogProduct = useCallback(
    (item: BiboCatalogProduct) => {
      const numericId = catalogIdToNumber(item.id);
      const found = products.find((p) => p.id === numericId);
      setPreviewProduct(found ?? catalogProductToStoreProduct(item));
    },
    [products],
  );

  useEffect(() => {
    const onCatalogAdd = (event: Event) => {
      const detail = (event as CustomEvent<BiboCatalogProduct | undefined>).detail;
      if (!detail || typeof detail.id !== "string") return;
      const limit = Math.max(0, Math.trunc(detail.stockQty));
      if (limit <= 0) return;
      const product = catalogProductToStoreProduct(detail);
      setCart((prev) => {
        const existing = prev.find((item) => item.product.id === product.id);
        if (existing) {
          return prev.map((item) =>
            item.product.id === product.id
              ? { ...item, product, qty: Math.min(limit, item.qty + 1) }
              : item
          );
        }
        return [...prev, { product, qty: 1 }];
      });
    };
    window.addEventListener("bibo:add-to-cart", onCatalogAdd);
    return () => window.removeEventListener("bibo:add-to-cart", onCatalogAdd);
  }, []);

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const taxConfig = getCurrencyTaxConfig();
  const taxRegion = taxConfig.regions.find((r) => r.enabled) || null;
  const taxRatePct = taxRegion ? taxRegion.ratePct : 0;
  const cartLines = cart.map(({ product, qty }) => {
    const base = getEffectiveProductPrice(product);
    const unit =
      !taxRegion || taxConfig.pricesIncludeTax
        ? base
        : roundMoney(base * (1 + taxRatePct / 100));
    return { product, qty, base, unit, lineTotal: roundMoney(unit * qty) };
  });
  const cartSubtotal = roundMoney(
    cartLines.reduce((sum, line) => sum + line.base * line.qty, 0)
  );
  const cartTax = !taxRegion
    ? 0
    : taxConfig.pricesIncludeTax
      ? roundMoney(cartSubtotal - cartSubtotal / (1 + taxRatePct / 100))
      : roundMoney(cartSubtotal * (taxRatePct / 100));
  const cartTotal = roundMoney(cartLines.reduce((sum, line) => sum + line.lineTotal, 0));
  const cartRecommendations = cart.length
    ? getCartRecommendations(
        cart.map((line) => line.product.id),
        3
      )
        .map((rec) => ({ rec, product: products.find((p) => p.id === rec.productId) }))
        .filter((x): x is { rec: (typeof x)["rec"]; product: Product } => Boolean(x.product))
    : [];

  const dir = getLanguageDir(lang);
  const dt = designer.theme;
  const dx = useMemo(() => localizeDesignerTexts(designer.texts, lang), [designer.texts, lang]);
  const t = useCallback((key: string) => translate(lang, key), [lang]);

  const contact = useMemo(() => {
    const rawEmail = (dt.contactEmail || designExt.contactEmail || "").trim();
    return {
      whatsappNumber:
        digitsOnly(dt.whatsappNumber || designExt.whatsappNumber || "") ||
        FALLBACK_CONTACT.whatsappNumber,
      email: EMAIL_RE.test(rawEmail) ? rawEmail : FALLBACK_CONTACT.email,
      instagram: safeExternalUrl(
        dt.instagramUrl || designExt.instagramUrl || "",
        FALLBACK_CONTACT.instagram
      ),
      tiktok: safeExternalUrl(
        dt.tiktokUrl || designExt.tiktokUrl || "",
        FALLBACK_CONTACT.tiktok
      ),
    };
  }, [
    dt.whatsappNumber,
    dt.contactEmail,
    dt.instagramUrl,
    dt.tiktokUrl,
    designExt.whatsappNumber,
    designExt.contactEmail,
    designExt.instagramUrl,
    designExt.tiktokUrl,
  ]);

  const handleCheckoutWhatsApp = () => {
    if (cart.length === 0) return;

    const currentProducts = getProducts();
    const qtyByProductId = new Map<number, number>();
    for (const line of cartLines) {
      qtyByProductId.set(line.product.id, (qtyByProductId.get(line.product.id) ?? 0) + line.qty);
    }
    const nextProducts = currentProducts.map((p) => {
      const requested = qtyByProductId.get(p.id) ?? 0;
      if (requested <= 0) return p;
      const available = typeof p.quantity === "number" ? Math.max(0, p.quantity) : 0;
      if (available < requested) return p;
      return { ...p, quantity: available - requested };
    });

    const insufficient = cartLines.find(({ product, qty }) => {
      const stored = currentProducts.find((p) => p.id === product.id);
      if (!stored) return false;
      const available = typeof stored.quantity === "number" ? Math.max(0, stored.quantity) : 0;
      return available < qty;
    });
    if (insufficient) {
      window.alert(`الكمية المطلوبة من «${insufficient.product.name}» غير متوفرة حاليًا في المخزون.`);
      return;
    }

    const order = createOrder({
      customerId: customer?.id ?? null,
      customerName: customer?.name ?? "",
      customerPhone: customer?.phone ?? "",
      items: cartLines.map(({ product, qty, unit }) => ({
        productId: product.id,
        name: product.name,
        qty,
        unitPrice: unit,
      })),
      currency: dx.priceCurrency,
      paymentMethod,
    });
    if (!order) return;

    saveProducts(nextProducts);
    setProducts(nextProducts);
    setLastOrder(order);
    setCart([]);
    if (customer) linkGuestOrdersToCustomer(customer);
    void enqueueWebhookEvent("order.created", {
      orderNumber: order.orderNumber,
      total: order.total,
      paymentMethod: order.paymentMethod,
      customerId: order.customerId,
      itemsCount: order.items.length,
    });

    const payName = t(
      paymentMethod === "cash_on_delivery"
        ? "paymentCashOnDelivery"
        : paymentMethod === "bank_transfer"
          ? "paymentBankTransfer"
          : paymentMethod === "vodafone_cash"
            ? "paymentVodafoneCash"
            : paymentMethod === "instapay"
              ? "paymentInstapay"
              : "paymentWhatsapp"
    );
    const lines = cartLines.map(
      ({ product, qty, lineTotal }) =>
        `- ${product.name} × ${qty} = ${lineTotal} ${dx.priceCurrency}`
    );
    const header = `${t("orderRecordedTitle")} (${order.orderNumber}) - ${settings.siteName}:`;
    const taxLine =
      taxRegion && taxRatePct > 0
        ? `\n${saasLabel("tax", lang)} (${taxRatePct}%${taxConfig.pricesIncludeTax ? ` ${saasLabel("taxIncluded", lang)}` : ""}): ${cartTax} ${dx.priceCurrency}`
        : "";
    const msg = encodeURIComponent(
      `${header}\n${lines.join("\n")}\n${saasLabel("subtotal", lang)}: ${cartSubtotal} ${dx.priceCurrency}${taxLine}\n${dx.cartTotalLabel}: ${order.total} ${dx.priceCurrency}\n${t("paymentMethodLabel")}: ${payName}`
    );
    window.open(
      `https://wa.me/${contact.whatsappNumber}?text=${msg}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const key = normalizeTicketId(ticketInput);

    if (!key) {
      setCurrentTicket(null);
      setNotFoundId(null);
      return;
    }

    const ticketsMap = getAllTickets();
    if (ticketsMap[key]) {
      setCurrentTicket(ticketsMap[key]);
      setNotFoundId(null);
      if (customer) {
        attachTicketToCustomer(customer.id, ticketsMap[key].id);
      }
    } else {
      setCurrentTicket(null);
      setNotFoundId(key);
    }
  };

  const isArabicUi = lang === "ar";
  const ticketRef = currentTicket?.id ?? notFoundId ?? (isArabicUi ? "عام" : "General");
  const deviceRef = currentTicket?.device ?? dx.maintenanceTitle;
  const whatsappText = encodeURIComponent(
    `${t("maintenanceInquiryMessage")} (${ticketRef}) - ${deviceRef}`
  );

  const bgBlur = designerSaved ? dt.bgBlurPx : (designExt.bgBlurPx ?? branding.bgBlurPx);
  const bgContrast = designerSaved ? dt.bgContrast : (designExt.bgContrast ?? branding.bgContrast);
  const rawDimness = Number(designExt.bgDimness);
  const legacyDimness = Number.isFinite(rawDimness)
    ? rawDimness > 1
      ? rawDimness / 100
      : rawDimness
    : 0.65;
  const bgDimness = designerSaved ? dimnessToAlpha(dt.bgDimness) : legacyDimness;
  const bgOpacity = designerSaved ? dt.bgOpacity : branding.bgOpacity;

  const surfaceColor = designerSaved
    ? dt.themeSurfaceColor
    : designExt.themeSurfaceColor || "#12141a";
  const accentColor = designerSaved
    ? dt.iconAccentColor
    : designExt.iconAccentColor || designExt.themePrimaryColor || "#ffffff";
  const trackingAccent = designerSaved
    ? dt.ticketsAccentColor || dt.trackingAccentColor
    : designExt.trackingAccentColor || accentColor;
  const trackingSurface = designerSaved
    ? dt.ticketsSurfaceColor || dt.trackingBgColor || dt.themeSurfaceColor
    : surfaceColor;

  const headerBgBase = designerSaved
    ? dt.headerBgColor || dt.headerStripColor
    : designExt.headerStripColor || "#0b0c10";
  const headerOpacity = designerSaved ? dt.headerOpacity : 0.85;
  const headerHeightPx = designerSaved ? dt.headerHeightPx : 68;
  const headerColor = withAlphaColor(headerBgBase, headerOpacity);
  const accountCartBarColor = designerSaved
    ? withAlphaColor(dt.accountCartBarBgColor || dt.themeSurfaceColor, dt.accountCartBarOpacity)
    : "rgba(18, 20, 26, 0.85)";
  const siteNameColor = designerSaved ? dt.siteNameColor : designExt.siteNameColor || "#ffffff";
  const siteNameSize = designerSaved ? dt.siteNameSizePx : designExt.siteNameSizePx ?? 22;
  const useLogo = designerSaved
    ? dt.useLogoInsteadOfName || Boolean(designExt.useLogoInsteadOfName)
    : Boolean(designExt.useLogoInsteadOfName);
  const logoUrl = designerSaved
    ? dt.logoUrl || designExt.logoUrl || ""
    : designExt.logoUrl || "";
  const logoSize = designerSaved ? dt.logoSizePx : 42;
  const cartBg = designerSaved ? dt.cartBgColor : designExt.cartBgColor;
  const cartText = designerSaved ? dt.cartTextColor : designExt.cartTextColor;

  const rawHeaderBrandMode = designerSaved
    ? dt.headerBrandMode || (dt.useLogoInsteadOfName ? "logo" : "text")
    : useLogo
      ? "logo"
      : "text";
  const headerBrandMode =
    rawHeaderBrandMode === "text" && useLogo && logoUrl ? "logo" : rawHeaderBrandMode;
  const logoAlignment = dt.logoAlignment ?? "right";
  const logoOffsetX = dt.logoOffsetX ?? 0;
  const logoFrameBgColor = dt.logoFrameBgColor ?? "";
  const logoFramePaddingPx = dt.logoFramePaddingPx ?? 0;
  const logoRadiusPx = dt.logoRadiusPx ?? 8;
  const allowLogoOverflow = designerSaved ? Boolean(dt.allowLogoOverflow) : true;

  const headerButtonOrder =
    Array.isArray(dt.headerButtonOrder) && dt.headerButtonOrder.length > 0
      ? dt.headerButtonOrder
      : (["language", "account", "cart"] as const);
  const hiddenHeaderButtons = dt.hiddenHeaderButtons ?? [];
  const navAlignment = dt.navAlignment ?? "center";
  const heroActionsPlacement = dt.heroActionsPlacement ?? "inline";
  const customNavItems = dt.customNavItems ?? [];

  const accountButtonBgColor = dt.accountButtonBgColor ?? "";
  const accountButtonBgOpacity = dt.accountButtonBgOpacity ?? 1;
  const accountButtonTextColor = dt.accountButtonTextColor || "#ffffff";
  const accountButtonRadiusPx = dt.accountButtonRadiusPx ?? 999;
  const cartButtonBgOpacity = dt.cartButtonBgOpacity ?? 1;
  const cartButtonRadiusPx = dt.cartButtonRadiusPx ?? 999;
  const accountBtnBg = accountButtonBgColor
    ? withAlphaColor(accountButtonBgColor, accountButtonBgOpacity)
    : "rgba(255, 255, 255, 0.05)";
  const cartBtnBg = cartBg
    ? withAlphaColor(cartBg, cartButtonBgOpacity)
    : "rgba(255, 255, 255, 0.05)";

  const showHeaderSocialIcons = dt.showHeaderSocialIcons !== false;
  const headerSocialIconSizePx = dt.headerSocialIconSizePx ?? 16;

  const textColor = designerSaved ? dt.textColor : "#f4f4f5";
  const mutedTextColor = designerSaved ? dt.mutedTextColor : "#a1a1aa";
  const accentBadge = designerSaved ? dt.accentColor || dt.iconAccentColor : accentColor;
  const buttonBg = designerSaved ? dt.buttonBgColor : "#ffffff";
  const buttonText = designerSaved ? dt.buttonTextColor : "#09090b";
  const accentSoft = `${accentBadge}26`;
  const accentBorder = `${accentBadge}66`;

  const catalogFiltersLayout: "sidebar" | "top" = designerSaved
    ? dt.catalogFiltersLayout
    : "sidebar";
  const catalogColumns: 2 | 3 | 4 = designerSaved ? dt.catalogColumns : 4;
  const catalogPanelOpacity = designerSaved ? dt.catalogPanelOpacity : 0.85;
  const storeTheme = designerSaved ? dt : { ...DEFAULT_DESIGNER_CONFIG.theme };
  const storeTexts = designerSaved ? designer.texts : DEFAULT_DESIGNER_CONFIG.texts;
  const headingAlign = designerSaved ? dt.headingAlign : "right";
  const maintenanceSectionOrder: DesignerMaintenanceSectionId[] = designerSaved
    ? dt.maintenanceSectionOrder
    : DEFAULT_MAINTENANCE_SECTIONS;
  const hiddenMaintenanceSections: DesignerMaintenanceSectionId[] = designerSaved
    ? dt.hiddenMaintenanceSections
    : [];
  const contactChannelOrder: DesignerContactChannel[] = designerSaved
    ? dt.contactChannels
    : ALL_CONTACT_CHANNELS;
  const contactHiddenChannels: DesignerContactChannel[] = designerSaved
    ? dt.contactHiddenChannels
    : [];
  const contactColumns: 1 | 2 | 4 = designerSaved ? dt.contactColumns : 2;
  const contactIconSizePx = designerSaved ? dt.contactIconSizePx : 24;
  const contactIcons = designerSaved ? dt.contactIcons : EMPTY_CONTACT_ICONS;
  const pageFont = designerSaved
    ? DESIGNER_FONT_CSS[dt.fontFamily]
    : BRANDING_FONT_CSS[branding.fontFamily] || FONT_FAMILY_MAP[settings.fontFamily];

  const storeBg = designerSaved && dt.bgImage ? dt.bgImage : settings.bgImage || DEFAULT_BG_IMAGE;
  const maintenanceBg = designerSaved && dt.ticketsBgImage ? dt.ticketsBgImage : storeBg;
  const activeBg = activeTab === "maintenance" ? maintenanceBg : storeBg;
  const maintenanceLogo = designerSaved && dt.ticketsLogoUrl ? dt.ticketsLogoUrl : logoUrl;

  const channelDefs: Record<
    DesignerContactChannel,
    {
      key: DesignerContactChannel;
      name: string;
      subtitle: string;
      href: string;
      icon: React.ReactNode;
      headerIcon: React.ReactNode;
      customIcon: string;
      boxClass: string;
      hoverClass: string;
    }
  > = {
    whatsapp: {
      key: "whatsapp",
      name: t("contactWhatsAppName"),
      subtitle: t("contactWhatsAppSub"),
      href: `https://wa.me/${contact.whatsappNumber}?text=${whatsappText}`,
      icon: <WhatsAppIcon sizePx={contactIconSizePx} />,
      headerIcon: <WhatsAppIcon sizePx={headerSocialIconSizePx} />,
      customIcon: contactIcons.whatsapp,
      boxClass: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
      hoverClass: "hover:border-emerald-400/60 hover:bg-emerald-500/10",
    },
    email: {
      key: "email",
      name: t("contactEmailName"),
      subtitle: t("contactEmailSub"),
      href: `mailto:${contact.email}?subject=${encodeURIComponent(`${dx.maintenanceTitle} ${ticketRef}`)}`,
      icon: <EmailIcon sizePx={contactIconSizePx} />,
      headerIcon: <EmailIcon sizePx={headerSocialIconSizePx} />,
      customIcon: contactIcons.email,
      boxClass: "bg-sky-500/15 text-sky-400 border-sky-500/30",
      hoverClass: "hover:border-sky-400/60 hover:bg-sky-500/10",
    },
    instagram: {
      key: "instagram",
      name: t("contactInstagramName"),
      subtitle: t("contactInstagramSub"),
      href: contact.instagram,
      icon: <InstagramIcon sizePx={contactIconSizePx} />,
      headerIcon: <InstagramIcon sizePx={headerSocialIconSizePx} />,
      customIcon: contactIcons.instagram,
      boxClass: "bg-pink-500/15 text-pink-400 border-pink-500/30",
      hoverClass: "hover:border-pink-400/60 hover:bg-pink-500/10",
    },
    tiktok: {
      key: "tiktok",
      name: t("contactTikTokName"),
      subtitle: t("contactTikTokSub"),
      href: contact.tiktok,
      icon: <TikTokIcon sizePx={contactIconSizePx} />,
      headerIcon: <TikTokIcon sizePx={headerSocialIconSizePx} />,
      customIcon: contactIcons.tiktok,
      boxClass: "bg-cyan-400/15 text-cyan-300 border-cyan-400/30",
      hoverClass: "hover:border-cyan-300/60 hover:bg-cyan-400/10",
    },
  };

  const channels = contactChannelOrder
    .filter((channel) => !contactHiddenChannels.includes(channel))
    .map((channel) => channelDefs[channel]);

  const maintenanceHero = (
    <div className="border-b border-white/10 pb-6" style={{ textAlign: headingAlign }}>
      <p
        style={{ color: mutedTextColor }}
        className="text-xs font-bold tracking-[0.2em] uppercase"
      >
        {settings.siteName} {dx.maintenanceKickerSuffix}
      </p>
      <h1 style={{ color: textColor }} className="mt-2 text-4xl font-extrabold">
        {dx.maintenanceTitle}
      </h1>
      <p style={{ color: mutedTextColor }} className="mt-2 text-base">
        {dx.maintenanceSubtitle}
      </p>
    </div>
  );

  const ticketSection = (
    <>
      {currentTicket && (
        <div
          style={{ backgroundColor: trackingSurface, borderColor: trackingAccent }}
          className="rounded-2xl border p-6 backdrop-blur-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <span className="font-mono text-sm font-bold text-zinc-300">
              #{currentTicket.id}
            </span>
            <span
              style={{
                backgroundColor: accentSoft,
                color: accentBadge,
                borderColor: accentBorder,
              }}
              className="rounded-full border px-3.5 py-1 text-xs font-bold"
            >
              {currentTicket.status}
            </span>
          </div>

          <h2 style={{ color: textColor }} className="mt-4 text-2xl font-extrabold">
            {currentTicket.device}
          </h2>
          <p style={{ color: mutedTextColor }} className="mt-2 text-base">
            {currentTicket.note}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-xs sm:grid-cols-4">
            <div>
              <span style={{ color: mutedTextColor }} className="block">
                {dx.ticketBranchLabel}
              </span>
              <span style={{ color: textColor }} className="font-bold">
                {currentTicket.branchId || "BR-01"}
              </span>
            </div>
            <div>
              <span style={{ color: mutedTextColor }} className="block">
                {dx.ticketWarrantyLabel}
              </span>
              <span style={{ color: textColor }} className="font-bold">
                {currentTicket.warrantyDays
                  ? `${currentTicket.warrantyDays} ${dx.dayUnitLabel}`
                  : "—"}
              </span>
            </div>
            <div>
              <span style={{ color: mutedTextColor }} className="block">
                {dx.ticketCostLabel}
              </span>
              <span style={{ color: textColor }} className="font-bold">
                {typeof currentTicket.repairCost === "number"
                  ? `${currentTicket.repairCost} ${dx.priceCurrency}`
                  : "—"}
              </span>
            </div>
            <div>
              <span style={{ color: mutedTextColor }} className="block">
                {dx.ticketUpdatedLabel}
              </span>
              <span style={{ color: textColor }} className="font-mono font-bold">
                {currentTicket.updatedAt}
              </span>
            </div>
          </div>
        </div>
      )}

      {notFoundId && (
        <div
          style={{ backgroundColor: surfaceColor, color: mutedTextColor }}
          className="rounded-2xl border border-white/10 p-5 text-base backdrop-blur-sm"
        >
          {dx.ticketNotFoundPrefix}{" "}
          <span style={{ color: textColor }} className="font-mono font-bold">
            #{notFoundId}
          </span>
          .
        </div>
      )}
    </>
  );

  const contactSection = (
    <div
      style={{ backgroundColor: surfaceColor }}
      className="rounded-2xl border border-white/10 p-6 backdrop-blur-sm"
    >
      <div className="mb-4 flex items-center justify-between">
        <h2 style={{ color: textColor }} className="text-xl font-extrabold">
          {dx.contactTitlePrefix} {settings.siteName}
        </h2>
        <span className="font-mono text-xs text-zinc-400">{ticketRef}</span>
      </div>

      <div className={CONTACT_GRID_CLASS[contactColumns]}>
        {channels.map((ch) => (
          <a
            key={ch.name}
            href={ch.href}
            target="_blank"
            rel="noopener noreferrer"
            className={`flex items-center gap-3.5 rounded-2xl border border-white/10 bg-[#0b0c10]/90 p-4 transition-all duration-200 hover:-translate-y-0.5 ${ch.hoverClass}`}
          >
            <span
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${ch.boxClass}`}
            >
              {ch.customIcon && isSafeImageUrl(ch.customIcon) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={ch.customIcon}
                  alt={ch.name}
                  style={{ width: contactIconSizePx, height: contactIconSizePx }}
                  className="shrink-0 object-contain"
                />
              ) : (
                ch.icon
              )}
            </span>
            <div className="min-w-0">
              <p style={{ color: textColor }} className="text-base font-extrabold">
                {ch.name}
              </p>
              <p style={{ color: mutedTextColor }} className="text-sm">
                {ch.subtitle}
              </p>
            </div>
          </a>
        ))}
      </div>
    </div>
  );

  const maintenanceSectionNodes: Record<DesignerMaintenanceSectionId, React.ReactNode> = {
    hero: maintenanceHero,
    ticket: ticketSection,
    contact: contactSection,
  };
  const visibleMaintenanceSections = maintenanceSectionOrder.filter(
    (id) => !hiddenMaintenanceSections.includes(id)
  );

  const customFontsCss = useMemo(
    () => buildPublicFontsCss(designExt.customFonts),
    [designExt.customFonts]
  );

  const designerAnnouncementActive = announcement.enabled;
  const marqueeText = designerAnnouncementActive
    ? announcement.text.trim()
    : designExt.announcementText?.trim() || "";
  const marqueeSpeed = Math.max(4, Number(announcement.speedSeconds) || 18);
  const rawAnnPos = designerAnnouncementActive ? announcement.position : "above-header";
  const announcementPosition = rawAnnPos === "top" ? "above-header" : rawAnnPos;
  const announcementAnimation = designerAnnouncementActive
    ? announcement.animation
    : "marquee-rtl";
  const announcementFontSize = designerAnnouncementActive
    ? announcement.fontSizePx
    : 12;
  const announcementFontWeight = designerAnnouncementActive
    ? announcement.fontWeight
    : 700;
  const announcementLetterSpacing = designerAnnouncementActive
    ? announcement.letterSpacingPx
    : 0;
  const announcementTextShadow = designerAnnouncementActive
    ? announcement.textShadow
    : false;
  const announcementFontCss =
    designerAnnouncementActive && announcement.fontFamily !== "inherit"
      ? ANNOUNCEMENT_FONT_CSS[announcement.fontFamily] || undefined
      : undefined;
  const announcementBarBgRaw = designerAnnouncementActive
    ? announcement.bgColor || "#18181b"
    : dt.announcementStripColor || designExt.announcementStripColor || "#18181b";
  const announcementOpacity = designerAnnouncementActive
    ? Math.max(0.2, Math.min(1, Number(announcement.opacity) || 0.95))
    : 0.95;
  const announcementBorderRaw = designerAnnouncementActive
    ? announcement.borderColor || "#ffffff"
    : "#ffffff";
  const announcementBarBg = withAlphaColor(announcementBarBgRaw, announcementOpacity);
  const announcementBarBorder = withAlphaColor(announcementBorderRaw, 0.2);
  const announcementBarTextColor = designerAnnouncementActive
    ? announcement.textColor || "#ffffff"
    : dt.announcementTextColor || "#ffffff";
  const announcementGradientEnabled =
    designerAnnouncementActive &&
    Boolean(announcement.gradientEnabled) &&
    Array.isArray(announcement.gradientColors) &&
    announcement.gradientColors.length >= 2;
  const announcementGradientCss = announcementGradientEnabled
    ? `linear-gradient(${announcement.gradientAngleDeg ?? 90}deg, ${announcement.gradientColors
        .slice(0, 4)
        .join(", ")})`
    : undefined;
  const announcementGradientDuration = `${Math.max(
    2,
    Number(announcement.gradientSpeedSec) || 6
  )}s`;
  const announcementTextAnimClass = [
    announcementGradientEnabled ? "bebo-ann-text-gradient" : "",
    announcementAnimation === "blink" ? "bebo-ann-blink" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const announcementTextSpanStyle = {
    ...(announcementGradientEnabled
      ? {
          "--ann-grad-dur": announcementGradientDuration,
          backgroundImage: announcementGradientCss,
        }
      : {}),
    ...(announcementTextShadow && !announcementGradientEnabled
      ? { textShadow: "0 0 8px currentColor, 0 0 18px currentColor" }
      : {}),
  } as React.CSSProperties;
  const announcementIsBottom = Boolean(marqueeText) && announcementPosition === "bottom";
  const announcementIsBelowHeader = Boolean(marqueeText) && announcementPosition === "below-header";
  const announcementPulseDuration = Math.max(0.8, marqueeSpeed / 4);
  const isAnnMarqueeRtl =
    announcementAnimation === "marquee-rtl" || announcementAnimation === "marquee";
  const isAnnMarqueeLtr = announcementAnimation === "marquee-ltr";
  const renderAnnouncementCopy = (key: string, hidden = false) => (
    <span key={key} dir="auto" aria-hidden={hidden || undefined} className="bebo-ann-copy">
      <span className={announcementTextAnimClass || undefined} style={announcementTextSpanStyle}>
        {marqueeText}
      </span>
      <span className="bebo-ann-sep" aria-hidden="true">
        •
      </span>
    </span>
  );

  const announcementBar = marqueeText ? (
    <div
      style={{
        backgroundColor: announcementBarBg,
        borderColor: announcementBarBorder,
        color: announcementBarTextColor,
        fontFamily: announcementFontCss,
        fontSize: `${announcementFontSize}px`,
        fontWeight: announcementFontWeight,
        letterSpacing: `${announcementLetterSpacing}px`,
      }}
      className={`bebo-ann-pause-on-hover overflow-hidden px-4 py-2 backdrop-blur-md ${
        announcementIsBottom
          ? "fixed inset-x-0 bottom-0 z-40 border-t shadow-[0_-8px_24px_rgba(0,0,0,0.35)]"
          : "relative z-30 border-b"
      }`}
    >
      {isAnnMarqueeRtl || isAnnMarqueeLtr ? (
        <div
          style={{ animationDuration: `${marqueeSpeed}s` }}
          className={`bebo-ann-animated ${
            isAnnMarqueeLtr ? "bebo-ann-marquee-ltr" : "bebo-ann-marquee-rtl"
          }`}
        >
          {[0, 1, 2, 3].map((i) => renderAnnouncementCopy(`copy-${i}`, i > 0))}
        </div>
      ) : (
        <div
          className="bebo-ann-animated text-center"
          style={
            announcementAnimation === "pulse"
              ? { animation: `bebo-announcement-pulse ${announcementPulseDuration}s ease-in-out infinite` }
              : announcementAnimation === "fade"
                ? { animation: `bebo-announcement-fade ${announcementPulseDuration}s ease-in-out infinite` }
                : announcementAnimation === "slide"
                  ? { animation: `bebo-announcement-slide ${announcementPulseDuration}s ease-in-out infinite` }
                  : undefined
          }
        >
          <span
            className={announcementTextAnimClass || undefined}
            style={announcementTextSpanStyle}
          >
            {marqueeText}
          </span>
        </div>
      )}
    </div>
  ) : null;

  const headerSearchValue = activeTab === "store" ? searchQuery : ticketInput;
  const handleHeaderSearchChange = (value: string) => {
    if (activeTab === "store") setSearchQuery(value);
    else setTicketInput(value);
  };
  const handleHeaderSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTab === "maintenance") handleTrackSubmit(e);
  };

  const navJustifyClass =
    navAlignment === "center"
      ? "justify-center"
      : navAlignment === "left"
        ? "justify-end"
        : "justify-start";

  const visibleNavItems = customNavItems.filter((item) => {
    if (!item.visible) return false;
    if (item.targetType === "tab-store") return storeEnabled;
    if (item.targetType === "tab-maintenance") return maintenanceEnabled;
    return true;
  });
  const navItemLabel = (item: (typeof customNavItems)[number]) => {
    if (item.id === "nav-store" && item.label === "المتجر") return dx.storeTabLabel;
    if (item.id === "nav-maintenance" && item.label === "تتبع الصيانة") {
      return dx.maintenanceTabLabel;
    }
    return item.label;
  };

  const activeHeaderLogo = activeTab === "maintenance" ? maintenanceLogo : logoUrl;
  const showHeaderLogo =
    (headerBrandMode === "logo" || headerBrandMode === "both") &&
    Boolean(activeHeaderLogo) &&
    isSafeImageUrl(activeHeaderLogo);
  const showHeaderBrandText =
    headerBrandMode === "text" || headerBrandMode === "both" || !showHeaderLogo;
  const brandJustifyClass =
    logoAlignment === "center"
      ? "justify-center"
      : logoAlignment === "left"
        ? "justify-end"
        : "justify-start";
  const headerInnerMaxHeight = Math.max(24, headerHeightPx - 12);
  const headerLogoMaxHeight = Math.max(18, headerHeightPx - 16);

  const navPillsBlock = (
    <nav className="flex max-w-full shrink-0 items-center gap-1.5 overflow-x-auto rounded-full border border-white/10 bg-white/[0.04] p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {visibleNavItems.map((item) => {
        const isTabStore = item.targetType === "tab-store";
        const isTabMaintenance = item.targetType === "tab-maintenance";
        const active =
          (isTabStore && activeTab === "store") ||
          (isTabMaintenance && activeTab === "maintenance");
        const itemStyle = active
          ? { backgroundColor: buttonBg, color: buttonText }
          : { color: mutedTextColor };
        const itemClass =
          "shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-xs sm:text-sm font-bold transition hover:brightness-110";
        if (isTabStore || isTabMaintenance) {
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(isTabStore ? "store" : "maintenance");
                if (isTabMaintenance) setIsCartOpen(false);
              }}
              style={itemStyle}
              className={itemClass}
            >
              {navItemLabel(item)}
            </button>
          );
        }
        const href = item.href || "/";
        if (item.targetType === "route" && !/^https?:\/\//i.test(href)) {
          return (
            <Link key={item.id} href={href} style={itemStyle} className={itemClass}>
              {navItemLabel(item)}
            </Link>
          );
        }
        return (
          <a
            key={item.id}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            style={itemStyle}
            className={itemClass}
          >
            {navItemLabel(item)}
          </a>
        );
      })}
    </nav>
  );

  const headerSearchBlock = (
    <form
      role="search"
      onSubmit={handleHeaderSearchSubmit}
      className="flex min-w-0 items-center gap-2 sm:w-72"
    >
      <div className="relative min-w-0 flex-1">
        <svg
          viewBox="0 0 24 24"
          className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 fill-none stroke-current stroke-2 text-zinc-400"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.2-3.2" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          value={headerSearchValue}
          onChange={(e) => handleHeaderSearchChange(e.target.value)}
          aria-label={t("siteSearchLabel")}
          placeholder={activeTab === "maintenance" ? dx.ticketPlaceholder : dx.searchPlaceholder}
          style={{ backgroundColor: surfaceColor, color: textColor }}
          className="w-full rounded-xl border border-white/15 py-2 ps-9 pe-3 text-sm placeholder:text-zinc-500 outline-none focus:border-white/40"
        />
      </div>
      <button
        type="submit"
        style={{ backgroundColor: buttonBg, color: buttonText }}
        className="shrink-0 rounded-xl px-4 py-2 text-xs font-extrabold transition hover:brightness-95"
      >
        {activeTab === "maintenance" ? dx.ticketSearchLabel : t("siteSearchLabel")}
      </button>
    </form>
  );

  const headerNavBlock = (
    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
      {heroActionsPlacement !== "inline" ? (
        <div className={`flex min-w-0 flex-1 ${navJustifyClass}`}>{navPillsBlock}</div>
      ) : null}
      <div className={heroActionsPlacement === "inline" ? "ms-auto" : ""}>{headerSearchBlock}</div>
    </div>
  );

  return (
    <div
      dir={dir}
      lang={lang}
      style={{
        fontFamily: pageFont,
        fontSize: FONT_SIZE_MAP[settings.fontSize],
        color: textColor,
        paddingBottom: announcementIsBottom ? "2.75rem" : undefined,
      }}
      className="relative min-h-screen overflow-x-hidden bg-[#0b0c10] selection:bg-zinc-100 selection:text-zinc-950"
    >
      {customFontsCss && <style>{customFontsCss}</style>}

      {showIntro && activeIntro.enabled && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#07080b]/95 p-6 backdrop-blur-xl">
          <div
            style={{ backgroundColor: surfaceColor, color: textColor }}
            className="w-full max-w-lg rounded-3xl border border-white/15 p-8 text-center shadow-2xl"
          >
            {activeIntro.mediaUrl && isSafeImageUrl(activeIntro.mediaUrl) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={activeIntro.mediaUrl}
                alt={activeIntro.title}
                className="mx-auto mb-6 h-36 w-auto rounded-2xl object-contain"
              />
            )}
            <p
              style={{ color: mutedTextColor }}
              className="text-xs font-bold tracking-[0.2em] uppercase"
            >
              {settings.siteName}
            </p>
            <h2 style={{ color: textColor }} className="mt-2 text-3xl font-black">
              {activeIntro.title}
            </h2>
            {activeIntro.subtitle && (
              <p style={{ color: mutedTextColor }} className="mt-3 text-base">
                {activeIntro.subtitle}
              </p>
            )}
            <button
              type="button"
              onClick={dismissIntro}
              style={{ backgroundColor: buttonBg, color: buttonText }}
              className="mt-7 rounded-full px-8 py-3 text-sm font-black transition hover:brightness-95"
            >
              {activeIntro.ctaLabel || "دخول"}
            </button>
          </div>
        </div>
      )}

      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={activeBg}
          alt=""
          aria-hidden="true"
          onError={(e) => {
            e.currentTarget.src = DEFAULT_BG_IMAGE;
          }}
          style={{
            opacity: bgOpacity,
            filter: `blur(${bgBlur}px) contrast(${bgContrast}%)`,
          }}
          className="h-full w-full scale-105 object-cover"
        />
        <div
          style={{
            backgroundColor: `rgba(11, 12, 16, ${Math.min(0.95, Math.max(0.1, bgDimness))})`,
          }}
          className="absolute inset-0"
        />
      </div>

      {!announcementIsBelowHeader ? announcementBar : null}

      <header
        style={{ backgroundColor: headerColor, minHeight: `${headerHeightPx}px` }}
        className="sticky top-0 z-30 border-b border-white/10 backdrop-blur-xl"
      >
        <div className="mx-auto max-w-6xl px-5 py-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* الشعار / اسم المتجر */}
            <div
              className={`flex min-w-0 items-center gap-2 ${
                heroActionsPlacement === "inline" ? "shrink-0" : "flex-1"
              } ${allowLogoOverflow ? "overflow-visible" : "overflow-hidden"} ${brandJustifyClass}`}
              style={allowLogoOverflow ? undefined : { maxHeight: `${headerInnerMaxHeight}px` }}
            >
              <div
                className={`flex min-w-0 items-center gap-2 ${
                  allowLogoOverflow ? "overflow-visible" : "overflow-hidden"
                }`}
                style={{
                  transform: `translateX(${logoOffsetX}px)`,
                  backgroundColor: logoFrameBgColor || undefined,
                  padding: logoFramePaddingPx ? `${logoFramePaddingPx}px` : undefined,
                  borderRadius: `${logoRadiusPx}px`,
                }}
              >
                {showHeaderLogo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={activeHeaderLogo}
                    alt={settings.siteName}
                    style={{
                      height: `${logoSize}px`,
                      maxHeight: allowLogoOverflow ? undefined : `${headerLogoMaxHeight}px`,
                      maxWidth: allowLogoOverflow ? "none" : "100%",
                      width: "auto",
                      borderRadius: `${logoRadiusPx}px`,
                    }}
                    className="shrink-0 object-contain"
                  />
                ) : null}
                {showHeaderBrandText ? (
                  <span
                    style={{
                      color: siteNameColor,
                      fontSize: `${
                        allowLogoOverflow
                          ? siteNameSize
                          : Math.min(siteNameSize, Math.max(24, headerHeightPx - 8))
                      }px`,
                    }}
                    className={`${
                      allowLogoOverflow ? "whitespace-nowrap" : "truncate"
                    } font-black tracking-widest uppercase`}
                  >
                    {settings.siteName}
                  </span>
                ) : null}
              </div>
            </div>

            {/* الصفحات الرئيسية بين اللوجو وأزرار السلة والحساب (وضع inline) */}
            {heroActionsPlacement === "inline" && visibleNavItems.length > 0 ? (
              <div className={`order-3 flex w-full min-w-0 flex-1 lg:order-none lg:w-auto ${navJustifyClass}`}>
                {navPillsBlock}
              </div>
            ) : null}

            {/* أزرار الحساب والسلة واللغة + أيقونات التواصل الاجتماعي أسفلها */}
            <div className="flex flex-col items-end gap-1.5">
              <div
                className="flex flex-wrap items-center gap-2 rounded-full border border-white/10 px-2 py-1"
                style={{ backgroundColor: accountCartBarColor }}
              >
                {headerButtonOrder
                  .filter((actionId) => !hiddenHeaderButtons.includes(actionId))
                  .map((actionId) => {
                    if (actionId === "language") {
                      return (
                        <label
                          key="language"
                          title={t("languageLabel")}
                          className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-3 py-2 text-xs font-bold text-white transition hover:border-white/40"
                        >
                          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-current opacity-80" aria-hidden="true">
                            <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm6.92 6h-2.95a15.6 15.6 0 0 0-1.4-3.6A8.02 8.02 0 0 1 18.92 8ZM12 4.06c.7.9 1.28 2.02 1.66 3.94h-3.32c.38-1.92.96-3.04 1.66-3.94ZM4.26 14a7.9 7.9 0 0 1 0-4h3.38a17.3 17.3 0 0 0 0 4H4.26Zm.82 2h2.95c.32 1.3.8 2.52 1.4 3.6A8.02 8.02 0 0 1 5.08 16Zm2.95-8H5.08a8.02 8.02 0 0 1 4.35-3.6A15.6 15.6 0 0 0 8.03 8ZM12 19.94c-.7-.9-1.28-2.02-1.66-3.94h3.32c-.38 1.92-.96 3.04-1.66 3.94ZM14.04 14h-4.08a15.4 15.4 0 0 1 0-4h4.08a15.4 15.4 0 0 1 0 4Zm.53 5.6c.6-1.08 1.08-2.3 1.4-3.6h2.95a8.02 8.02 0 0 1-4.35 3.6ZM16.36 14a17.3 17.3 0 0 0 0-4h3.38a7.9 7.9 0 0 1 0 4h-3.38Z" />
                          </svg>
                          <select
                            aria-label={t("languageLabel")}
                            value={lang}
                            onChange={(e) => {
                              const next = e.target.value as Language;
                              saveLanguage(next);
                              setLang(next);
                            }}
                            className="cursor-pointer bg-transparent text-xs font-bold text-white outline-none [&>option]:bg-[#12141a] [&>option]:text-white"
                          >
                            {LANGUAGES.map((l) => (
                              <option key={l.code} value={l.code}>
                                {l.nativeLabel}
                              </option>
                            ))}
                          </select>
                        </label>
                      );
                    }
                    if (actionId === "account") {
                      return (
                        <button
                          key="account"
                          onClick={() => setIsAccountOpen(true)}
                          aria-label={dx.accountButtonLabel}
                          title={dx.accountButtonLabel}
                          style={{
                            backgroundColor: accountBtnBg,
                            color: accountButtonTextColor,
                            borderRadius: `${accountButtonRadiusPx}px`,
                          }}
                          className="flex items-center gap-2 border border-white/15 px-4 py-2 text-sm font-bold transition hover:brightness-110"
                        >
                          {dt.accountIconMode !== "text" && (
                            <ButtonIcon
                              customUrl={dt.accountIconUrl}
                              sizePx={dt.accountIconSizePx}
                              label={dx.accountButtonLabel}
                              fallback={(size) => <AccountIcon sizePx={size} />}
                            />
                          )}
                          {dt.accountIconMode !== "icon" && <span>{dx.accountButtonLabel}</span>}
                          {customer ? (
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-black text-black">
                              {customer.name.trim().charAt(0) || "•"}
                            </span>
                          ) : null}
                        </button>
                      );
                    }
                    if (activeTab !== "store") return null;
                    return (
                      <button
                        key="cart"
                        onClick={() => setIsCartOpen(true)}
                        aria-label={dx.cartButtonLabel}
                        title={dx.cartButtonLabel}
                        style={{
                          backgroundColor: cartBtnBg,
                          color: cartText || "#ffffff",
                          borderRadius: `${cartButtonRadiusPx}px`,
                        }}
                        className="flex items-center gap-2.5 border border-white/15 px-5 py-2 text-sm font-bold transition hover:brightness-110"
                      >
                        {dt.cartIconMode !== "text" && (
                          <ButtonIcon
                            customUrl={dt.cartIconUrl}
                            sizePx={dt.cartIconSizePx}
                            label={dx.cartButtonLabel}
                            fallback={(size) => <CartIcon sizePx={size} />}
                          />
                        )}
                        {dt.cartIconMode !== "icon" && <span>{dx.cartButtonLabel}</span>}
                        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-white px-2 text-xs font-black text-zinc-950">
                          {cartCount}
                        </span>
                      </button>
                    );
                  })}
              </div>

              {/* أيقونات صفحات التواصل الاجتماعي أسفل السلة والحساب */}
              {showHeaderSocialIcons && channels.length > 0 ? (
                <div className="flex items-center gap-1.5 px-1">
                  {channels.map((ch) => (
                    <a
                      key={`hdr-soc-${ch.key}`}
                      href={ch.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={ch.name}
                      aria-label={ch.name}
                      className={`flex items-center justify-center rounded-full border p-1.5 transition hover:scale-105 ${ch.boxClass}`}
                    >
                      {ch.customIcon && isSafeImageUrl(ch.customIcon) ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ch.customIcon}
                          alt={ch.name}
                          style={{ width: headerSocialIconSizePx, height: headerSocialIconSizePx }}
                          className="shrink-0 object-contain"
                        />
                      ) : (
                        ch.headerIcon
                      )}
                    </a>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          {/* شريط التبويبات + البحث الشامل في الموقع */}
          {heroActionsPlacement === "header" || heroActionsPlacement === "inline" ? (
            <div className="mt-2.5">{headerNavBlock}</div>
          ) : null}
        </div>
      </header>

      {announcementIsBelowHeader ? announcementBar : null}

      {heroActionsPlacement === "below-header" ? (
        <div className="relative z-20 border-b border-white/10 bg-black/30 backdrop-blur-xl">
          <div className="mx-auto max-w-6xl px-5 py-2.5">{headerNavBlock}</div>
        </div>
      ) : null}

      <main className="relative z-10 mx-auto max-w-6xl px-5 py-10">
        {activeTab === "store" ? (
          <section>
            <BiboStoreCatalog
              filtersLayout={catalogFiltersLayout}
              catalogColumns={catalogColumns}
              panelOpacity={catalogPanelOpacity}
              theme={storeTheme}
              texts={storeTexts}
              search={searchQuery}
              onSearchChange={setSearchQuery}
              categories={categories}
              categoryTree={categoryTree}
              categoriesDisplay={storeTheme.categoriesDisplay}
              sectionOrder={storeTheme.storeSectionOrder}
              hiddenSections={storeTheme.hiddenStoreSections}
              favoriteIds={favorites}
              onToggleFavorite={handleToggleCatalogFavorite}
              onSelectProduct={handleSelectCatalogProduct}
            />
          </section>
        ) : (
          <section className="mx-auto max-w-2xl space-y-6">
            {visibleMaintenanceSections.map((id) => (
              <React.Fragment key={id}>{maintenanceSectionNodes[id]}</React.Fragment>
            ))}
          </section>
        )}
      </main>

      {previewProduct && (
        <div
          onClick={() => setPreviewProduct(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: surfaceColor, color: textColor }}
            className="max-h-[92vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl border border-white/15 p-4"
          >
            {(() => {
              const gallery = getProductImages(previewProduct);
              const safeIndex = Math.min(previewImageIndex, gallery.length - 1);
              const safeVideo =
                previewProduct.videoUrl && isSafeMediaUrl(previewProduct.videoUrl)
                  ? previewProduct.videoUrl
                  : "";
              const embedUrl = safeVideo ? getVideoEmbedUrl(safeVideo) : null;
              return (
                <div className="space-y-3">
                  <div className="relative overflow-hidden rounded-xl bg-black">
                    {previewShowVideo && safeVideo ? (
                      embedUrl ? (
                        <iframe
                          src={embedUrl}
                          title={previewProduct.name}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="h-[55vh] max-h-[55vh] w-full rounded-xl border-0"
                        />
                      ) : (
                        <video
                          src={safeVideo}
                          controls
                          playsInline
                          className="max-h-[55vh] w-full rounded-xl bg-black object-contain"
                        />
                      )
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={gallery[safeIndex] || FALLBACK_IMAGE}
                        alt={previewProduct.name}
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_IMAGE;
                        }}
                        className="max-h-[55vh] w-full rounded-xl bg-black object-contain"
                      />
                    )}
                    {!previewShowVideo && gallery.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => setPreviewImageIndex((safeIndex - 1 + gallery.length) % gallery.length)}
                          aria-label={t("previousImage")}
                          className="absolute start-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/65 text-lg text-white hover:bg-black/85"
                        >
                          ‹
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewImageIndex((safeIndex + 1) % gallery.length)}
                          aria-label={t("nextImage")}
                          className="absolute end-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/65 text-lg text-white hover:bg-black/85"
                        >
                          ›
                        </button>
                        <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/75 px-2.5 py-0.5 text-[10px] font-bold text-white">
                          {safeIndex + 1} / {gallery.length}
                        </span>
                      </>
                    )}
                  </div>
                  {(gallery.length > 1 || safeVideo) && (
                    <div className="flex flex-wrap gap-2">
                      {gallery.map((src, idx) => (
                        <button
                          key={`${idx}-${src.slice(0, 20)}`}
                          type="button"
                          onClick={() => {
                            setPreviewImageIndex(idx);
                            setPreviewShowVideo(false);
                          }}
                          style={{
                            borderColor:
                              !previewShowVideo && safeIndex === idx ? accentBadge : "transparent",
                          }}
                          className={`overflow-hidden rounded-lg border-2 transition ${
                            !previewShowVideo && safeIndex === idx ? "" : "opacity-70 hover:opacity-100"
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={src} alt="" className="h-14 w-14 object-cover" />
                        </button>
                      ))}
                      {safeVideo && (
                        <button
                          type="button"
                          onClick={() => setPreviewShowVideo(true)}
                          style={{
                            borderColor: previewShowVideo ? accentBadge : "transparent",
                          }}
                          className={`flex h-14 w-14 items-center justify-center rounded-lg border-2 bg-zinc-900 text-[10px] font-black text-white transition ${
                            previewShowVideo ? "" : "opacity-75 hover:opacity-100"
                          }`}
                        >
                          {t("productVideoBadge")}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}
            <div className="flex items-center justify-between gap-4 border-t border-white/10 pt-4">
              <div>
                <h3 style={{ color: textColor }} className="text-lg font-bold">
                  {previewProduct.name}
                </h3>
                <p style={{ color: mutedTextColor }} className="text-base font-semibold">
                  {getEffectiveProductPrice(previewProduct)} {dx.priceCurrency}
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleToggleFavoriteId(previewProduct.id)}
                  aria-pressed={favorites.includes(previewProduct.id)}
                  aria-label={favorites.includes(previewProduct.id) ? "إزالة من المفضلة" : "أضف إلى المفضلة"}
                  className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${
                    favorites.includes(previewProduct.id)
                      ? "border-rose-400/60 bg-rose-500/20 text-rose-300"
                      : "border-white/15 bg-white/5 text-zinc-300 hover:border-rose-400/40 hover:text-rose-200"
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4 w-4"
                    fill={favorites.includes(previewProduct.id) ? "currentColor" : "none"}
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                  </svg>
                </button>
                <button
                  disabled={
                    typeof previewProduct.quantity === "number" && previewProduct.quantity <= 0
                  }
                  onClick={() => {
                    handleAddToCart(previewProduct);
                    setPreviewProduct(null);
                  }}
                  style={{ backgroundColor: buttonBg, color: buttonText }}
                  className="rounded-full px-5 py-2 text-sm font-bold transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {typeof previewProduct.quantity === "number" && previewProduct.quantity <= 0
                    ? dx.unavailableLabel
                    : dx.addToCartLabel}
                </button>
                <button
                  onClick={() => setPreviewProduct(null)}
                  style={{ color: mutedTextColor }}
                  className="rounded-full border border-white/15 px-4 py-2 text-sm hover:bg-white/10"
                >
                  {dx.closeLabel}
                </button>
              </div>
            </div>
            {(() => {
              const recs = getRecommendationsForProduct(previewProduct.id);
              if (recs.length === 0) return null;
              const merchSettings = getMerchSettings();
              return (
                <div className="space-y-2 rounded-xl border border-white/10 bg-black/20 p-3">
                  <p style={{ color: textColor }} className="text-xs font-extrabold">
                    {saasLabel("recommendations", lang)}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {recs.map((rec) => {
                      const target = products.find((p) => p.id === rec.productId);
                      if (!target) return null;
                      return (
                        <button
                          key={rec.productId}
                          type="button"
                          onClick={() => setPreviewProduct(target)}
                          className="max-w-full rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-start text-[11px] transition hover:bg-white/10"
                        >
                          <span style={{ color: textColor }} className="block truncate font-bold">
                            {rec.productName}
                          </span>
                          <span style={{ color: mutedTextColor }} className="mt-0.5 block">
                            {rec.price} {dx.priceCurrency}
                            {merchSettings.showReasons ? ` • ${rec.reason}` : ""}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
            <ProductReviewsSection
              productId={previewProduct.id}
              texts={dx}
              customer={customer}
              onRequireLogin={() => {
                setPreviewProduct(null);
                setIsAccountOpen(true);
              }}
            />
          </div>
        </div>
      )}

      {activeTab === "store" && isCartOpen && (
        <div
          onClick={() => setIsCartOpen(false)}
          className="fixed inset-0 z-40 flex justify-end bg-black/70 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: cartBg || surfaceColor,
              color: cartText || textColor,
            }}
            className="flex h-full w-full max-w-sm flex-col justify-between border-r border-white/10 p-6"
          >
            <div>
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <h2 style={{ color: cartText || textColor }} className="text-xl font-extrabold">
                  {dx.cartTitle}
                </h2>
                <button
                  onClick={() => setIsCartOpen(false)}
                  className="text-sm font-semibold opacity-70 hover:opacity-100"
                >
                  {dx.closeLabel}
                </button>
              </div>

              {cart.length === 0 ? (
                <p style={{ color: mutedTextColor }} className="mt-6 text-base">
                  {dx.cartEmptyText}
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {cart.map(({ product, qty }) => {
                    const unitPrice = getEffectiveProductPrice(product);
                    return (
                      <li
                        key={product.id}
                        style={{ backgroundColor: surfaceColor, color: textColor }}
                        className="rounded-xl border border-white/10 p-4 text-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p style={{ color: textColor }} className="text-base font-bold">
                              {product.name}
                            </p>
                            <p style={{ color: mutedTextColor }} className="mt-0.5 text-sm">
                              {unitPrice} {dx.priceCurrency} {dx.perPieceLabel}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveFromCart(product.id)}
                            className="rounded-full border border-rose-500/35 px-3 py-1 text-xs font-bold text-rose-300 transition hover:bg-rose-500/10"
                          >
                            {dx.removeLabel}
                          </button>
                        </div>

                        <div className="mt-3.5 flex items-center justify-between border-t border-white/10 pt-3">
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => handleUpdateQty(product.id, -1)}
                              style={{ color: textColor, backgroundColor: "rgba(255,255,255,0.04)" }}
                              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 text-sm font-bold transition hover:border-white/40"
                              aria-label={t("decreaseQty")}
                            >
                              −
                            </button>
                            <span style={{ color: textColor }} className="min-w-6 text-center font-mono text-sm font-bold">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUpdateQty(product.id, 1)}
                              style={{ color: textColor, backgroundColor: "rgba(255,255,255,0.04)" }}
                              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 text-sm font-bold transition hover:border-white/40"
                              aria-label={t("increaseQty")}
                            >
                              +
                            </button>
                          </div>
                          <span style={{ color: textColor }} className="text-base font-extrabold">
                            {qty * unitPrice} {dx.priceCurrency}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {cartRecommendations.length > 0 && (
                <div className="mt-4 space-y-2 rounded-xl border border-white/10 bg-black/20 p-3">
                  <p style={{ color: cartText || textColor }} className="text-xs font-extrabold">
                    {saasLabel("recommendations", lang)}
                  </p>
                  <div className="space-y-1.5">
                    {cartRecommendations.map(({ rec }) => (
                      <button
                        key={rec.productId}
                        type="button"
                        onClick={() => {
                          const target = products.find((p) => p.id === rec.productId);
                          if (target) {
                            setIsCartOpen(false);
                            setPreviewProduct(target);
                          }
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-start text-[11px] transition hover:bg-white/10"
                      >
                        <span style={{ color: textColor }} className="min-w-0 flex-1 truncate font-bold">
                          {rec.productName}
                        </span>
                        <span style={{ color: mutedTextColor }} className="shrink-0">
                          {rec.price} {dx.priceCurrency}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-white/10 pt-4">
              {!customer && cart.length > 0 && (
                <p
                  style={{ backgroundColor: "rgba(255,255,255,0.04)", color: mutedTextColor }}
                  className="mb-3 rounded-xl border border-white/10 px-3 py-2 text-[11px]"
                >
                  {t("orderGuestHint")}{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setIsCartOpen(false);
                      setIsAccountOpen(true);
                    }}
                    style={{ color: textColor }}
                    className="font-bold underline"
                  >
                    {dx.accountLoginTitle}
                  </button>
                </p>
              )}
              {lastOrder && cart.length === 0 && (
                <div className="mb-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-200">
                  <p className="font-bold">
                    {t("orderRecordedTitle")}:{" "}
                    <span className="font-mono" dir="ltr">
                      {lastOrder.orderNumber}
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCartOpen(false);
                      setIsAccountOpen(true);
                    }}
                    style={{ color: textColor }}
                    className="mt-1 font-bold underline"
                  >
                    {t("viewMyOrders")}
                  </button>
                </div>
              )}
              <label style={{ color: mutedTextColor }} className="mb-2 block text-xs font-semibold">
                {t("paymentMethodLabel")}
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  style={{ backgroundColor: surfaceColor, color: textColor }}
                  className="mt-1 w-full rounded-xl border border-white/15 px-3 py-2.5 text-sm outline-none focus:border-white/40"
                >
                  <option value="cash_on_delivery">{t("paymentCashOnDelivery")}</option>
                  <option value="bank_transfer">{t("paymentBankTransfer")}</option>
                  <option value="vodafone_cash">{t("paymentVodafoneCash")}</option>
                  <option value="instapay">{t("paymentInstapay")}</option>
                  <option value="whatsapp">{t("paymentWhatsapp")}</option>
                </select>
              </label>
              {cart.length > 0 && (
                <div className="mb-2 space-y-1 text-[11px] font-semibold">
                  <div className="flex items-center justify-between gap-2">
                    <span style={{ color: mutedTextColor }}>{saasLabel("subtotal", lang)}</span>
                    <span style={{ color: textColor }}>
                      {cartSubtotal} {dx.priceCurrency}
                    </span>
                  </div>
                  {taxRegion && taxRatePct > 0 && (
                    <div className="flex items-center justify-between gap-2">
                      <span style={{ color: mutedTextColor }}>
                        {saasLabel("tax", lang)} ({taxRatePct}%
                        {taxConfig.pricesIncludeTax ? ` ${saasLabel("taxIncluded", lang)}` : ""})
                      </span>
                      <span style={{ color: textColor }}>
                        {cartTax} {dx.priceCurrency}
                      </span>
                    </div>
                  )}
                </div>
              )}
              <div
                style={{ color: cartText || textColor }}
                className="flex items-center justify-between text-lg font-extrabold"
              >
                <span>{dx.cartTotalLabel}</span>
                <span>
                  {cartTotal} {dx.priceCurrency}
                </span>
              </div>
              <button
                disabled={cart.length === 0}
                onClick={handleCheckoutWhatsApp}
                style={{ backgroundColor: buttonBg, color: buttonText }}
                className="mt-3.5 w-full rounded-full py-3 text-sm font-extrabold transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-35"
              >
                {dx.checkoutWhatsAppLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {isAccountOpen && (
        <CustomerPanel
          theme={{
            surfaceColor,
            textColor,
            mutedTextColor,
            accentColor: accentBadge,
            buttonBgColor: buttonBg,
            buttonTextColor: buttonText,
          }}
          texts={dx}
          products={products}
          lang={lang}
          onClose={() => setIsAccountOpen(false)}
          onCustomerChange={(next) => {
            setCustomer(next);
            setFavorites(getFavoriteIds(next?.id ?? null));
          }}
          onSelectProduct={(p) => setPreviewProduct(p)}
          onAddToCart={handleAddToCart}
        />
      )}
    </div>
  );
}
