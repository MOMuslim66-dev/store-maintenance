"use client";

// تبويب "الأقسام والمنتجات" داخل لوحة المصمم.
// بيستخدم نفس دوال lib/storeStorage.ts اللي لوحة الإدارة بتستخدمها لإدارة
// المنتجات الظاهرة فعليًا في المتجر، فأي تعديل هنا بيبان على الموقع فورًا.
//
// قاعدة مهمة لمنع التعارض مع المخزون الحقيقي: المصمم ميقدرش يعدّل "الكمية"
// إطلاقًا من هنا. الكمية الظاهرة في المتجر مسؤولية أمين المخزن/الإدارة فقط
// (عن طريق لوحة الإدارة)، وبتتسحب هنا للعرض فقط. لما المصمم "يستورد" منتج
// جديد من المخزون، بتتاخد الكمية كـ "لقطة" لحظة الاستيراد بس، وتحديثها بعد
// كده برضه مسؤولية المخزن.

import React, { useEffect, useState } from "react";
import {
  Product,
  deleteCategory,
  deleteProduct,
  getCategories,
  getProducts,
  renameCategory,
  saveCategories,
  upsertProduct,
} from "@/lib/storeStorage";
import { getAccessoriesInventory } from "@/lib/staffSystem";
import { isSafeImageUrl, readImageFile } from "@/lib/mediaInput";

const FIELD =
  "mt-1 w-full rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-400/60";
const CARD = "space-y-4 rounded-2xl border border-white/10 bg-[#12141a] p-5";

const EMPTY_FORM = { id: undefined as number | undefined, name: "", price: "", category: "", image: "" };

export default function DesignerProducts() {
  const [categories, setCategoriesState] = useState<string[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [newCategory, setNewCategory] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [toast, setToast] = useState("");
  const [showImport, setShowImport] = useState(false);

  const reload = () => {
    setCategoriesState(getCategories());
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
    window.setTimeout(() => setToast(""), 2400);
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

  const startEdit = (p: Product) => {
    setForm({ id: p.id, name: p.name, price: String(p.price), category: p.category, image: p.image });
  };

  const submitProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    const price = Number(form.price);
    if (!name) return flash("اكتب اسم المنتج.");
    if (!Number.isFinite(price) || price < 0) return flash("السعر غير صحيح.");
    if (!form.category) return flash("اختر قسمًا.");

    const existing = form.id ? products.find((p) => p.id === form.id) : undefined;
    upsertProduct({
      id: form.id,
      name,
      price,
      category: form.category,
      image: form.image,
      // الكمية تتحفظ كما هي لو المنتج موجود بالفعل (مش من حق المصمم يغيّرها)،
      // ولو منتج جديد تتحدد 0 لحد ما المخزن يحدّثها.
      quantity: existing?.quantity ?? 0,
      minStock: existing?.minStock,
      wholesalePrice: existing?.wholesalePrice,
      branchId: existing?.branchId ?? "ALL",
    });
    setForm(EMPTY_FORM);
    reload();
    flash(form.id ? "تم تحديث المنتج." : "تمت إضافة المنتج.");
  };

  const removeProduct = (p: Product) => {
    if (!window.confirm(`حذف "${p.name}" نهائيًا من المتجر؟`)) return;
    deleteProduct(p.id);
    reload();
    flash("تم حذف المنتج.");
  };

  const handleUpload = async (file: File) => {
    try {
      const dataUrl = await readImageFile(file);
      setForm((f) => ({ ...f, image: dataUrl }));
    } catch (err) {
      flash(err instanceof Error ? err.message : "تعذّر رفع الصورة.");
    }
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-bold text-emerald-300">
          {toast}
        </div>
      )}

      <div className={CARD}>
        <h2 className="text-base font-extrabold text-white">الأقسام</h2>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <span key={c} className="flex items-center gap-2 rounded-full border border-white/15 bg-[#0b0c10] px-3 py-1.5 text-xs text-white">
              {c}
              <button type="button" onClick={() => renameCategoryHandler(c)} className="text-zinc-400 hover:text-white" title="تعديل الاسم">✎</button>
              <button type="button" onClick={() => removeCategory(c)} className="text-rose-400 hover:text-rose-300" title="حذف">✕</button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="اسم قسم جديد" className={FIELD} />
          <button type="button" onClick={addCategory} className="shrink-0 rounded-xl bg-white px-4 py-2 text-xs font-black text-zinc-950">إضافة قسم</button>
        </div>
      </div>

      <form onSubmit={submitProduct} className={CARD}>
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-white">{form.id ? "تعديل منتج" : "إضافة منتج جديد"}</h2>
          {form.id && <button type="button" onClick={() => setForm(EMPTY_FORM)} className="text-xs text-zinc-400 hover:text-white">إلغاء التعديل</button>}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-xs text-zinc-400">الاسم
            <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className={FIELD} />
          </label>
          <label className="text-xs text-zinc-400">السعر
            <input type="number" min={0} value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} className={FIELD} />
          </label>
          <label className="text-xs text-zinc-400">القسم
            <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className={FIELD}>
              <option value="">اختر قسمًا</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="text-xs text-zinc-400">صورة المنتج (رابط أو رفع محلي)
            <input value={form.image} onChange={(e) => setForm((f) => ({ ...f, image: e.target.value }))} placeholder="https://..." className={FIELD} />
            <input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])} className="mt-1.5 text-xs text-zinc-400" />
          </label>
        </div>
        <button type="submit" className="rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-black text-zinc-950">{form.id ? "حفظ التعديل" : "إضافة المنتج"}</button>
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
          {products.map((p) => (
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
                <p className="text-zinc-500">المتاح بالمخزون: {p.quantity ?? 0} (للمخزن/الإدارة فقط)</p>
              </div>
              <div className="flex shrink-0 flex-col gap-1">
                <button type="button" onClick={() => startEdit(p)} className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-white">تعديل</button>
                <button type="button" onClick={() => removeProduct(p)} className="rounded-lg border border-rose-500/35 px-2.5 py-1 text-[11px] text-rose-300">حذف</button>
              </div>
            </div>
          ))}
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
        // لقطة من كمية المخزون لحظة الاستيراد. تحديثها بعد كده مسؤولية المخزن من لوحة الإدارة.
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