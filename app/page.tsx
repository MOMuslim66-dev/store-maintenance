"use client";

import React, { useEffect, useMemo, useState } from "react";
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
  getEffectiveProductPrice,
  getIntroConfig,
  getProducts,
  getSiteSettings,
} from "@/lib/storeStorage";
import {
  BRANDING_FONT_CSS,
  BrandingLayoutConfig,
  DEFAULT_BRANDING_LAYOUT,
  getBrandingLayout,
} from "@/lib/staffSystem";

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=900&q=80";

const DESIGN_EXT_KEY = "bebo_masr_design_studio_v1";
const INTRO_SESSION_KEY = "bebo_masr_intro_seen_v1";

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
  headerStripColor?: string;
  announcementStripColor?: string;
  announcementText?: string;
  cartBgColor?: string;
  cartTextColor?: string;
  iconAccentColor?: string;
  bgContrast?: number;
  bgDimness?: number;
  bgBlurPx?: number;
  customFonts?: CustomFontAsset[];
}

const CONTACT_INFO = {
  whatsappNumber: "201000000000",
  email: "center@example.com",
  instagram: "https://instagram.com/your_center",
  tiktok: "https://tiktok.com/@your_center",
};

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
      <path d="M20.52 3.48A11.82 11.82 0 0 0 12.06 0C5.48 0 .12 5.35.12 11.93c0 2.1.55 4.15 1.6 5.96L0 24l6.28-1.65a11.9 11.9 0 0 0 5.77 1.47h.01c6.58 0 11.93-5.35 11.93-11.93 0-3.19-1.24-6.19-3.47-8.41ZM12.06 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.73.98 1-3.63-.24-.37a9.86 9.86 0 0 1-1.51-5.25c0-5.45 4.44-9.88 9.9-9.88 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.89 7c0 5.45-4.44 9.87-9.9 9.87Zm5.43-7.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.05 1.02-1.05 2.5s1.07 2.9 1.22 3.1c.15.2 2.11 3.22 5.11 4.52.71.31 1.27.49 1.7.63.72.23 1.37.2 1.89.12.58-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

function EmailIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
      <path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2Zm0 4-8 5-8-5V6l8 5 8-5v2Z" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
      <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2Zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5Zm8.93 1.35a1.13 1.13 0 1 1 0 2.26 1.13 1.13 0 0 1 0-2.26ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 1.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4Z" />
    </svg>
  );
}

function TikTokIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1.04-.1Z" />
    </svg>
  );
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

