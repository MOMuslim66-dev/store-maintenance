"use client";

// تبويب "الأقسام والمنتجات" داخل استوديو التصميم (لوحة الإدارة).
// يدعم: عدة صور للمنتج (رفع محلي أو رابط) + فيديو قصير (رفع محلي أو رابط).
// الكمية تظل مسؤولية المخزن/الإدارة فقط.

import React, { useEffect, useRef, useState } from "react";
import {
  Product,
  StoreCategoryNode,
  deleteCategory,
  deleteProduct,
  getCategories,
  getCategoryTree,
  getProducts,
  renameCategory,
  saveCategories,
  saveCategoryTree,
  upsertProduct,
} from "@/lib/storeStorage";
import { getAccessoriesInventory } from "@/lib/staffSystem";
import { isSafeImageUrl, isSafeMediaUrl, readImageFile, readVideoFile } from "@/lib/mediaInput";

const FIELD =
  "mt-1 w-full rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-400/60";
const CARD = "space-y-4 rounded-2xl border border-white/10 bg-[#12141a] p-5";
const MAX_IMAGES = 10;

interface FormState {
  id?: number;
  name: string;
  price: string;
  category: string;
  subcategory: string;
  images: string[];
  videoUrl: string;
}

const EMPTY_FORM: FormState = {
  id: undefined,
  name: "",
  price: "",
  category: "",
  subcategory: "",
  images: [],
  videoUrl: "",
};

