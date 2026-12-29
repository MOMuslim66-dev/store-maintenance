"use client";

// لوحة المصمم: تحكم كامل في كل ما يراه العميل في المتجر وصفحة تذاكر الصيانة.
// منفصلة تمامًا عن لوحة الإدارة (app/admin) — لا تعرض أي بيانات موظفين أو مبيعات أو مخزون.
// كل ما يُحفظ هنا يذهب إلى lib/designerConfig.ts ويقرأه app/page.tsx مباشرة.

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  DEFAULT_DESIGNER_CONFIG,
  DESIGNER_CONFIG_EVENT,
  DesignerButtonIconMode,
  DesignerConfig,
  DesignerFontKey,
  DesignerImageFit,
  DesignerIntro,
  DesignerTextAlign,
  DesignerTexts,
  DesignerTheme,
  getDesignerConfig,
  resetDesignerConfig,
  saveDesignerConfig,
} from "@/lib/designerConfig";
import { isSafeImageUrl, readImageFile } from "@/lib/mediaInput";
import { getCurrentStaff, loginStaff, logoutStaff, StaffUser } from "@/lib/authStorage";
import { canAccessDesignStudio } from "@/lib/permissions";
import DesignerProducts from "@/components/DesignerProducts";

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
  { key: "background", label: "الخلفية والوضوح", icon: "🖼️" },
  { key: "layout", label: "التخطيط والأقسام", icon: "📐" },
  { key: "products", label: "الأقسام والمنتجات", icon: "🛍️" },
  { key: "texts", label: "نصوص الواجهة", icon: "✍️" },
  { key: "intro", label: "الانترو", icon: "🎬" },
  { key: "tickets", label: "صفحة الصيانة", icon: "🔧" },
  { key: "contact", label: "التواصل", icon: "📞" },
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