export default function StoreAndMaintenancePage() {
  const [activeTab, setActiveTab] = useState<"store" | "maintenance">("store");

  const [settings, setSettings] = useState<SiteSettings>({
    siteName: "BEBO MASR",
    bgImage: DEFAULT_BG_IMAGE,
    fontFamily: "cairo",
    fontSize: "md",
  });
  const [branding, setBranding] = useState<BrandingLayoutConfig>(DEFAULT_BRANDING_LAYOUT);
  const [designExt, setDesignExt] = useState<PublicDesignExt>({});
  const [introConfig, setIntroConfig] = useState<IntroConfig>(DEFAULT_INTRO_CONFIG);
  const [announcement, setAnnouncement] = useState<AnnouncementConfig>(DEFAULT_ANNOUNCEMENT_CONFIG);
  const [showIntro, setShowIntro] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("الكل");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [cart, setCart] = useState<{ product: Product; qty: number }[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);

  const [ticketInput, setTicketInput] = useState("");
  const [currentTicket, setCurrentTicket] = useState<Ticket | null>(null);
  const [notFoundId, setNotFoundId] = useState<string | null>(null);

  useEffect(() => {
    const loadStore = () => {
      const loadedSettings = getSiteSettings();
      const loadedBranding = getBrandingLayout();
      const loadedExt = readDesignExt();
      const loadedIntro = getIntroConfig();
      const loadedAnnouncement = getAnnouncementConfig();
      const loadedProducts = getProducts();
      const loadedCategories = getCategories();

      setSettings(loadedSettings);
      setBranding(loadedBranding);
      setDesignExt(loadedExt);
      setIntroConfig(loadedIntro);
      setAnnouncement(loadedAnnouncement);
      setProducts(loadedProducts);
      setCategories(loadedCategories);
      setSelectedCategory((prev) =>
        prev === "الكل" || loadedCategories.includes(prev) ? prev : "الكل"
      );

      if (loadedIntro.enabled) {
        const seen =
          typeof window !== "undefined" &&
          window.sessionStorage.getItem(INTRO_SESSION_KEY) === "1";
        if (!loadedIntro.showOncePerSession || !seen) {
          setShowIntro(true);
        }
      }
    };

    loadStore();
    window.addEventListener("storage", loadStore);
    window.addEventListener("store-updated", loadStore);
    window.addEventListener("design-ext-updated", loadStore);
    return () => {
      window.removeEventListener("storage", loadStore);
      window.removeEventListener("store-updated", loadStore);
      window.removeEventListener("design-ext-updated", loadStore);
    };
  }, []);

  useEffect(() => {
    if (!showIntro || !introConfig.enabled) return;
    const targetMatches =
      introConfig.target === "both" || introConfig.target === activeTab;
    if (!targetMatches) {
      setShowIntro(false);
      return;
    }
    const duration = Math.max(800, Number(introConfig.durationMs) || 2500);
    const timer = window.setTimeout(() => {
      dismissIntro();
    }, duration);
    return () => window.clearTimeout(timer);
  }, [showIntro, introConfig, activeTab]);

  const dismissIntro = () => {
    setShowIntro(false);
    if (typeof window !== "undefined" && introConfig.showOncePerSession) {
      window.sessionStorage.setItem(INTRO_SESSION_KEY, "1");
    }
  };

  const visibleProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat =
        selectedCategory === "الكل" || !selectedCategory || p.category === selectedCategory;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, selectedCategory, searchQuery]);

  const handleAddToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [...prev, { product, qty: 1 }];
    });
  };

  const handleUpdateQty = (productId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId ? { ...item, qty: item.qty + delta } : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  const handleRemoveFromCart = (productId: number) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const cartTotal = cart.reduce(
    (sum, item) => sum + getEffectiveProductPrice(item.product) * item.qty,
    0
  );

  const handleCheckoutWhatsApp = () => {
    if (cart.length === 0) return;
    const lines = cart.map(
      ({ product, qty }) =>
        `- ${product.name} × ${qty} = ${getEffectiveProductPrice(product) * qty} ج.م`
    );
    const msg = encodeURIComponent(
      `طلب جديد من ${settings.siteName}:\n${lines.join("\n")}\nالإجمالي: ${cartTotal} ج.م`
    );
    window.open(
      `https://wa.me/${CONTACT_INFO.whatsappNumber}?text=${msg}`,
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
    } else {
      setCurrentTicket(null);
      setNotFoundId(key);
    }
  };

  const ticketRef = currentTicket?.id ?? notFoundId ?? "عام";
  const deviceRef = currentTicket?.device ?? "استفسار صيانة";
  const whatsappText = encodeURIComponent(
    `أهلاً، أستفسر عن الصيانة (${ticketRef}) - ${deviceRef}`
  );

  const channels = [
    {
      name: "واتساب",
      subtitle: "مراسلة فورية",
      href: `https://wa.me/${CONTACT_INFO.whatsappNumber}?text=${whatsappText}`,
      icon: <WhatsAppIcon />,
      boxClass: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
      hoverClass: "hover:border-emerald-400/60 hover:bg-emerald-500/10",
    },
    {
      name: "إيميل",
      subtitle: "دعم رسمي",
      href: `mailto:${CONTACT_INFO.email}?subject=صيانة ${ticketRef}`,
      icon: <EmailIcon />,
      boxClass: "bg-sky-500/15 text-sky-400 border-sky-500/30",
      hoverClass: "hover:border-sky-400/60 hover:bg-sky-500/10",
    },
    {
      name: "إنستجرام",
      subtitle: "صفحة المركز",
      href: CONTACT_INFO.instagram,
      icon: <InstagramIcon />,
      boxClass: "bg-pink-500/15 text-pink-400 border-pink-500/30",
      hoverClass: "hover:border-pink-400/60 hover:bg-pink-500/10",
    },
    {
      name: "تيك توك",
      subtitle: "فيديوهات الصيانة",
      href: CONTACT_INFO.tiktok,
      icon: <TikTokIcon />,
      boxClass: "bg-cyan-400/15 text-cyan-300 border-cyan-400/30",
      hoverClass: "hover:border-cyan-300/60 hover:bg-cyan-400/10",
    },
  ];

  const allCategoryButtons = ["الكل", ...categories];

  const categoriesBar = (
    <div className="rounded-2xl border border-white/15 bg-[#12141a]/90 p-3 backdrop-blur-xl">
      <p className="px-3 py-2 text-xs font-extrabold tracking-wider text-zinc-400">
        الأقسام
      </p>
      <div
        className={`flex gap-2 overflow-x-auto pb-1 ${
          branding.categoriesPosition === "top"
            ? "lg:flex-col lg:overflow-visible lg:pb-0"
            : "flex-wrap"
        }`}
      >
        {allCategoryButtons.map((category) => {
          const active = selectedCategory === category;
          const count =
            category === "الكل"
              ? products.length
              : products.filter((p) => p.category === category).length;
          const catStyle = branding.categoryStyles?.[category];
          return (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              style={
                !active && catStyle
                  ? {
                      fontFamily: BRANDING_FONT_CSS[catStyle.fontFamily],
                      color: catStyle.color,
                    }
                  : undefined
              }
              className={`flex shrink-0 items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-extrabold transition ${
                active
                  ? "bg-white text-zinc-950 shadow-lg shadow-white/10"
                  : "border border-white/5 bg-white/[0.03] text-zinc-200 hover:border-white/20 hover:bg-white/[0.08]"
              }`}
            >
              <span>{category}</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  active ? "bg-zinc-950/15 text-zinc-950" : "bg-white/10 text-zinc-300"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const productsGrid =
    visibleProducts.length === 0 ? (
      <div className="rounded-2xl border border-white/10 bg-[#12141a]/90 p-12 text-center text-zinc-300 backdrop-blur-sm">
        لا توجد منتجات مطابقة للبحث أو القسم المختار.
      </div>
    ) : (
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {visibleProducts.map((product) => {
          const finalPrice = getEffectiveProductPrice(product);
          const hasDiscount = finalPrice < product.price;
          const outOfStock = typeof product.quantity === "number" && product.quantity <= 0;

          return (
            <article
              key={product.id}
              style={{ borderRadius: `${branding.cardRadiusPx}px` }}
              className="group flex flex-col overflow-hidden border border-white/10 bg-[#12141a]/90 backdrop-blur-sm transition-all duration-300 hover:border-white/25"
            >
              <button
                type="button"
                onClick={() => setPreviewProduct(product)}
                style={{ height: `${branding.productImageHeightPx}px` }}
                className="relative block w-full overflow-hidden bg-zinc-950 text-right"
                aria-label={`معاينة ${product.name}`}
              >
                <img
                  src={product.image || FALLBACK_IMAGE}
                  alt={product.name}
                  onError={(e) => {
                    e.currentTarget.src = FALLBACK_IMAGE;
                  }}
                  style={{ objectFit: branding.imageFit }}
                  className="h-full w-full transition-transform duration-700 ease-out group-hover:scale-110"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                {hasDiscount && (
                  <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-emerald-500 px-3 py-1 text-xs font-black text-zinc-950">
                    خصم
                  </span>
                )}
                <span className="pointer-events-none absolute right-3 bottom-3 rounded-full border border-white/15 bg-black/75 px-3.5 py-1 text-xs font-semibold text-white backdrop-blur-md">
                  معاينة
                </span>
              </button>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-400">
                      {product.category}
                    </span>
                    {typeof product.quantity === "number" && (
                      <span
                        className={`text-xs font-bold ${
                          outOfStock ? "text-rose-400" : "text-zinc-400"
                        }`}
                      >
                        {outOfStock ? "نفد المخزون" : `متاح: ${product.quantity}`}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1.5 text-xl font-bold text-white">{product.name}</h2>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-extrabold text-white">
                      {finalPrice} ج.م
                    </span>
                    {hasDiscount && (
                      <span className="text-xs text-zinc-500 line-through">
                        {product.price} ج.م
                      </span>
                    )}
                  </div>
                  <button
                    disabled={outOfStock}
                    onClick={() => handleAddToCart(product)}
                    className="rounded-full bg-white px-5 py-2 text-sm font-bold text-zinc-950 transition hover:bg-zinc-200 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {outOfStock ? "غير متاح" : "أضف للسلة"}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    );

  const bgBlur = designExt.bgBlurPx ?? branding.bgBlurPx;
  const bgContrast = designExt.bgContrast ?? branding.bgContrast;
  const bgDimness = designExt.bgDimness ?? 0.65;

  const marqueeText = announcement.enabled
    ? announcement.text.trim()
    : designExt.announcementText?.trim() || "";
  const marqueeSpeed = Math.max(6, Number(announcement.speedSeconds) || 18);

  return (
    <div
      dir="rtl"
      style={{
        fontFamily:
          BRANDING_FONT_CSS[branding.fontFamily] || FONT_FAMILY_MAP[settings.fontFamily],
        fontSize: FONT_SIZE_MAP[settings.fontSize],
      }}
      className="relative min-h-screen overflow-x-hidden bg-[#0b0c10] text-zinc-100 selection:bg-zinc-100 selection:text-zinc-950"
    >
      <style>{`
        @keyframes beboMarqueeRtl {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        @keyframes beboFatakatColors {
          0%, 100% { filter: hue-rotate(0deg) saturate(1.2); }
          50% { filter: hue-rotate(140deg) saturate(1.5); }
        }
        .bebo-marquee-track {
          display: inline-block;
          white-space: nowrap;
          animation: beboMarqueeRtl linear infinite;
        }
        .bebo-fatakat-blink {
          animation: beboFatakatColors 2.4s ease-in-out infinite;
        }
      `}</style>

      {Array.isArray(designExt.customFonts) && designExt.customFonts.length > 0 && (
        <style>{`
          ${designExt.customFonts
            .map(
              (f) => `
            @font-face {
              font-family: '${f.name.replace(/'/g, "")}';
              src: url('${f.urlOrData}');
              font-display: swap;
            }
          `
            )
            .join("\n")}
        `}</style>
      )}

      {showIntro && introConfig.enabled && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#07080b]/95 p-6 backdrop-blur-xl">
          <div className="w-full max-w-lg rounded-3xl border border-white/15 bg-[#12141a] p-8 text-center shadow-2xl">
            {introConfig.mediaUrl && (
              <img
                src={introConfig.mediaUrl}
                alt={introConfig.title}
                className="mx-auto mb-6 h-36 w-auto rounded-2xl object-contain"
              />
            )}
            <p className="text-xs font-bold tracking-[0.2em] text-zinc-400 uppercase">
              {settings.siteName}
            </p>
            <h2 className="mt-2 text-3xl font-black text-white">{introConfig.title}</h2>
            {introConfig.subtitle && (
              <p className="mt-3 text-base text-zinc-300">{introConfig.subtitle}</p>
            )}
            <button
              type="button"
              onClick={dismissIntro}
              className="mt-7 rounded-full bg-white px-8 py-3 text-sm font-black text-zinc-950 transition hover:bg-zinc-200"
            >
              {introConfig.ctaLabel || "دخول"}
            </button>
          </div>
        </div>
      )}

      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <img
          src={settings.bgImage || DEFAULT_BG_IMAGE}
          alt=""
          aria-hidden="true"
          onError={(e) => {
            e.currentTarget.src = DEFAULT_BG_IMAGE;
          }}
          style={{
            opacity: branding.bgOpacity,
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

      {marqueeText && (
        <div
          style={{
            backgroundColor: announcement.enabled
              ? announcement.bgColor || "#18181b"
              : designExt.announcementStripColor || "#18181b",
            color: announcement.enabled ? announcement.textColor || "#ffffff" : "#ffffff",
          }}
          className={`relative z-30 overflow-hidden border-b border-white/10 px-4 py-2 text-xs font-bold ${
            announcement.enabled && announcement.blinkColors ? "bebo-fatakat-blink" : ""
          }`}
        >
          <div
            style={{ animationDuration: `${marqueeSpeed}s` }}
            className="bebo-marquee-track"
          >
            {marqueeText}
          </div>
        </div>
      )}

      <header
        style={{ backgroundColor: designExt.headerStripColor || "rgba(11, 12, 16, 0.8)" }}
        className="sticky top-0 z-30 border-b border-white/10 backdrop-blur-xl"
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <div className="flex flex-wrap items-center gap-5">
            {designExt.useLogoInsteadOfName && designExt.logoUrl ? (
              <img
                src={designExt.logoUrl}
                alt={settings.siteName}
                className="h-9 w-auto max-w-[160px] object-contain"
              />
            ) : (
              <span
                style={{ color: designExt.siteNameColor || "#ffffff" }}
                className="text-lg font-black tracking-widest uppercase sm:text-xl"
              >
                {settings.siteName}
              </span>
            )}
            <nav className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] p-1">
              <button
                onClick={() => setActiveTab("store")}
                className={`rounded-full px-5 py-2 text-sm font-bold transition ${
                  activeTab === "store"
                    ? "bg-white text-zinc-950"
                    : "text-zinc-300 hover:text-white"
                }`}
              >
                المتجر
              </button>
              <button
                onClick={() => {
                  setActiveTab("maintenance");
                  setIsCartOpen(false);
                }}
                className={`rounded-full px-5 py-2 text-sm font-bold transition ${
                  activeTab === "maintenance"
                    ? "bg-white text-zinc-950"
                    : "text-zinc-300 hover:text-white"
                }`}
              >
                تتبع الصيانة
              </button>
            </nav>
          </div>

          {activeTab === "store" && (
            <button
              onClick={() => setIsCartOpen(true)}
              style={{
                backgroundColor: designExt.cartBgColor || undefined,
                color: designExt.cartTextColor || undefined,
              }}
              className="flex items-center gap-2.5 rounded-full border border-white/15 bg-white/[0.05] px-5 py-2 text-sm font-bold text-white transition hover:border-white/40 hover:bg-white/[0.1]"
            >
              <span>السلة</span>
              <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-white px-2 text-xs font-black text-zinc-950">
                {cartCount}
              </span>
            </button>
          )}
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-5 py-12">
        {activeTab === "store" ? (
          <section>
            <div
              style={{
                textAlign: branding.headingAlign,
                transform: `translateY(${branding.headingOffsetY}px)`,
              }}
              className="mb-8 flex flex-col gap-4 border-b border-white/10 pb-7 sm:flex-row sm:items-end sm:justify-between"
            >
              <div>
                <p className="text-xs font-bold tracking-[0.2em] text-zinc-300 uppercase">
                  {settings.siteName} STORE
                </p>
                <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
                  {selectedCategory || "المنتجات"}
                </h1>
              </div>

              <div className="w-full sm:w-72">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث عن منتج أو قسم..."
                  className="w-full rounded-xl border border-white/15 bg-[#12141a]/90 px-4 py-2.5 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-white/40"
                />
              </div>
            </div>

            {branding.categoriesPosition === "top" && (
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-[260px_1fr]">
                <aside className="h-fit lg:sticky lg:top-24">{categoriesBar}</aside>
                <div>{productsGrid}</div>
              </div>
            )}

            {branding.categoriesPosition === "middle" && (
              <div className="space-y-8">
                {categoriesBar}
                {productsGrid}
              </div>
            )}

            {branding.categoriesPosition === "bottom" && (
              <div className="space-y-8">
                {productsGrid}
                {categoriesBar}
              </div>
            )}
          </section>
        ) : (
          <section className="mx-auto max-w-2xl">
            <div className="mb-8 border-b border-white/10 pb-6">
              <p className="text-xs font-bold tracking-[0.2em] text-zinc-400 uppercase">
                {settings.siteName} SERVICE
              </p>
              <h1 className="mt-2 text-4xl font-extrabold text-white">تتبع الصيانة</h1>
              <p className="mt-2 text-base text-zinc-400">
                أدخل رقم الإيصال لعرض حالة الجهاز.
              </p>
            </div>

            <form
              onSubmit={handleTrackSubmit}
              className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#12141a]/95 p-2.5 backdrop-blur-sm"
            >
              <input
                type="text"
                value={ticketInput}
                onChange={(e) => setTicketInput(e.target.value)}
                placeholder="مثال: M-105 أو REP-1024"
                className="flex-1 bg-transparent px-4 py-2.5 text-base text-white placeholder:text-zinc-500 outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-white px-6 py-2.5 text-sm font-extrabold text-zinc-950 transition hover:bg-zinc-200"
              >
                بحث
              </button>
            </form>

            {currentTicket && (
              <div className="mt-6 rounded-2xl border border-white/10 bg-[#12141a]/95 p-6 backdrop-blur-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <span className="font-mono text-sm font-bold text-zinc-300">
                    #{currentTicket.id}
                  </span>
                  <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-bold text-emerald-300">
                    {currentTicket.status}
                  </span>
                </div>

                <h2 className="mt-4 text-2xl font-extrabold text-white">
                  {currentTicket.device}
                </h2>
                <p className="mt-2 text-base text-zinc-300">{currentTicket.note}</p>

                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-xs text-zinc-400 sm:grid-cols-4">
                  <div>
                    <span className="block text-zinc-500">الفرع</span>
                    <span className="font-bold text-zinc-200">
                      {currentTicket.branchId || "BR-01"}
                    </span>
                  </div>
                  <div>
                    <span className="block text-zinc-500">الضمان</span>
                    <span className="font-bold text-zinc-200">
                      {currentTicket.warrantyDays ? `${currentTicket.warrantyDays} يوم` : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="block text-zinc-500">التكلفة</span>
                    <span className="font-bold text-zinc-200">
                      {typeof currentTicket.repairCost === "number"
                        ? `${currentTicket.repairCost} ج.م`
                        : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="block text-zinc-500">آخر تحديث</span>
                    <span className="font-mono font-bold text-zinc-200">
                      {currentTicket.updatedAt}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {notFoundId && (
              <div className="mt-6 rounded-2xl border border-white/10 bg-[#12141a]/95 p-5 text-base text-zinc-300 backdrop-blur-sm">
                لا يوجد سجل مطابق للرقم{" "}
                <span className="font-mono font-bold text-white">#{notFoundId}</span>.
              </div>
            )}

            <div className="mt-8 rounded-2xl border border-white/10 bg-[#12141a]/95 p-6 backdrop-blur-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-extrabold text-white">
                  تواصل مع {settings.siteName}
                </h2>
                <span className="font-mono text-xs text-zinc-400">{ticketRef}</span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                      {ch.icon}
                    </span>
                    <div className="min-w-0">
                      <p className="text-base font-extrabold text-white">{ch.name}</p>
                      <p className="text-sm text-zinc-400">{ch.subtitle}</p>
                    </div>
                  </a>
                ))}
              </div>
            </div>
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
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/15 bg-[#12141a]"
          >
            <img
              src={previewProduct.image || FALLBACK_IMAGE}
              alt={previewProduct.name}
              onError={(e) => {
                e.currentTarget.src = FALLBACK_IMAGE;
              }}
              className="max-h-[70vh] w-full bg-black object-contain"
            />
            <div className="flex items-center justify-between gap-4 border-t border-white/10 p-5">
              <div>
                <h3 className="text-lg font-bold text-white">{previewProduct.name}</h3>
                <p className="text-base font-semibold text-zinc-300">
                  {getEffectiveProductPrice(previewProduct)} ج.م
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => {
                    handleAddToCart(previewProduct);
                    setPreviewProduct(null);
                  }}
                  className="rounded-full bg-white px-5 py-2 text-sm font-bold text-zinc-950 hover:bg-zinc-200"
                >
                  أضف للسلة
                </button>
                <button
                  onClick={() => setPreviewProduct(null)}
                  className="rounded-full border border-white/15 px-4 py-2 text-sm text-zinc-300 hover:bg-white/10"
                >
                  إغلاق
                </button>
              </div>
            </div>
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
            className="flex h-full w-full max-w-sm flex-col justify-between border-r border-white/10 bg-[#0b0c10] p-6"
          >
            <div>
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <h2 className="text-xl font-extrabold text-white">سلة التسوق</h2>
                <button
                  onClick={() => setIsCartOpen(false)}
                  className="text-sm font-semibold text-zinc-400 hover:text-white"
                >
                  إغلاق
                </button>
              </div>

              {cart.length === 0 ? (
                <p className="mt-6 text-base text-zinc-500">السلة فارغة.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {cart.map(({ product, qty }) => {
                    const unitPrice = getEffectiveProductPrice(product);
                    return (
                      <li
                        key={product.id}
                        className="rounded-xl border border-white/10 bg-[#12141a] p-4 text-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-base font-bold text-white">{product.name}</p>
                            <p className="mt-0.5 text-sm text-zinc-400">
                              {unitPrice} ج.م للقطعة
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveFromCart(product.id)}
                            className="rounded-full border border-rose-500/35 px-3 py-1 text-xs font-bold text-rose-300 transition hover:bg-rose-500/10"
                          >
                            حذف
                          </button>
                        </div>

                        <div className="mt-3.5 flex items-center justify-between border-t border-white/10 pt-3">
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => handleUpdateQty(product.id, -1)}
                              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-sm font-bold text-white transition hover:border-white/40"
                              aria-label="تقليل الكمية"
                            >
                              −
                            </button>
                            <span className="min-w-6 text-center font-mono text-sm font-bold text-white">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUpdateQty(product.id, 1)}
                              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-sm font-bold text-white transition hover:border-white/40"
                              aria-label="زيادة الكمية"
                            >
                              +
                            </button>
                          </div>
                          <span className="text-base font-extrabold text-white">
                            {qty * unitPrice} ج.م
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="border-t border-white/10 pt-4">
              <div className="flex items-center justify-between text-lg font-extrabold text-white">
                <span>الإجمالي</span>
                <span>{cartTotal} ج.م</span>
              </div>
              <button
                disabled={cart.length === 0}
                onClick={handleCheckoutWhatsApp}
                className="mt-3.5 w-full rounded-full bg-white py-3 text-sm font-extrabold text-zinc-950 transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-35"
              >
                إتمام الطلب عبر واتساب
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