export default function DesignerProducts() {
  const [categories, setCategoriesState] = useState<string[]>([]);
  const [categoryTree, setCategoryTree] = useState<StoreCategoryNode[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [newCategory, setNewCategory] = useState("");
  const [subInputs, setSubInputs] = useState<Record<string, string>>({});
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [videoBusy, setVideoBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [showImport, setShowImport] = useState(false);
  const imageFileRef = useRef<HTMLInputElement | null>(null);
  const videoFileRef = useRef<HTMLInputElement | null>(null);

  const reload = () => {
    setCategoriesState(getCategories());
    setCategoryTree(getCategoryTree());
    setProducts(getProducts());
  };

  useEffect(() => {
    const timer = window.setTimeout(reload, 0);
    window.addEventListener("store-updated", reload);
    window.addEventListener("storage", reload);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("store-updated", reload);
      window.removeEventListener("storage", reload);
    };
  }, []);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2600);
  };

  const addCategory = () => {
    const name = newCategory.trim();
    if (!name) return;
    if (categories.includes(name)) return flash("القسم موجود بالفعل.");
    saveCategories([...categories, name]);
    setNewCategory("");
    reload();
    flash("تمت إضافة القسم.");
  };

  const removeCategory = (name: string) => {
    const inUse = products.some((p) => p.category === name);
    if (inUse && !window.confirm(`القسم "${name}" فيه منتجات. حذفه هينقل منتجاته لأول قسم متاح. تكمل؟`)) return;
    deleteCategory(name);
    reload();
    flash("تم حذف القسم.");
  };

  const renameCategoryHandler = (oldName: string) => {
    const next = window.prompt("الاسم الجديد للقسم:", oldName);
    if (!next || !next.trim() || next.trim() === oldName) return;
    renameCategory(oldName, next.trim());
    reload();
    flash("تم تعديل اسم القسم.");
  };

  const addSubcategory = (parentName: string) => {
    const sub = (subInputs[parentName] || "").trim();
    if (!sub) return;
    const nextTree = categoryTree.map((n) =>
      n.name === parentName
        ? { ...n, subcategories: n.subcategories.includes(sub) ? n.subcategories : [...n.subcategories, sub] }
        : n
    );
    saveCategoryTree(nextTree);
    setSubInputs((prev) => ({ ...prev, [parentName]: "" }));
    reload();
    flash("تمت إضافة القسم الفرعي.");
  };

  const renameSubcategory = (parentName: string, oldSub: string) => {
    const next = window.prompt("الاسم الجديد للماركة / القسم الفرعي:", oldSub);
    if (!next || !next.trim() || next.trim() === oldSub) return;
    const cleanNext = next.trim();
    const nextTree = categoryTree.map((n) =>
      n.name === parentName
        ? {
            ...n,
            subcategories: n.subcategories.map((s) => (s === oldSub ? cleanNext : s)),
          }
        : n
    );
    saveCategoryTree(nextTree);
    reload();
    flash("تم تعديل اسم القسم الفرعي.");
  };

  const removeSubcategory = (parentName: string, subName: string) => {
    const nextTree = categoryTree.map((n) =>
      n.name === parentName
        ? { ...n, subcategories: n.subcategories.filter((s) => s !== subName) }
        : n
    );
    saveCategoryTree(nextTree);
    reload();
    flash("تم حذف القسم الفرعي.");
  };

  const startEdit = (p: Product) => {
    const gallery =
      Array.isArray(p.images) && p.images.length > 0
        ? [...p.images]
        : p.image && isSafeImageUrl(p.image)
          ? [p.image]
          : [];
    setForm({
      id: p.id,
      name: p.name,
      price: String(p.price),
      category: p.category,
      subcategory: p.subcategory || "",
      images: gallery,
      videoUrl: p.videoUrl || "",
    });
    setImageUrlInput("");
  };

  const submitProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    const price = Number(form.price);
    if (!name) return flash("اكتب اسم المنتج.");
    if (!Number.isFinite(price) || price < 0) return flash("السعر غير صحيح.");
    if (!form.category) return flash("اختر قسمًا.");

    const existing = form.id ? products.find((p) => p.id === form.id) : undefined;
    const images = form.images.filter((u) => isSafeImageUrl(u)).slice(0, MAX_IMAGES);
    upsertProduct({
      id: form.id,
      name,
      price,
      category: form.category,
      subcategory: form.subcategory.trim() || undefined,
      image: images[0] || "",
      images,
      videoUrl: form.videoUrl.trim() && isSafeMediaUrl(form.videoUrl.trim()) ? form.videoUrl.trim() : undefined,
      quantity: existing ? existing.quantity : undefined,
      minStock: existing?.minStock,
      wholesalePrice: existing?.wholesalePrice,
      discountPercent: existing?.discountPercent,
      discountPrice: existing?.discountPrice,
      branchId: existing?.branchId ?? "ALL",
    });
    setForm(EMPTY_FORM);
    setImageUrlInput("");
    reload();
    flash(form.id ? "تم تحديث المنتج." : "تمت إضافة المنتج.");
  };

  const removeProduct = (p: Product) => {
    if (!window.confirm(`حذف "${p.name}" نهائيًا من المتجر؟`)) return;
    deleteProduct(p.id);
    reload();
    flash("تم حذف المنتج.");
  };

  /* ---------- إدارة صور المنتج المتعددة ---------- */
  const addImageUrl = () => {
    const url = imageUrlInput.trim();
    if (!url) return;
    if (!isSafeImageUrl(url)) return flash("رابط الصورة غير صالح (استخدم https://...).");
    setForm((f) => {
      if (f.images.length >= MAX_IMAGES) {
        flash(`الحد الأقصى ${MAX_IMAGES} صور للمنتج.`);
        return f;
      }
      if (f.images.includes(url)) return f;
      return { ...f, images: [...f.images, url] };
    });
    setImageUrlInput("");
  };

  const handleImageUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = MAX_IMAGES - form.images.length;
    if (remaining <= 0) return flash(`الحد الأقصى ${MAX_IMAGES} صور للمنتج.`);
    const picked = Array.from(files).slice(0, remaining);
    const added: string[] = [];
    for (const file of picked) {
      try {
        const dataUrl = await readImageFile(file, 1280, 0.78);
        if (isSafeImageUrl(dataUrl)) added.push(dataUrl);
      } catch (err) {
        flash(err instanceof Error ? err.message : "تعذّر رفع الصورة.");
      }
    }
    if (added.length > 0) {
      setForm((f) => ({ ...f, images: [...f.images, ...added].slice(0, MAX_IMAGES) }));
      flash(`تمت إضافة ${added.length} صورة.`);
    }
  };

  const removeImage = (idx: number) => {
    setForm((f) => ({ ...f, images: f.images.filter((_, i) => i !== idx) }));
  };

  const makeMainImage = (idx: number) => {
    setForm((f) => {
      if (idx <= 0 || idx >= f.images.length) return f;
      const next = [...f.images];
      const [picked] = next.splice(idx, 1);
      return { ...f, images: [picked, ...next] };
    });
  };

  /* ---------- فيديو المنتج القصير ---------- */
  const setVideoFromUrl = (value: string) => {
    setForm((f) => ({ ...f, videoUrl: value }));
  };

  const handleVideoUpload = async (file: File | null) => {
    if (!file) return;
    setVideoBusy(true);
    try {
      const dataUrl = await readVideoFile(file);
      setForm((f) => ({ ...f, videoUrl: dataUrl }));
      flash("تم رفع فيديو المنتج.");
    } catch (err) {
      flash(err instanceof Error ? err.message : "تعذّر رفع الفيديو.");
    } finally {
      setVideoBusy(false);
    }
  };

  const isEmbeddableVideo = (url: string) =>
    /youtube\.com|youtu\.be|vimeo\.com/i.test(url);

  return (
    <div className="space-y-6">
      {toast && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-bold text-emerald-300">
          {toast}
        </div>
      )}

      <div className={CARD}>
        <h2 className="text-base font-extrabold text-white">الأقسام ومتفرعاتها</h2>
        <div className="space-y-2.5">
          {categoryTree.map((node) => (
            <div key={node.name} className="rounded-xl border border-white/10 bg-[#0b0c10] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-white">{node.name}</span>
                <div className="flex items-center gap-2 text-xs">
                  <button type="button" onClick={() => renameCategoryHandler(node.name)} className="text-zinc-400 hover:text-white" title="تعديل الاسم">✎</button>
                  <button type="button" onClick={() => removeCategory(node.name)} className="text-rose-400 hover:text-rose-300" title="حذف">✕</button>
                </div>
              </div>
              {node.subcategories.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {node.subcategories.map((sub) => (
                    <span key={sub} className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-zinc-200">
                      {sub}
                      <button type="button" onClick={() => renameSubcategory(node.name, sub)} className="text-zinc-400 hover:text-white" title="تعديل الفرعي">✎</button>
                      <button type="button" onClick={() => removeSubcategory(node.name, sub)} className="text-rose-400 hover:text-rose-300" title="حذف الفرعي">✕</button>
                    </span>
                  ))}
                </div>
              ) : null}
              <div className="flex gap-2">
                <input
                  value={subInputs[node.name] || ""}
                  onChange={(e) => setSubInputs((prev) => ({ ...prev, [node.name]: e.target.value }))}
                  placeholder={`قسم فرعي داخل ${node.name}...`}
                  className="w-full rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-400/50"
                />
                <button
                  type="button"
                  onClick={() => addSubcategory(node.name)}
                  className="shrink-0 rounded-lg border border-white/15 px-3 py-1.5 text-[11px] font-bold text-zinc-200 hover:bg-white/10"
                >
                  + فرعي
                </button>
              </div>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="اسم قسم رئيسي جديد" className={FIELD} />
          <button type="button" onClick={addCategory} className="shrink-0 rounded-xl bg-white px-4 py-2 text-xs font-black text-zinc-950">إضافة قسم</button>
        </div>
      </div>

      <form onSubmit={submitProduct} className={CARD}>
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-white">{form.id ? "تعديل منتج" : "إضافة منتج جديد"}</h2>
          {form.id && (
            <button
              type="button"
              onClick={() => {
                setForm(EMPTY_FORM);
                setImageUrlInput("");
              }}
              className="text-xs text-zinc-400 hover:text-white"
            >
              إلغاء التعديل
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-xs text-zinc-400">الاسم
            <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className={FIELD} />
          </label>
          <label className="text-xs text-zinc-400">السعر
            <input type="number" min={0} value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} className={FIELD} />
          </label>
          <label className="text-xs text-zinc-400">القسم
            <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value, subcategory: "" }))} className={FIELD}>
              <option value="">اختر قسمًا</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          {(() => {
            const subs = categoryTree.find((n) => n.name === form.category)?.subcategories ?? [];
            if (subs.length === 0) return null;
            return (
              <label className="text-xs text-zinc-400">القسم الفرعي (اختياري)
                <select value={form.subcategory} onChange={(e) => setForm((f) => ({ ...f, subcategory: e.target.value }))} className={FIELD}>
                  <option value="">بدون قسم فرعي</option>
                  {subs.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
            );
          })()}
        </div>

        {/* صور المنتج المتعددة */}
        <div className="space-y-3 rounded-xl border border-white/10 bg-black/20 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-white">
              صور المنتج <span className="text-xs font-normal text-zinc-400">({form.images.length} / {MAX_IMAGES})</span>
            </h3>
            <span className="text-[11px] text-zinc-500">أول صورة هي الرئيسية في المتجر — يمكنك إضافة الصور التي تريدها بالعدد والترتيب.</span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]">
            <input
              dir="ltr"
              value={imageUrlInput}
              onChange={(e) => setImageUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addImageUrl();
                }
              }}
              placeholder="رابط صورة https://..."
              className={FIELD}
            />
            <button type="button" onClick={addImageUrl} className="rounded-xl border border-white/15 px-4 py-2 text-xs font-bold text-white hover:bg-white/10">
              + إضافة رابط
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => imageFileRef.current?.click()}
                disabled={form.images.length >= MAX_IMAGES}
                className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                📁 رفع صور من الجهاز
              </button>
              <span className="text-[11px] text-zinc-400">
                يمكن اختيار أكثر من صورة دفعة واحدة — تُضغط تلقائيًا (حتى {MAX_IMAGES} صور).
              </span>
              <input
                ref={imageFileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handleImageUpload(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>
          </div>

          {form.images.length > 0 && (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {form.images.map((src, idx) => (
                <div key={`${idx}-${src.slice(0, 24)}`} className="group relative overflow-hidden rounded-xl border border-white/10 bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`صورة ${idx + 1}`} className="h-20 w-full object-cover" />
                  {idx === 0 ? (
                    <span className="absolute start-1 top-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[9px] font-black text-black">
                      رئيسية
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => makeMainImage(idx)}
                      className="absolute start-1 top-1 rounded-full bg-black/75 px-2 py-0.5 text-[9px] font-bold text-white opacity-0 transition group-hover:opacity-100"
                    >
                      اجعلها رئيسية
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeImage(idx)}
                    title="حذف الصورة"
                    className="absolute end-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500/90 text-[10px] font-black text-white"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* فيديو المنتج القصير */}
        <div className="space-y-3 rounded-xl border border-white/10 bg-black/20 p-4">
          <h3 className="text-sm font-extrabold text-white">فيديو قصير للمنتج (اختياري)</h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]">
            <input
              dir="ltr"
              value={form.videoUrl.startsWith("data:") ? "" : form.videoUrl}
              onChange={(e) => setVideoFromUrl(e.target.value)}
              placeholder="رابط فيديو مباشر (mp4 / webm) أو يوتيوب / فيميو"
              className={FIELD}
            />
            {form.videoUrl && (
              <button
                type="button"
                onClick={() => setVideoFromUrl("")}
                className="rounded-xl border border-rose-500/35 px-4 py-2 text-xs font-bold text-rose-300"
              >
                إزالة الفيديو
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => videoFileRef.current?.click()}
              disabled={videoBusy}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              🎬 {videoBusy ? "جارٍ رفع الفيديو..." : "رفع فيديو من الجهاز"}
            </button>
            <span className="text-[11px] text-zinc-400">
              MP4/WebM بحد أقصى 3 ميجابايت — الفيديوهات الأكبر أو يوتيوب/فيميو استخدم لها الرابط بالأعلى.
            </span>
            <input
              ref={videoFileRef}
              type="file"
              accept="video/mp4,video/webm"
              disabled={videoBusy}
              className="hidden"
              onChange={(e) => {
                void handleVideoUpload(e.target.files?.[0] ?? null);
                e.target.value = "";
              }}
            />
          </div>
          {videoBusy && <p className="text-xs text-zinc-400">جارٍ رفع الفيديو...</p>}
          {form.videoUrl && (
            <div className="overflow-hidden rounded-xl border border-white/10 bg-black">
              {isEmbeddableVideo(form.videoUrl) ? (
                <p className="p-3 text-xs text-zinc-300" dir="ltr">
                  🎬 {form.videoUrl}
                </p>
              ) : (
                <video src={form.videoUrl} controls className="max-h-56 w-full" />
              )}
            </div>
          )}
        </div>

        <button type="submit" className="rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-black text-zinc-950">
          {form.id ? "حفظ التعديل" : "إضافة المنتج"}
        </button>
      </form>

      <div className={CARD}>
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-white">المنتجات الحالية ({products.length})</h2>
          <button type="button" onClick={() => setShowImport((v) => !v)} className="rounded-xl border border-white/15 px-4 py-2 text-xs font-bold text-white">
            استيراد من المخزون
          </button>
        </div>
        {showImport && <WarehouseImport products={products} categories={categories} onImported={() => { reload(); flash("تم استيراد المنتجات المختارة."); }} />}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {products.map((p) => {
            const imgCount = p.images?.length || (p.image ? 1 : 0);
            return (
              <div key={p.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#0b0c10] p-3 text-xs">
                {isSafeImageUrl(p.image) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.image} alt={p.name} className="h-12 w-12 rounded-lg object-cover" />
                ) : (
                  <div className="h-12 w-12 rounded-lg bg-white/10" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-white">{p.name}</p>
                  <p className="text-zinc-400">{p.category} • {p.price} ج.م</p>
                  <p className="text-zinc-500">
                    {imgCount} صورة{p.videoUrl ? " • 🎬 فيديو" : ""} • المتاح: {p.quantity ?? 0}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col gap-1">
                  <button type="button" onClick={() => startEdit(p)} className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-white">تعديل</button>
                  <button type="button" onClick={() => removeProduct(p)} className="rounded-lg border border-rose-500/35 px-2.5 py-1 text-[11px] text-rose-300">حذف</button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function WarehouseImport({
  products,
  categories,
  onImported,
}: {
  products: Product[];
  categories: string[];
  onImported: () => void;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const inventory = getAccessoriesInventory();
  const existingNames = new Set(products.map((p) => p.name.trim().toLowerCase()));
  const notYetListed = inventory.filter((item) => !existingNames.has((item.name || "").trim().toLowerCase()));

  const toggle = (name: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name); else next.add(name);
      return next;
    });
  };

  const importSelected = () => {
    for (const item of notYetListed) {
      if (!selected.has(item.name)) continue;
      upsertProduct({
        name: item.name,
        price: item.retailPrice,
        wholesalePrice: item.wholesalePrice,
        category: categories.includes(item.category) ? item.category : categories[0] || "إكسسوارات",
        image: item.image || "",
        images: item.image ? [item.image] : [],
        quantity: item.quantity,
        minStock: item.minStock,
        branchId: item.branchId || "ALL",
      });
    }
    setSelected(new Set());
    onImported();
  };

  if (notYetListed.length === 0) {
    return <p className="rounded-xl border border-white/10 bg-[#0b0c10] p-4 text-xs text-zinc-400">كل أصناف المخزون موجودة بالفعل في المتجر.</p>;
  }

  return (
    <div className="space-y-3 rounded-xl border border-amber-500/25 bg-amber-500/5 p-4">
      <p className="text-xs text-amber-200">
        دي أصناف موجودة في جرد المخزن ومش ظاهرة في المتجر. الكمية هتتاخد كلقطة لحظة الإضافة فقط — تحديثها بعد كده من مسؤولية المخزن/الإدارة.
      </p>
      <div className="max-h-56 space-y-1.5 overflow-y-auto">
        {notYetListed.map((item) => (
          <label key={item.name} className="flex items-center gap-2 text-xs text-zinc-300">
            <input type="checkbox" checked={selected.has(item.name)} onChange={() => toggle(item.name)} />
            {item.name} — {item.category || "بدون قسم"} — متاح بالمخزن: {item.quantity}
          </label>
        ))}
      </div>
      <button type="button" disabled={selected.size === 0} onClick={importSelected} className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-zinc-950 disabled:opacity-40">
        استيراد المختار ({selected.size})
      </button>
    </div>
  );
}
