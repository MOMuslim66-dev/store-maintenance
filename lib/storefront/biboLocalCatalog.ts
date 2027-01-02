// ============================================================================
// محرك البحث والفلترة المحلي المتوافق مع Supabase RPC (bibo_search_catalog)
// يعمل فوق المنتجات الحقيقية المُدارة من لوحة الإدارة واستوديو التصميم
// بدون أي منتجات تجريبية أو وهمية محقونة.
// ============================================================================

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  BIBO_PAGE_SIZE,
  BIBO_QUALITY_OPTIONS,
  deriveBiboCategory,
  matchesBiboSearch,
  normalizeBiboText,
  type BiboKind,
  type BiboQuality,
  type BiboSort,
} from "./biboCatalog";

export interface BiboLocalBrand {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  sortOrder: number;
}

export interface BiboLocalModel {
  id: string;
  brandId: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  sortOrder: number;
}

export interface BiboLocalProduct {
  id: string;
  sku: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  kind: BiboKind;
  brandId: string;
  modelId: string | null;
  price: number;
  stockQty: number;
  imageUrl: string | null;
  quality: BiboQuality | null;
  withFrame: boolean | null;
  warrantyMonths: number | null;
  portType: string | null;
  wattage: number | null;
  color: string | null;
  /** قسم صريح (من الإدارة/الاستوديو)؛ عند غيابه يُستنتج عبر deriveBiboCategory */
  category?: string | null;
  /** قسم فرعي اختياري */
  subcategory?: string | null;
  searchKeywords: string;
  createdAt: string;
}

export interface BiboLocalDataset {
  brands: BiboLocalBrand[];
  models: BiboLocalModel[];
  products: BiboLocalProduct[];
  /** أقسام إضافية من لوحة الإدارة تظهر في قائمة الأقسام حتى لو لم تحتوِ منتجات بعد */
  categories?: string[];
}

export const BIBO_LOCAL_BRANDS: BiboLocalBrand[] = [];
export const BIBO_LOCAL_MODELS: BiboLocalModel[] = [];
export const BIBO_LOCAL_PRODUCTS: BiboLocalProduct[] = [];

export const BIBO_LOCAL_DATASET: BiboLocalDataset = {
  brands: BIBO_LOCAL_BRANDS,
  models: BIBO_LOCAL_MODELS,
  products: BIBO_LOCAL_PRODUCTS,
};

type FlagKey =
  | "fCategory"
  | "fSubcategory"
  | "fBrand"
  | "fModel"
  | "fQuality"
  | "fFrame"
  | "fWarranty"
  | "fPort"
  | "fWatt"
  | "fColor"
  | "fStock"
  | "fPrice";

const FLAG_KEYS: FlagKey[] = [
  "fCategory",
  "fSubcategory",
  "fBrand",
  "fModel",
  "fQuality",
  "fFrame",
  "fWarranty",
  "fPort",
  "fWatt",
  "fColor",
  "fStock",
  "fPrice",
];

interface LocalBaseRow {
  product: BiboLocalProduct;
  brand: BiboLocalBrand;
  model: BiboLocalModel | null;
  fSearch: boolean;
  fKind: boolean;
  fCategory: boolean;
  fSubcategory: boolean;
  fBrand: boolean;
  fModel: boolean;
  fQuality: boolean;
  fFrame: boolean;
  fWarranty: boolean;
  fPort: boolean;
  fWatt: boolean;
  fColor: boolean;
  fStock: boolean;
  fPrice: boolean;
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((v) => String(v)) : [];
}

function asNumberArray(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value.map(Number).filter((n) => Number.isFinite(n));
}

function rowsWith(rows: LocalBaseRow[], skip?: FlagKey): LocalBaseRow[] {
  return rows.filter(
    (row) =>
      row.fSearch &&
      row.fKind &&
      FLAG_KEYS.every((key) => key === skip || row[key]),
  );
}

