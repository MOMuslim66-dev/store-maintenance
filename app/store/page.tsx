"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { getDesignerConfig, DEFAULT_DESIGNER_CONFIG, DESIGNER_CONFIG_EVENT } from "@/lib/designerConfig";
import {
  DEFAULT_ANNOUNCEMENT_CONFIG,
  getAnnouncementConfig,
  getCategories,
  getCategoryTree,
  getSiteSettings,
  type AnnouncementConfig,
  type StoreCategoryNode,
} from "@/lib/storeStorage";
import {
  getCurrentCustomer,
  getFavoriteIds,
  toggleFavorite,
  toggleGuestFavorite,
} from "@/lib/customerAuth";
import { withAlphaColor, type BiboCatalogProduct } from "@/lib/storefront/biboCatalog";
import { isSafeImageUrl } from "@/lib/mediaInput";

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

const BiboStoreCatalog = dynamic(() => import("@/components/store/BiboStoreCatalog"), {
  ssr: false,
  loading: () => (
    <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-10 text-center text-xs font-bold backdrop-blur-xl">
      جارٍ تحميل الكتالوج...
    </div>
  ),
});

function StoreAccountGlyph({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 24 24" style={{ width: size, height: size }} className="shrink-0 fill-current" aria-hidden="true">
      <path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-4.42 0-8 2.24-8 5v3h16v-3c0-2.76-3.58-5-8-5Z" />
    </svg>
  );
}

function StoreCartGlyph({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 24 24" style={{ width: size, height: size }} className="shrink-0 fill-current" aria-hidden="true">
      <path d="M7 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM7.16 14h9.7a2 2 0 0 0 1.95-1.56L21 6H6.21l-.94-3H2v2h2.28l3.1 10.35A2 2 0 0 0 9.3 17h8.7" />
    </svg>
  );
}

