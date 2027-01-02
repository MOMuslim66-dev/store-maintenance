"use client";

// استوديو التصميم: تحكم كامل في كل ما يراه العميل في المتجر وصفحة تذاكر الصيانة.
// يعمل الآن مدمجًا داخل لوحة الإدارة (app/admin ← تبويب «استوديو التصميم») بحساب
// «المصمم / منسق الموقع والمحتوى» أو المدير العام — بدون تسجيل دخول مستقل.
// كل ما يُحفظ هنا يذهب إلى lib/designerConfig.ts ويقرأه app/page.tsx مباشرة.

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ALL_CONTACT_CHANNELS,
  DEFAULT_DESIGNER_CONFIG,
  DEFAULT_HEADER_BUTTON_ORDER,
  DEFAULT_MAINTENANCE_SECTIONS,
  DEFAULT_STORE_SECTIONS,
  DESIGNER_CONFIG_EVENT,
  DesignerBrandMode,
  DesignerButtonIconMode,
  DesignerCategoriesDisplay,
  DesignerConfig,
  DesignerContactChannel,
  DesignerContactColumns,
  DesignerCustomNavItem,
  DesignerFontKey,
  DesignerHeaderActionId,
  DesignerHeroActionsPlacement,
  DesignerImageFit,
  DesignerFiltersLayout,
  DesignerCatalogColumns,
  DesignerIntro,
  DesignerMaintenanceSectionId,
  DesignerStoreSectionId,
  DesignerTextAlign,
  DesignerTexts,
  DesignerTheme,
  dimnessToAlpha,
  getDesignerConfig,
  resetDesignerConfig,
  trySaveDesignerConfig,
} from "@/lib/designerConfig";
import {
  getLanguageDir,
  getStoredLanguage,
  LANGUAGE_UPDATED_EVENT,
  localizeDesignerTexts,
  translate,
  type Language,
} from "@/lib/i18n";
import { isSafeImageUrl, readImageFile } from "@/lib/mediaInput";
import { withAlphaColor } from "@/lib/storefront/biboCatalog";
import { getCurrentStaff, loginStaff, logoutStaff, StaffUser } from "@/lib/authStorage";
import { canAccessDesignStudio } from "@/lib/permissions";
import DesignerProducts from "@/components/DesignerProducts";
import {
  AnnouncementAnimation,
  AnnouncementConfig,
  AnnouncementFontFamily,
  AnnouncementPosition,
  DEFAULT_ANNOUNCEMENT_CONFIG,
  getAnnouncementConfig,
  getSiteSettings,
  saveAnnouncementConfig,
} from "@/lib/storeStorage";

const FIELD =
  "mt-1 w-full rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-400/60";
const LABEL = "block text-xs font-semibold text-zinc-400";
const CARD = "space-y-4 rounded-2xl border border-white/10 bg-[#12141a] p-5";
const BTN =
  "rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-black transition hover:bg-emerald-400 disabled:opacity-40";
const BTN_GHOST =
  "rounded-xl border border-white/15 bg-transparent px-4 py-2.5 text-sm font-semibold text-zinc-200 transition hover:bg-white/5";

type TabKey =
  | "identity"
  | "colors"
  | "announcement"
  | "background"
  | "layout"
  | "products"
  | "texts"
  | "intro"
  | "tickets"
  | "contact";

const TABS: { key: TabKey; label: string; icon: string }[] = [
  { key: "identity", label: "الهوية والشعار", icon: "🎨" },
  { key: "colors", label: "الألوان", icon: "🌈" },
  { key: "announcement", label: "شريط التنبيهات", icon: "📢" },
  { key: "background", label: "الخلفية والوضوح", icon: "🖼️" },
  { key: "layout", label: "التخطيط والأقسام", icon: "📐" },
  { key: "products", label: "الأقسام والمنتجات", icon: "🛍️" },
  { key: "texts", label: "نصوص الواجهة", icon: "✍️" },
  { key: "intro", label: "الانترو", icon: "🎬" },
  { key: "tickets", label: "صفحة الصيانة", icon: "🔧" },
  { key: "contact", label: "التواصل", icon: "📞" },
];

const ANNOUNCEMENT_FONT_OPTIONS: { key: AnnouncementFontFamily; label: string }[] = [
  { key: "inherit", label: "نفس خط الموقع" },
  { key: "cairo", label: "Cairo — القاهرة" },
  { key: "tajawal", label: "Tajawal — تجوال" },
  { key: "almarai", label: "Almarai — المراعي" },
  { key: "ibm", label: "IBM Plex Sans Arabic" },
  { key: "amiri", label: "Amiri — أميري" },
  { key: "changa", label: "Changa — شنجا" },
  { key: "poppins", label: "Poppins" },
  { key: "inter", label: "Inter" },
];

const ANNOUNCEMENT_FONT_CSS: Record<Exclude<AnnouncementFontFamily, "inherit">, string> = {
  cairo: "var(--font-cairo), 'Cairo', sans-serif",
  tajawal: "var(--font-tajawal), 'Tajawal', sans-serif",
  almarai: "var(--font-almarai), 'Almarai', sans-serif",
  ibm: "var(--font-ibm), 'IBM Plex Sans Arabic', sans-serif",
  amiri: "var(--font-amiri), 'Amiri', serif",
  changa: "var(--font-changa), 'Changa', sans-serif",
  poppins: "var(--font-poppins), 'Poppins', sans-serif",
  inter: "var(--font-inter), 'Inter', sans-serif",
};

const ANNOUNCEMENT_WEIGHT_OPTIONS: { value: number; label: string }[] = [
  { value: 400, label: "عادي (400)" },
  { value: 500, label: "متوسط (500)" },
  { value: 600, label: "نصف عريض (600)" },
  { value: 700, label: "عريض (700)" },
  { value: 800, label: "عريض جدًا (800)" },
  { value: 900, label: "أسود (900)" },
];

const ANNOUNCEMENT_ANIMATION_OPTIONS: { value: AnnouncementAnimation; label: string }[] = [
  { value: "marquee-rtl", label: "شريط متحرك (من اليمين لليسار)" },
  { value: "marquee-ltr", label: "شريط متحرك (من اليسار لليمين)" },
  { value: "none", label: "ثابت (بدون حركة)" },
  { value: "pulse", label: "نبض (Pulse)" },
  { value: "fade", label: "تلاشي (Fade)" },
  { value: "slide", label: "انزلاق (Slide)" },
  { value: "blink", label: "متحرك بألوان متغيرة" },
];

const FONT_OPTIONS: { key: DesignerFontKey; label: string }[] = [
  { key: "cairo", label: "Cairo — القاهرة" },
  { key: "tajawal", label: "Tajawal — تجوال" },
  { key: "almarai", label: "Almarai — المراعي" },
  { key: "amiri", label: "Amiri — أميري" },
  { key: "changa", label: "Changa — شنجا" },
  { key: "poppins", label: "Poppins" },
  { key: "inter", label: "Inter" },
];

const STORE_SECTION_LABELS: Record<DesignerStoreSectionId, string> = {
  hero: "عنوان الصفحة الرئيسي",
  categories: "قائمة الأقسام",
  filters: "الفلاتر والترتيب",
  products: "شبكة المنتجات",
};

const MAINTENANCE_SECTION_LABELS: Record<DesignerMaintenanceSectionId, string> = {
  hero: "عنوان صفحة الصيانة",
  ticket: "نتيجة تتبع التذكرة",
  contact: "قنوات التواصل",
};

const CONTACT_CHANNEL_LABELS: Record<DesignerContactChannel, string> = {
  whatsapp: "واتساب",
  email: "البريد الإلكتروني",
  instagram: "إنستجرام",
  tiktok: "تيك توك",
};

const HEADER_ACTION_LABELS: Record<DesignerHeaderActionId, string> = {
  language: "اختيار اللغة",
  account: "حساب العميل",
  cart: "سلة التسوق",
};

function PreviewCartIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" style={{ width: size, height: size }} className="shrink-0 fill-current" aria-hidden="true">
      <path d="M7 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM7.16 14h9.7a2 2 0 0 0 1.95-1.56L21 6H6.21l-.94-3H2v2h2.28l3.1 10.35A2 2 0 0 0 9.3 17h8.7" />
    </svg>
  );
}

function PreviewAccountIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" style={{ width: size, height: size }} className="shrink-0 fill-current" aria-hidden="true">
      <path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-4.42 0-8 2.24-8 5v3h16v-3c0-2.76-3.58-5-8-5Z" />
    </svg>
  );
}

function PreviewWhatsAppIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" style={{ width: size, height: size }} className="shrink-0 fill-current" aria-hidden="true">
      <path d="M20.52 3.48A11.82 11.82 0 0 0 12.06 0C5.48 0 .12 5.35.12 11.93c0 2.1.55 4.15 1.6 5.96L0 24l6.28-1.65a11.9 11.9 0 0 0 5.77 1.47h.01c6.58 0 11.93-5.35 11.93-11.93 0-3.19-1.24-6.19-3.47-8.41ZM12.06 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.73.98 1-3.63-.24-.37a9.86 9.86 0 0 1-1.51-5.25c0-5.45 4.44-9.88 9.9-9.88 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.89 7c0 5.45-4.44 9.87-9.9 9.87Zm5.43-7.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.05 1.02-1.05 2.5s1.07 2.9 1.22 3.1c.15.2 2.11 3.22 5.11 4.52.71.31 1.27.49 1.7.63.72.23 1.37.2 1.89.12.58-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

function PreviewEmailIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" style={{ width: size, height: size }} className="shrink-0 fill-current" aria-hidden="true">
      <path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2Zm0 4-8 5-8-5V6l8 5 8-5v2Z" />
    </svg>
  );
}

function PreviewInstagramIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" style={{ width: size, height: size }} className="shrink-0 fill-current" aria-hidden="true">
      <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2Zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5Zm8.93 1.35a1.13 1.13 0 1 1 0 2.26 1.13 1.13 0 0 1 0-2.26ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 1.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4Z" />
    </svg>
  );
}

function PreviewTikTokIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" style={{ width: size, height: size }} className="shrink-0 fill-current" aria-hidden="true">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1.04-.1Z" />
    </svg>
  );
}

const TEXT_GROUPS: { title: string; fields: { key: keyof DesignerTexts; label: string }[] }[] = [
  {
    title: "التبويبات والهيدر",
    fields: [
      { key: "storeTabLabel", label: "اسم تبويب المتجر" },
      { key: "maintenanceTabLabel", label: "اسم تبويب الصيانة" },
      { key: "cartButtonLabel", label: "نص زر السلة" },
      { key: "accountButtonLabel", label: "نص زر الحساب" },
    ],
  },
  {
    title: "تحسين محركات البحث (SEO)",
    fields: [
      { key: "seoTitle", label: "عنوان SEO للموقع" },
      { key: "seoDescription", label: "وصف SEO للموقع" },
      { key: "seoKeywords", label: "الكلمات المفتاحية (SEO)" },
    ],
  },
  {
    title: "واجهة المتجر",
    fields: [
      { key: "storeKickerSuffix", label: "الكلمة الصغيرة فوق العنوان" },
      { key: "storeTitleFallback", label: "عنوان المتجر الافتراضي" },
      { key: "searchPlaceholder", label: "نص مربع البحث" },
      { key: "categoriesTitle", label: "عنوان الأقسام" },
      { key: "allCategoriesLabel", label: "زر كل الأقسام" },
      { key: "emptyProductsText", label: "رسالة عدم وجود منتجات" },
      { key: "previewBadge", label: "شارة المعاينة" },
      { key: "discountBadge", label: "شارة الخصم" },
      { key: "outOfStockLabel", label: "نص نفاد المخزون" },
      { key: "availableLabel", label: "نص متاح" },
      { key: "addToCartLabel", label: "زر أضف للسلة" },
      { key: "unavailableLabel", label: "نص غير متاح" },
      { key: "priceCurrency", label: "رمز العملة" },
    ],
  },
  {
    title: "السلة",
    fields: [
      { key: "cartTitle", label: "عنوان السلة" },
      { key: "cartEmptyText", label: "رسالة السلة الفارغة" },
      { key: "cartTotalLabel", label: "كلمة الإجمالي" },
      { key: "checkoutWhatsAppLabel", label: "زر إتمام الطلب" },
      { key: "closeLabel", label: "زر الإغلاق" },
      { key: "removeLabel", label: "زر الحذف" },
      { key: "perPieceLabel", label: "كلمة للقطعة" },
    ],
  },
  {
    title: "المفضلة والتقييمات",
    fields: [
      { key: "favoritesTitle", label: "عنوان المفضلة" },
      { key: "favoritesEmptyText", label: "رسالة المفضلة الفارغة" },
      { key: "addToFavoritesLabel", label: "إضافة للمفضلة" },
      { key: "removeFromFavoritesLabel", label: "إزالة من المفضلة" },
      { key: "reviewsTitle", label: "عنوان التقييمات" },
      { key: "reviewPlaceholder", label: "نص مربع التعليق" },
      { key: "reviewSubmitLabel", label: "زر إرسال التقييم" },
      { key: "reviewEmptyText", label: "رسالة لا توجد تقييمات" },
      { key: "reviewThanksText", label: "رسالة الشكر" },
      { key: "ratingLabel", label: "كلمة التقييم" },
    ],
  },
  {
    title: "صفحة تذاكر الصيانة",
    fields: [
      { key: "maintenanceKickerSuffix", label: "الكلمة الصغيرة فوق العنوان" },
      { key: "maintenanceTitle", label: "عنوان صفحة الصيانة" },
      { key: "maintenanceSubtitle", label: "الوصف تحت العنوان" },
      { key: "ticketPlaceholder", label: "نص مربع رقم الإيصال" },
      { key: "ticketSearchLabel", label: "زر البحث" },
      { key: "ticketNotFoundPrefix", label: "رسالة عدم وجود تذكرة" },
      { key: "ticketBranchLabel", label: "كلمة الفرع" },
      { key: "ticketWarrantyLabel", label: "كلمة الضمان" },
      { key: "ticketCostLabel", label: "كلمة التكلفة" },
      { key: "ticketUpdatedLabel", label: "كلمة آخر تحديث" },
      { key: "ticketStatusLabel", label: "كلمة الحالة" },
      { key: "contactTitlePrefix", label: "عنوان قسم التواصل" },
      { key: "dayUnitLabel", label: "كلمة يوم" },
    ],
  },
  {
    title: "حساب العميل",
    fields: [
      { key: "accountLoginTitle", label: "عنوان تسجيل الدخول" },
      { key: "accountRegisterTitle", label: "عنوان إنشاء الحساب" },
      { key: "accountNameLabel", label: "كلمة الاسم" },
      { key: "accountPhoneLabel", label: "كلمة الهاتف" },
      { key: "accountEmailLabel", label: "كلمة الإيميل" },
      { key: "accountPasswordLabel", label: "كلمة كلمة السر" },
      { key: "accountLoginButton", label: "زر الدخول" },
      { key: "accountRegisterButton", label: "زر إنشاء الحساب" },
      { key: "accountLogoutButton", label: "زر الخروج" },
      { key: "accountForgotLabel", label: "نص نسيت كلمة السر" },
      { key: "accountResetTitle", label: "عنوان استعادة كلمة السر" },
      { key: "accountResetButton", label: "زر إرسال الطلب" },
      { key: "accountResetDoneText", label: "رسالة نجاح الطلب" },
      { key: "accountWelcomePrefix", label: "كلمة الترحيب" },
    ],
  },
];