function countValues<T>(rows: LocalBaseRow[], pick: (row: LocalBaseRow) => T): Map<T, number> {
  const map = new Map<T, number>();
  for (const row of rows) {
    const v = pick(row);
    map.set(v, (map.get(v) ?? 0) + 1);
  }
  return map;
}

function localProductCategory(product: BiboLocalProduct): string {
  return deriveBiboCategory({
    kind: product.kind,
    nameAr: product.nameAr,
    nameEn: product.nameEn,
    category: product.category ?? null,
  });
}

function toRawProduct(row: LocalBaseRow): Record<string, unknown> {
  const p = row.product;
  return {
    id: p.id,
    sku: p.sku,
    slug: p.slug,
    name_ar: p.nameAr,
    name_en: p.nameEn,
    kind: p.kind,
    price: p.price,
    stock_qty: p.stockQty,
    image_url: p.imageUrl,
    quality: p.quality,
    with_frame: p.withFrame,
    warranty_months: p.warrantyMonths,
    port_type: p.portType,
    wattage: p.wattage,
    color: p.color,
    brand_id: row.brand.id,
    brand_name_ar: row.brand.nameAr,
    brand_name_en: row.brand.nameEn,
    brand_slug: row.brand.slug,
    model_id: row.model?.id ?? null,
    model_name_ar: row.model?.nameAr ?? null,
    model_name_en: row.model?.nameEn ?? null,
    model_slug: row.model?.slug ?? null,
    category: localProductCategory(p),
    subcategory: p.subcategory ?? null,
  };
}

const normalizeSort = (value: unknown): BiboSort => {
  const allowed: BiboSort[] = ["relevance", "price_asc", "price_desc", "newest", "name"];
  return allowed.includes(value as BiboSort) ? (value as BiboSort) : "relevance";
};

function sortLocalRows(rows: LocalBaseRow[], sort: BiboSort): LocalBaseRow[] {
  const copy = [...rows];
  copy.sort((a, b) => {
    if (sort === "relevance") {
      const sa = a.product.stockQty > 0 ? 1 : 0;
      const sb = b.product.stockQty > 0 ? 1 : 0;
      if (sa !== sb) return sb - sa;
      return a.product.nameAr.localeCompare(b.product.nameAr, "ar");
    }
    if (sort === "price_asc") return a.product.price - b.product.price;
    if (sort === "price_desc") return b.product.price - a.product.price;
    if (sort === "newest") return b.product.createdAt.localeCompare(a.product.createdAt);
    if (sort === "name") return a.product.nameAr.localeCompare(b.product.nameAr, "ar");
    return 0;
  });
  return copy;
}