export default function StorePage() {
  const [theme, setTheme] = useState<ReturnType<typeof getDesignerConfig>["theme"]>(
    DEFAULT_DESIGNER_CONFIG.theme,
  );
  const [texts, setTexts] = useState<ReturnType<typeof getDesignerConfig>["texts"]>(
    DEFAULT_DESIGNER_CONFIG.texts,
  );
  const [announcement, setAnnouncement] = useState<AnnouncementConfig>(DEFAULT_ANNOUNCEMENT_CONFIG);
  const [siteName, setSiteName] = useState("BEBO MASR");
  const [categories, setCategories] = useState<string[]>([]);
  const [categoryTree, setCategoryTree] = useState<StoreCategoryNode[]>([]);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const loadDesigner = () => {
      const d = getDesignerConfig();
      setTheme(d.theme);
      setTexts(d.texts);
      setAnnouncement(getAnnouncementConfig());
      setSiteName(getSiteSettings().siteName);
    };
    const loadCategories = () => {
      try {
        setCategories(getCategories());
        setCategoryTree(getCategoryTree());
        setAnnouncement(getAnnouncementConfig());
        setSiteName(getSiteSettings().siteName);
      } catch {
        setCategories([]);
        setCategoryTree([]);
      }
    };
    const loadFavorites = () => {
      const c = getCurrentCustomer();
      setFavorites(getFavoriteIds(c?.id ?? null));
    };
    loadDesigner();
    loadCategories();
    loadFavorites();
    let initialQuery = "";
    try {
      initialQuery = new URLSearchParams(window.location.search).get("q") || "";
    } catch {
      initialQuery = "";
    }
    const queryTimer = initialQuery
      ? window.setTimeout(() => setSearchQuery(initialQuery), 0)
      : null;
    window.addEventListener("designer-updated", loadDesigner);
    window.addEventListener(DESIGNER_CONFIG_EVENT, loadDesigner);
    window.addEventListener("store-updated", loadCategories);
    window.addEventListener("storage", loadCategories);
    window.addEventListener("customer-session-updated", loadFavorites);
    window.addEventListener("customers-updated", loadFavorites);
    return () => {
      if (queryTimer) window.clearTimeout(queryTimer);
      window.removeEventListener("designer-updated", loadDesigner);
      window.removeEventListener(DESIGNER_CONFIG_EVENT, loadDesigner);
      window.removeEventListener("store-updated", loadCategories);
      window.removeEventListener("storage", loadCategories);
      window.removeEventListener("customer-session-updated", loadFavorites);
      window.removeEventListener("customers-updated", loadFavorites);
    };
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    if (texts.seoTitle) document.title = texts.seoTitle;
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
    upsertMeta("description", texts.seoDescription || "");
    upsertMeta("keywords", texts.seoKeywords || "");
  }, [texts.seoTitle, texts.seoDescription, texts.seoKeywords]);

  const handleToggleFavorite = useCallback((product: BiboCatalogProduct) => {
    const numericId = Number(product.id);
    if (!Number.isFinite(numericId)) return;
    const customer = getCurrentCustomer();
    if (customer) {
      const res = toggleFavorite(customer.id, numericId);
      setFavorites(res.ids);
    } else {
      const res = toggleGuestFavorite(numericId);
      setFavorites(res.ids);
    }
  }, []);

  const headerHeightPx = theme.headerHeightPx ?? 68;
  const headerStyle = {
    backgroundColor: withAlphaColor(
      theme.headerBgColor || theme.headerStripColor || "#0b0c10",
      theme.headerOpacity ?? 0.85,
    ),
    minHeight: `${headerHeightPx}px`,
  };

  const rawBrandMode = theme.headerBrandMode || (theme.useLogoInsteadOfName ? "logo" : "text");
  const brandMode =
    rawBrandMode === "text" && theme.useLogoInsteadOfName && theme.logoUrl
      ? "logo"
      : rawBrandMode;
  const showLogo =
    (brandMode === "logo" || brandMode === "both") &&
    Boolean(theme.logoUrl) &&
    isSafeImageUrl(theme.logoUrl);
  const showBrandText = brandMode === "text" || brandMode === "both" || !showLogo;
  const logoAlignment = theme.logoAlignment ?? "right";
  const brandJustifyClass =
    logoAlignment === "center"
      ? "justify-center"
      : logoAlignment === "left"
        ? "justify-end"
        : "justify-start";
  const logoMaxHeight = Math.max(18, headerHeightPx - 16);
  const allowLogoOverflow = Boolean(theme.allowLogoOverflow);
  const headerButtonOrder =
    Array.isArray(theme.headerButtonOrder) && theme.headerButtonOrder.length > 0
      ? theme.headerButtonOrder
      : (["language", "account", "cart"] as const);
  const hiddenHeaderButtons = theme.hiddenHeaderButtons ?? [];
  const accountBtnBg = theme.accountButtonBgColor
    ? withAlphaColor(theme.accountButtonBgColor, theme.accountButtonBgOpacity ?? 1)
    : "rgba(255,255,255,0.05)";
  const cartBtnBg = theme.cartBgColor
    ? withAlphaColor(theme.cartBgColor, theme.cartButtonBgOpacity ?? 1)
    : "rgba(255,255,255,0.05)";
  const accountIconPx = Math.max(8, Math.min(theme.accountIconSizePx ?? 22, 64));
  const cartIconPx = Math.max(8, Math.min(theme.cartIconSizePx ?? 22, 64));

  const navAlignment = theme.navAlignment ?? "center";
  const navJustifyClass =
    navAlignment === "center"
      ? "justify-center"
      : navAlignment === "left"
        ? "justify-end"
        : "justify-start";
  const heroActionsPlacement = theme.heroActionsPlacement ?? "inline";
  const customNavItems = (theme.customNavItems ?? []).filter((item) => item.visible);

  const annText = announcement.enabled ? announcement.text.trim() : "";
  const annFontCss =
    announcement.fontFamily === "inherit"
      ? undefined
      : ANNOUNCEMENT_FONT_CSS[announcement.fontFamily];
  const annPos = announcement.position === "top" ? "above-header" : announcement.position;
  const annSpeed = Math.max(4, Number(announcement.speedSeconds) || 18);
  const annPulseDur = Math.max(0.8, annSpeed / 4);
  const annOpacity = Math.max(0.2, Math.min(1, Number(announcement.opacity) || 0.95));
  const annGradientEnabled =
    Boolean(announcement.gradientEnabled) &&
    Array.isArray(announcement.gradientColors) &&
    announcement.gradientColors.length >= 2;
  const annGradientCss = annGradientEnabled
    ? `linear-gradient(${announcement.gradientAngleDeg ?? 90}deg, ${announcement.gradientColors
        .slice(0, 4)
        .join(", ")})`
    : undefined;
  const annGradientDuration = `${Math.max(2, Number(announcement.gradientSpeedSec) || 6)}s`;
  const annTextAnimClass = [
    annGradientEnabled ? "bebo-ann-text-gradient" : "",
    announcement.animation === "blink" ? "bebo-ann-blink" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const annTextSpanStyle = {
    ...(annGradientEnabled
      ? {
          "--ann-grad-dur": annGradientDuration,
          backgroundImage: annGradientCss,
        }
      : {}),
    ...(announcement.textShadow && !annGradientEnabled
      ? { textShadow: "0 0 8px currentColor, 0 0 18px currentColor" }
      : {}),
  } as React.CSSProperties;
  const isAnnRtl =
    announcement.animation === "marquee-rtl" || announcement.animation === "marquee";
  const isAnnLtr = announcement.animation === "marquee-ltr";
  const renderStoreAnnCopy = (key: string, hidden = false) => (
    <span key={key} dir="auto" aria-hidden={hidden || undefined} className="bebo-ann-copy">
      <span className={annTextAnimClass || undefined} style={annTextSpanStyle}>
        {annText}
      </span>
      <span className="bebo-ann-sep" aria-hidden="true">
        •
      </span>
    </span>
  );

  const announcementBar = annText ? (
    <div
      style={{
        backgroundColor: withAlphaColor(announcement.bgColor || "#18181b", annOpacity),
        borderColor: withAlphaColor(announcement.borderColor || "#ffffff", 0.2),
        color: announcement.textColor || "#ffffff",
        fontFamily: annFontCss,
        fontSize: `${announcement.fontSizePx}px`,
        fontWeight: announcement.fontWeight,
        letterSpacing: `${announcement.letterSpacingPx}px`,
      }}
      className={`bebo-ann-pause-on-hover overflow-hidden px-4 py-2 backdrop-blur-md ${
        annPos === "bottom" ? "fixed inset-x-0 bottom-0 z-40 border-t" : "relative z-30 border-b"
      }`}
    >
      {isAnnRtl || isAnnLtr ? (
        <div
          style={{ animationDuration: `${annSpeed}s` }}
          className={`bebo-ann-animated ${isAnnLtr ? "bebo-ann-marquee-ltr" : "bebo-ann-marquee-rtl"}`}
        >
          {[0, 1, 2, 3].map((i) => renderStoreAnnCopy(`copy-${i}`, i > 0))}
        </div>
      ) : (
        <div
          className="bebo-ann-animated text-center"
          style={
            announcement.animation === "pulse"
              ? { animation: `bebo-announcement-pulse ${annPulseDur}s ease-in-out infinite` }
              : announcement.animation === "fade"
                ? { animation: `bebo-announcement-fade ${annPulseDur}s ease-in-out infinite` }
                : announcement.animation === "slide"
                  ? { animation: `bebo-announcement-slide ${annPulseDur}s ease-in-out infinite` }
                  : undefined
          }
        >
          <span className={annTextAnimClass || undefined} style={annTextSpanStyle}>
            {annText}
          </span>
        </div>
      )}
    </div>
  ) : null;

  const storeNavPills =
    customNavItems.length > 0 ? (
      <nav className="flex max-w-full shrink-0 items-center gap-1.5 overflow-x-auto rounded-full border border-white/10 bg-white/[0.04] p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {customNavItems.map((item) => {
          const href =
            item.targetType === "tab-store"
              ? "/"
              : item.targetType === "tab-maintenance"
                ? "/?tab=maintenance"
                : item.href || "/";
          const external = item.targetType === "external" || /^https?:\/\//i.test(href);
          const active =
            item.targetType === "tab-store" ||
            (item.targetType === "route" && (href === "/store" || href === "/store/"));
          const itemStyle = active
            ? { backgroundColor: theme.buttonBgColor, color: theme.buttonTextColor }
            : { color: theme.mutedTextColor };
          const itemClass =
            "shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-bold transition hover:brightness-110";
          if (external) {
            return (
              <a
                key={item.id}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                style={itemStyle}
                className={itemClass}
              >
                {item.label}
              </a>
            );
          }
          return (
            <Link key={item.id} href={href} style={itemStyle} className={itemClass}>
              {item.label}
            </Link>
          );
        })}
      </nav>
    ) : null;

  const storeNavBar = storeNavPills ? (
    <div className={`flex ${navJustifyClass}`}>{storeNavPills}</div>
  ) : null;

  return (
    <main dir="rtl" className="min-h-screen bg-[#0b0c10] text-zinc-100">
      {annPos !== "below-header" ? announcementBar : null}

      <header
        style={headerStyle}
        className="sticky top-0 z-30 border-b border-white/10 px-4 py-2 backdrop-blur-xl sm:px-6 lg:px-8"
      >
        <div className="mx-auto max-w-7xl space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className={`flex min-w-0 items-center gap-2 ${
                heroActionsPlacement === "inline" ? "shrink-0" : "flex-1"
              } ${allowLogoOverflow ? "overflow-visible" : "overflow-hidden"} ${brandJustifyClass}`}
              style={
                allowLogoOverflow
                  ? undefined
                  : { maxHeight: `${Math.max(24, headerHeightPx - 12)}px` }
              }
            >
              <div
                className={`flex min-w-0 items-center gap-2 ${
                  allowLogoOverflow ? "overflow-visible" : "overflow-hidden"
                }`}
                style={{
                  transform: `translateX(${theme.logoOffsetX ?? 0}px)`,
                  backgroundColor: theme.logoFrameBgColor || undefined,
                  padding: theme.logoFramePaddingPx ? `${theme.logoFramePaddingPx}px` : undefined,
                  borderRadius: `${theme.logoRadiusPx ?? 8}px`,
                }}
              >
                {showLogo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={theme.logoUrl}
                    alt={siteName}
                    style={{
                      height: `${theme.logoSizePx}px`,
                      maxHeight: allowLogoOverflow ? undefined : `${logoMaxHeight}px`,
                      maxWidth: allowLogoOverflow ? "none" : "100%",
                      width: "auto",
                      borderRadius: `${theme.logoRadiusPx ?? 8}px`,
                    }}
                    className="shrink-0 object-contain"
                  />
                ) : null}
                {showBrandText ? (
                  <h1
                    className={`${
                      allowLogoOverflow ? "whitespace-nowrap" : "truncate"
                    } font-black tracking-wider uppercase`}
                    style={{
                      color: theme.siteNameColor,
                      fontSize: `${
                        allowLogoOverflow
                          ? theme.siteNameSizePx
                          : Math.min(theme.siteNameSizePx, Math.max(24, headerHeightPx - 8))
                      }px`,
                    }}
                  >
                    {siteName}
                  </h1>
                ) : null}
              </div>
            </div>

            {heroActionsPlacement === "inline" && storeNavPills ? (
              <div className={`order-3 flex w-full min-w-0 flex-1 lg:order-none lg:w-auto ${navJustifyClass}`}>
                {storeNavPills}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="flex flex-wrap items-center gap-1.5 rounded-full border border-white/10 px-2 py-1"
                style={{
                  backgroundColor: withAlphaColor(
                    theme.accountCartBarBgColor || theme.themeSurfaceColor || "#12141a",
                    theme.accountCartBarOpacity ?? 0.9,
                  ),
                }}
              >
                {headerButtonOrder
                  .filter((actionId) => !hiddenHeaderButtons.includes(actionId))
                  .map((actionId) => {
                    if (actionId === "language") {
                      return (
                        <Link
                          key="language"
                          href="/"
                          title="← العودة للمتجر الرئيسي"
                          className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-3 py-2 text-xs font-bold text-white transition hover:border-white/40"
                        >
                          🌐 AR
                        </Link>
                      );
                    }
                    if (actionId === "account") {
                      return (
                        <Link
                          key="account"
                          href="/"
                          aria-label={texts.accountButtonLabel}
                          title={texts.accountButtonLabel}
                          style={{
                            backgroundColor: accountBtnBg,
                            color: theme.accountButtonTextColor || "#ffffff",
                            borderRadius: `${theme.accountButtonRadiusPx ?? 999}px`,
                          }}
                          className="flex items-center gap-2 border border-white/15 px-4 py-2 text-sm font-bold transition hover:brightness-110"
                        >
                          {theme.accountIconMode !== "text" &&
                            (theme.accountIconUrl && isSafeImageUrl(theme.accountIconUrl) ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={theme.accountIconUrl}
                                alt=""
                                style={{ width: accountIconPx, height: accountIconPx }}
                                className="shrink-0 object-contain"
                              />
                            ) : (
                              <StoreAccountGlyph size={accountIconPx} />
                            ))}
                          {theme.accountIconMode !== "icon" && (
                            <span>{texts.accountButtonLabel}</span>
                          )}
                        </Link>
                      );
                    }
                    return (
                      <Link
                        key="cart"
                        href="/"
                        aria-label={texts.cartButtonLabel}
                        title={texts.cartButtonLabel}
                        style={{
                          backgroundColor: cartBtnBg,
                          color: theme.cartTextColor || "#ffffff",
                          borderRadius: `${theme.cartButtonRadiusPx ?? 999}px`,
                        }}
                        className="flex items-center gap-2 border border-white/15 px-4 py-2 text-sm font-bold transition hover:brightness-110"
                      >
                        {theme.cartIconMode !== "text" &&
                          (theme.cartIconUrl && isSafeImageUrl(theme.cartIconUrl) ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={theme.cartIconUrl}
                              alt=""
                              style={{ width: cartIconPx, height: cartIconPx }}
                              className="shrink-0 object-contain"
                            />
                          ) : (
                            <StoreCartGlyph size={cartIconPx} />
                          ))}
                        {theme.cartIconMode !== "icon" && <span>{texts.cartButtonLabel}</span>}
                      </Link>
                    );
                  })}
              </div>

              <form
                role="search"
                onSubmit={(e) => e.preventDefault()}
                className="flex min-w-0 items-center gap-2"
              >
                <div className="relative min-w-0">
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
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label={texts.searchPlaceholder}
                    placeholder={texts.searchPlaceholder}
                    className="w-56 rounded-xl border border-white/15 bg-white/[0.04] py-2 ps-9 pe-3 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-white/40 sm:w-72"
                  />
                </div>
              </form>
              <Link
                href="/"
                className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-black text-zinc-200 transition hover:bg-white/[0.08]"
              >
                ← العودة للمتجر الرئيسي
              </Link>
            </div>
          </div>

          {heroActionsPlacement === "header" ? storeNavBar : null}
        </div>
      </header>

      {annPos === "below-header" ? announcementBar : null}

      {heroActionsPlacement === "below-header" ? (
        <div className="relative z-20 border-b border-white/10 bg-black/30 backdrop-blur-xl">
          <div className="mx-auto max-w-7xl px-4 py-2.5 sm:px-6 lg:px-8">{storeNavBar}</div>
        </div>
      ) : null}

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Suspense
          fallback={
            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-10 text-center text-xs font-bold text-zinc-400">
              جارٍ تحميل الكتالوج...
            </div>
          }
        >
          <BiboStoreCatalog
            filtersLayout={theme.catalogFiltersLayout}
            catalogColumns={theme.catalogColumns}
            panelOpacity={theme.catalogPanelOpacity}
            theme={theme}
            texts={texts}
            search={searchQuery}
            onSearchChange={setSearchQuery}
            categories={categories}
            categoryTree={categoryTree}
            categoriesDisplay={theme.categoriesDisplay}
            sectionOrder={theme.storeSectionOrder}
            hiddenSections={theme.hiddenStoreSections}
            favoriteIds={favorites}
            onToggleFavorite={handleToggleFavorite}
          />
        </Suspense>
      </div>
    </main>
  );
}