function ImageField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  hint?: string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const handleFile = async (file: File | null) => {
    if (!file) return;
    setErr("");
    setBusy(true);
    try {
      const dataUrl = await readImageFile(file);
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

function SliderField({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = "",
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (next: number) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <label className={LABEL}>{label}</label>
        <span className="text-xs font-bold text-emerald-400" dir="ltr">
          {value}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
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

/* ---------------------------------- معاينة حيّة ---------------------------------- */

function LivePreview({
  theme,
  texts,
}: {
  theme: DesignerTheme;
  texts: DesignerTexts;
}) {
  const dim = theme.bgDimness / 100;
  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-black">
      <div className="relative h-64 w-full overflow-hidden">
        {theme.bgImage && isSafeImageUrl(theme.bgImage) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={theme.bgImage}
            alt=""
            className="absolute inset-0 h-full w-full"
            style={{
              objectFit: "cover",
              filter: `blur(${theme.bgBlurPx}px) contrast(${theme.bgContrast}%)`,
              opacity: theme.bgOpacity,
            }}
          />
        ) : null}
        <div
          className="absolute inset-0"
          style={{ backgroundColor: `rgba(0,0,0,${dim})` }}
        />
        <div className="relative flex h-full flex-col">
          <div
            className="flex items-center justify-between px-4 py-3"
            style={{ backgroundColor: theme.headerStripColor }}
          >
            <div className="flex items-center gap-2">
              {theme.useLogoInsteadOfName && theme.logoUrl && isSafeImageUrl(theme.logoUrl) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={theme.logoUrl}
                  alt=""
                  style={{ height: theme.logoSizePx, width: "auto" }}
                  className="object-contain"
                />
              ) : (
                <span
                  style={{
                    color: theme.siteNameColor,
                    fontSize: theme.siteNameSizePx,
                    fontWeight: 800,
                  }}
                >
                  BEBO MASR
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <div className="hidden gap-2 text-[10px] font-semibold text-zinc-300 sm:flex">
                <span>{texts.storeTabLabel}</span>
                <span>{texts.maintenanceTabLabel}</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-full border border-white/15 px-2 py-1 text-[10px] font-bold text-white">
                {theme.accountIconMode !== "text" &&
                  (theme.accountIconUrl && isSafeImageUrl(theme.accountIconUrl) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={theme.accountIconUrl}
                      alt=""
                      style={{ width: Math.min(theme.accountIconSizePx, 20), height: Math.min(theme.accountIconSizePx, 20) }}
                      className="object-contain"
                    />
                  ) : (
                    <span aria-hidden="true">👤</span>
                  ))}
                {theme.accountIconMode !== "icon" && <span>{texts.accountButtonLabel}</span>}
              </div>
              <div
                className="flex items-center gap-1.5 rounded-full border border-white/15 px-2 py-1 text-[10px] font-bold"
                style={{ backgroundColor: theme.cartBgColor, color: theme.cartTextColor }}
              >
                {theme.cartIconMode !== "text" &&
                  (theme.cartIconUrl && isSafeImageUrl(theme.cartIconUrl) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={theme.cartIconUrl}
                      alt=""
                      style={{ width: Math.min(theme.cartIconSizePx, 20), height: Math.min(theme.cartIconSizePx, 20) }}
                      className="object-contain"
                    />
                  ) : (
                    <span aria-hidden="true">🛒</span>
                  ))}
                {theme.cartIconMode !== "icon" && <span>{texts.cartButtonLabel}</span>}
              </div>
            </div>
          </div>
          <div
            className="px-4 py-1.5 text-center text-[11px]"
            style={{
              backgroundColor: theme.announcementStripColor,
              color: theme.announcementTextColor,
            }}
          >
            عرض خاص لفترة محدودة
          </div>
          <div className="flex-1 p-4">
            <h3
              className="text-lg font-extrabold"
              style={{ color: theme.themePrimaryColor, textAlign: theme.headingAlign }}
            >
              {texts.storeTitleFallback}
            </h3>
            <div
              className="mt-3 max-w-[180px] overflow-hidden border border-white/10"
              style={{
                backgroundColor: theme.themeSurfaceColor,
                borderRadius: theme.cardRadiusPx,
              }}
            >
              <div
                className="w-full bg-zinc-800"
                style={{ height: Math.min(theme.productImageHeightPx, 110) }}
              />
              <div className="p-3">
                <p className="text-xs font-bold" style={{ color: theme.themePrimaryColor }}>
                  منتج تجريبي
                </p>
                <p className="mt-1 text-sm font-extrabold" style={{ color: theme.iconAccentColor }}>
                  250 {texts.priceCurrency}
                </p>
                <button
                  type="button"
                  className="mt-2 w-full rounded-lg px-2 py-1.5 text-[11px] font-bold"
                  style={{ backgroundColor: theme.iconAccentColor, color: "#000" }}
                >
                  {texts.addToCartLabel}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------- اللوحة الرئيسية ---------------------------------- */

export default function DesignerStudio() {
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<StaffUser | null>(null);
  const [allowed, setAllowed] = useState(false);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  const [config, setConfig] = useState<DesignerConfig>(DEFAULT_DESIGNER_CONFIG);
  const [tab, setTab] = useState<TabKey>("identity");
  const [toast, setToast] = useState("");
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const staff = getCurrentStaff();
      setUser(staff);
      setAllowed(canAccessDesignStudio());
      setConfig(getDesignerConfig());
      setAuthChecked(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onUpdate = () => setConfig(getDesignerConfig());
    window.addEventListener(DESIGNER_CONFIG_EVENT, onUpdate);
    window.addEventListener("storage", onUpdate);
    return () => {
      window.removeEventListener(DESIGNER_CONFIG_EVENT, onUpdate);
      window.removeEventListener("storage", onUpdate);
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

  const handleSave = () => {
    const saved = saveDesignerConfig(config);
    setConfig(saved);
    setDirty(false);
    flash("تم حفظ التعديلات وتطبيقها على الواجهة فورًا ✅");
  };

  const handleReset = () => {
    if (!window.confirm("هل تريد إرجاع كل إعدادات المصمم إلى الافتراضي؟")) return;
    const next = resetDesignerConfig();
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
      setLoginError("هذا الحساب لا يملك صلاحية التصميم (manage_design). اطلب من المدير العام منحك دور «المصمم».");
    }
  };

  const handleLogout = () => {
    logoutStaff();
    setUser(null);
    setAllowed(false);
  };

  const previewTexts = useMemo(() => config.texts, [config.texts]);

  /* ------------------------------ شاشات الحالة ------------------------------ */

  if (!authChecked) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0b0c10] text-white">
        <p className="text-sm text-zinc-400">جارٍ التحميل...</p>
      </main>
    );
  }

  if (!user) {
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
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={FIELD}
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

  if (!allowed) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0b0c10] p-4 text-white">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-white/10 bg-[#12141a] p-6 text-center">
          <p className="text-3xl">🔒</p>
          <h1 className="text-lg font-extrabold">لا تملك صلاحية الدخول</h1>
          <p className="text-sm text-zinc-400">
            حسابك ({user.name}) مسجّل الدخول لكنه لا يملك صلاحية التصميم. اطلب من المدير العام
            منحك دور «المصمم» من صفحة <span className="font-bold text-zinc-200">الموظفون ← تعديل</span> ←
            <span className="font-bold text-zinc-200"> أدوار إضافية</span>، أو أن يغيّر دورك الأساسي إلى
            «المصمم» أو «منسق الموقع والمحتوى».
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

  /* ------------------------------ اللوحة ------------------------------ */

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
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/" target="_blank" rel="noreferrer" className={BTN_GHOST}>
              معاينة المتجر ↗
            </Link>
            <button type="button" onClick={handleReset} className={BTN_GHOST}>
              استرجاع الافتراضي
            </button>
            <button type="button" onClick={handleSave} className={BTN} disabled={!dirty}>
              {dirty ? "حفظ التعديلات" : "محفوظ"}
            </button>
            <button type="button" onClick={handleLogout} className={BTN_GHOST}>
              خروج
            </button>
          </div>
        </div>
      </header>

      {toast ? (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-black shadow-2xl">
          {toast}
        </div>
      ) : null}

      <div className="mx-auto max-w-7xl px-4 py-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          {/* ------------------------------ المحتوى ------------------------------ */}
          <div className="space-y-4">
            {/* التبويبات */}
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

            {/* 1) الهوية والشعار */}
            {tab === "identity" ? (
              <>
              <div className={CARD}>
                <h2 className="text-base font-extrabold">الهوية والشعار</h2>
                <ImageField
                  label="شعار المتجر (لوجو)"
                  value={config.theme.logoUrl}
                  onChange={(v) => patchTheme({ logoUrl: v })}
                  hint="ارفع صورة من جهازك أو ضع رابطًا مباشرًا. الصورة تُضغط تلقائيًا."
                />
                <label className="flex items-center gap-2 text-sm text-zinc-200">
                  <input
                    type="checkbox"
                    checked={config.theme.useLogoInsteadOfName}
                    onChange={(e) => patchTheme({ useLogoInsteadOfName: e.target.checked })}
                    className="h-4 w-4 accent-emerald-500"
                  />
                  استخدم الشعار بدلًا من اسم المتجر في الهيدر
                </label>
                <SliderField
                  label="حجم الشعار"
                  value={config.theme.logoSizePx}
                  min={16}
                  max={220}
                  suffix="px"
                  onChange={(v) => patchTheme({ logoSizePx: v })}
                />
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
                      max={72}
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

              {/* أيقونات أزرار السلة والحساب */}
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
                  </div>
                </div>
              </div>
              </>
            ) : null}

            {/* 2) الألوان */}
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
                </div>
              </div>
            ) : null}

            {/* 3) الخلفية والوضوح */}
            {tab === "background" ? (
              <div className={CARD}>
                <h2 className="text-base font-extrabold">الخلفية والوضوح</h2>
                <ImageField
                  label="صورة خلفية المتجر"
                  value={config.theme.bgImage}
                  onChange={(v) => patchTheme({ bgImage: v })}
                  hint="ارفع صورة أو ضع رابطًا. استخدم أدوات الوضوح بالأسفل للتحكم في ظهورها."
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

            {/* 4) التخطيط والأقسام */}
            {tab === "layout" ? (
              <div className={CARD}>
                <h2 className="text-base font-extrabold">التخطيط والأقسام</h2>
                <div>
                  <label className={LABEL}>مكان شريط الأقسام</label>
                  <select
                    value={config.theme.categoriesPosition}
                    onChange={(e) =>
                      patchTheme({
                        categoriesPosition: e.target.value as "top" | "middle" | "bottom",
                      })
                    }
                    className={FIELD}
                  >
                    <option value="top">أعلى المنتجات</option>
                    <option value="middle">وسط المنتجات</option>
                    <option value="bottom">أسفل المنتجات</option>
                  </select>
                </div>
                <SliderField
                  label="انحناء حواف الكروت"
                  value={config.theme.cardRadiusPx}
                  min={0}
                  max={48}
                  suffix="px"
                  onChange={(v) => patchTheme({ cardRadiusPx: v })}
                />
                <SliderField
                  label="ارتفاع صورة المنتج"
                  value={config.theme.productImageHeightPx}
                  min={100}
                  max={520}
                  suffix="px"
                  onChange={(v) => patchTheme({ productImageHeightPx: v })}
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
            ) : null}

            {tab === "products" ? <DesignerProducts /> : null}

            {/* 5) نصوص الواجهة */}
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

            {/* 6) الانترو */}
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

            {/* 7) صفحة الصيانة */}
            {tab === "tickets" ? (
              <div className={CARD}>
                <h2 className="text-base font-extrabold">صفحة تذاكر الصيانة</h2>
                <p className="text-xs text-zinc-400">
                  اترك الحقول فارغة لاستخدام نفس إعدادات المتجر.
                </p>
                <ImageField
                  label="خلفية صفحة الصيانة"
                  value={config.theme.ticketsBgImage}
                  onChange={(v) => patchTheme({ ticketsBgImage: v })}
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
            ) : null}

            {/* 8) التواصل */}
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

          {/* ------------------------------ المعاينة ------------------------------ */}
          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-2xl border border-white/10 bg-[#12141a] p-4">
              <h3 className="mb-3 text-sm font-extrabold">معاينة حيّة</h3>
              <LivePreview theme={config.theme} texts={previewTexts} />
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
      </div>
    </main>
  );
}