export function searchLocalBiboCatalog(
  rawArgs: Record<string, unknown> = {},
  dataset: BiboLocalDataset = BIBO_LOCAL_DATASET,
) {
  const search =
    typeof rawArgs.p_search === "string" && rawArgs.p_search.trim()
      ? rawArgs.p_search.trim()
      : null;
  const kind: BiboKind | null =
    rawArgs.p_kind === "spare_part" || rawArgs.p_kind === "accessory"
      ? rawArgs.p_kind
      : null;
  const category =
    typeof rawArgs.p_category === "string" && rawArgs.p_category.trim()
      ? rawArgs.p_category.trim()
      : null;
  const subcategory =
    category && typeof rawArgs.p_subcategory === "string" && rawArgs.p_subcategory.trim()
      ? rawArgs.p_subcategory.trim()
      : null;
  const brandId =
    typeof rawArgs.p_brand_id === "string" && rawArgs.p_brand_id ? rawArgs.p_brand_id : null;
  const modelId =
    brandId && typeof rawArgs.p_model_id === "string" && rawArgs.p_model_id
      ? rawArgs.p_model_id
      : null;
  const quality = asStringArray(rawArgs.p_quality);
  const withFrame = typeof rawArgs.p_with_frame === "boolean" ? rawArgs.p_with_frame : null;
  const warranty = asNumberArray(rawArgs.p_warranty);
  const portType = asStringArray(rawArgs.p_port_type);
  const wattage = asNumberArray(rawArgs.p_wattage);
  const color = asStringArray(rawArgs.p_color);
  const inStock = rawArgs.p_in_stock === true;
  const minPrice =
    typeof rawArgs.p_min_price === "number" && Number.isFinite(rawArgs.p_min_price)
      ? rawArgs.p_min_price
      : null;
  const maxPrice =
    typeof rawArgs.p_max_price === "number" && Number.isFinite(rawArgs.p_max_price)
      ? rawArgs.p_max_price
      : null;
  const sort = normalizeSort(rawArgs.p_sort);
  const limit = Math.max(
    1,
    Math.min(60, Math.trunc(Number(rawArgs.p_limit) || BIBO_PAGE_SIZE)),
  );
  const offset = Math.max(0, Math.trunc(Number(rawArgs.p_offset) || 0));

  const brandById = new Map(dataset.brands.map((b) => [b.id, b]));
  const modelById = new Map(dataset.models.map((m) => [m.id, m]));

  const rows: LocalBaseRow[] = [];
  for (const product of dataset.products) {
    const brand = brandById.get(product.brandId);
    if (!brand) continue;
    const model = product.modelId ? (modelById.get(product.modelId) ?? null) : null;
    const searchText = [
      product.nameAr,
      product.nameEn,
      product.sku,
      product.searchKeywords,
      product.category ?? "",
      product.subcategory ?? "",
      brand.nameAr,
      brand.nameEn,
      model?.nameAr ?? "",
    ].join(" ");
    const productCategory = localProductCategory(product);
    const productSubcategory = (product.subcategory ?? "").trim();

    rows.push({
      product,
      brand,
      model,
      fSearch: search === null || matchesBiboSearch(searchText, search),
      fKind: kind === null || product.kind === kind,
      fCategory: category === null || normalizeBiboText(productCategory) === normalizeBiboText(category),
      fSubcategory:
        subcategory === null ||
        normalizeBiboText(productSubcategory) === normalizeBiboText(subcategory),
      fBrand: brandId === null || product.brandId === brandId,
      fModel: modelId === null || product.modelId === modelId,
      fQuality:
        quality.length === 0 ||
        (product.quality !== null && quality.includes(product.quality)),
      fFrame: withFrame === null || product.withFrame === withFrame,
      fWarranty:
        warranty.length === 0 ||
        (product.warrantyMonths !== null && warranty.includes(product.warrantyMonths)),
      fPort:
        portType.length === 0 ||
        (product.portType !== null && portType.includes(product.portType)),
      fWatt:
        wattage.length === 0 ||
        (product.wattage !== null && wattage.includes(product.wattage)),
      fColor: color.length === 0 || (product.color !== null && color.includes(product.color)),
      fStock: !inStock || product.stockQty > 0,
      fPrice:
        (minPrice === null || product.price >= minPrice) &&
        (maxPrice === null || product.price <= maxPrice),
    });
  }

  const matched = sortLocalRows(rowsWith(rows), sort);
  const paged = matched.slice(offset, offset + limit).map(toRawProduct);

  const brandRows = rows.filter(
    (row) =>
      row.fSearch &&
      row.fKind &&
      (
        [
          "fCategory",
          "fSubcategory",
          "fQuality",
          "fFrame",
          "fWarranty",
          "fPort",
          "fWatt",
          "fColor",
          "fStock",
          "fPrice",
        ] as const
      ).every((key) => row[key]),
  );
  const brandCountsFinal = countValues(brandRows, (r) => r.product.brandId);

  const brandsFacet = dataset.brands
    .map((b) => ({
      value: b.id,
      label: b.nameAr,
      labelEn: b.nameEn,
      slug: b.slug,
      count: brandCountsFinal.get(b.id) ?? 0,
    }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        (brandById.get(a.value)?.sortOrder ?? 0) - (brandById.get(b.value)?.sortOrder ?? 0) ||
        a.label.localeCompare(b.label, "ar"),
    );

  const categoryCounts = countValues(
    rowsWith(rows, "fCategory"),
    (r) => localProductCategory(r.product),
  );
  const categoryNames: string[] = [];
  const addCategoryName = (name: string | null | undefined) => {
    const clean = (name || "").trim();
    if (clean && !categoryNames.includes(clean)) categoryNames.push(clean);
  };
  for (const c of dataset.categories ?? []) addCategoryName(c);
  for (const p of dataset.products) addCategoryName(localProductCategory(p));
  const categoryFacet = categoryNames
    .map((value) => ({ value, label: value, count: categoryCounts.get(value) ?? 0 }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "ar"));

  const subcategoryCounts = countValues(
    rowsWith(rows, "fSubcategory").filter((r) => Boolean(r.product.subcategory?.trim())),
    (r) => (r.product.subcategory ?? "").trim(),
  );
  const subcategoryFacet = Array.from(subcategoryCounts.entries())
    .map(([value, count]) => ({ value, label: value, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "ar"));

  const modelCounts = countValues(
    rowsWith(rows, "fModel").filter((r) => r.product.modelId !== null),
    (r) => r.product.modelId,
  );
  const modelsFacet = brandId
    ? dataset.models
        .filter((m) => m.brandId === brandId)
        .map((m) => ({
          value: m.id,
          label: m.nameAr,
          labelEn: m.nameEn,
          slug: m.slug,
          brandId: m.brandId,
          count: modelCounts.get(m.id) ?? 0,
        }))
        .sort(
          (a, b) =>
            b.count - a.count ||
            (modelById.get(a.value)?.sortOrder ?? 0) - (modelById.get(b.value)?.sortOrder ?? 0) ||
            a.label.localeCompare(b.label, "ar"),
        )
    : [];

  const qualityCounts = countValues(
    rowsWith(rows, "fQuality").filter((r) => r.product.quality !== null),
    (r) => r.product.quality,
  );
  const qualityFacet = BIBO_QUALITY_OPTIONS.map((q) => ({
    value: q.value,
    count: qualityCounts.get(q.value) ?? 0,
  }));

  const frameCounts = countValues(
    rowsWith(rows, "fFrame").filter((r) => r.product.withFrame !== null),
    (r) => r.product.withFrame,
  );
  const frameFacet = [
    { value: true, count: frameCounts.get(true) ?? 0 },
    { value: false, count: frameCounts.get(false) ?? 0 },
  ];

  const warrantyCounts = countValues(
    rowsWith(rows, "fWarranty").filter((r) => r.product.warrantyMonths !== null),
    (r) => r.product.warrantyMonths,
  );
  const warrantyOptions = Array.from(
    new Set(
      dataset.products
        .filter((p) => p.kind === "spare_part" && p.warrantyMonths !== null)
        .map((p) => p.warrantyMonths as number),
    ),
  ).sort((a, b) => a - b);
  const warrantyFacet = warrantyOptions.map((value) => ({
    value,
    count: warrantyCounts.get(value) ?? 0,
  }));

  const portCounts = countValues(
    rowsWith(rows, "fPort").filter((r) => r.product.portType !== null),
    (r) => r.product.portType,
  );
  const portOptions = Array.from(
    new Set(
      dataset.products
        .filter((p) => p.kind === "accessory" && p.portType !== null)
        .map((p) => p.portType as string),
    ),
  );
  const portFacet = portOptions
    .map((value) => ({ value, count: portCounts.get(value) ?? 0 }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));

  const wattCounts = countValues(
    rowsWith(rows, "fWatt").filter((r) => r.product.wattage !== null),
    (r) => r.product.wattage,
  );
  const wattOptions = Array.from(
    new Set(
      dataset.products
        .filter((p) => p.kind === "accessory" && p.wattage !== null)
        .map((p) => p.wattage as number),
    ),
  ).sort((a, b) => a - b);
  const wattFacet = wattOptions.map((value) => ({
    value,
    count: wattCounts.get(value) ?? 0,
  }));

  const colorCounts = countValues(
    rowsWith(rows, "fColor").filter((r) => r.product.color !== null),
    (r) => r.product.color,
  );
  const colorOptions = Array.from(
    new Set(
      dataset.products
        .filter((p) => p.kind === "accessory" && p.color !== null)
        .map((p) => p.color as string),
    ),
  );
  const colorFacet = colorOptions
    .map((value) => ({ value, count: colorCounts.get(value) ?? 0 }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));

  const priceRows = rows.filter(
    (row) =>
      row.fSearch &&
      row.fKind &&
      (
        [
          "fCategory",
          "fSubcategory",
          "fBrand",
          "fModel",
          "fQuality",
          "fFrame",
          "fWarranty",
          "fPort",
          "fWatt",
          "fColor",
          "fStock",
        ] as const
      ).every((key) => row[key]),
  );
  let minFound: number | null = null;
  let maxFound: number | null = null;
  for (const row of priceRows) {
    const price = row.product.price;
    if (minFound === null || price < minFound) minFound = price;
    if (maxFound === null || price > maxFound) maxFound = price;
  }
  const priceFacet = { min: minFound, max: maxFound };

  return {
    total: matched.length,
    limit,
    offset,
    products: paged,
    facets: {
      brands: brandsFacet,
      models: modelsFacet,
      category: categoryFacet,
      subcategory: subcategoryFacet,
      quality: qualityFacet,
      withFrame: frameFacet,
      warranty: warrantyFacet,
      portType: portFacet,
      wattage: wattFacet,
      color: colorFacet,
      price: priceFacet,
    },
  };
}

type LocalRow = Record<string, unknown>;

function localTableRows(table: string, dataset: BiboLocalDataset): LocalRow[] {
  if (table === "bibo_brands") {
    return dataset.brands.map((b) => ({
      id: b.id,
      slug: b.slug,
      name_ar: b.nameAr,
      name_en: b.nameEn,
      is_active: true,
      sort_order: b.sortOrder,
    }));
  }
  if (table === "bibo_models") {
    return dataset.models.map((m) => ({
      id: m.id,
      brand_id: m.brandId,
      slug: m.slug,
      name_ar: m.nameAr,
      name_en: m.nameEn,
      is_active: true,
      sort_order: m.sortOrder,
    }));
  }
  return [];
}

function createLocalQueryBuilder(table: string, dataset: BiboLocalDataset) {
  let rows: LocalRow[] = localTableRows(table, dataset);
  const builder = {
    select: () => builder,
    eq: (col: string, val: unknown) => {
      rows = rows.filter((r) => r[col] === val);
      return builder;
    },
    order: (col: string, opts?: { ascending?: boolean }) => {
      const asc = opts?.ascending !== false;
      rows = [...rows].sort((a, b) => {
        const va = a[col];
        const vb = b[col];
        if (typeof va === "number" && typeof vb === "number") return asc ? va - vb : vb - va;
        return asc
          ? String(va ?? "").localeCompare(String(vb ?? ""), "ar")
          : String(vb ?? "").localeCompare(String(va ?? ""), "ar");
      });
      return builder;
    },
    then: <TResult1 = { data: LocalRow[]; error: null }>(
      onfulfilled?: ((value: { data: LocalRow[]; error: null }) => TResult1 | PromiseLike<TResult1>) | null,
    ) => Promise.resolve({ data: rows, error: null }).then(onfulfilled),
  };
  return builder;
}

export function createBiboLocalClient(
  dataset: BiboLocalDataset = BIBO_LOCAL_DATASET,
): SupabaseClient {
  const client = {
    rpc: async (fn: string, args: Record<string, unknown> = {}) => {
      if (fn !== "bibo_search_catalog") {
        return { data: null, error: { message: `Unknown RPC: ${fn}` } };
      }
      return { data: searchLocalBiboCatalog(args, dataset), error: null };
    },
    from: (table: string) => createLocalQueryBuilder(table, dataset),
  };
  return client as unknown as SupabaseClient;
}
