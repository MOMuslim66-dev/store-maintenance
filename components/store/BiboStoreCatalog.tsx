"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  BIBO_LOCAL_DATASET,
  createBiboLocalClient,
} from "@/lib/storefront/biboLocalCatalog";
import { buildBiboDataset, type BiboAdminProductInput } from "@/lib/storefront/biboStoreBridge";
import {
  BIBO_PAGE_SIZE,
  EMPTY_BIBO_FACETS,
  buildBiboActiveChips,
  clearBiboFilters,
  fetchBiboFilterTree,
  formatBiboNumber,
  hasActiveBiboFilters,
  normalizeBiboFilters,
  parseBiboFilters,
  searchBiboCatalog,
  serializeBiboFilters,
  withAlphaColor,
  type BiboBrand,
  type BiboCatalogFilters,
  type BiboCatalogProduct,
  type BiboCatalogResponse,
  type BiboModel,
} from "@/lib/storefront/biboCatalog";
import {
  getCategories,
  getCategoryTree,
  getEffectiveProductPrice,
  getProducts,
  type StoreCategoryNode,
} from "@/lib/storeStorage";
import {
  DEFAULT_STORE_SECTIONS,
  type DesignerStoreSectionId,
  type DesignerTheme,
  type DesignerTexts,
} from "@/lib/designerConfig";
import BiboActiveChips from "./BiboActiveChips";
import BiboStoreFilters from "./BiboStoreFilters";
import CategoryChips, { buildCategoryChoices } from "./CategoryChips";
import MobileFilterSheet from "./MobileFilterSheet";
import ProductCard from "./ProductCard";

const GRID_COLS_CLASS: Record<2 | 3 | 4, string> = {
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-3",
  4: "lg:grid-cols-4",
};

export interface BiboStoreCatalogProps {
  /** اختياري: عميل Supabase جاهز (Server Component أو اختبار). وإلا يُستخدم عميل المتصفح. */
  supabase?: SupabaseClient | null;
  pageSize?: number;
  className?: string;
  /** تصميم لوحة الفلاتر على الديسكتوب (محفوظ للتوافق، الفلترة تفتح عبر زر/درج منظم) */
  filtersLayout?: "sidebar" | "top";
  /** عدد أعمدة المنتجات (2 | 3 | 4) */
  catalogColumns?: 2 | 3 | 4;
  /** وضوح لوحات النتائج والفلاتر (0.2 - 1)، تأتي من استوديو التصميم */
  panelOpacity?: number;
  /** إعدادات مظهر البطاقات واللوحات والأقسام الجانبية من استوديو التصميم */
  theme?: Pick<
    DesignerTheme,
    | "themeSurfaceColor"
    | "textColor"
    | "mutedTextColor"
    | "accentColor"
    | "cardRadiusPx"
    | "productImageHeightPx"
    | "productImageWidthPct"
    | "imageFit"
    | "buttonBgColor"
    | "buttonTextColor"
    | "headingAlign"
  > &
    Partial<
      Pick<
        DesignerTheme,
        | "categorySidebarBgColor"
        | "categorySidebarBorderColor"
        | "categorySidebarOpacity"
      >
    >;
  /** نصوص واجهة المتجر من استوديو التصميم */
  texts?: Pick<
    DesignerTexts,
    | "storeTitleFallback"
    | "emptyProductsText"
    | "previewBadge"
    | "discountBadge"
    | "productsCountLabel"
    | "addToCartLabel"
    | "unavailableLabel"
    | "outOfStockLabel"
    | "availableLabel"
    | "priceCurrency"
    | "categoriesTitle"
    | "allCategoriesLabel"
    | "searchPlaceholder"
  >;
  /** إخفاء زر الفلاتر */
  hideFilters?: boolean;
  /** إخفاء شبكة المنتجات */
  hideProducts?: boolean;
  /** بحث خارجي (بحث الهيدر الرئيسي) — عند تمريره يصبح البحث الوحيد */
  search?: string;
  /** يُستدعى عند تغيير البحث من داخل الكتالوج (مثلاً حذف شريحة البحث) */
  onSearchChange?: (value: string) => void;
  /** أقسام المتجر من الإدارة */
  categories?: string[];
  /** شجرة الأقسام ومتفرعاتها */
  categoryTree?: StoreCategoryNode[];
  /** شكل قائمة الأقسام: شريط أفقي أو قائمة جانبية ثابتة */
  categoriesDisplay?: "bar" | "sidebar";
  /** ترتيب أقسام صفحة المتجر من استوديو التصميم */
  sectionOrder?: DesignerStoreSectionId[];
  /** أقسام مخفية من استوديو التصميم */
  hiddenSections?: DesignerStoreSectionId[];
  /** معرّفات المنتجات المفضلة للعميل */
  favoriteIds?: number[];
  /** تبديل المفضلة للمنتج */
  onToggleFavorite?: (product: BiboCatalogProduct) => void;
  /** فتح تفاصيل المنتج عند الضغط على العنوان */
  onSelectProduct?: (product: BiboCatalogProduct) => void;
}