/* ---------------------------------- صورة: رفع محلي أو رابط ---------------------------------- */

const MAX_DESIGNER_DATA_URL_CHARS = 1_000_000;

function ImageField({
  label,
  value,
  onChange,
  hint,
  maxWidth = 1600,
  quality = 0.82,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  hint?: string;
  maxWidth?: number;
  quality?: number;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const handleFile = async (file: File | null) => {
    if (!file) return;
    setErr("");
    setBusy(true);
    try {
      let dataUrl = await readImageFile(file, maxWidth, quality);
      if (dataUrl.length > MAX_DESIGNER_DATA_URL_CHARS) {
        dataUrl = await readImageFile(file, Math.min(1100, maxWidth), Math.min(0.68, quality));
      }
      if (dataUrl.length > MAX_DESIGNER_DATA_URL_CHARS) {
        throw new Error("حجم الصورة كبير جدًا. اختر صورة أصغر أو استخدم رابطًا مباشرًا.");
      }
      onChange(dataUrl);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "تعذّر رفع الصورة.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const previewOk = value && isSafeImageUrl(value);

  return (
    <div>
      <label className={LABEL}>{label}</label>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://... أو ارفع صورة"
          className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-400/60"
          dir="ltr"
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className={BTN_GHOST}
        >
          {busy ? "جارٍ الرفع..." : "رفع من الجهاز"}
        </button>
        {value ? (
          <button type="button" onClick={() => onChange("")} className={BTN_GHOST}>
            مسح
          </button>
        ) : null}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => void handleFile(e.target.files?.[0] ?? null)}
        />
      </div>
      {hint ? <p className="mt-1 text-[11px] text-zinc-500">{hint}</p> : null}
      {err ? <p className="mt-1 text-[11px] text-red-400">{err}</p> : null}
      {previewOk ? (
        <div className="mt-2 overflow-hidden rounded-xl border border-white/10 bg-black/40 p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value}
            alt={label}
            className="mx-auto max-h-32 w-auto rounded-lg object-contain"
          />
        </div>
      ) : null}
    </div>
  );
}

/* ---------------------------------- شريط تمرير مع قيمة ---------------------------------- */

function DirectNumberInput({
  value,
  min,
  max,
  step = 1,
  suffix = "",
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (next: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const displayValue = draft ?? String(value);
  const commit = (raw: string) => {
    const trimmed = raw.trim();
    const n = Number(trimmed);
    setDraft(null);
    if (trimmed === "" || !Number.isFinite(n)) return;
    const clamped = Math.min(max, Math.max(min, n));
    if (clamped !== value) onChange(clamped);
  };
  return (
    <span className="flex items-center gap-1">
      <input
        type="number"
        value={displayValue}
        min={min}
        max={max}
        step={step}
        dir="ltr"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit((e.target as HTMLInputElement).value);
            (e.target as HTMLInputElement).blur();
          }
        }}
        className="w-20 rounded-lg border border-white/15 bg-[#0b0c10] px-2 py-1 text-right text-xs font-bold text-emerald-400 outline-none focus:border-emerald-400/60"
      />
      {suffix ? <span className="text-xs font-bold text-emerald-400">{suffix}</span> : null}
    </span>
  );
}

function SliderField({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = "",
  onChange,
  allowDirectInput = false,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (next: number) => void;
  allowDirectInput?: boolean;
}) {
  const safeValue = Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <label className={LABEL}>{label}</label>
        {allowDirectInput ? (
          <DirectNumberInput
            value={value}
            min={min}
            max={max}
            step={step}
            suffix={suffix}
            onChange={onChange}
          />
        ) : (
          <span className="text-xs font-bold text-emerald-400" dir="ltr">
            {value}
            {suffix}
          </span>
        )}
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={safeValue}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full accent-emerald-500"
      />
    </div>
  );
}

/* ---------------------------------- حقل لون ---------------------------------- */

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <div>
      <label className={LABEL}>{label}</label>
      <div className="mt-1 flex items-center gap-2">
        <input
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#ffffff"}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 w-14 cursor-pointer rounded-lg border border-white/15 bg-transparent"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-400/60"
          dir="ltr"
        />
      </div>
    </div>
  );
}

/* ---------------------------------- حقل كلمة السر مع زر العين ---------------------------------- */

