// ============================================================================
// جسر توحيد مصدر المنتجات الحقيقي:
//  - منتجات لوحة الإدارة / استوديو التصميم (storeStorage)
//  - أقسام المتجر ومتفرعاتها القادمة من DesignerStudio / الإدارة
//  - بدون أي منتجات تجريبية أو وهمية محقونة
// ============================================================================

import { deriveBiboCategory, normalizeBiboText, type BiboKind } from "./biboCatalog";
import {
  BIBO_LOCAL_DATASET,
  type BiboLocalBrand,
  type BiboLocalDataset,
  type BiboLocalModel,
  type BiboLocalProduct,
} from "./biboLocalCatalog";

export interface BiboAdminProductInput {
  id: number;
  name: string;
  price: number;
  quantity?: number;
  category?: string;
  subcategory?: string;
  image?: string;
  images?: string[];
  createdAt?: string;
}

export const ADMIN_BRAND_ID = "aaaaaaaa-0000-4000-8000-000000000001";

const ADMIN_BRAND: BiboLocalBrand = {
  id: ADMIN_BRAND_ID,
  slug: "bebo-store",
  nameAr: "متجر بيبو",
  nameEn: "BEBO Store",
  sortOrder: 99,
};

const ADMIN_CREATED_AT = "2026-01-01T00:00:00.000Z";

function adminProductKind(category: string, name: string): BiboKind {
  const cat = normalizeBiboText(category);
  if (cat.includes("قطع غيار")) return "spare_part";
  if (cat) return "accessory";
  const text = normalizeBiboText(name);
  if (/(شاشه|بطاريه|باغه|فلاته|سوكيت|فليكس|فريم|screen|battery|flex)/.test(text)) {
    return "spare_part";
  }
  return "accessory";
}

function pickImage(input: BiboAdminProductInput): string | null {
  const list = Array.isArray(input.images) ? input.images : [];
  for (const candidate of [...list, input.image]) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  }
  return null;
}

function cleanCategories(categories: string[] | undefined): string[] {
  const out: string[] = [];
  for (const raw of categories ?? []) {
    const value = typeof raw === "string" ? raw.trim() : "";
    if (value && !out.includes(value)) out.push(value);
  }
  return out;
}

function canonicalizeBrands(dataset: BiboLocalDataset): {
  brands: BiboLocalBrand[];
  models: BiboLocalModel[];
  products: BiboLocalProduct[];
} {
  const brands: BiboLocalBrand[] = [];
  const aliasByOldId = new Map<string, string>();
  const canonicalByName = new Map<string, string>();
  for (const brand of dataset.brands) {
    const key = normalizeBiboText(brand.nameAr || brand.nameEn) || brand.id;
    const existingId = canonicalByName.get(key);
    if (existingId) {
      aliasByOldId.set(brand.id, existingId);
      continue;
    }
    canonicalByName.set(key, brand.id);
    aliasByOldId.set(brand.id, brand.id);
    brands.push(brand);
  }
  const resolveBrand = (id: string): string => aliasByOldId.get(id) ?? id;
  const models = dataset.models
    .map((m) => ({ ...m, brandId: resolveBrand(m.brandId) }))
    .filter((m) => brands.some((b) => b.id === m.brandId));
  const seenIds = new Set<string>();
  const products: BiboLocalProduct[] = [];
  for (const p of dataset.products) {
    if (seenIds.has(p.id)) continue;
    seenIds.add(p.id);
    products.push({ ...p, brandId: resolveBrand(p.brandId) });
  }
  return { brands, models, products };
}

/**
 * بناء مجموعة البيانات من منتجات الإدارة/الاستوديو فقط:
 *  - الحفاظ على المعرّف الرقمي الحقيقي (`String(input.id)`) لربطه بالسلة والمفضلة والمخزون
 *  - إضافة أقسام الإدارة لعرضها في الشريط الجانبي
 */
export function buildBiboDataset(
  base: BiboLocalDataset = BIBO_LOCAL_DATASET,
  adminProducts: BiboAdminProductInput[] = [],
  categories: string[] = [],
): BiboLocalDataset {
  const canonical = canonicalizeBrands(base);
  const brands = [...canonical.brands];
  const products = [...canonical.products];
  let hasAdminBrand = brands.some((b) => b.id === ADMIN_BRAND_ID);
  const indexById = new Map<string, number>();
  products.forEach((p, idx) => indexById.set(p.id, idx));

  for (const input of Array.isArray(adminProducts) ? adminProducts : []) {
    const name = (input?.name ?? "").trim();
    if (!name) continue;
    const price = Number.isFinite(Number(input.price)) ? Math.max(0, Number(input.price)) : 0;
    const quantity = Math.max(0, Math.trunc(Number(input.quantity) || 0));
    const image = pickImage(input);
    const category = (input.category ?? "").trim();
    const subcategory = (input.subcategory ?? "").trim() || null;
    const id = String(input.id);

    if (!hasAdminBrand) {
      brands.push(ADMIN_BRAND);
      hasAdminBrand = true;
    }

    const existingIndex = indexById.get(id);
    const kind = adminProductKind(category, name);
    const built: BiboLocalProduct = {
      id,
      sku: `PRD-${input.id}`,
      slug: `product-${input.id}`,
      nameAr: name,
      nameEn: "",
      kind,
      brandId: ADMIN_BRAND_ID,
      modelId: null,
      price,
      stockQty: quantity,
      imageUrl: image,
      quality: null,
      withFrame: null,
      warrantyMonths: null,
      portType: null,
      wattage: null,
      color: null,
      category: category || deriveBiboCategory({ kind, nameAr: name }),
      subcategory,
      searchKeywords: `${name} ${category} ${subcategory ?? ""}`.trim(),
      createdAt: input.createdAt || ADMIN_CREATED_AT,
    };

    if (existingIndex !== undefined) {
      products[existingIndex] = built;
    } else {
      indexById.set(id, products.length);
      products.push(built);
    }
  }

  return {
    brands,
    models: canonical.models,
    products,
    categories: cleanCategories(categories),
  };
}

export function isSameBiboProductName(a: string, b: string): boolean {
  const na = normalizeBiboText(a);
  return Boolean(na) && na === normalizeBiboText(b);
}