export default function BiboStoreCatalog({
  supabase: supabaseProp,
  pageSize = BIBO_PAGE_SIZE,
  className = "",
  catalogColumns = 4,
  panelOpacity = 0.85,
  theme,
  texts,
  hideFilters = false,
  hideProducts = false,
  search,
  onSearchChange,
  categories,
  categoryTree: categoryTreeProp,
  categoriesDisplay = "sidebar",
  sectionOrder,
  hiddenSections,
  favoriteIds = [],
  onToggleFavorite,
  onSelectProduct,
}: BiboStoreCatalogProps) {
  const remoteClient = useMemo(
    () => (supabaseProp !== undefined ? supabaseProp : getSupabaseBrowserClient()),
    [supabaseProp],
  );

  // إعادة بناء مجموعة البيانات الحقيقية عند تغيّر منتجات/أقسام لوحة الإدارة أو الاستوديو
  const [storeRevision, setStoreRevision] = useState(0);
  useEffect(() => {
    if (supabaseProp !== undefined) return;
    const onStoreUpdate = () => setStoreRevision((n) => n + 1);
    window.addEventListener("store-updated", onStoreUpdate);
    window.addEventListener("storage", onStoreUpdate);
    return () => {
      window.removeEventListener("store-updated", onStoreUpdate);
      window.removeEventListener("storage", onStoreUpdate);
    };
  }, [supabaseProp]);

  const localStoreSnapshot = useMemo(() => {
    void storeRevision;
    if (remoteClient !== null || supabaseProp !== undefined) {
      return { dataset: null, tree: [] as StoreCategoryNode[] };
    }
    let adminProducts: BiboAdminProductInput[] = [];
    let adminCategories: string[] = [];
    let tree: StoreCategoryNode[] = [];
    try {
      adminProducts = getProducts().map((p) => ({
        id: p.id,
        name: p.name,
        price: getEffectiveProductPrice(p),
        quantity: p.quantity,
        category: p.category,
        subcategory: p.subcategory,
        image: p.image,
        images: p.images,
      }));
      adminCategories = getCategories();
      tree = getCategoryTree();
    } catch {
      adminProducts = [];
      adminCategories = [];
      tree = [];
    }
    return {
      dataset: buildBiboDataset(BIBO_LOCAL_DATASET, adminProducts, adminCategories),
      tree,
    };
  }, [remoteClient, supabaseProp, storeRevision]);

  const localDataset = localStoreSnapshot.dataset;
  const effectiveCategoryTree = categoryTreeProp ?? localStoreSnapshot.tree;

  const localClient = useMemo(
    () => (localDataset ? createBiboLocalClient(localDataset) : null),
    [localDataset],
  );
  const client = remoteClient ?? localClient;

  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlQuery = searchParams.toString();
  const urlFilters = useMemo(() => parseBiboFilters(new URLSearchParams(urlQuery)), [urlQuery]);

  const externalSearch = search !== undefined;
  const searchRef = useRef(search);
  const onSearchChangeRef = useRef(onSearchChange);
  useEffect(() => {
    searchRef.current = search;
    onSearchChangeRef.current = onSearchChange;
  }, [search, onSearchChange]);

  const [pending, setPending] = useState<BiboCatalogFilters | null>(null);
  const draft = useMemo(() => {
    const base = pending ?? urlFilters;
    return externalSearch ? normalizeBiboFilters({ ...base, search }) : base;
  }, [pending, urlFilters, externalSearch, search]);
  const draftKey = useMemo(() => serializeBiboFilters(draft), [draft]);

  const lastExternalSearchRef = useRef(search);
  useEffect(() => {
    if (search === undefined) return;
    if (lastExternalSearchRef.current !== search) {
      lastExternalSearchRef.current = search;
      setPending((prev) => (prev && prev.page > 1 ? { ...prev, page: 1 } : prev));
    }
  }, [search]);

  const [brands, setBrands] = useState<BiboBrand[]>([]);
  const [models, setModels] = useState<BiboModel[]>([]);
  const [response, setResponse] = useState<BiboCatalogResponse | null>(null);
  const [loading, setLoading] = useState(Boolean(client));
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    if (!client) return;
    let cancelled = false;
    void (async () => {
      try {
        const tree = await fetchBiboFilterTree(client);
        if (cancelled) return;
        setBrands(tree.brands);
        setModels(tree.models);
      } catch {
        // اختياري
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [client]);

  useEffect(() => {
    if (draftKey === urlQuery) return;
    const base = pathname || "/";
    const delay = draft.search.trim() !== urlFilters.search.trim() ? 300 : 0;
    const timer = window.setTimeout(() => {
      window.history.replaceState(null, "", draftKey ? `${base}?${draftKey}` : base);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [draftKey, urlQuery, pathname, draft.search, urlFilters.search]);

  useEffect(() => {
    const onPopState = () => {
      if (searchRef.current !== undefined) {
        try {
          const q = parseBiboFilters(new URLSearchParams(window.location.search)).search;
          if (q !== searchRef.current) onSearchChangeRef.current?.(q);
        } catch {
          // تجاهل
        }
      }
      setPending(null);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (!client) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError(null);
      void (async () => {
        try {
          const res = await searchBiboCatalog(client, draft, pageSize);
          if (!cancelled) setResponse(res);
        } catch (err) {
          if (!cancelled) {
            setError(err instanceof Error ? err.message : "تعذر تحميل المنتجات");
          }
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [client, draft, pageSize, reloadKey]);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const handleChange = useCallback(
    (next: BiboCatalogFilters) => {
      const normalized = normalizeBiboFilters(next);
      if (externalSearch) {
        if (normalized.search !== search) onSearchChange?.(normalized.search);
        setPending({ ...normalized, search: "" });
      } else {
        setPending(normalized);
      }
    },
    [externalSearch, search, onSearchChange],
  );

  const handleClearAll = useCallback(() => {
    const cleared = clearBiboFilters(draft);
    if (externalSearch) {
      if (cleared.search !== search) onSearchChange?.("");
      setPending({ ...cleared, search: "" });
    } else {
      setPending(cleared);
    }
  }, [draft, externalSearch, search, onSearchChange]);

  const handleCategoryChange = useCallback(
    (category: string, subcategory = "") => {
      handleChange({ ...draft, category, subcategory, page: 1 });
    },
    [draft, handleChange],
  );

  const closeSheet = useCallback(() => setSheetOpen(false), []);

  const handleAddToCart = useCallback((product: BiboCatalogProduct) => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("bibo:add-to-cart", { detail: product }));
    }
    setToast(`تمت إضافة «${product.nameAr}» إلى السلة`);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  const handleToggleFavorite = useCallback(
    (product: BiboCatalogProduct) => {
      if (onToggleFavorite) {
        onToggleFavorite(product);
        return;
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("bibo:toggle-favorite", { detail: product }));
      }
    },
    [onToggleFavorite],
  );

  const handleSelectProduct = useCallback(
    (product: BiboCatalogProduct) => {
      if (onSelectProduct) {
        onSelectProduct(product);
        return;
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("bibo:select-product", { detail: product }));
      }
    },
    [onSelectProduct],
  );

  const effectiveHidden = useMemo(() => {
    const set = new Set<DesignerStoreSectionId>(hiddenSections ?? []);
    if (hideFilters) set.add("filters");
    if (hideProducts) set.add("products");
    return set;
  }, [hiddenSections, hideFilters, hideProducts]);

  const orderedSections = useMemo(() => {
    const base =
      sectionOrder && sectionOrder.length > 0 ? sectionOrder : DEFAULT_STORE_SECTIONS;
    const seen = new Set<DesignerStoreSectionId>();
    const out: DesignerStoreSectionId[] = [];
    for (const id of [...base, ...DEFAULT_STORE_SECTIONS]) {
      if (seen.has(id)) continue;
      seen.add(id);
      if (!effectiveHidden.has(id)) out.push(id);
    }
    return out;
  }, [sectionOrder, effectiveHidden]);

  const categoryFacet = response?.facets.category ?? EMPTY_BIBO_FACETS.category;
  const categoryChoices = useMemo(
    () =>
      buildCategoryChoices(
        categories ?? localDataset?.categories,
        categoryFacet,
        draft.category,
        effectiveCategoryTree,
      ),
    [categories, localDataset, categoryFacet, draft.category, effectiveCategoryTree],
  );

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  if (!client) {
    return (
      <div
        dir="rtl"
        className={`rounded-3xl border border-white/10 bg-white/[0.03] p-8 text-center ${className}`}
      >
        <p className="text-3xl" aria-hidden>
          🛍️
        </p>
        <h3 className="mt-3 text-sm font-black text-zinc-100">تعذر تحميل الكتالوج حاليًا</h3>
        <p className="mt-1 text-xs font-bold text-zinc-500">
          خدمة المتجر غير متاحة الآن، جرّب إعادة تحميل الصفحة بعد قليل.
        </p>
      </div>
    );
  }

  const facets = response?.facets ?? EMPTY_BIBO_FACETS;
  const products = response?.products ?? [];
  const total = response?.total ?? 0;
  const activeChips = hasActiveBiboFilters(draft)
    ? buildBiboActiveChips(draft, facets, brands, models)
    : [];
  const showInitialLoading = loading && !response && !error;

  const surfaceColor = theme?.themeSurfaceColor ?? "#12141a";
  const surfaceAlpha = Math.max(0.2, Math.min(1, Number(panelOpacity) || 0.85));
  const panelStyle: React.CSSProperties = {
    backgroundColor: withAlphaColor(surfaceColor, surfaceAlpha),
  };

  // إعدادات الشريط الجانبي للأقسام من استوديو التصميم
  const catSidebarBg = theme?.categorySidebarBgColor ?? surfaceColor;
  const catSidebarBorder = theme?.categorySidebarBorderColor ?? "#ffffff";
  const catSidebarOpacity = Math.max(
    0.2,
    Math.min(1, Number(theme?.categorySidebarOpacity ?? panelOpacity) || 0.85),
  );
  const categorySidebarStyle: React.CSSProperties = {
    backgroundColor: withAlphaColor(catSidebarBg, catSidebarOpacity),
    borderColor: withAlphaColor(catSidebarBorder, 0.14),
  };

  const textColor = theme?.textColor ?? "#f4f4f5";
  const mutedColor = theme?.mutedTextColor ?? "#a1a1aa";
  const accentColor = theme?.accentColor ?? "#34d399";

  const storeTitle = texts?.storeTitleFallback ?? "المنتجات";
  const emptyText =
    texts?.emptyProductsText ?? "لا توجد منتجات في المتجر حاليًا.";
  const productsCountLabel = texts?.productsCountLabel ?? "منتج";
  const categoriesTitle = texts?.categoriesTitle ?? "الأقسام";
  const allCategoriesLabel = texts?.allCategoriesLabel ?? "الكل";

  const showHero = orderedSections.includes("hero");
  const showCategories = orderedSections.includes("categories") && categoryChoices.length > 0;
  const showFilters = orderedSections.includes("filters");
  const showProducts = orderedSections.includes("products");
  const useSidebarCategories = showCategories && categoriesDisplay === "sidebar";

  const filterButtonNode = showFilters ? (
    <button
      type="button"
      onClick={() => setSheetOpen(true)}
      aria-label="تصفية المنتجات"
      className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-black transition hover:border-white/35 hover:bg-white/[0.1]"
      style={{ color: textColor }}
    >
      <svg
        viewBox="0 0 24 24"
        className="h-4 w-4 fill-none stroke-current stroke-2"
        aria-hidden="true"
      >
        <path d="M3 5h18l-7 8v6l-4-2v-4L3 5z" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <span>الفلاتر</span>
      {activeChips.length > 0 ? (
        <span
          className="rounded-full px-1.5 py-0.5 text-[10px] font-black tabular-nums text-zinc-950"
          style={{ backgroundColor: accentColor }}
        >
          {activeChips.length}
        </span>
      ) : null}
    </button>
  ) : null;

  const heroNode = showHero ? (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1" style={{ textAlign: theme?.headingAlign ?? "right" }}>
        <h2 className="text-base font-black sm:text-lg" style={{ color: textColor }}>
          {storeTitle}
        </h2>
        <p className="mt-0.5 text-[11px] font-bold" style={{ color: mutedColor }}>
          {loading
            ? "جارٍ تحديث النتائج..."
            : `${formatBiboNumber(total)} ${productsCountLabel}${
                activeChips.length ? ` • ${activeChips.length} فلتر نشط` : ""
              }`}
        </p>
      </div>
      <div className="flex items-center gap-2">{filterButtonNode}</div>
    </div>
  ) : filterButtonNode ? (
    <div className="flex justify-end">{filterButtonNode}</div>
  ) : null;

  // شريط الأقسام الأفقي على الموبايل (أو عند اختيار bar)
  const categoryBarNode = showCategories ? (
    <div
      className={`rounded-2xl border p-3 ${useSidebarCategories ? "lg:hidden" : ""}`}
      style={categorySidebarStyle}
    >
      <CategoryChips
        choices={categoryChoices}
        value={draft.category}
        subcategory={draft.subcategory}
        onChange={handleCategoryChange}
        allLabel={allCategoriesLabel}
        title={categoriesTitle}
        display="bar"
        textColor={textColor}
        mutedColor={mutedColor}
        accentColor={accentColor}
      />
    </div>
  ) : null;

  // الشريط الجانبي الثابت للأقسام ومتفرعاتها على الديسكتوب
  const sidebarCategoriesNode = useSidebarCategories ? (
    <aside className="hidden lg:block lg:sticky lg:top-24 lg:self-start">
      <div
        className="max-h-[calc(100vh-7rem)] overflow-y-auto rounded-3xl border p-4 backdrop-blur-xl [scrollbar-width:thin]"
        style={categorySidebarStyle}
      >
        <CategoryChips
          choices={categoryChoices}
          value={draft.category}
          subcategory={draft.subcategory}
          onChange={handleCategoryChange}
          allLabel={allCategoriesLabel}
          title={categoriesTitle}
          display="sidebar"
          textColor={textColor}
          mutedColor={mutedColor}
          accentColor={accentColor}
        />
      </div>
    </aside>
  ) : null;

  const productsNode = showProducts ? (
    <section className="min-w-0 space-y-4" aria-live="polite" aria-busy={loading}>
      {error && products.length === 0 ? (
        <div className="rounded-2xl border border-rose-400/25 bg-rose-500/10 p-5 text-center">
          <p className="text-sm font-black text-rose-100">تعذر تحميل المنتجات</p>
          <p className="mt-1 text-[11px] font-bold text-rose-200/80">{error}</p>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="mt-3 rounded-xl bg-rose-400 px-4 py-2 text-xs font-black text-zinc-950 transition hover:bg-rose-300"
          >
            إعادة المحاولة
          </button>
        </div>
      ) : showInitialLoading ? (
        <div
          aria-label="جارٍ تحميل المنتجات"
          className={`grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 md:gap-4 ${GRID_COLS_CLASS[catalogColumns]}`}
        >
          {Array.from({ length: 8 }).map((_, index) => (
            <div
              key={index}
              className="h-80 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]"
            />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-14 text-center">
          <p className="text-4xl" aria-hidden>
            🛍️
          </p>
          <h3 className="mt-3 text-sm font-black" style={{ color: textColor }}>
            {hasActiveBiboFilters(draft) ? "لا توجد منتجات مطابقة" : "لا توجد منتجات مضافة بعد"}
          </h3>
          <p className="mt-1 text-xs font-bold" style={{ color: mutedColor }}>
            {emptyText}
          </p>
          {hasActiveBiboFilters(draft) ? (
            <button
              type="button"
              onClick={handleClearAll}
              className="mt-4 rounded-xl px-4 py-2 text-xs font-black text-zinc-950 transition hover:brightness-95"
              style={{ backgroundColor: accentColor }}
            >
              مسح كل الفلاتر
            </button>
          ) : null}
        </div>
      ) : (
        <>
          {error ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-[11px] font-bold text-amber-100">
              <span>تعذر تحديث النتائج: {error}</span>
              <button
                type="button"
                onClick={() => setReloadKey((k) => k + 1)}
                className="shrink-0 font-black underline"
              >
                إعادة المحاولة
              </button>
            </div>
          ) : null}

          <div
            className={`grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 md:gap-4 ${
              GRID_COLS_CLASS[catalogColumns]
            } ${loading ? "opacity-70 transition-opacity" : ""}`}
          >
            {products.map((product) => {
              const numericId = Number(product.id);
              const isFav = Number.isFinite(numericId) && favoriteSet.has(numericId);
              return (
                <ProductCard
                  key={product.id}
                  product={product}
                  onAddToCart={handleAddToCart}
                  onSelect={handleSelectProduct}
                  isFavorite={isFav}
                  onToggleFavorite={handleToggleFavorite}
                  theme={theme}
                  texts={texts}
                />
              );
            })}
          </div>

          <div className="flex flex-col items-center gap-2 pt-1">
            <p className="text-[11px] font-bold" style={{ color: mutedColor }}>
              {`عرض ${formatBiboNumber(products.length)} من ${formatBiboNumber(total)} ${productsCountLabel}`}
            </p>
            {products.length < total ? (
              <button
                type="button"
                onClick={() => handleChange({ ...draft, page: draft.page + 1 })}
                disabled={loading}
                className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-5 py-2.5 text-xs font-black text-emerald-100 transition hover:bg-emerald-500/20 disabled:opacity-60"
              >
                {loading ? "جارٍ التحميل..." : "عرض المزيد"}
              </button>
            ) : null}
          </div>
        </>
      )}
    </section>
  ) : null;

  const resultsColumnNodes: React.ReactNode[] = [];
  for (const id of orderedSections) {
    if (id === "hero") {
      resultsColumnNodes.push(<React.Fragment key="hero">{heroNode}</React.Fragment>);
    } else if (id === "categories") {
      resultsColumnNodes.push(
        <React.Fragment key="categories">{categoryBarNode}</React.Fragment>,
      );
    } else if (id === "filters") {
      // عند إخفاء الهيرو يبقى زر الفلاتر ظاهرًا في مكان قسم الفلاتر بدل أن يختفي
      if (!showHero && filterButtonNode) {
        resultsColumnNodes.push(
          <div key="filters" className="flex justify-end">
            {filterButtonNode}
          </div>,
        );
      }
    } else if (id === "products") {
      resultsColumnNodes.push(<React.Fragment key="products">{productsNode}</React.Fragment>);
    }
  }

  return (
    <div dir="rtl" className={`space-y-4 ${className}`}>
      {activeChips.length > 0 ? (
        <BiboActiveChips
          value={draft}
          facets={facets}
          brands={brands}
          models={models}
          onChange={handleChange}
        />
      ) : null}

      <div
        className={`grid gap-6 ${
          useSidebarCategories ? "lg:grid-cols-[260px_minmax(0,1fr)]" : "grid-cols-1"
        }`}
      >
        {sidebarCategoriesNode}
        <div
          className="min-w-0 space-y-4 rounded-3xl border border-white/10 p-4 backdrop-blur-xl"
          style={panelStyle}
        >
          {resultsColumnNodes.length > 0 ? (
            resultsColumnNodes
          ) : (
            <p className="py-10 text-center text-xs font-bold" style={{ color: mutedColor }}>
              لا توجد أقسام ظاهرة حاليًا — يمكنك إظهارها من استوديو التصميم.
            </p>
          )}
        </div>
      </div>

      {/* درج الفلاتر المنظم (يفتح عبر زر الفلاتر على الموبايل والديسكتوب) */}
      {showFilters ? (
        <MobileFilterSheet
          open={sheetOpen}
          onClose={closeSheet}
          resultCount={total}
          loading={loading}
        >
          <BiboStoreFilters
            value={draft}
            onChange={handleChange}
            facets={facets}
            brands={brands}
            models={models}
            total={total}
            loading={loading}
            panelOpacity={panelOpacity}
            theme={theme}
            texts={texts}
            showSearch={!externalSearch}
          />
        </MobileFilterSheet>
      ) : null}

      {toast ? (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-[120] w-max max-w-[90vw] -translate-x-1/2 rounded-full border border-emerald-400/30 bg-emerald-950/95 px-4 py-2 text-xs font-black text-emerald-100 shadow-xl"
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
}