function PasswordInput({
  className = FIELD,
  wrapperClassName = "relative",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { wrapperClassName?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className={wrapperClassName}>
      <input {...props} type={show ? "text" : "password"} className={`${className} pe-10`} />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? "إخفاء كلمة السر" : "إظهار كلمة السر"}
        title={show ? "إخفاء كلمة السر" : "إظهار كلمة السر"}
        className="absolute inset-y-0 end-0 flex w-10 items-center justify-center text-zinc-400 transition hover:text-white"
      >
        {show ? (
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M3 3l18 18" />
            <path d="M10.6 10.6a2 2 0 002.8 2.8" />
            <path d="M9.9 5.1A10.7 10.7 0 0112 5c5 0 9 4.5 10 7-0.4 1-1.2 2.2-2.3 3.2M6.2 6.7C4.2 8 2.7 9.8 2 12c1 2.5 5 7 10 7 1.7 0 3.3-0.5 4.7-1.3" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M2 12c1-2.5 5-7 10-7s9 4.5 10 7c-1 2.5-5 7-10 7S3 14.5 2 12z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  );
}

/* ---------------------------------- محرّر ترتيب عناصر الصفحة ---------------------------------- */

function SectionOrderEditor<T extends string>({
  title,
  hint,
  order,
  hidden,
  labels,
  onChange,
  onToggleHidden,
  onReset,
}: {
  title: string;
  hint?: string;
  order: T[];
  hidden: T[];
  labels: Record<T, string>;
  onChange: (next: T[]) => void;
  onToggleHidden: (id: T) => void;
  onReset: () => void;
}) {
  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[idx], next[target]] = [next[target], next[idx]];
    onChange(next);
  };
  return (
    <div className="space-y-2.5 rounded-xl border border-white/10 bg-black/20 p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-extrabold text-zinc-100">{title}</p>
          {hint ? <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">{hint}</p> : null}
        </div>
        <button
          type="button"
          onClick={onReset}
          className="rounded-full border border-white/15 px-3 py-1 text-[11px] font-bold text-zinc-300 transition hover:bg-white/5"
        >
          استعادة الترتيب
        </button>
      </div>
      <div className="space-y-1.5">
        {order.map((id, idx) => {
          const isHidden = hidden.includes(id);
          return (
            <div
              key={id}
              className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs"
            >
              <label className="flex min-w-0 cursor-pointer items-center gap-2 text-zinc-200">
                <input
                  type="checkbox"
                  checked={!isHidden}
                  onChange={() => onToggleHidden(id)}
                  className="h-4 w-4 shrink-0 accent-emerald-500"
                />
                <span className="font-mono text-zinc-500">#{idx + 1}</span>
                <span className={`truncate ${isHidden ? "text-zinc-500 line-through" : ""}`}>
                  {labels[id]}
                </span>
              </label>
              <span className="flex shrink-0 gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => move(idx, -1)}
                  aria-label="تحريك لأعلى"
                  className="rounded-md border border-white/15 px-2 py-1 text-[11px] text-zinc-200 transition hover:bg-white/10 disabled:opacity-30"
                >
                  ▲
                </button>
                <button
                  type="button"
                  disabled={idx === order.length - 1}
                  onClick={() => move(idx, 1)}
                  aria-label="تحريك لأسفل"
                  className="rounded-md border border-white/15 px-2 py-1 text-[11px] text-zinc-200 transition hover:bg-white/10 disabled:opacity-30"
                >
                  ▼
                </button>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------------------- معاينة حيّة ---------------------------------- */

const DESIGNER_FONT_CSS: Record<DesignerFontKey, string> = {
  cairo: "var(--font-cairo), 'Cairo', sans-serif",
  tajawal: "var(--font-tajawal), 'Tajawal', sans-serif",
  almarai: "var(--font-almarai), 'Almarai', sans-serif",
  amiri: "var(--font-amiri), 'Amiri', serif",
  changa: "var(--font-changa), 'Changa', sans-serif",
  poppins: "var(--font-poppins), 'Poppins', sans-serif",
  inter: "var(--font-inter), 'Inter', sans-serif",
};

const PREVIEW_PRODUCT_IMAGE =
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0f766e"/><stop offset="0.5" stop-color="#0ea5e9"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient></defs><rect width="320" height="180" fill="url(#g)"/><rect x="18" y="18" width="284" height="144" rx="18" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="4" stroke-dasharray="10 8"/><circle cx="160" cy="90" r="38" fill="rgba(255,255,255,0.22)" stroke="#fff" stroke-width="3"/><path d="M143 92l12 12 24-28" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  );

const PREVIEW_CATEGORY_SAMPLES = ["شواحن", "سماعات"];

const PREVIEW_CONTACT_META: Record<
  DesignerContactChannel,
  {
    nameKey: string;
    subKey: string;
    color: string;
    boxBg: string;
    boxBorder: string;
  }
> = {
  whatsapp: {
    nameKey: "contactWhatsAppName",
    subKey: "contactWhatsAppSub",
    color: "#34d399",
    boxBg: "rgba(16,185,129,0.15)",
    boxBorder: "rgba(16,185,129,0.3)",
  },
  email: {
    nameKey: "contactEmailName",
    subKey: "contactEmailSub",
    color: "#38bdf8",
    boxBg: "rgba(14,165,233,0.15)",
    boxBorder: "rgba(14,165,233,0.3)",
  },
  instagram: {
    nameKey: "contactInstagramName",
    subKey: "contactInstagramSub",
    color: "#f472b6",
    boxBg: "rgba(236,72,153,0.15)",
    boxBorder: "rgba(236,72,153,0.3)",
  },
  tiktok: {
    nameKey: "contactTikTokName",
    subKey: "contactTikTokSub",
    color: "#67e8f9",
    boxBg: "rgba(34,211,238,0.15)",
    boxBorder: "rgba(34,211,238,0.3)",
  },
};

function LivePreview({
  theme,
  texts,
  announcement,
  siteName,
  lang,
  dir,
}: {
  theme: DesignerTheme;
  texts: DesignerTexts;
  announcement: AnnouncementConfig;
  siteName: string;
  lang: Language;
  dir: "rtl" | "ltr";
}) {
  const [previewMode, setPreviewMode] = useState<"store" | "maintenance">("store");

  const dim = dimnessToAlpha(theme.bgDimness);
  const previewFont = DESIGNER_FONT_CSS[theme.fontFamily] || DESIGNER_FONT_CSS.cairo;
  const textColor = theme.textColor || "#f4f4f5";
  const mutedTextColor = theme.mutedTextColor || "#a1a1aa";
  const accentColor = theme.accentColor || "#34d399";
  const surfaceColor = theme.themeSurfaceColor || "#12141a";
  const buttonBg = theme.buttonBgColor || "#ffffff";
  const buttonText = theme.buttonTextColor || "#09090b";
  const headingAlign = theme.headingAlign ?? "right";

  const activeBgImage =
    previewMode === "maintenance" && theme.ticketsBgImage
      ? theme.ticketsBgImage
      : theme.bgImage;
  const activeLogoUrl =
    previewMode === "maintenance" && theme.ticketsLogoUrl
      ? theme.ticketsLogoUrl
      : theme.logoUrl;

  const headerHeight = Math.max(36, Math.min(320, Number(theme.headerHeightPx) || 68));
  const allowLogoOverflow = Boolean(theme.allowLogoOverflow);
  const headerBg = withAlphaColor(
    theme.headerBgColor || theme.headerStripColor || "#0b0c10",
    theme.headerOpacity ?? 0.85
  );
  const accountCartBg = withAlphaColor(
    theme.accountCartBarBgColor || surfaceColor,
    theme.accountCartBarOpacity ?? 0.9
  );
  const rawBrandMode =
    theme.headerBrandMode || (theme.useLogoInsteadOfName ? "logo" : "text");
  const brandMode =
    rawBrandMode === "text" && theme.useLogoInsteadOfName && activeLogoUrl
      ? "logo"
      : rawBrandMode;
  const showLogoImg =
    (brandMode === "logo" || brandMode === "both") &&
    Boolean(activeLogoUrl) &&
    isSafeImageUrl(activeLogoUrl);
  const showBrandText = brandMode === "text" || brandMode === "both" || !showLogoImg;
  const brandAlignClass =
    theme.logoAlignment === "center"
      ? "justify-center"
      : theme.logoAlignment === "left"
        ? "justify-end"
        : "justify-start";
  const headerInnerMaxHeight = Math.max(24, headerHeight - 12);
  const headerLogoMaxHeight = Math.max(18, headerHeight - 16);
  const logoSizePx = Math.max(16, Math.min(400, Number(theme.logoSizePx) || 36));

  const accountBtnBg = theme.accountButtonBgColor
    ? withAlphaColor(theme.accountButtonBgColor, theme.accountButtonBgOpacity ?? 1)
    : "rgba(255,255,255,0.05)";
  const cartBtnBg = theme.cartBgColor
    ? withAlphaColor(theme.cartBgColor, theme.cartButtonBgOpacity ?? 1)
    : "rgba(255,255,255,0.05)";
  const accountButtonText = theme.accountButtonTextColor || "#ffffff";
  const cartButtonText = theme.cartTextColor || "#ffffff";
  const accountIconPx = Math.max(8, Math.min(theme.accountIconSizePx ?? 22, 64));
  const cartIconPx = Math.max(8, Math.min(theme.cartIconSizePx ?? 22, 64));

  const headerButtonOrder =
    Array.isArray(theme.headerButtonOrder) && theme.headerButtonOrder.length > 0
      ? theme.headerButtonOrder
      : DEFAULT_HEADER_BUTTON_ORDER;
  const hiddenHeaderButtons = theme.hiddenHeaderButtons ?? [];

  const navAlignment = theme.navAlignment ?? "right";
  const navJustifyClass =
    navAlignment === "center"
      ? "justify-center"
      : navAlignment === "left"
        ? "justify-end"
        : "justify-start";
  const placement = theme.heroActionsPlacement ?? "header";
  const customNavItems = theme.customNavItems ?? [];
  const visibleNavItems = customNavItems.filter((item) => item.visible);
  const navItemLabel = (item: DesignerCustomNavItem) => {
    if (item.id === "nav-store" && item.label === "المتجر") return texts.storeTabLabel;
    if (item.id === "nav-maintenance" && item.label === "تتبع الصيانة") {
      return texts.maintenanceTabLabel;
    }
    return item.label;
  };

  const navBlock = (
    <div className="flex flex-col gap-1.5">
      <div className={`flex min-w-0 ${navJustifyClass}`}>
        <nav className="flex max-w-full shrink-0 items-center gap-1 overflow-x-auto rounded-full border border-white/10 bg-white/[0.04] p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {visibleNavItems.length > 0 ? (
            visibleNavItems.map((item) => {
              const isTabStore = item.targetType === "tab-store";
              const isTabMaintenance = item.targetType === "tab-maintenance";
              const active =
                (isTabStore && previewMode === "store") ||
                (isTabMaintenance && previewMode === "maintenance");
              return (
                <span
                  key={item.id}
                  className="shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[10px] font-bold"
                  style={
                    active
                      ? { backgroundColor: buttonBg, color: buttonText }
                      : { color: mutedTextColor }
                  }
                >
                  {navItemLabel(item)}
                </span>
              );
            })
          ) : (
            <span className="px-2 text-[9px]" style={{ color: mutedTextColor }}>
              —
            </span>
          )}
        </nav>
      </div>
      <form
        role="search"
        onSubmit={(e) => e.preventDefault()}
        className="flex min-w-0 items-center gap-1.5"
      >
        <div className="relative min-w-0 flex-1">
          <svg
            viewBox="0 0 24 24"
            className="pointer-events-none absolute start-2 top-1/2 h-3 w-3 -translate-y-1/2 fill-none stroke-current stroke-2 text-zinc-400"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.2-3.2" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            readOnly
            value=""
            aria-label={translate(lang, "siteSearchLabel")}
            placeholder={
              previewMode === "maintenance"
                ? texts.ticketPlaceholder
                : texts.searchPlaceholder
            }
            style={{ backgroundColor: surfaceColor, color: textColor }}
            className="w-full rounded-lg border border-white/15 py-1.5 ps-7 pe-2 text-[10px] placeholder:text-zinc-500 outline-none"
          />
        </div>
        <span
          className="shrink-0 rounded-lg px-2.5 py-1.5 text-[9px] font-extrabold"
          style={{ backgroundColor: buttonBg, color: buttonText }}
        >
          {previewMode === "maintenance"
            ? texts.ticketSearchLabel
            : translate(lang, "siteSearchLabel")}
        </span>
      </form>
    </div>
  );

  const previewAnnouncementText = announcement.enabled ? announcement.text.trim() : "";
  const previewAnnouncementFont =
    announcement.fontFamily === "inherit"
      ? undefined
      : ANNOUNCEMENT_FONT_CSS[announcement.fontFamily];
  const annPos = announcement.position === "top" ? "above-header" : announcement.position;
  const annSpeed = Math.max(4, Number(announcement.speedSeconds) || 18);
  const previewAnnouncementPulse = Math.max(0.8, annSpeed / 4);
  const annOpacity = Math.max(0.2, Math.min(1, Number(announcement.opacity) || 0.95));
  const annBg = withAlphaColor(announcement.bgColor || "#18181b", annOpacity);
  const annBorder = withAlphaColor(announcement.borderColor || "#ffffff", 0.2);
  const annGradEnabled =
    Boolean(previewAnnouncementText) &&
    Boolean(announcement.gradientEnabled) &&
    Array.isArray(announcement.gradientColors) &&
    announcement.gradientColors.length >= 2;
  const annGradCss = annGradEnabled
    ? `linear-gradient(${announcement.gradientAngleDeg ?? 90}deg, ${announcement.gradientColors
        .slice(0, 4)
        .join(", ")})`
    : undefined;
  const annGradDuration = `${Math.max(2, Number(announcement.gradientSpeedSec) || 6)}s`;
  const annAnim = announcement.animation;
  const isMarqueeRtl = annAnim === "marquee-rtl" || annAnim === "marquee";
  const isMarqueeLtr = annAnim === "marquee-ltr";
  const annTextAnimClass = [
    annGradEnabled ? "bebo-ann-text-gradient" : "",
    annAnim === "blink" ? "bebo-ann-blink" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const annTextSpanStyle = {
    ...(annGradEnabled
      ? { "--ann-grad-dur": annGradDuration, backgroundImage: annGradCss }
      : {}),
    ...(announcement.textShadow && !annGradEnabled
      ? { textShadow: "0 0 8px currentColor, 0 0 16px currentColor" }
      : {}),
  } as React.CSSProperties;

  const renderPreviewAnnCopy = (key: string, hidden = false) => (
    <span key={key} dir="auto" aria-hidden={hidden || undefined} className="bebo-ann-copy">
      <span className={annTextAnimClass || undefined} style={annTextSpanStyle}>
        {previewAnnouncementText}
      </span>
      <span className="bebo-ann-sep" aria-hidden="true">
        •
      </span>
    </span>
  );

  const previewAnnouncementBar = previewAnnouncementText ? (
    <div
      style={{
        backgroundColor: annBg,
        borderColor: annBorder,
        color: announcement.textColor || "#ffffff",
        fontFamily: previewAnnouncementFont,
        fontSize: `${announcement.fontSizePx}px`,
        fontWeight: announcement.fontWeight,
        letterSpacing: `${announcement.letterSpacingPx}px`,
      }}
      className={`bebo-ann-pause-on-hover overflow-hidden px-3 py-1.5 backdrop-blur-md ${
        annPos === "bottom"
          ? "sticky bottom-0 z-40 mt-auto border-t"
          : "relative z-30 border-b"
      }`}
    >
      {isMarqueeRtl || isMarqueeLtr ? (
        <div
          className={`bebo-ann-animated ${
            isMarqueeLtr ? "bebo-ann-marquee-ltr" : "bebo-ann-marquee-rtl"
          }`}
          style={{ animationDuration: `${annSpeed}s` }}
        >
          {[0, 1, 2, 3].map((i) => renderPreviewAnnCopy(`copy-${i}`, i > 0))}
        </div>
      ) : (
        <div
          className="bebo-ann-animated text-center"
          style={
            annAnim === "pulse"
              ? { animation: `bebo-announcement-pulse ${previewAnnouncementPulse}s ease-in-out infinite` }
              : annAnim === "fade"
                ? { animation: `bebo-announcement-fade ${previewAnnouncementPulse}s ease-in-out infinite` }
                : annAnim === "slide"
                  ? { animation: `bebo-announcement-slide ${previewAnnouncementPulse}s ease-in-out infinite` }
                  : undefined
          }
        >
          <span className={annTextAnimClass || undefined} style={annTextSpanStyle}>
            {previewAnnouncementText}
          </span>
        </div>
      )}
    </div>
  ) : null;

  const headerButtons = (
    <div
      className="flex flex-wrap items-center gap-1.5 rounded-full border border-white/10 px-1.5 py-1"
      style={{ backgroundColor: accountCartBg }}
    >
      {headerButtonOrder
        .filter((actionId) => !hiddenHeaderButtons.includes(actionId))
        .map((actionId) => {
          if (actionId === "language") {
            return (
              <span
                key="language"
                className="flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.05] px-2 py-1 text-[9px] font-bold text-white"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-3 w-3 shrink-0 fill-current opacity-80"
                  aria-hidden="true"
                >
                  <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm6.92 6h-2.95a15.6 15.6 0 0 0-1.4-3.6A8.02 8.02 0 0 1 18.92 8ZM12 4.06c.7.9 1.28 2.02 1.66 3.94h-3.32c.38-1.92.96-3.04 1.66-3.94ZM4.26 14a7.9 7.9 0 0 1 0-4h3.38a17.3 17.3 0 0 0 0 4H4.26Zm.82 2h2.95c.32 1.3.8 2.52 1.4 3.6A8.02 8.02 0 0 1 5.08 16Zm2.95-8H5.08a8.02 8.02 0 0 1 4.35-3.6A15.6 15.6 0 0 0 8.03 8ZM12 19.94c-.7-.9-1.28-2.02-1.66-3.94h3.32c-.38 1.92-.96 3.04-1.66 3.94ZM14.04 14h-4.08a15.4 15.4 0 0 1 0-4h4.08a15.4 15.4 0 0 1 0 4Zm.53 5.6c.6-1.08 1.08-2.3 1.4-3.6h2.95a8.02 8.02 0 0 1-4.35 3.6ZM16.36 14a17.3 17.3 0 0 0 0-4h3.38a7.9 7.9 0 0 1 0 4h-3.38Z" />
                </svg>
                <span>{lang.toUpperCase()}</span>
              </span>
            );
          }
          if (actionId === "account") {
            return (
              <div
                key="account"
                className="flex items-center gap-1 border border-white/15 px-2 py-1 text-[9px] font-bold"
                style={{
                  backgroundColor: accountBtnBg,
                  color: accountButtonText,
                  borderRadius: `${theme.accountButtonRadiusPx ?? 999}px`,
                }}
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
                    <PreviewAccountIcon size={accountIconPx} />
                  ))}
                {theme.accountIconMode !== "icon" && <span>{texts.accountButtonLabel}</span>}
              </div>
            );
          }
          if (previewMode === "maintenance") return null;
          return (
            <div
              key="cart"
              className="flex items-center gap-1 border border-white/15 px-2 py-1 text-[9px] font-bold"
              style={{
                backgroundColor: cartBtnBg,
                color: cartButtonText,
                borderRadius: `${theme.cartButtonRadiusPx ?? 999}px`,
              }}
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
                  <PreviewCartIcon size={cartIconPx} />
                ))}
              {theme.cartIconMode !== "icon" && <span>{texts.cartButtonLabel}</span>}
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[8px] font-black text-zinc-950">
                0
              </span>
            </div>
          );
        })}
    </div>
  );

  const hiddenStoreSections = theme.hiddenStoreSections ?? [];
  const storeSectionBase =
    Array.isArray(theme.storeSectionOrder) && theme.storeSectionOrder.length > 0
      ? theme.storeSectionOrder
      : DEFAULT_STORE_SECTIONS;
  const orderedStoreSections: DesignerStoreSectionId[] = [];
  {
    const seen = new Set<DesignerStoreSectionId>();
    for (const id of [...storeSectionBase, ...DEFAULT_STORE_SECTIONS]) {
      if (seen.has(id)) continue;
      seen.add(id);
      if (!hiddenStoreSections.includes(id)) orderedStoreSections.push(id);
    }
  }
  const showStoreHero = orderedStoreSections.includes("hero");
  const showStoreCategories = orderedStoreSections.includes("categories");
  const showStoreFilters = orderedStoreSections.includes("filters");
  const showStoreProducts = orderedStoreSections.includes("products");
  const useSidebarCategories = showStoreCategories && theme.categoriesDisplay === "sidebar";

  const catSidebarBg = withAlphaColor(
    theme.categorySidebarBgColor || surfaceColor,
    theme.categorySidebarOpacity ?? 0.85
  );
  const catSidebarBorder = withAlphaColor(
    theme.categorySidebarBorderColor || "#ffffff",
    0.14
  );

  const categoryChipStyle = (active: boolean, isSidebar: boolean): React.CSSProperties => ({
    ...(isSidebar ? { width: "100%", justifyContent: "space-between" } : {}),
    ...(active
      ? { backgroundColor: accentColor, borderColor: accentColor, color: "#09090b" }
      : {
          backgroundColor: "rgba(255,255,255,0.04)",
          borderColor: "rgba(255,255,255,0.12)",
          color: textColor,
        }),
  });

  const categoryChips = (isSidebar: boolean) => (
    <div
      className={
        isSidebar ? "flex flex-col gap-1" : "flex flex-wrap items-center gap-1"
      }
    >
      <span
        className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-1 text-[9px] font-black ${
          isSidebar ? "text-right" : ""
        }`}
        style={categoryChipStyle(true, isSidebar)}
      >
        {texts.allCategoriesLabel}
      </span>
      {PREVIEW_CATEGORY_SAMPLES.map((cat) => (
        <span
          key={cat}
          className={`inline-flex items-center justify-center gap-1 truncate rounded-xl border px-2 py-1 text-[9px] font-black ${
            isSidebar ? "text-right" : ""
          }`}
          style={categoryChipStyle(false, isSidebar)}
        >
          {cat}
        </span>
      ))}
    </div>
  );

  const previewFilterButton = showStoreFilters ? (
    <span
      className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/[0.06] px-2 py-1 text-[9px] font-black"
      style={{ color: textColor }}
    >
      <svg
        viewBox="0 0 24 24"
        className="h-3 w-3 fill-none stroke-current stroke-2"
        aria-hidden="true"
      >
        <path d="M3 5h18l-7 8v6l-4-2v-4L3 5z" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <span>الفلاتر</span>
    </span>
  ) : null;

  const storeHeroNode = showStoreHero ? (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0 flex-1" style={{ textAlign: headingAlign }}>
        <h3 className="text-[13px] font-black" style={{ color: textColor }}>
          {texts.storeTitleFallback}
        </h3>
        <p className="text-[9px] font-bold" style={{ color: mutedTextColor }}>
          {`1 ${texts.productsCountLabel}`}
        </p>
      </div>
      {showStoreFilters ? (
        <div className="flex items-center gap-1">{previewFilterButton}</div>
      ) : null}
    </div>
  ) : null;

  const storeCategoryBarNode = showStoreCategories ? (
    <div
      className="rounded-2xl border p-2"
      style={{ backgroundColor: catSidebarBg, borderColor: catSidebarBorder }}
    >
      <div className="space-y-1.5">
        <h3 className="text-[9px] font-black tracking-wide" style={{ color: mutedTextColor }}>
          {texts.categoriesTitle}
        </h3>
        {categoryChips(false)}
      </div>
    </div>
  ) : null;

  const panelAlpha = Math.max(0.2, Math.min(1, Number(theme.catalogPanelOpacity) || 0.85));
  const panelStyle: React.CSSProperties = {
    backgroundColor: withAlphaColor(surfaceColor, panelAlpha),
  };
  const catalogColumns: 2 | 3 | 4 =
    theme.catalogColumns === 2 || theme.catalogColumns === 3 ? theme.catalogColumns : 4;
  const cardRadius = Math.max(0, Math.min(160, Number(theme.cardRadiusPx ?? 16)));
  const previewImageHeight = Math.max(
    40,
    Math.min(1600, Number(theme.productImageHeightPx ?? 208))
  );
  const previewImageWidthPct = Math.max(
    20,
    Math.min(100, Number(theme.productImageWidthPct ?? 100))
  );

  const storeProductsNode = showStoreProducts ? (
    <div
      className="grid gap-1.5"
      style={{ gridTemplateColumns: `repeat(${catalogColumns}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: catalogColumns }).map((_, idx) => (
        <article
          key={idx}
          dir="rtl"
          className="flex min-w-0 flex-col overflow-hidden shadow-lg shadow-black/20"
          style={{
            borderRadius: `${cardRadius}px`,
            backgroundColor: surfaceColor,
            border: "1px solid rgba(255,255,255,0.1)",
          }}
        >
          <div
            className="relative mx-auto overflow-hidden"
            style={{
              width: `${previewImageWidthPct}%`,
              height: `${previewImageHeight}px`,
              backgroundColor: "rgba(9,9,11,0.85)",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={PREVIEW_PRODUCT_IMAGE}
              alt=""
              className="h-full w-full"
              style={{ objectFit: theme.imageFit ?? "cover" }}
            />
            <span
              aria-hidden="true"
              className="absolute bottom-1 left-1 flex h-4 w-4 items-center justify-center rounded-full border border-rose-400/50 bg-rose-500/20 text-[8px] text-rose-300"
            >
              ♥
            </span>
          </div>
          <div className="flex flex-1 flex-col gap-1 p-1.5">
            <span
              className="truncate text-[8px] font-bold"
              style={{ color: mutedTextColor }}
            >
              شواحن
            </span>
            <span
              className="line-clamp-2 text-[9px] font-black leading-tight"
              style={{ color: textColor }}
            >
              اسم المنتج
            </span>
            <div className="mt-auto flex items-center justify-between gap-1 border-t border-white/10 pt-1">
              <span className="text-[9px] font-black" style={{ color: accentColor }}>
                250 {texts.priceCurrency}
              </span>
            </div>
            <span
              className="block rounded-md px-1 py-0.5 text-center text-[8px] font-black"
              style={{ backgroundColor: buttonBg, color: buttonText }}
            >
              {texts.addToCartLabel}
            </span>
          </div>
        </article>
      ))}
    </div>
  ) : null;

  const storeResultNodes: React.ReactNode[] = [];
  for (const id of orderedStoreSections) {
    if (id === "hero") {
      storeResultNodes.push(<React.Fragment key="hero">{storeHeroNode}</React.Fragment>);
    } else if (id === "categories") {
      if (theme.categoriesDisplay !== "sidebar") {
        storeResultNodes.push(
          <React.Fragment key="categories">{storeCategoryBarNode}</React.Fragment>
        );
      }
    } else if (id === "filters") {
      if (!showStoreHero && previewFilterButton) {
        storeResultNodes.push(
          <div key="filters" className="flex justify-end">
            {previewFilterButton}
          </div>
        );
      }
    } else if (id === "products") {
      storeResultNodes.push(<React.Fragment key="products">{storeProductsNode}</React.Fragment>);
    }
  }

  const hiddenMaintSections = theme.hiddenMaintenanceSections ?? [];
  const maintOrderBase =
    Array.isArray(theme.maintenanceSectionOrder) && theme.maintenanceSectionOrder.length > 0
      ? theme.maintenanceSectionOrder
      : DEFAULT_MAINTENANCE_SECTIONS;
  const visibleMaintSections = maintOrderBase.filter(
    (id) => !hiddenMaintSections.includes(id)
  );
  const trackingSurface =
    theme.ticketsSurfaceColor || theme.trackingBgColor || surfaceColor;
  const trackingAccent =
    theme.ticketsAccentColor || theme.trackingAccentColor || accentColor;
  const accentBadge = theme.accentColor || theme.iconAccentColor || "#34d399";

  const maintenanceHeroNode = (
    <div
      className="border-b border-white/10 pb-3"
      style={{ textAlign: headingAlign }}
    >
      <p
        className="text-[8px] font-bold tracking-[0.2em] uppercase"
        style={{ color: mutedTextColor }}
      >
        {siteName || "BEBO MASR"} {texts.maintenanceKickerSuffix}
      </p>
      <h3 className="mt-1 text-lg font-extrabold" style={{ color: textColor }}>
        {texts.maintenanceTitle}
      </h3>
      <p className="mt-0.5 text-[10px]" style={{ color: mutedTextColor }}>
        {texts.maintenanceSubtitle}
      </p>
    </div>
  );

  const maintenanceTicketNode = (
    <div
      className="rounded-2xl border p-2.5 backdrop-blur-sm"
      style={{ backgroundColor: trackingSurface, borderColor: trackingAccent }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-1.5">
        <span className="font-mono text-[9px] font-bold text-zinc-300">#BM-1024</span>
        <span
          className="rounded-full border px-2 py-0.5 text-[8px] font-bold"
          style={{
            backgroundColor: withAlphaColor(accentBadge, 0.15),
            color: accentBadge,
            borderColor: withAlphaColor(accentBadge, 0.4),
          }}
        >
          قيد الفحص
        </span>
      </div>
      <h4 className="mt-1.5 text-[11px] font-extrabold" style={{ color: textColor }}>
        iPhone 13 Pro
      </h4>
      <p className="mt-0.5 text-[9px]" style={{ color: mutedTextColor }}>
        تحديث الحالة يظهر للعميل لحظيًا.
      </p>
      <div className="mt-1.5 grid grid-cols-4 gap-1 border-t border-white/10 pt-1.5 text-[8px]">
        {[
          [texts.ticketBranchLabel, "BR-01"],
          [texts.ticketWarrantyLabel, `30 ${texts.dayUnitLabel}`],
          [texts.ticketCostLabel, `150 ${texts.priceCurrency}`],
          [texts.ticketUpdatedLabel, "10:24"],
        ].map(([label, value]) => (
          <div key={label} className="min-w-0">
            <span className="block truncate" style={{ color: mutedTextColor }}>
              {label}
            </span>
            <span className="block truncate font-bold" style={{ color: textColor }}>
              {value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );

  const contactIconPx = Math.max(16, Math.min(theme.contactIconSizePx ?? 24, 40));
  const contactBoxPx = Math.min(48, Math.max(28, contactIconPx + 16));
  const visibleContactChannels = (theme.contactChannels ?? []).filter(
    (ch) => !(theme.contactHiddenChannels ?? []).includes(ch)
  );
  const contactColumnsClass =
    theme.contactColumns === 4
      ? "grid-cols-4"
      : theme.contactColumns === 1
        ? "grid-cols-1"
        : "grid-cols-2";

  const maintenanceContactNode = (
    <div
      className="rounded-2xl border border-white/10 p-2.5 backdrop-blur-sm"
      style={{ backgroundColor: surfaceColor }}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <h4 className="truncate text-[11px] font-extrabold" style={{ color: textColor }}>
          {texts.contactTitlePrefix} {siteName || "BEBO MASR"}
        </h4>
        <span className="font-mono text-[8px] text-zinc-400">
          {lang === "ar" ? "عام" : "General"}
        </span>
      </div>
      <div className={`grid gap-1.5 ${contactColumnsClass}`}>
        {visibleContactChannels.map((ch) => {
          const meta = PREVIEW_CONTACT_META[ch];
          const customIcon = theme.contactIcons?.[ch];
          return (
            <div
              key={ch}
              className="flex min-w-0 items-center gap-1.5 overflow-hidden rounded-xl border border-white/10 bg-[#0b0c10]/90 p-1.5"
            >
              <span
                className="flex shrink-0 items-center justify-center rounded-lg border"
                style={{
                  width: contactBoxPx,
                  height: contactBoxPx,
                  backgroundColor: meta.boxBg,
                  borderColor: meta.boxBorder,
                  color: meta.color,
                }}
              >
                {customIcon && isSafeImageUrl(customIcon) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={customIcon}
                    alt=""
                    style={{ width: contactIconPx, height: contactIconPx }}
                    className="shrink-0 object-contain"
                  />
                ) : ch === "whatsapp" ? (
                  <PreviewWhatsAppIcon size={contactIconPx} />
                ) : ch === "email" ? (
                  <PreviewEmailIcon size={contactIconPx} />
                ) : ch === "instagram" ? (
                  <PreviewInstagramIcon size={contactIconPx} />
                ) : (
                  <PreviewTikTokIcon size={contactIconPx} />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className="block truncate text-[9px] font-extrabold"
                  style={{ color: textColor }}
                >
                  {translate(lang, meta.nameKey)}
                </span>
                <span
                  className="block truncate text-[8px]"
                  style={{ color: mutedTextColor }}
                >
                  {translate(lang, meta.subKey)}
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );

  const maintenanceNodeById: Record<DesignerMaintenanceSectionId, React.ReactNode> = {
    hero: maintenanceHeroNode,
    ticket: maintenanceTicketNode,
    contact: maintenanceContactNode,
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/40 p-1">
        <button
          type="button"
          onClick={() => setPreviewMode("store")}
          className={`flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition ${
            previewMode === "store"
              ? "bg-emerald-500 text-black"
              : "text-zinc-300 hover:bg-white/5"
          }`}
        >
          🛍️ المتجر
        </button>
        <button
          type="button"
          onClick={() => setPreviewMode("maintenance")}
          className={`flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition ${
            previewMode === "maintenance"
              ? "bg-emerald-500 text-black"
              : "text-zinc-300 hover:bg-white/5"
          }`}
        >
          🔧 متابعة الصيانة
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-black">
        <div className="relative h-[440px] w-full overflow-hidden">
          {activeBgImage && isSafeImageUrl(activeBgImage) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={activeBgImage}
              alt=""
              className="absolute inset-0 h-full w-full scale-105"
              style={{
                objectFit: "cover",
                filter: `blur(${theme.bgBlurPx}px) contrast(${theme.bgContrast}%)`,
                opacity: theme.bgOpacity,
              }}
            />
          ) : null}
          <div
            className="absolute inset-0"
            style={{ backgroundColor: `rgba(11, 12, 16, ${Math.min(0.95, Math.max(0.05, dim))})` }}
          />

          <div
            dir={dir}
            lang={lang}
            className="relative flex h-full flex-col overflow-x-hidden overflow-y-auto [scrollbar-width:thin]"
            style={{ fontFamily: previewFont, color: textColor }}
          >
            {annPos === "above-header" ? previewAnnouncementBar : null}

            <header
              className="sticky top-0 z-30 border-b border-white/10 backdrop-blur-xl"
              style={{
                backgroundColor: headerBg,
                minHeight: `${headerHeight}px`,
              }}
            >
              <div className="space-y-1.5 px-2.5 py-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    className={`flex min-w-0 flex-1 items-center gap-1.5 ${
                      allowLogoOverflow ? "overflow-visible" : "overflow-hidden"
                    } ${brandAlignClass}`}
                    style={
                      allowLogoOverflow
                        ? undefined
                        : { maxHeight: `${headerInnerMaxHeight}px` }
                    }
                  >
                    <div
                      className={`flex min-w-0 items-center gap-1.5 ${
                        allowLogoOverflow ? "overflow-visible" : "overflow-hidden"
                      }`}
                      style={{
                        transform: `translateX(${theme.logoOffsetX ?? 0}px)`,
                        backgroundColor: theme.logoFrameBgColor || undefined,
                        padding: theme.logoFramePaddingPx
                          ? `${theme.logoFramePaddingPx}px`
                          : undefined,
                        borderRadius: `${theme.logoRadiusPx ?? 8}px`,
                      }}
                    >
                      {showLogoImg ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={activeLogoUrl}
                          alt={siteName}
                          style={{
                            height: `${logoSizePx}px`,
                            maxHeight: allowLogoOverflow
                              ? undefined
                              : `${headerLogoMaxHeight}px`,
                            maxWidth: allowLogoOverflow ? "none" : "100%",
                            width: "auto",
                            borderRadius: `${theme.logoRadiusPx ?? 8}px`,
                          }}
                          className="shrink-0 object-contain"
                        />
                      ) : null}
                      {showBrandText ? (
                        <span
                          className={`${
                            allowLogoOverflow ? "whitespace-nowrap" : "truncate"
                          } font-black tracking-widest uppercase`}
                          style={{
                            color: theme.siteNameColor,
                            fontSize: `${
                              allowLogoOverflow
                                ? theme.siteNameSizePx
                                : Math.min(theme.siteNameSizePx, Math.max(24, headerHeight - 8))
                            }px`,
                          }}
                        >
                          {siteName || "BEBO MASR"}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  {headerButtons}
                </div>
                {placement === "header" ? navBlock : null}
              </div>
            </header>

            {annPos === "below-header" ? previewAnnouncementBar : null}

            {placement === "below-header" ? (
              <div className="relative z-20 border-b border-white/10 bg-black/30 backdrop-blur-xl">
                <div className="px-2.5 py-1.5">{navBlock}</div>
              </div>
            ) : null}

            {previewMode === "store" ? (
              <div dir="rtl" className="flex-1 p-2.5">
                <div
                  className={`grid gap-2 ${
                    useSidebarCategories
                      ? "grid-cols-[82px_minmax(0,1fr)]"
                      : "grid-cols-1"
                  }`}
                >
                  {useSidebarCategories ? (
                    <aside className="min-w-0">
                      <div
                        className="space-y-1.5 rounded-2xl border p-2 backdrop-blur-xl"
                        style={{
                          backgroundColor: catSidebarBg,
                          borderColor: catSidebarBorder,
                        }}
                      >
                        <h3
                          className="text-[9px] font-black tracking-wide"
                          style={{ color: mutedTextColor }}
                        >
                          {texts.categoriesTitle}
                        </h3>
                        {categoryChips(true)}
                      </div>
                    </aside>
                  ) : null}

                  <div
                    className="min-w-0 space-y-2 rounded-2xl border border-white/10 p-2 backdrop-blur-xl"
                    style={panelStyle}
                  >
                    {storeResultNodes.length > 0 ? (
                      storeResultNodes
                    ) : (
                      <p
                        className="py-4 text-center text-[9px] font-bold"
                        style={{ color: mutedTextColor }}
                      >
                        لا توجد أقسام ظاهرة حاليًا — يمكنك إظهارها من استوديو التصميم.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 space-y-2.5 p-2.5">
                {visibleMaintSections.map((id) => (
                  <React.Fragment key={id}>{maintenanceNodeById[id]}</React.Fragment>
                ))}
                {visibleMaintSections.length === 0 ? (
                  <p
                    className="rounded-2xl border border-dashed border-white/15 p-4 text-center text-[9px] font-bold"
                    style={{ color: mutedTextColor }}
                  >
                    لا توجد أقسام ظاهرة حاليًا — يمكنك إظهارها من استوديو التصميم.
                  </p>
                ) : null}
              </div>
            )}

            {annPos === "bottom" ? previewAnnouncementBar : null}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------- اللوحة الرئيسية ---------------------------------- */

export default function DesignerStudio({ embedded = false }: { embedded?: boolean } = {}) {
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<StaffUser | null>(null);
  const [allowed, setAllowed] = useState(false);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  const [config, setConfig] = useState<DesignerConfig>(DEFAULT_DESIGNER_CONFIG);
  const [announcement, setAnnouncement] = useState<AnnouncementConfig>(DEFAULT_ANNOUNCEMENT_CONFIG);
  const [siteName, setSiteName] = useState("BEBO MASR");
  const [lang, setLang] = useState<Language>("ar");
  const [tab, setTab] = useState<TabKey>("identity");
  const [toast, setToast] = useState("");
  const [dirty, setDirty] = useState(false);
  const dirtyRef = React.useRef(false);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const staff = getCurrentStaff();
      setUser(staff);
      setAllowed(canAccessDesignStudio());
      setConfig(getDesignerConfig());
      setAnnouncement(getAnnouncementConfig());
      setSiteName(getSiteSettings().siteName);
      setAuthChecked(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onDesignerUpdate = () => {
      if (!dirtyRef.current) setConfig(getDesignerConfig());
    };
    const onAnnouncementUpdate = () => {
      if (!dirtyRef.current) setAnnouncement(getAnnouncementConfig());
      setSiteName(getSiteSettings().siteName);
    };
    window.addEventListener(DESIGNER_CONFIG_EVENT, onDesignerUpdate);
    window.addEventListener("store-updated", onAnnouncementUpdate);
    window.addEventListener("storage", onDesignerUpdate);
    window.addEventListener("storage", onAnnouncementUpdate);
    return () => {
      window.removeEventListener(DESIGNER_CONFIG_EVENT, onDesignerUpdate);
      window.removeEventListener("store-updated", onAnnouncementUpdate);
      window.removeEventListener("storage", onDesignerUpdate);
      window.removeEventListener("storage", onAnnouncementUpdate);
    };
  }, []);

  useEffect(() => {
    const applyLang = () => setLang(getStoredLanguage());
    applyLang();
    window.addEventListener(LANGUAGE_UPDATED_EVENT, applyLang);
    window.addEventListener("storage", applyLang);
    return () => {
      window.removeEventListener(LANGUAGE_UPDATED_EVENT, applyLang);
      window.removeEventListener("storage", applyLang);
    };
  }, []);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2600);
  };

  const patchTheme = (patch: Partial<DesignerTheme>) => {
    setConfig((c) => ({ ...c, theme: { ...c.theme, ...patch } }));
    setDirty(true);
  };

  const patchTexts = (patch: Partial<DesignerTexts>) => {
    setConfig((c) => ({ ...c, texts: { ...c.texts, ...patch } }));
    setDirty(true);
  };

  const patchIntro = (which: "introStore" | "introMaintenance", patch: Partial<DesignerIntro>) => {
    setConfig((c) => ({ ...c, [which]: { ...c[which], ...patch } }));
    setDirty(true);
  };

  const patchAnnouncement = (patch: Partial<AnnouncementConfig>) => {
    setAnnouncement((a) => ({ ...a, ...patch }));
    setDirty(true);
  };

  const patchNavItem = (id: string, patch: Partial<DesignerCustomNavItem>) => {
    patchTheme({
      customNavItems: config.theme.customNavItems.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    });
  };

  const moveNavItem = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    const items = config.theme.customNavItems;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    patchTheme({ customNavItems: next });
  };

  const handleSave = () => {
    saveAnnouncementConfig(announcement);
    const { config: saved, saved: storageOk } = trySaveDesignerConfig(config);
    setAnnouncement(getAnnouncementConfig());
    setConfig(saved);
    if (!storageOk) {
      flash("تعذر الحفظ في المتصفح (قد تكون مساحة التخزين ممتلئة — قلّل حجم الصور). ⚠️");
      return;
    }
    setDirty(false);
    flash("تم حفظ التعديلات وتطبيقها على الواجهة فورًا ✅");
  };

  const handleReset = () => {
    if (!window.confirm("هل تريد إرجاع كل إعدادات المصمم إلى الافتراضي؟")) return;
    const next = resetDesignerConfig();
    saveAnnouncementConfig(DEFAULT_ANNOUNCEMENT_CONFIG);
    setAnnouncement(getAnnouncementConfig());
    setConfig(next);
    setDirty(false);
    flash("تمت إعادة الإعدادات إلى الافتراضي.");
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const staff = loginStaff(username, password);
    if (!staff) {
      setLoginError("اسم المستخدم أو كلمة السر غير صحيحة.");
      return;
    }
    setUser(staff);
    setLoginError("");
    const ok = canAccessDesignStudio();
    setAllowed(ok);
    if (!ok) {
      setLoginError("هذا الحساب لا يملك صلاحية التصميم (manage_design). اطلب من المدير العام منحك دور «المصمم / منسق الموقع والمحتوى».");
    }
  };

  const handleLogout = () => {
    logoutStaff();
    setUser(null);
    setAllowed(false);
  };

  const previewTexts = useMemo(
    () => localizeDesignerTexts(config.texts, lang),
    [config.texts, lang]
  );

  if (!embedded && !authChecked) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0b0c10] text-white">
        <p className="text-sm text-zinc-400">جارٍ التحميل...</p>
      </main>
    );
  }

  if (!embedded && !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0b0c10] p-4 text-white">
        <form onSubmit={handleLogin} className="w-full max-w-sm space-y-4 rounded-2xl border border-white/10 bg-[#12141a] p-6">
          <div className="text-center">
            <p className="text-2xl">🎨</p>
            <h1 className="mt-2 text-xl font-extrabold">لوحة المصمم</h1>
            <p className="mt-1 text-xs text-zinc-400">
              الدخول بحساب موظف يملك صلاحية التصميم.
            </p>
          </div>
          <div>
            <label className={LABEL}>اسم المستخدم</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className={FIELD}
              dir="ltr"
              autoComplete="username"
            />
          </div>
          <div>
            <label className={LABEL}>كلمة السر</label>
            <PasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              dir="ltr"
              autoComplete="current-password"
            />
          </div>
          {loginError ? <p className="text-xs text-red-400">{loginError}</p> : null}
          <button type="submit" className={`${BTN} w-full`}>
            دخول
          </button>
          <Link href="/" className="block text-center text-xs text-zinc-400 underline">
            العودة إلى المتجر
          </Link>
        </form>
      </main>
    );
  }

  if (!embedded && !allowed) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0b0c10] p-4 text-white">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-white/10 bg-[#12141a] p-6 text-center">
          <p className="text-3xl">🔒</p>
          <h1 className="text-lg font-extrabold">لا تملك صلاحية الدخول</h1>
          <p className="text-sm text-zinc-400">
            حسابك ({user?.name || "الموظف"}) مسجّل الدخول لكنه لا يملك صلاحية التصميم. اطلب من المدير العام
            منحك دور «المصمم / منسق الموقع والمحتوى» من صفحة{" "}
            <span className="font-bold text-zinc-200">الموظفون ← تعديل</span> ←{" "}
            <span className="font-bold text-zinc-200">الدور الأساسي</span>، أو إضافة الصلاحية
            كدور إضافي.
          </p>
          <div className="flex justify-center gap-2">
            <button type="button" onClick={handleLogout} className={BTN_GHOST}>
              تسجيل الخروج
            </button>
            <Link href="/" className={BTN_GHOST}>
              المتجر
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const toastEl = toast ? (
    <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-black shadow-2xl">
      {toast}
    </div>
  ) : null;

  const toolbarButtons = (
    <>
      <Link href="/" target="_blank" rel="noreferrer" className={BTN_GHOST}>
        معاينة المتجر ↗
      </Link>
      <button type="button" onClick={handleReset} className={BTN_GHOST}>
        استرجاع الافتراضي
      </button>
      <button type="button" onClick={handleSave} className={BTN} disabled={!dirty}>
        {dirty ? "حفظ التعديلات" : "محفوظ"}
      </button>
      {!embedded ? (
        <button type="button" onClick={handleLogout} className={BTN_GHOST}>
          خروج
        </button>
      ) : null}
    </>
  );

  const studioBody = (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                    tab === t.key
                      ? "bg-emerald-500 text-black"
                      : "border border-white/10 bg-[#12141a] text-zinc-300 hover:bg-white/5"
                  }`}
                >
                  <span className="me-1">{t.icon}</span>
                  {t.label}
                </button>
              ))}
            </div>

            {tab === "identity" ? (
              <>
              <div className={CARD}>
                <h2 className="text-base font-extrabold">الهوية والشعار</h2>
                <ImageField
                  label="شعار المتجر (لوجو)"
                  value={config.theme.logoUrl}
                  onChange={(v) => {
                    const next = v.trim();
                    if (next) {
                      const shouldSwitch =
                        config.theme.headerBrandMode === "text" ||
                        !config.theme.useLogoInsteadOfName;
                      patchTheme(
                        shouldSwitch
                          ? { logoUrl: next, headerBrandMode: "logo", useLogoInsteadOfName: true }
                          : { logoUrl: next }
                      );
                    } else {
                      patchTheme({
                        logoUrl: "",
                        headerBrandMode: "text",
                        useLogoInsteadOfName: false,
                      });
                    }
                  }}
                  hint="ارفع صورة من جهازك أو ضع رابطًا مباشرًا. الصورة تُضغط تلقائيًا وتظهر فورًا في الهيدر."
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={LABEL}>طريقة عرض الهوية في الهيدر</label>
                    <select
                      value={config.theme.headerBrandMode}
                      onChange={(e) => {
                        const mode = e.target.value as DesignerBrandMode;
                        patchTheme({
                          headerBrandMode: mode,
                          useLogoInsteadOfName: mode !== "text",
                        });
                      }}
                      className={FIELD}
                    >
                      <option value="logo">الشعار فقط</option>
                      <option value="text">اسم المتجر فقط</option>
                      <option value="both">الشعار + اسم المتجر</option>
                    </select>
                  </div>
                  <SliderField
                    label="حجم الشعار (مستقل تمامًا عن ارتفاع الهيدر وصور المنتجات)"
                    value={config.theme.logoSizePx}
                    min={16}
                    max={400}
                    suffix="px"
                    allowDirectInput
                    onChange={(v) => patchTheme({ logoSizePx: v })}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={LABEL}>سلوك اللوجو عند تكبيره</label>
                    <select
                      value={config.theme.allowLogoOverflow ? "overflow" : "clip"}
                      onChange={(e) =>
                        patchTheme({ allowLogoOverflow: e.target.value === "overflow" })
                      }
                      className={FIELD}
                    >
                      <option value="clip">قص داخل ارتفاع الهيدر (overflow-hidden)</option>
                      <option value="overflow">السماح بالبروز وتمدد الهيدر (بدون قص)</option>
                    </select>
                    <p className="mt-1 text-[11px] text-zinc-500">
                      «قص» يصغّر اللوجو ليتسع داخل ارتفاع الهيدر، و«البروز» يعرضه بحجمه الكامل
                      ويمدّد الهيدر تلقائيًا.
                    </p>
                  </div>
                  <div>
                    <label className={LABEL}>محاذاة الهوية داخل الهيدر</label>
                    <select
                      value={config.theme.logoAlignment}
                      onChange={(e) =>
                        patchTheme({ logoAlignment: e.target.value as DesignerTextAlign })
                      }
                      className={FIELD}
                    >
                      <option value="right">يمين</option>
                      <option value="center">وسط</option>
                      <option value="left">يسار</option>
                    </select>
                  </div>
                </div>
                <div>
                  <SliderField
                    label="إزاحة الشعار أفقيًا"
                    value={config.theme.logoOffsetX}
                    min={-400}
                    max={400}
                    suffix="px"
                    allowDirectInput
                    onChange={(v) => patchTheme({ logoOffsetX: v })}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <SliderField
                    label="المسافة الداخلية لإطار الشعار"
                    value={config.theme.logoFramePaddingPx}
                    min={0}
                    max={120}
                    suffix="px"
                    allowDirectInput
                    onChange={(v) => patchTheme({ logoFramePaddingPx: v })}
                  />
                  <SliderField
                    label="انحناء حواف الشعار / إطاره"
                    value={config.theme.logoRadiusPx}
                    min={0}
                    max={240}
                    suffix="px"
                    allowDirectInput
                    onChange={(v) => patchTheme({ logoRadiusPx: v })}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <ColorField
                    label="خلفية / إطار الشعار (اتركه فارغًا لبدون خلفية)"
                    value={config.theme.logoFrameBgColor}
                    onChange={(v) => patchTheme({ logoFrameBgColor: v })}
                  />
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() => patchTheme({ logoFrameBgColor: "" })}
                      className={BTN_GHOST}
                    >
                      بدون خلفية للشعار
                    </button>
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <ColorField
                    label="لون اسم المتجر"
                    value={config.theme.siteNameColor}
                    onChange={(v) => patchTheme({ siteNameColor: v })}
                  />
                  <div>
                    <label className={LABEL}>حجم اسم المتجر</label>
                    <input
                      type="number"
                      min={12}
                      max={200}
                      value={config.theme.siteNameSizePx}
                      onChange={(e) => patchTheme({ siteNameSizePx: Number(e.target.value) })}
                      className={FIELD}
                      dir="ltr"
                    />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={LABEL}>الخط</label>
                    <select
                      value={config.theme.fontFamily}
                      onChange={(e) =>
                        patchTheme({ fontFamily: e.target.value as DesignerFontKey })
                      }
                      className={FIELD}
                    >
                      {FONT_OPTIONS.map((f) => (
                        <option key={f.key} value={f.key}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={LABEL}>محاذاة العنوان</label>
                    <select
                      value={config.theme.headingAlign}
                      onChange={(e) =>
                        patchTheme({ headingAlign: e.target.value as DesignerTextAlign })
                      }
                      className={FIELD}
                    >
                      <option value="right">يمين</option>
                      <option value="center">وسط</option>
                      <option value="left">يسار</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className={CARD}>
                <h2 className="text-base font-extrabold">الهيدر، الشريط الجانبي، وقائمة الحساب والسلة</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <SliderField
                    label="ارتفاع الشريط العلوي (الهيدر)"
                    value={config.theme.headerHeightPx}
                    min={36}
                    max={320}
                    suffix="px"
                    allowDirectInput
                    onChange={(v) => patchTheme({ headerHeightPx: v })}
                  />
                  <SliderField
                    label="شفافية الشريط العلوي (الهيدر)"
                    value={config.theme.headerOpacity}
                    min={0.2}
                    max={1}
                    step={0.05}
                    onChange={(v) => patchTheme({ headerOpacity: v })}
                  />
                  <ColorField
                    label="لون خلفية الهيدر"
                    value={config.theme.headerBgColor}
                    onChange={(v) => patchTheme({ headerBgColor: v, headerStripColor: v })}
                  />
                  <ColorField
                    label="لون خلفية شريط الحساب والسلة"
                    value={config.theme.accountCartBarBgColor}
                    onChange={(v) => patchTheme({ accountCartBarBgColor: v })}
                  />
                  <SliderField
                    label="شفافية شريط الحساب والسلة"
                    value={config.theme.accountCartBarOpacity}
                    min={0.2}
                    max={1}
                    step={0.05}
                    onChange={(v) => patchTheme({ accountCartBarOpacity: v })}
                  />
                  <SliderField
                    label="شفافية شريط الأقسام الجانبي"
                    value={config.theme.categorySidebarOpacity}
                    min={0.2}
                    max={1}
                    step={0.05}
                    onChange={(v) => patchTheme({ categorySidebarOpacity: v })}
                  />
                  <ColorField
                    label="لون خلفية شريط الأقسام الجانبي"
                    value={config.theme.categorySidebarBgColor}
                    onChange={(v) => patchTheme({ categorySidebarBgColor: v })}
                  />
                  <ColorField
                    label="لون حدود شريط الأقسام الجانبي"
                    value={config.theme.categorySidebarBorderColor}
                    onChange={(v) => patchTheme({ categorySidebarBorderColor: v })}
                  />
                </div>
                <div className="border-t border-white/10 pt-2">
                  <SectionOrderEditor<DesignerHeaderActionId>
                    title="ترتيب أزرار الهيدر (اللغة / الحساب / السلة)"
                    hint="حرّك الزر لأعلى أو لأسفل لتغيير ترتيبه داخل شريط الحساب والسلة، أو أخفه بالكامل."
                    order={config.theme.headerButtonOrder}
                    hidden={config.theme.hiddenHeaderButtons}
                    labels={HEADER_ACTION_LABELS}
                    onChange={(order) => patchTheme({ headerButtonOrder: order })}
                    onToggleHidden={(id) =>
                      patchTheme({
                        hiddenHeaderButtons: config.theme.hiddenHeaderButtons.includes(id)
                          ? config.theme.hiddenHeaderButtons.filter((x) => x !== id)
                          : [...config.theme.hiddenHeaderButtons, id],
                      })
                    }
                    onReset={() =>
                      patchTheme({
                        headerButtonOrder: [...DEFAULT_HEADER_BUTTON_ORDER],
                        hiddenHeaderButtons: [],
                      })
                    }
                  />
                </div>
              </div>

              <div className={CARD}>
                <h2 className="text-base font-extrabold">أيقونات السلة والحساب في الهيدر</h2>
                <p className="text-xs text-zinc-400">
                  بدّل كلمة «السلة» و«حسابي» بأيقونة جاهزة أو صورة ترفعها من جهازك / رابط مباشر،
                  أو احتفظ بالنص أو اجمع بينهما.
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-3 rounded-xl border border-white/10 bg-black/20 p-3">
                    <h3 className="text-sm font-bold text-white">زر السلة</h3>
                    <label className={LABEL}>طريقة العرض
                      <select
                        value={config.theme.cartIconMode}
                        onChange={(e) =>
                          patchTheme({ cartIconMode: e.target.value as DesignerButtonIconMode })
                        }
                        className={FIELD}
                      >
                        <option value="icon">أيقونة فقط (بدل كلمة السلة)</option>
                        <option value="both">أيقونة + نص</option>
                        <option value="text">نص فقط</option>
                      </select>
                    </label>
                    <ImageField
                      label="صورة/أيقونة السلة (اختياري)"
                      value={config.theme.cartIconUrl}
                      onChange={(v) => patchTheme({ cartIconUrl: v })}
                      hint="اتركها فارغة لاستخدام أيقونة السلة الجاهزة، أو ارفع صورة / ضع رابط."
                    />
                    <SliderField
                      label="حجم الأيقونة"
                      value={config.theme.cartIconSizePx}
                      min={16}
                      max={48}
                      suffix="px"
                      onChange={(v) => patchTheme({ cartIconSizePx: v })}
                    />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <ColorField
                        label="خلفية الزر"
                        value={config.theme.cartBgColor}
                        onChange={(v) => patchTheme({ cartBgColor: v })}
                      />
                      <ColorField
                        label="لون الأيقونة / النص"
                        value={config.theme.cartTextColor}
                        onChange={(v) => patchTheme({ cartTextColor: v })}
                      />
                    </div>
                    <SliderField
                      label="شفافية خلفية الزر"
                      value={config.theme.cartButtonBgOpacity}
                      min={0.1}
                      max={1}
                      step={0.05}
                      onChange={(v) => patchTheme({ cartButtonBgOpacity: v })}
                    />
                    <SliderField
                      label="انحناء حواف الزر"
                      value={config.theme.cartButtonRadiusPx}
                      min={0}
                      max={999}
                      suffix="px"
                      onChange={(v) => patchTheme({ cartButtonRadiusPx: v })}
                    />
                  </div>
                  <div className="space-y-3 rounded-xl border border-white/10 bg-black/20 p-3">
                    <h3 className="text-sm font-bold text-white">زر الحساب</h3>
                    <label className={LABEL}>طريقة العرض
                      <select
                        value={config.theme.accountIconMode}
                        onChange={(e) =>
                          patchTheme({ accountIconMode: e.target.value as DesignerButtonIconMode })
                        }
                        className={FIELD}
                      >
                        <option value="icon">أيقونة فقط (بدل كلمة حسابي)</option>
                        <option value="both">أيقونة + نص</option>
                        <option value="text">نص فقط</option>
                      </select>
                    </label>
                    <ImageField
                      label="صورة/أيقونة الحساب (اختياري)"
                      value={config.theme.accountIconUrl}
                      onChange={(v) => patchTheme({ accountIconUrl: v })}
                      hint="اتركها فارغة لاستخدام أيقونة الحساب الجاهزة، أو ارفع صورة / ضع رابط."
                    />
                    <SliderField
                      label="حجم الأيقونة"
                      value={config.theme.accountIconSizePx}
                      min={16}
                      max={48}
                      suffix="px"
                      onChange={(v) => patchTheme({ accountIconSizePx: v })}
                    />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <ColorField
                        label="خلفية الزر (فارغة = شفاف افتراضي)"
                        value={config.theme.accountButtonBgColor}
                        onChange={(v) => patchTheme({ accountButtonBgColor: v })}
                      />
                      <ColorField
                        label="لون الأيقونة / النص"
                        value={config.theme.accountButtonTextColor}
                        onChange={(v) => patchTheme({ accountButtonTextColor: v })}
                      />
                    </div>
                    <SliderField
                      label="شفافية خلفية الزر"
                      value={config.theme.accountButtonBgOpacity}
                      min={0.1}
                      max={1}
                      step={0.05}
                      onChange={(v) => patchTheme({ accountButtonBgOpacity: v })}
                    />
                    <SliderField
                      label="انحناء حواف الزر"
                      value={config.theme.accountButtonRadiusPx}
                      min={0}
                      max={999}
                      suffix="px"
                      onChange={(v) => patchTheme({ accountButtonRadiusPx: v })}
                    />
                  </div>
                </div>
              </div>
              </>
            ) : null}

            {tab === "colors" ? (
              <div className={CARD}>
                <h2 className="text-base font-extrabold">الألوان</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <ColorField
                    label="اللون الأساسي (النصوص الرئيسية)"
                    value={config.theme.themePrimaryColor}
                    onChange={(v) => patchTheme({ themePrimaryColor: v })}
                  />
                  <ColorField
                    label="لون خلفية الكروت"
                    value={config.theme.themeSurfaceColor}
                    onChange={(v) => patchTheme({ themeSurfaceColor: v })}
                  />
                  <ColorField
                    label="لون شريط الهيدر"
                    value={config.theme.headerStripColor}
                    onChange={(v) => patchTheme({ headerStripColor: v })}
                  />
                  <ColorField
                    label="لون شريط الإعلان"
                    value={config.theme.announcementStripColor}
                    onChange={(v) => patchTheme({ announcementStripColor: v })}
                  />
                  <ColorField
                    label="لون نص الإعلان"
                    value={config.theme.announcementTextColor}
                    onChange={(v) => patchTheme({ announcementTextColor: v })}
                  />
                  <ColorField
                    label="لون الأيقونات والأزرار (Accent)"
                    value={config.theme.iconAccentColor}
                    onChange={(v) => patchTheme({ iconAccentColor: v })}
                  />
                  <ColorField
                    label="خلفية السلة"
                    value={config.theme.cartBgColor}
                    onChange={(v) => patchTheme({ cartBgColor: v })}
                  />
                  <ColorField
                    label="نص السلة"
                    value={config.theme.cartTextColor}
                    onChange={(v) => patchTheme({ cartTextColor: v })}
                  />
                  <ColorField
                    label="لون صفحة تتبع الصيانة"
                    value={config.theme.trackingAccentColor}
                    onChange={(v) => patchTheme({ trackingAccentColor: v })}
                  />
                  <ColorField
                    label="خلفية صفحة تتبع الصيانة"
                    value={config.theme.trackingBgColor}
                    onChange={(v) => patchTheme({ trackingBgColor: v })}
                  />
                  <ColorField
                    label="لون النصوص الأساسية (عناوين، أسماء المنتجات)"
                    value={config.theme.textColor}
                    onChange={(v) => patchTheme({ textColor: v })}
                  />
                  <ColorField
                    label="لون النصوص الثانوية (وصف، أقسام، تلميحات)"
                    value={config.theme.mutedTextColor}
                    onChange={(v) => patchTheme({ mutedTextColor: v })}
                  />
                  <ColorField
                    label="لون التمييز (شارة الخصم، حالة التذكرة)"
                    value={config.theme.accentColor}
                    onChange={(v) => patchTheme({ accentColor: v })}
                  />
                  <ColorField
                    label="خلفية الأزرار الرئيسية (بحث، أضف للسلة، تبويب نشط)"
                    value={config.theme.buttonBgColor}
                    onChange={(v) => patchTheme({ buttonBgColor: v })}
                  />
                  <ColorField
                    label="نص الأزرار الرئيسية"
                    value={config.theme.buttonTextColor}
                    onChange={(v) => patchTheme({ buttonTextColor: v })}
                  />
                </div>
                <p className="mt-3 text-[11px] text-zinc-500">
                  ألوان النصوص والأزرار تنطبق على المتجر وصفحة تتبع الصيانة ونافذة معاينة المنتج.
                </p>
              </div>
            ) : null}

            {tab === "announcement" ? (
              <div className={CARD}>
                <h2 className="text-base font-extrabold">شريط التنبيهات</h2>
                <p className="text-xs leading-relaxed text-zinc-400">
                  شريط يظهر أعلى الصفحة أو ثابتًا أسفل الشاشة في المتجر وصفحة الصيانة. تحكم في مكانه وحركته
                  ولون الخلفية والنص وخط النص وحجمه وسماكته.
                </p>
                <label className="flex items-center gap-2 text-sm text-zinc-200">
                  <input
                    type="checkbox"
                    checked={announcement.enabled}
                    onChange={(e) => patchAnnouncement({ enabled: e.target.checked })}
                    className="h-4 w-4 accent-emerald-500"
                  />
                  تشغيل شريط التنبيهات
                </label>
                <div>
                  <label className={LABEL}>نص التنبيه</label>
                  <textarea
                    rows={2}
                    value={announcement.text}
                    onChange={(e) => patchAnnouncement({ text: e.target.value })}
                    placeholder="مثال: خصومات حتى 30% لفترة محدودة — الشحن متاح لجميع المحافظات"
                    className={FIELD}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={LABEL}>مكان الشريط</label>
                    <select
                      value={announcement.position === "top" ? "above-header" : announcement.position}
                      onChange={(e) =>
                        patchAnnouncement({ position: e.target.value as AnnouncementPosition })
                      }
                      className={FIELD}
                    >
                      <option value="above-header">فوق الهيدر (أعلى الصفحة)</option>
                      <option value="below-header">تحت الهيدر (أعلى المحتوى)</option>
                      <option value="bottom">أسفل الشاشة (ثابت أثناء التمرير)</option>
                    </select>
                  </div>
                  <div>
                    <label className={LABEL}>حركة الشريط</label>
                    <select
                      value={announcement.animation}
                      onChange={(e) =>
                        patchAnnouncement({ animation: e.target.value as AnnouncementAnimation })
                      }
                      className={FIELD}
                    >
                      {ANNOUNCEMENT_ANIMATION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <SliderField
                    label="شفافية شريط التنبيهات"
                    value={announcement.opacity ?? 0.95}
                    min={0.2}
                    max={1}
                    step={0.05}
                    onChange={(v) => patchAnnouncement({ opacity: v })}
                  />
                  <ColorField
                    label="لون حدود الشريط"
                    value={announcement.borderColor || "#ffffff"}
                    onChange={(v) => patchAnnouncement({ borderColor: v })}
                  />
                </div>
                <SliderField
                  label="سرعة الحركة / النبض (كلما قلّت كانت أسرع)"
                  value={announcement.speedSeconds}
                  min={4}
                  max={120}
                  suffix="ث"
                  onChange={(v) => patchAnnouncement({ speedSeconds: v })}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <ColorField
                    label="لون خلفية الشريط"
                    value={announcement.bgColor}
                    onChange={(v) => patchAnnouncement({ bgColor: v })}
                  />
                  <ColorField
                    label="لون النص"
                    value={announcement.textColor}
                    onChange={(v) => patchAnnouncement({ textColor: v })}
                  />
                </div>
                <div className="space-y-4 rounded-xl border border-white/10 bg-black/20 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">تدرج لون النص المتحرك (Animated Text Gradient)</h3>
                    <label className="flex items-center gap-2 text-xs font-bold text-zinc-200">
                      <input
                        type="checkbox"
                        checked={Boolean(announcement.gradientEnabled)}
                        onChange={(e) => patchAnnouncement({ gradientEnabled: e.target.checked })}
                        className="h-4 w-4 accent-emerald-500"
                      />
                      تفعيل تدرج لون النص
                    </label>
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    عند التفعيل يتحرك التدرج داخل <span className="font-bold text-zinc-300">لون النص فقط</span>،
                    وتبقى خلفية الشريط ثابتة بلونها وشفافيتها ولا يتحرك الشريط نفسه. يعمل مع حركات النص
                    (الماركي، النبض، التلاشي، الانزلاق، الألوان المتغيرة) ويتوقف تلقائيًا لمن يفضّل تقليل
                    الحركة (prefers-reduced-motion).
                  </p>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className={LABEL}>ألوان التدرج ({announcement.gradientColors.length} من 4)</label>
                      <button
                        type="button"
                        disabled={announcement.gradientColors.length >= 4}
                        onClick={() =>
                          patchAnnouncement({
                            gradientColors: [
                              ...announcement.gradientColors,
                              ["#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"][
                                announcement.gradientColors.length % 4
                              ],
                            ].slice(0, 4),
                          })
                        }
                        className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-bold text-zinc-200 transition hover:bg-white/10 disabled:opacity-30"
                      >
                        + إضافة لون
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {announcement.gradientColors.map((color, idx) => (
                        <div key={idx} className="flex items-end gap-2">
                          <div className="min-w-0 flex-1">
                            <ColorField
                              label={`اللون ${idx + 1}`}
                              value={color}
                              onChange={(v) => {
                                const next = [...announcement.gradientColors];
                                next[idx] = v;
                                patchAnnouncement({ gradientColors: next });
                              }}
                            />
                          </div>
                          {announcement.gradientColors.length > 2 ? (
                            <button
                              type="button"
                              title="حذف اللون"
                              onClick={() =>
                                patchAnnouncement({
                                  gradientColors: announcement.gradientColors.filter(
                                    (_, i) => i !== idx
                                  ),
                                })
                              }
                              className="mb-1 rounded-lg border border-red-400/30 px-2 py-2 text-xs text-red-300 transition hover:bg-red-500/10"
                            >
                              ✕
                            </button>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <SliderField
                      label="زاوية التدرج"
                      value={announcement.gradientAngleDeg}
                      min={0}
                      max={360}
                      suffix="°"
                      onChange={(v) => patchAnnouncement({ gradientAngleDeg: v })}
                    />
                    <SliderField
                      label="سرعة حركة التدرج (ثانية لكل دورة)"
                      value={announcement.gradientSpeedSec}
                      min={2}
                      max={30}
                      suffix="ث"
                      onChange={(v) => patchAnnouncement({ gradientSpeedSec: v })}
                    />
                  </div>
                  <div
                    className="flex h-9 items-center justify-center overflow-hidden rounded-lg border border-white/10 px-3"
                    style={{
                      backgroundColor: withAlphaColor(
                        announcement.bgColor || "#18181b",
                        Math.max(0.2, Math.min(1, Number(announcement.opacity) || 0.95))
                      ),
                    }}
                  >
                    <span
                      className={`truncate text-xs font-black ${
                        announcement.gradientEnabled ? "bebo-ann-text-gradient" : ""
                      }`}
                      style={
                        announcement.gradientEnabled
                          ? ({
                              "--ann-grad-dur": `${Math.max(
                                2,
                                Number(announcement.gradientSpeedSec) || 6
                              )}s`,
                              backgroundImage: `linear-gradient(${announcement.gradientAngleDeg}deg, ${announcement.gradientColors.join(", ")})`,
                            } as React.CSSProperties)
                          : { color: announcement.textColor || "#ffffff" }
                      }
                    >
                      {announcement.text.trim() || "معاينة تدرج لون النص"}
                    </span>
                  </div>
                </div>
                <div className="border-t border-white/10 pt-4">
                  <h3 className="mb-3 text-sm font-bold text-white">استايل النص</h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className={LABEL}>خط النص</label>
                      <select
                        value={announcement.fontFamily}
                        onChange={(e) =>
                          patchAnnouncement({
                            fontFamily: e.target.value as AnnouncementFontFamily,
                          })
                        }
                        className={FIELD}
                      >
                        {ANNOUNCEMENT_FONT_OPTIONS.map((f) => (
                          <option key={f.key} value={f.key}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={LABEL}>سماكة النص</label>
                      <select
                        value={announcement.fontWeight}
                        onChange={(e) =>
                          patchAnnouncement({ fontWeight: Number(e.target.value) })
                        }
                        className={FIELD}
                      >
                        {ANNOUNCEMENT_WEIGHT_OPTIONS.map((w) => (
                          <option key={w.value} value={w.value}>
                            {w.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <SliderField
                      label="حجم خط النص"
                      value={announcement.fontSizePx}
                      min={10}
                      max={40}
                      suffix="px"
                      onChange={(v) => patchAnnouncement({ fontSizePx: v })}
                    />
                    <SliderField
                      label="المسافة بين الحروف"
                      value={announcement.letterSpacingPx}
                      min={0}
                      max={8}
                      step={0.5}
                      suffix="px"
                      onChange={(v) => patchAnnouncement({ letterSpacingPx: v })}
                    />
                  </div>
                  <label className="mt-4 flex items-center gap-2 text-sm text-zinc-200">
                    <input
                      type="checkbox"
                      checked={announcement.textShadow}
                      onChange={(e) => patchAnnouncement({ textShadow: e.target.checked })}
                      className="h-4 w-4 accent-emerald-500"
                    />
                    توهج / ظل خفيف حول النص
                  </label>
                </div>
                <p className="text-[11px] text-zinc-500">
                  المعاينة الحية على اليمين تعرض الشريط بنفس اللون والحركة والخط. اضغط «حفظ التعديلات» لتطبيقه على الموقع.
                </p>
              </div>
            ) : null}

            {tab === "background" ? (
              <div className={CARD}>
                <h2 className="text-base font-extrabold">الخلفية والوضوح</h2>
                <ImageField
                  label="صورة خلفية المتجر"
                  value={config.theme.bgImage}
                  onChange={(v) => patchTheme({ bgImage: v })}
                  hint="ارفع صورة من جهازك (تُضغط تلقائيًا) أو ضع رابطًا مباشرًا. استخدم أدوات الوضوح بالأسفل للتحكم في ظهورها."
                  maxWidth={1280}
                  quality={0.72}
                />
                <SliderField
                  label="وضوح الخلفية (كلما قلّت زاد التعتيم)"
                  value={config.theme.bgDimness}
                  min={0}
                  max={100}
                  suffix="%"
                  onChange={(v) => patchTheme({ bgDimness: v })}
                />
                <SliderField
                  label="تباين الخلفية"
                  value={config.theme.bgContrast}
                  min={50}
                  max={200}
                  suffix="%"
                  onChange={(v) => patchTheme({ bgContrast: v })}
                />
                <SliderField
                  label="تمويه الخلفية (Blur)"
                  value={config.theme.bgBlurPx}
                  min={0}
                  max={40}
                  suffix="px"
                  onChange={(v) => patchTheme({ bgBlurPx: v })}
                />
                <SliderField
                  label="شفافية الخلفية"
                  value={Math.round(config.theme.bgOpacity * 100)}
                  min={10}
                  max={100}
                  suffix="%"
                  onChange={(v) => patchTheme({ bgOpacity: v / 100 })}
                />
              </div>
            ) : null}

            {tab === "layout" ? (
              <>
                <div className={CARD}>
                  <h2 className="text-base font-extrabold">التخطيط والأقسام</h2>
                  <div>
                    <label className={LABEL}>شكل قائمة الأقسام</label>
                    <select
                      value={config.theme.categoriesDisplay}
                      onChange={(e) =>
                        patchTheme({
                          categoriesDisplay: e.target.value as DesignerCategoriesDisplay,
                        })
                      }
                      className={FIELD}
                    >
                      <option value="sidebar">قائمة جانبية (بجوار المنتجات)</option>
                      <option value="bar">شريط أفقي</option>
                    </select>
                  </div>
                  <SliderField
                    label="انحناء حواف الكروت"
                    value={config.theme.cardRadiusPx}
                    min={0}
                    max={160}
                    suffix="px"
                    allowDirectInput
                    onChange={(v) => patchTheme({ cardRadiusPx: v })}
                  />
                  <SliderField
                    label="ارتفاع صورة المنتج (مستقل تمامًا عن حجم اللوجو)"
                    value={config.theme.productImageHeightPx}
                    min={40}
                    max={1600}
                    suffix="px"
                    allowDirectInput
                    onChange={(v) => patchTheme({ productImageHeightPx: v })}
                  />
                  <SliderField
                    label="عرض صورة المنتج من عرض البطاقة"
                    value={config.theme.productImageWidthPct}
                    min={20}
                    max={100}
                    suffix="%"
                    allowDirectInput
                    onChange={(v) => patchTheme({ productImageWidthPct: v })}
                  />
                  <div>
                    <label className={LABEL}>طريقة عرض صورة المنتج</label>
                    <select
                      value={config.theme.imageFit}
                      onChange={(e) =>
                        patchTheme({ imageFit: e.target.value as DesignerImageFit })
                      }
                      className={FIELD}
                    >
                      <option value="cover">تغطية (Cover)</option>
                      <option value="contain">احتواء (Contain)</option>
                      <option value="fill">تمديد (Fill)</option>
                    </select>
                  </div>
                </div>

                <div className={CARD}>
                  <h2 className="text-base font-extrabold">إعدادات الكتالوج الذكي (بحث وفلاتر)</h2>
                  <p className="text-xs text-zinc-400">
                    تتحكم هذه الخيارات في مظهر صفحة الكتالوج الذكي (/store والتبويب «الكتالوج الذكي»).
                  </p>
                  <div>
                    <label className={LABEL}>تصميم لوحة الفلاتر (الشاشة الكبيرة)</label>
                    <select
                      value={config.theme.catalogFiltersLayout}
                      onChange={(e) =>
                        patchTheme({
                          catalogFiltersLayout: e.target.value as DesignerFiltersLayout,
                        })
                      }
                      className={FIELD}
                    >
                      <option value="sidebar">شريط جانبي ثابت بجانب النتائج</option>
                      <option value="top">لوحة فلاتر أعلى نتائج المنتجات</option>
                    </select>
                  </div>
                  <div>
                    <label className={LABEL}>عدد أعمدة المنتجات</label>
                    <select
                      value={String(config.theme.catalogColumns)}
                      onChange={(e) =>
                        patchTheme({
                          catalogColumns: Number(e.target.value) as DesignerCatalogColumns,
                        })
                      }
                      className={FIELD}
                    >
                      <option value="2">عمودان (منتجات كبيرة)</option>
                      <option value="3">ثلاثة أعمدة</option>
                      <option value="4">أربعة أعمدة (افتراضي)</option>
                    </select>
                  </div>
                  <SliderField
                    label="شفافية لوحات الفلاتر والنتائج"
                    value={Math.round(config.theme.catalogPanelOpacity * 100)}
                    min={20}
                    max={100}
                    suffix="%"
                    onChange={(v) => patchTheme({ catalogPanelOpacity: v / 100 })}
                  />
                </div>

                <div className={CARD}>
                  <h2 className="text-base font-extrabold">ترتيب عناصر الواجهة</h2>
                  <p className="text-xs text-zinc-400">
                    حرّك أي عنصر لأعلى أو لأسفل، أو أخفِه بالكامل. يُطبَّق الترتيب على المتجر وصفحة الصيانة فور الحفظ.
                  </p>
                  <SectionOrderEditor<DesignerStoreSectionId>
                    title="عناصر صفحة المتجر"
                    hint="مثال: اجعل «قائمة الأقسام» أعلى الصفحة أو أخفِ «الفلاتر والترتيب»."
                    order={config.theme.storeSectionOrder}
                    hidden={config.theme.hiddenStoreSections}
                    labels={STORE_SECTION_LABELS}
                    onChange={(order) => patchTheme({ storeSectionOrder: order })}
                    onToggleHidden={(id) =>
                      patchTheme({
                        hiddenStoreSections: config.theme.hiddenStoreSections.includes(id)
                          ? config.theme.hiddenStoreSections.filter((x) => x !== id)
                          : [...config.theme.hiddenStoreSections, id],
                      })
                    }
                    onReset={() =>
                      patchTheme({
                        storeSectionOrder: [...DEFAULT_STORE_SECTIONS],
                        hiddenStoreSections: [],
                      })
                    }
                  />
                  <SectionOrderEditor<DesignerMaintenanceSectionId>
                    title="عناصر صفحة متابعة الصيانة"
                    hint="تحكم في مكان عنوان الصفحة ونتيجة التذكرة وقنوات التواصل."
                    order={config.theme.maintenanceSectionOrder}
                    hidden={config.theme.hiddenMaintenanceSections}
                    labels={MAINTENANCE_SECTION_LABELS}
                    onChange={(order) => patchTheme({ maintenanceSectionOrder: order })}
                    onToggleHidden={(id) =>
                      patchTheme({
                        hiddenMaintenanceSections: config.theme.hiddenMaintenanceSections.includes(id)
                          ? config.theme.hiddenMaintenanceSections.filter((x) => x !== id)
                          : [...config.theme.hiddenMaintenanceSections, id],
                      })
                    }
                    onReset={() =>
                      patchTheme({
                        maintenanceSectionOrder: [...DEFAULT_MAINTENANCE_SECTIONS],
                        hiddenMaintenanceSections: [],
                      })
                    }
                  />
                </div>

                <div className={CARD}>
                  <h2 className="text-base font-extrabold">شريط التنقل والصفحات الإضافية</h2>
                  <p className="text-xs leading-relaxed text-zinc-400">
                    أضف وعدّل ورتّب الصفحات وأزرار التنقل التي تظهر في شريط الصفحة الرئيسية وفي المعاينة الحية:
                    تبويب المتجر، متابعة الصيانة، مسار داخلي مثل /store، أو رابط خارجي. يمكنك إخفاء أي عنصر دون حذفه.
                  </p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className={LABEL}>مكان شريط التنقل والبحث</label>
                      <select
                        value={config.theme.heroActionsPlacement}
                        onChange={(e) =>
                          patchTheme({
                            heroActionsPlacement: e.target.value as DesignerHeroActionsPlacement,
                          })
                        }
                        className={FIELD}
                      >
                        <option value="header">داخل الهيدر (تحت الهوية والأزرار)</option>
                        <option value="below-header">شريط مستقل أسفل الهيدر</option>
                        <option value="hidden">إخفاء شريط التنقل والبحث</option>
                      </select>
                    </div>
                    <div>
                      <label className={LABEL}>محاذاة عناصر التنقل</label>
                      <select
                        value={config.theme.navAlignment}
                        onChange={(e) =>
                          patchTheme({ navAlignment: e.target.value as DesignerTextAlign })
                        }
                        className={FIELD}
                      >
                        <option value="right">يمين</option>
                        <option value="center">وسط</option>
                        <option value="left">يسار</option>
                      </select>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-white">
                        الصفحات وعناصر التنقل ({config.theme.customNavItems.length})
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          const id = `nav-${Date.now().toString(36)}-${Math.random()
                            .toString(36)
                            .slice(2, 6)}`;
                          patchTheme({
                            customNavItems: [
                              ...config.theme.customNavItems,
                              {
                                id,
                                label: "صفحة جديدة",
                                targetType: "route",
                                href: "/store",
                                visible: true,
                              },
                            ],
                          });
                        }}
                        className={BTN_GHOST}
                      >
                        + إضافة صفحة / زر
                      </button>
                    </div>
                    {config.theme.customNavItems.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-white/15 p-3 text-xs text-zinc-400">
                        لا توجد عناصر تنقل حاليًا. اضغط «إضافة صفحة / زر» لإنشاء أول عنصر.
                      </p>
                    ) : null}
                    {config.theme.customNavItems.map((item, idx) => (
                      <div
                        key={item.id}
                        className={`space-y-3 rounded-xl border p-3.5 ${
                          item.visible ? "border-white/10 bg-black/20" : "border-white/5 bg-black/40 opacity-70"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="flex cursor-pointer items-center gap-2 text-xs font-extrabold text-zinc-100">
                            <input
                              type="checkbox"
                              checked={item.visible}
                              onChange={(e) =>
                                patchNavItem(item.id, { visible: e.target.checked })
                              }
                              className="h-4 w-4 accent-emerald-500"
                            />
                            <span className={item.visible ? "" : "line-through"}>
                              {item.label || "بدون اسم"}
                            </span>
                          </label>
                          <span className="flex gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveNavItem(idx, -1)}
                              title="تحريك لأعلى"
                              className="rounded-md border border-white/15 px-2 py-1 text-[11px] text-zinc-200 hover:bg-white/10 disabled:opacity-30"
                            >
                              ▲
                            </button>
                            <button
                              type="button"
                              disabled={idx === config.theme.customNavItems.length - 1}
                              onClick={() => moveNavItem(idx, 1)}
                              title="تحريك لأسفل"
                              className="rounded-md border border-white/15 px-2 py-1 text-[11px] text-zinc-200 hover:bg-white/10 disabled:opacity-30"
                            >
                              ▼
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                patchTheme({
                                  customNavItems: config.theme.customNavItems.filter(
                                    (it) => it.id !== item.id
                                  ),
                                })
                              }
                              title="حذف العنصر"
                              className="rounded-md border border-red-400/30 px-2 py-1 text-[11px] text-red-300 hover:bg-red-500/10"
                            >
                              حذف
                            </button>
                          </span>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className={LABEL}>النص الظاهر</label>
                            <input
                              type="text"
                              value={item.label}
                              onChange={(e) => patchNavItem(item.id, { label: e.target.value })}
                              className={FIELD}
                            />
                          </div>
                          <div>
                            <label className={LABEL}>نوع الهدف</label>
                            <select
                              value={item.targetType}
                              onChange={(e) => {
                                const targetType = e.target.value as DesignerCustomNavItem["targetType"];
                                patchNavItem(item.id, {
                                  targetType,
                                  href:
                                    targetType === "tab-store"
                                      ? "/"
                                      : targetType === "tab-maintenance"
                                        ? "/?tab=maintenance"
                                        : item.href || (targetType === "external" ? "https://" : "/store"),
                                });
                              }}
                              className={FIELD}
                            >
                              <option value="tab-store">تبويب المتجر (داخل الرئيسية)</option>
                              <option value="tab-maintenance">تبويب متابعة الصيانة (داخل الرئيسية)</option>
                              <option value="route">مسار داخلي (مثل /store)</option>
                              <option value="external">رابط خارجي (https://...)</option>
                            </select>
                          </div>
                        </div>
                        {item.targetType === "route" || item.targetType === "external" ? (
                          <div>
                            <label className={LABEL}>
                              {item.targetType === "external" ? "الرابط الخارجي" : "المسار الداخلي"}
                            </label>
                            <input
                              type="text"
                              value={item.href}
                              onChange={(e) => patchNavItem(item.id, { href: e.target.value })}
                              placeholder={item.targetType === "external" ? "https://example.com" : "/store"}
                              className={FIELD}
                              dir="ltr"
                            />
                          </div>
                        ) : (
                          <p className="text-[11px] text-zinc-500">
                            {item.targetType === "tab-store"
                              ? "يفتح تبويب المتجر داخل الصفحة الرئيسية."
                              : "يفتح تبويب متابعة الصيانة داخل الصفحة الرئيسية."}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : null}

            {tab === "products" ? <DesignerProducts /> : null}

            {tab === "texts" ? (
              <div className="space-y-4">
                {TEXT_GROUPS.map((group) => (
                  <div key={group.title} className={CARD}>
                    <h2 className="text-base font-extrabold">{group.title}</h2>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {group.fields.map((f) => (
                        <div key={f.key}>
                          <label className={LABEL}>{f.label}</label>
                          <input
                            type="text"
                            value={config.texts[f.key]}
                            onChange={(e) => patchTexts({ [f.key]: e.target.value })}
                            className={FIELD}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            {tab === "intro" ? (
              <div className="space-y-4">
                {(
                  [
                    { key: "introStore" as const, title: "انترو المتجر" },
                    { key: "introMaintenance" as const, title: "انترو صفحة الصيانة" },
                  ]
                ).map((block) => {
                  const intro = config[block.key];
                  return (
                    <div key={block.key} className={CARD}>
                      <h2 className="text-base font-extrabold">{block.title}</h2>
                      <label className="flex items-center gap-2 text-sm text-zinc-200">
                        <input
                          type="checkbox"
                          checked={intro.enabled}
                          onChange={(e) =>
                            patchIntro(block.key, { enabled: e.target.checked })
                          }
                          className="h-4 w-4 accent-emerald-500"
                        />
                        تشغيل الانترو
                      </label>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className={LABEL}>العنوان</label>
                          <input
                            type="text"
                            value={intro.title}
                            onChange={(e) => patchIntro(block.key, { title: e.target.value })}
                            className={FIELD}
                          />
                        </div>
                        <div>
                          <label className={LABEL}>نص الزر</label>
                          <input
                            type="text"
                            value={intro.ctaLabel}
                            onChange={(e) =>
                              patchIntro(block.key, { ctaLabel: e.target.value })
                            }
                            className={FIELD}
                          />
                        </div>
                      </div>
                      <div>
                        <label className={LABEL}>الوصف</label>
                        <input
                          type="text"
                          value={intro.subtitle}
                          onChange={(e) => patchIntro(block.key, { subtitle: e.target.value })}
                          className={FIELD}
                        />
                      </div>
                      <ImageField
                        label="صورة أو فيديو الانترو"
                        value={intro.mediaUrl}
                        onChange={(v) => patchIntro(block.key, { mediaUrl: v })}
                        hint="ارفع صورة/فيديو أو ضع رابطًا مباشرًا."
                      />
                      <SliderField
                        label="مدة الظهور"
                        value={intro.durationMs}
                        min={800}
                        max={15000}
                        step={100}
                        suffix="ms"
                        onChange={(v) => patchIntro(block.key, { durationMs: v })}
                      />
                      <label className="flex items-center gap-2 text-sm text-zinc-200">
                        <input
                          type="checkbox"
                          checked={intro.showOncePerSession}
                          onChange={(e) =>
                            patchIntro(block.key, { showOncePerSession: e.target.checked })
                          }
                          className="h-4 w-4 accent-emerald-500"
                        />
                        يظهر مرة واحدة لكل جلسة
                      </label>
                    </div>
                  );
                })}
              </div>
            ) : null}

            {tab === "tickets" ? (
              <>
                <div className={CARD}>
                  <h2 className="text-base font-extrabold">صفحة تذاكر الصيانة</h2>
                  <p className="text-xs text-zinc-400">
                    اترك الحقول فارغة لاستخدام نفس إعدادات المتجر.
                  </p>
                  <ImageField
                    label="خلفية صفحة متابعة التذاكر (الصيانة)"
                    value={config.theme.ticketsBgImage}
                    onChange={(v) => patchTheme({ ticketsBgImage: v })}
                    hint="ارفع صورة من جهازك (تُضغط تلقائيًا) أو ضع رابطًا مباشرًا https://... — تظهر خلفية لصفحة متابعة التذاكر وللكارت."
                    maxWidth={1280}
                    quality={0.72}
                  />
                  <ImageField
                    label="شعار صفحة الصيانة"
                    value={config.theme.ticketsLogoUrl}
                    onChange={(v) => patchTheme({ ticketsLogoUrl: v })}
                  />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <ColorField
                      label="لون خلفية كروت الصيانة"
                      value={config.theme.ticketsSurfaceColor || "#12141a"}
                      onChange={(v) => patchTheme({ ticketsSurfaceColor: v })}
                    />
                    <ColorField
                      label="اللون المميز لصفحة الصيانة"
                      value={config.theme.ticketsAccentColor || "#34d399"}
                      onChange={(v) => patchTheme({ ticketsAccentColor: v })}
                    />
                  </div>
                </div>

                <div className={CARD}>
                  <h2 className="text-base font-extrabold">أيقونات التواصل وتقسيمها</h2>
                  <p className="text-xs leading-relaxed text-zinc-400">
                    تظهر في صفحة متابعة الصيانة: اختر القنوات الظاهرة، رتّبها، غيّر أيقونة كل قناة (رفع صورة أو رابط)،
                    وتحكم في عدد الأعمدة وحجم الأيقونة.
                  </p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className={LABEL}>تقسيمة القنوات (عدد الأعمدة)</label>
                      <select
                        value={config.theme.contactColumns}
                        onChange={(e) =>
                          patchTheme({
                            contactColumns: Number(e.target.value) as DesignerContactColumns,
                          })
                        }
                        className={FIELD}
                      >
                        <option value={1}>عمود واحد (قائمة)</option>
                        <option value={2}>عمودان</option>
                        <option value={4}>4 أعمدة</option>
                      </select>
                    </div>
                    <SliderField
                      label="حجم أيقونة التواصل"
                      value={config.theme.contactIconSizePx}
                      min={16}
                      max={40}
                      suffix="px"
                      onChange={(v) => patchTheme({ contactIconSizePx: v })}
                    />
                  </div>

                  <div className="space-y-3">
                    {config.theme.contactChannels.map((channel, idx) => {
                      const isHidden = config.theme.contactHiddenChannels.includes(channel);
                      const moveChannel = (dir: -1 | 1) => {
                        const target = idx + dir;
                        if (target < 0 || target >= ALL_CONTACT_CHANNELS.length) return;
                        const next = [...config.theme.contactChannels];
                        [next[idx], next[target]] = [next[target], next[idx]];
                        patchTheme({ contactChannels: next });
                      };
                      return (
                        <div
                          key={channel}
                          className="space-y-3 rounded-xl border border-white/10 bg-black/20 p-3.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="flex cursor-pointer items-center gap-2 text-xs font-extrabold text-zinc-100">
                              <input
                                type="checkbox"
                                checked={!isHidden}
                                onChange={() =>
                                  patchTheme({
                                    contactHiddenChannels: isHidden
                                      ? config.theme.contactHiddenChannels.filter((x) => x !== channel)
                                      : [...config.theme.contactHiddenChannels, channel],
                                  })
                                }
                                className="h-4 w-4 accent-emerald-500"
                              />
                              <span className={isHidden ? "text-zinc-500 line-through" : ""}>
                                {CONTACT_CHANNEL_LABELS[channel]}
                              </span>
                            </label>
                            <span className="flex gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveChannel(-1)}
                                className="rounded-md border border-white/15 px-2 py-1 text-[11px] text-zinc-200 hover:bg-white/10 disabled:opacity-30"
                              >
                                ▲
                              </button>
                              <button
                                type="button"
                                disabled={idx === config.theme.contactChannels.length - 1}
                                onClick={() => moveChannel(1)}
                                className="rounded-md border border-white/15 px-2 py-1 text-[11px] text-zinc-200 hover:bg-white/10 disabled:opacity-30"
                              >
                                ▼
                              </button>
                            </span>
                          </div>
                          <ImageField
                            label={`أيقونة ${CONTACT_CHANNEL_LABELS[channel]} (اختياري)`}
                            value={config.theme.contactIcons[channel]}
                            onChange={(v) =>
                              patchTheme({
                                contactIcons: { ...config.theme.contactIcons, [channel]: v },
                              })
                            }
                            hint="اتركها فارغة لاستخدام الأيقونة الجاهزة، أو ارفع صورة صغيرة / ضع رابطًا."
                            maxWidth={128}
                            quality={0.8}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : null}

            {tab === "contact" ? (
              <div className={CARD}>
                <h2 className="text-base font-extrabold">بيانات التواصل</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={LABEL}>رقم واتساب (بصيغة دولية)</label>
                    <input
                      type="text"
                      value={config.theme.whatsappNumber}
                      onChange={(e) => patchTheme({ whatsappNumber: e.target.value })}
                      className={FIELD}
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <label className={LABEL}>البريد الإلكتروني</label>
                    <input
                      type="text"
                      value={config.theme.contactEmail}
                      onChange={(e) => patchTheme({ contactEmail: e.target.value })}
                      className={FIELD}
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <label className={LABEL}>رابط إنستجرام</label>
                    <input
                      type="text"
                      value={config.theme.instagramUrl}
                      onChange={(e) => patchTheme({ instagramUrl: e.target.value })}
                      className={FIELD}
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <label className={LABEL}>رابط تيك توك</label>
                    <input
                      type="text"
                      value={config.theme.tiktokUrl}
                      onChange={(e) => patchTheme({ tiktokUrl: e.target.value })}
                      className={FIELD}
                      dir="ltr"
                    />
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          <aside className="space-y-4 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:self-start lg:overflow-y-auto [scrollbar-width:thin]">
            <div className="rounded-2xl border border-white/10 bg-[#12141a] p-4">
              <h3 className="mb-3 text-sm font-extrabold">معاينة حيّة</h3>
              <LivePreview
                theme={config.theme}
                texts={previewTexts}
                announcement={announcement}
                siteName={siteName}
                lang={lang}
                dir={getLanguageDir(lang)}
              />
              <p className="mt-3 text-[11px] text-zinc-500">
                المعاينة تقريبية. اضغط «حفظ التعديلات» ثم افتح المتجر لرؤية النتيجة النهائية.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#12141a] p-4">
              <h3 className="mb-2 text-sm font-extrabold">ملاحظات</h3>
              <ul className="space-y-1.5 text-[11px] text-zinc-400">
                <li>• كل التعديلات تُحفظ في متصفحك (localStorage) وتُطبَّق فورًا على الواجهة.</li>
                <li>• لوحة المصمم لا تعرض أي بيانات إدارية أو مبيعات.</li>
                <li>• الصور المرفوعة تُضغط تلقائيًا لتوفير المساحة.</li>
              </ul>
            </div>
          </aside>
        </div>
  );

  if (embedded) {
    return (
      <section className="space-y-4" dir="rtl">
        {toastEl}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#12141a] p-4">
          <div>
            <h1 className="text-base font-extrabold">استوديو التصميم</h1>
            <p className="text-[11px] text-zinc-400">
              تحكم كامل في واجهة المتجر وصفحة الصيانة — أي حفظ يُطبَّق فورًا على الموقع.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">{toolbarButtons}</div>
        </div>
        {studioBody}
      </section>
    );
  }

  return (
    <main className="min-h-screen bg-[#0b0c10] pb-24 text-white" dir="rtl">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0b0c10]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-xl">🎨</span>
            <div>
              <h1 className="text-sm font-extrabold leading-tight">لوحة المصمم</h1>
              <p className="text-[11px] text-zinc-400">
                تحكم كامل في واجهة المتجر وصفحة الصيانة
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">{toolbarButtons}</div>
        </div>
      </header>
      {toastEl}
      <div className="mx-auto max-w-7xl px-4 py-6">{studioBody}</div>
    </main>
  );
}
