"use client";

// صفحة صاحب المشروع (المطوّر). مفصولة تمامًا عن /admin: لا تستخدم قائمة
// الموظفين ولا نظام الصلاحيات بتاعهم، والدخول هنا ببيانات في
// lib/owner/ownerAccess.ts ومفاتيح bebo_owner_*، فمحدش من لوحة الأدمن -ولا حتى
// المدير العام- يقدر يشوفها أو يمسحها أو يوقفها.

import React, { useEffect, useRef, useState } from "react";
import { readImageFile } from "@/lib/mediaInput";
import OwnerArchitecturePanels from "@/components/owner/OwnerArchitecturePanels";
import OwnerSaasPanels from "@/components/owner/OwnerSaasPanels";
import {
  changeOwnerCredentials,
  getOwnerCredentialsInfo,
  getOwnerLockRemaining,
  getOwnerSessionRemaining,
  isOwnerLoggedIn,
  loginOwner,
  logoutOwner,
  resetOwnerCredentials,
} from "@/lib/owner/ownerAccess";
import {
  DEFAULT_OWNER_BAR,
  FONT_VAR_MAP,
  OwnerBarAlign,
  OwnerBarAnimation,
  OwnerBarFont,
  OwnerBarPosition,
  OwnerBarSettings,
  getOwnerBarSettings,
  saveOwnerBarSettings,
} from "@/lib/owner/ownerBar";
import {
  OwnerAdminFont,
  OwnerAdminTheme,
  DEFAULT_OWNER_ADMIN_THEME,
  OWNER_ADMIN_FONT_OPTIONS,
  getOwnerAdminTheme,
  saveOwnerAdminTheme,
} from "@/lib/owner/ownerAdminTheme";

const FIELD = "mt-1 w-full rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2.5 text-sm text-white";
const CARD = "space-y-5 rounded-2xl border border-white/10 bg-[#12141a] p-5 sm:p-6";
const SECTION_TITLE = "text-base font-extrabold text-white";
const HINT = "text-xs leading-relaxed text-zinc-400";

const APPEARANCE_TABS = [
  { key: "bar", label: "شريط الحقوق", icon: "📌" },
  { key: "theme", label: "شكل لوحة الإدارة", icon: "🎨" },
  { key: "credentials", label: "بيانات الدخول", icon: "🔐" },
  { key: "backup", label: "نسخة احتياطية", icon: "💾" },
] as const;

type AppearanceTab = (typeof APPEARANCE_TABS)[number]["key"];

function PasswordInput({
  className = FIELD,
  wrapperClassName = "relative",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { wrapperClassName?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className={wrapperClassName}>
      <input
        {...props}
        type={show ? "text" : "password"}
        className={`${className} pe-10`}
      />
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

export default function OwnerPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [lockSeconds, setLockSeconds] = useState(0);
  const [sessionMinutes, setSessionMinutes] = useState(0);

  const [bar, setBar] = useState<OwnerBarSettings>(DEFAULT_OWNER_BAR);
  const [adminTheme, setAdminTheme] = useState<OwnerAdminTheme>(DEFAULT_OWNER_ADMIN_THEME);
  const [savedMsg, setSavedMsg] = useState("");
  const [bgUploadBusy, setBgUploadBusy] = useState(false);
  const [bgUploadErr, setBgUploadErr] = useState("");
  const bgFileRef = useRef<HTMLInputElement | null>(null);
  const ownerFileRef = useRef<HTMLInputElement | null>(null);

  // بيانات الدخول (تغيير اسم المستخدم / كلمة السر من داخل اللوحة)
  const [credUser, setCredUser] = useState("");
  const [credCustom, setCredCustom] = useState(false);
  const [credUpdatedAt, setCredUpdatedAt] = useState<number | null>(null);
  const [curPassword, setCurPassword] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [credMsg, setCredMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // نسخة احتياطية لإعدادات المالك
  const [backupMsg, setBackupMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // لوحة المالك مخصصة لإدارة المنصة والحوكمة فقط (لا تشغيل يومي هنا).
  // التشغيل اليومي (نبض/خزنة/مخزون/CRM/أدوات) انتقل إلى /admin ← «التشغيل اليومي» (للمدير العام).
  const [tab, setTab] = useState<"appearance" | "arch" | "saas">("appearance");
  const [subTab, setSubTab] = useState<AppearanceTab>("bar");

  const refreshCredInfo = () => {
    const info = getOwnerCredentialsInfo();
    setCredUser(info.username);
    setCredCustom(info.custom);
    setCredUpdatedAt(info.updatedAt);
    setNewUsername(info.username);
  };

  useEffect(() => {
    // تأجيل قراءة الحالة من localStorage لتفادي اختلاف الـ hydration.
    const timer = window.setTimeout(() => {
      setLoggedIn(isOwnerLoggedIn());
      setAuthChecked(true);
      setBar(getOwnerBarSettings());
      setAdminTheme(getOwnerAdminTheme());
      setLockSeconds(Math.ceil(getOwnerLockRemaining() / 1000));
      setSessionMinutes(Math.ceil(getOwnerSessionRemaining() / 60000));
      refreshCredInfo();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // عدّاد بسيط لقفل المحاولات + الوقت المتبقي من الجلسة
  useEffect(() => {
    const tick = window.setInterval(() => {
      setLockSeconds(Math.ceil(getOwnerLockRemaining() / 1000));
      setSessionMinutes(Math.ceil(getOwnerSessionRemaining() / 60000));
    }, 1000);
    return () => window.clearInterval(tick);
  }, []);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (lockSeconds > 0) {
      setError(`تم قفل الدخول مؤقتًا. حاول بعد ${lockSeconds} ثانية.`);
      return;
    }
    if (loginOwner(username, password)) {
      setLoggedIn(true);
      setError("");
      setPassword("");
    } else {
      const remaining = getOwnerLockRemaining();
      setLockSeconds(Math.ceil(remaining / 1000));
      setError(
        remaining > 0
          ? `محاولات كثيرة خاطئة. تم قفل الدخول ${Math.ceil(remaining / 1000)} ثانية.`
          : "اسم المستخدم أو الرقم السري غلط."
      );
    }
  };

  const flash = () => {
    setSavedMsg("تم الحفظ.");
    window.setTimeout(() => setSavedMsg(""), 2000);
  };

  const updateBar = (patch: Partial<OwnerBarSettings>) => {
    const next = { ...bar, ...patch };
    setBar(next);
    saveOwnerBarSettings(next);
    flash();
  };

  const updateAdminTheme = (patch: Partial<OwnerAdminTheme>) => {
    const next = { ...adminTheme, ...patch };
    setAdminTheme(next);
    saveOwnerAdminTheme(patch);
    flash();
  };

  const handleUploadAdminBg = async (file: File | null) => {
    if (!file) return;
    setBgUploadErr("");
    setBgUploadBusy(true);
    try {
      const dataUrl = await readImageFile(file, 1920, 0.8);
      updateAdminTheme({ bgImage: dataUrl, enabled: true });
    } catch (err) {
      setBgUploadErr(err instanceof Error ? err.message : "تعذّر رفع الصورة.");
    } finally {
      setBgUploadBusy(false);
      if (bgFileRef.current) bgFileRef.current.value = "";
    }
  };

  const handleSaveCredentials = (e: React.FormEvent) => {
    e.preventDefault();
    setCredMsg(null);
    const res = changeOwnerCredentials({
      currentPassword: curPassword,
      newUsername,
      newPassword,
      confirmPassword,
    });
    setCredMsg({ ok: res.ok, text: res.message });
    if (res.ok) {
      setCurPassword("");
      setNewPassword("");
      setConfirmPassword("");
      refreshCredInfo();
      flash();
    }
  };

  const handleResetCredentials = () => {
    if (!window.confirm("استعادة بيانات الدخول الافتراضية؟")) return;
    const res = resetOwnerCredentials(curPassword);
    setCredMsg({ ok: res.ok, text: res.message });
    if (res.ok) {
      setCurPassword("");
      setNewPassword("");
      setConfirmPassword("");
      refreshCredInfo();
    }
  };

  const handleExportOwnerBackup = () => {
    try {
      const payload = {
        app: "bebo-owner-backup",
        version: 1,
        exportedAt: new Date().toISOString(),
        bar: getOwnerBarSettings(),
        adminTheme: getOwnerAdminTheme(),
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `bebo-owner-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setBackupMsg({ ok: true, text: "تم تنزيل النسخة الاحتياطية." });
    } catch {
      setBackupMsg({ ok: false, text: "تعذّر إنشاء النسخة الاحتياطية." });
    }
  };

  const handleImportOwnerBackup = async (file: File | null) => {
    if (!file) return;
    setBackupMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { app?: string; bar?: unknown; adminTheme?: unknown };
      if (!parsed || parsed.app !== "bebo-owner-backup") {
        setBackupMsg({ ok: false, text: "الملف ليس نسخة احتياطية صالحة لإعدادات المالك." });
        return;
      }
      if (parsed.bar && typeof parsed.bar === "object") {
        // الدوال save* تعمل تنقية (sanitize) للقيم تلقائيًا
        const merged = { ...DEFAULT_OWNER_BAR, ...(parsed.bar as object) } as OwnerBarSettings;
        saveOwnerBarSettings(merged);
        setBar(getOwnerBarSettings());
      }
      if (parsed.adminTheme && typeof parsed.adminTheme === "object") {
        const merged = {
          ...DEFAULT_OWNER_ADMIN_THEME,
          ...(parsed.adminTheme as object),
        } as OwnerAdminTheme;
        saveOwnerAdminTheme(merged);
        setAdminTheme(getOwnerAdminTheme());
      }
      setBackupMsg({ ok: true, text: "تم استيراد الإعدادات بنجاح." });
      flash();
    } catch {
      setBackupMsg({ ok: false, text: "تعذّر قراءة الملف. تأكد أنه ملف JSON صالح." });
    } finally {
      if (ownerFileRef.current) ownerFileRef.current.value = "";
    }
  };

  if (!authChecked) return null;

  if (!loggedIn) {
    return (
      <div dir="rtl" className="flex min-h-screen items-center justify-center bg-[#0b0c10] px-4 text-zinc-100">
        <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#12141a] p-7 shadow-2xl">
          <div className="mb-6 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500 text-base font-black text-zinc-950">
              B
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">
                Owner Console
              </p>
              <h1 className="text-xl font-black text-white">دخول صاحب المشروع</h1>
            </div>
          </div>
          <form onSubmit={handleLogin} className="space-y-3">
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="اسم المستخدم"
              autoComplete="username"
              className={FIELD}
            />
            <PasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="الرقم السري"
              autoComplete="current-password"
              wrapperClassName="relative"
            />
            {error && (
              <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-bold text-rose-300">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={lockSeconds > 0}
              className="w-full rounded-full bg-white py-3 text-sm font-black text-zinc-950 transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {lockSeconds > 0 ? `مقفول (${lockSeconds} ث)` : "دخول"}
            </button>
          </form>
          <p className="mt-5 text-center text-[11px] leading-relaxed text-zinc-500">
            لتغيير بيانات الدخول: ادخل ثم افتح «المظهر والدخول ← بيانات الدخول».
          </p>
        </div>
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen bg-[#0b0c10] text-zinc-100">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#0b0c10]/90 backdrop-blur-xl">
        <div className="mx-auto max-w-6xl px-4 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-sm font-black text-zinc-950">
                B
              </span>
              <div className="leading-tight">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-400">
                  Owner Console
                </p>
                <h1 className="text-sm font-black text-white">لوحة صاحب المشروع</h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {sessionMinutes > 0 && (
                <span className="rounded-full border border-white/10 bg-black/25 px-3 py-1.5 text-[11px] text-zinc-400">
                  الجلسة تنتهي بعد {sessionMinutes} دقيقة
                </span>
              )}
              {savedMsg && <span className="text-xs font-bold text-emerald-300">{savedMsg}</span>}
              <a
                href="/admin"
                className="rounded-full border border-white/15 px-3.5 py-1.5 text-[11px] font-bold text-zinc-200 transition hover:bg-white/10"
              >
                لوحة الإدارة
              </a>
              <button
                type="button"
                onClick={() => {
                  logoutOwner();
                  setLoggedIn(false);
                }}
                className="rounded-full border border-white/15 px-3.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-white/10"
              >
                خروج
              </button>
            </div>
          </div>

          <nav className="mt-3 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {(
              [
                ["appearance", "المظهر والدخول", "📌"],
                ["saas", "منصة SaaS", "🚀"],
                ["arch", "المنصة والحوكمة", "🛡️"],
              ] as const
            ).map(([key, title, icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`shrink-0 whitespace-nowrap rounded-t-xl border-b-2 px-4 py-2.5 text-xs font-bold transition ${
                  tab === key
                    ? "border-emerald-400 bg-white/[0.04] text-white"
                    : "border-transparent text-zinc-400 hover:text-zinc-100"
                }`}
              >
                <span className="me-1.5">{icon}</span>
                {title}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {tab === "appearance" && (
          <div className="space-y-5">
            <div className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.03] p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {APPEARANCE_TABS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setSubTab(s.key)}
                  className={`shrink-0 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition ${
                    subTab === s.key
                      ? "bg-emerald-500 text-zinc-950 shadow-lg shadow-emerald-500/20"
                      : "text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  <span className="me-1.5">{s.icon}</span>
                  {s.label}
                </button>
              ))}
            </div>

            {/* 1) شريط الحقوق والتنبيه */}
            {subTab === "bar" && (
              <section className={CARD}>
                <div>
                  <h2 className={SECTION_TITLE}>شريط الحقوق والتنبيه</h2>
                  <p className={HINT}>
                    ظاهر في كل صفحات المشروع. اكتب النص مباشرة أو اربطه برابط واتساب / اتصال.
                  </p>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-zinc-200">
                  <input
                    type="checkbox"
                    checked={bar.enabled}
                    onChange={(e) => updateBar({ enabled: e.target.checked })}
                    className="h-4 w-4 accent-emerald-500"
                  />
                  إظهار الشريط
                </label>
                <label className="block text-xs text-zinc-400">
                  النص
                  <textarea
                    value={bar.text}
                    onChange={(e) => updateBar({ text: e.target.value })}
                    className={FIELD}
                    rows={2}
                  />
                </label>
                <label className="block text-xs text-zinc-400">
                  رابط اختياري للنص (واتساب / tel: / رابط الحقوق)
                  <input
                    dir="ltr"
                    value={bar.linkUrl}
                    onChange={(e) => updateBar({ linkUrl: e.target.value })}
                    placeholder="https://wa.me/2010... أو tel:2010..."
                    className={FIELD}
                  />
                </label>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <label className="text-xs text-zinc-400">
                    المكان
                    <select
                      value={bar.position}
                      onChange={(e) => updateBar({ position: e.target.value as OwnerBarPosition })}
                      className={FIELD}
                    >
                      <option value="top">أعلى الصفحة</option>
                      <option value="bottom">أسفل الصفحة</option>
                    </select>
                  </label>
                  <label className="text-xs text-zinc-400">
                    المحاذاة
                    <select
                      value={bar.align}
                      onChange={(e) => updateBar({ align: e.target.value as OwnerBarAlign })}
                      className={FIELD}
                    >
                      <option value="right">يمين</option>
                      <option value="center">وسط</option>
                      <option value="left">شمال</option>
                    </select>
                  </label>
                  <label className="text-xs text-zinc-400">
                    الحركة
                    <select
                      value={bar.animation}
                      onChange={(e) => updateBar({ animation: e.target.value as OwnerBarAnimation })}
                      className={FIELD}
                    >
                      <option value="static">ثابت</option>
                      <option value="marquee">متحرك (شريط إخباري)</option>
                      <option value="fade">وميض</option>
                    </select>
                  </label>
                  <label className="text-xs text-zinc-400">
                    الخط
                    <select
                      value={bar.fontFamily}
                      onChange={(e) => updateBar({ fontFamily: e.target.value as OwnerBarFont })}
                      className={FIELD}
                    >
                      <option value="cairo">Cairo</option>
                      <option value="tajawal">Tajawal</option>
                      <option value="almarai">Almarai</option>
                      <option value="ibm">IBM Plex Arabic</option>
                      <option value="geist">Geist</option>
                    </select>
                  </label>
                  <label className="text-xs text-zinc-400">
                    حجم الخط
                    <input
                      type="number"
                      min={10}
                      max={40}
                      value={bar.fontSizePx}
                      onChange={(e) => updateBar({ fontSizePx: Number(e.target.value) || 13 })}
                      className={FIELD}
                    />
                  </label>
                  {bar.animation !== "static" && (
                    <label className="text-xs text-zinc-400">
                      مدة الحركة: {bar.speedSec} ثانية (أقل = أسرع)
                      <input
                        type="range"
                        min={3}
                        max={60}
                        value={bar.speedSec}
                        onChange={(e) => updateBar({ speedSec: Number(e.target.value) || 14 })}
                        className="mt-2 w-full accent-emerald-400"
                      />
                    </label>
                  )}
                  <label className="text-xs text-zinc-400">
                    لون النص
                    <input
                      type="color"
                      value={bar.textColor}
                      onChange={(e) => updateBar({ textColor: e.target.value })}
                      className={`${FIELD} h-11 p-1`}
                    />
                  </label>
                  <label className="text-xs text-zinc-400">
                    لون الخلفية
                    <input
                      type="color"
                      value={bar.bgColor}
                      onChange={(e) => updateBar({ bgColor: e.target.value })}
                      className={`${FIELD} h-11 p-1`}
                    />
                  </label>
                </div>
                {bar.enabled && bar.text?.trim() && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] text-zinc-500">معاينة مباشرة للشريط:</p>
                    <div
                      style={{
                        backgroundColor: bar.bgColor,
                        color: bar.textColor,
                        fontFamily: FONT_VAR_MAP[bar.fontFamily],
                        fontSize: `${bar.fontSizePx}px`,
                        textAlign: bar.animation === "marquee" ? "center" : bar.align,
                        animation:
                          bar.animation === "marquee"
                            ? `owner-marquee ${bar.speedSec}s linear infinite`
                            : bar.animation === "fade"
                              ? `owner-fade ${Math.max(1.5, bar.speedSec / 4)}s ease-in-out infinite`
                              : undefined,
                      }}
                      className={`overflow-hidden rounded-xl border border-white/15 px-4 py-2 font-bold ${
                        bar.animation === "marquee" ? "whitespace-nowrap" : ""
                      }`}
                    >
                      {bar.text}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* 2) شكل لوحة الإدارة */}
            {subTab === "theme" && (
              <section className={CARD}>
                <div>
                  <h2 className={SECTION_TITLE}>شكل لوحة الإدارة</h2>
                  <p className={HINT}>
                    تحكم مستقل في خلفية وألوان لوحة /admin فقط — لا يؤثر على المتجر إطلاقًا.
                  </p>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-zinc-200">
                  <input
                    type="checkbox"
                    checked={adminTheme.enabled}
                    onChange={(e) => updateAdminTheme({ enabled: e.target.checked })}
                    className="h-4 w-4 accent-emerald-500"
                  />
                  تفعيل شكل مخصص للوحة الإدارة
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="text-xs text-zinc-400">
                    لون خلفية اللوحة
                    <input
                      type="color"
                      value={adminTheme.bgColor}
                      onChange={(e) => updateAdminTheme({ bgColor: e.target.value })}
                      className={`${FIELD} h-11 p-1`}
                    />
                  </label>
                  <label className="text-xs text-zinc-400">
                    لون أسطح العناصر (الكروت)
                    <input
                      type="color"
                      value={adminTheme.surfaceColor}
                      onChange={(e) => updateAdminTheme({ surfaceColor: e.target.value })}
                      className={`${FIELD} h-11 p-1`}
                    />
                  </label>
                  <label className="text-xs text-zinc-400">
                    لون التمييز (الأزرار المهمة)
                    <input
                      type="color"
                      value={adminTheme.accentColor}
                      onChange={(e) => updateAdminTheme({ accentColor: e.target.value })}
                      className={`${FIELD} h-11 p-1`}
                    />
                  </label>
                  <label className="text-xs text-zinc-400">
                    لون شريط العنوان العلوي
                    <input
                      type="color"
                      value={adminTheme.headerBgColor}
                      onChange={(e) => updateAdminTheme({ headerBgColor: e.target.value })}
                      className={`${FIELD} h-11 p-1`}
                    />
                  </label>
                  <label className="text-xs text-zinc-400">
                    خط اللوحة
                    <select
                      value={adminTheme.fontFamily}
                      onChange={(e) =>
                        updateAdminTheme({ fontFamily: e.target.value as OwnerAdminFont })
                      }
                      className={FIELD}
                    >
                      {OWNER_ADMIN_FONT_OPTIONS.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  {adminTheme.bgImage && (
                    <label className="text-xs text-zinc-400">
                      تعتيم صورة الخلفية: {adminTheme.bgDimPercent}%
                      <input
                        type="range"
                        min={0}
                        max={90}
                        value={adminTheme.bgDimPercent}
                        onChange={(e) =>
                          updateAdminTheme({ bgDimPercent: Number(e.target.value) || 0 })
                        }
                        className="mt-3 w-full accent-emerald-400"
                      />
                    </label>
                  )}
                  <label className="text-xs text-zinc-400">
                    صورة خلفية (رابط مباشر https://...)
                    <input
                      dir="ltr"
                      value={adminTheme.bgImage.startsWith("data:") ? "" : adminTheme.bgImage}
                      onChange={(e) => updateAdminTheme({ bgImage: e.target.value })}
                      placeholder="https://... أو ارفع صورة من جهازك"
                      className={FIELD}
                    />
                  </label>
                  <div className="text-xs text-zinc-400">
                    أو ارفع صورة خلفية من جهازك
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={bgUploadBusy}
                        onClick={() => bgFileRef.current?.click()}
                        className="rounded-full border border-white/15 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/10 disabled:opacity-50"
                      >
                        {bgUploadBusy ? "جاري الرفع..." : "رفع صورة"}
                      </button>
                      {adminTheme.bgImage && (
                        <button
                          type="button"
                          onClick={() => updateAdminTheme({ bgImage: "" })}
                          className="rounded-full border border-rose-500/35 px-4 py-2 text-xs font-bold text-rose-300"
                        >
                          مسح الخلفية
                        </button>
                      )}
                      <input
                        ref={bgFileRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="hidden"
                        onChange={(e) => handleUploadAdminBg(e.target.files?.[0] ?? null)}
                      />
                    </div>
                    {bgUploadErr && <p className="mt-2 text-rose-300">{bgUploadErr}</p>}
                  </div>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setAdminTheme(DEFAULT_OWNER_ADMIN_THEME);
                      saveOwnerAdminTheme(DEFAULT_OWNER_ADMIN_THEME);
                      flash();
                    }}
                    className="rounded-full border border-white/15 px-4 py-2 text-xs font-bold text-zinc-300 transition hover:bg-white/10"
                  >
                    استعادة الشكل الافتراضي
                  </button>
                </div>
                <div className="space-y-1.5">
                  <p className="text-[11px] text-zinc-500">معاينة مصغّرة لشكل لوحة الإدارة:</p>
                  <div
                    className="rounded-2xl border border-white/10 p-4"
                    style={{
                      backgroundColor: adminTheme.enabled ? adminTheme.bgColor : "#0b0c10",
                      backgroundImage:
                        adminTheme.enabled && adminTheme.bgImage
                          ? `linear-gradient(rgba(0,0,0,${Math.min(0.9, Math.max(0, adminTheme.bgDimPercent / 100))}), rgba(0,0,0,${Math.min(0.9, Math.max(0, adminTheme.bgDimPercent / 100))})), url("${adminTheme.bgImage.replace(/"/g, "")}")`
                          : undefined,
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                    }}
                  >
                    <div
                      className="mb-3 flex items-center justify-between rounded-xl px-3 py-2 text-[11px] font-bold text-white"
                      style={{
                        backgroundColor: adminTheme.enabled
                          ? adminTheme.headerBgColor
                          : "#0b0c10",
                      }}
                    >
                      <span>لوحة الإدارة</span>
                      <span
                        className="rounded-full px-3 py-1 text-[10px] font-black text-zinc-950"
                        style={{
                          backgroundColor: adminTheme.enabled
                            ? adminTheme.accentColor
                            : "#34d399",
                        }}
                      >
                        زر مهم
                      </span>
                    </div>
                    <div
                      className="rounded-xl border border-white/10 p-3 text-[11px] text-zinc-300"
                      style={{
                        backgroundColor: adminTheme.enabled
                          ? adminTheme.surfaceColor
                          : "#12141a",
                      }}
                    >
                      كارت / سطح عنصر داخل اللوحة
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* 3) بيانات الدخول */}
            {subTab === "credentials" && (
              <section className={CARD}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className={SECTION_TITLE}>بيانات الدخول</h2>
                  <span
                    className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                      credCustom ? "bg-emerald-500/15 text-emerald-300" : "bg-white/10 text-zinc-300"
                    }`}
                  >
                    {credCustom ? "مخصصة من داخل اللوحة" : "البيانات الافتراضية"}
                  </span>
                </div>
                <p className={HINT}>
                  اسم المستخدم الحالي:{" "}
                  <span dir="ltr" className="font-mono font-bold text-zinc-200">
                    {credUser}
                  </span>
                  {credUpdatedAt
                    ? ` — آخر تحديث: ${new Date(credUpdatedAt).toLocaleString("ar-EG")}`
                    : ""}
                  . التغيير يُحفظ في هذا المتصفح ويُطبّق فورًا على شاشة الدخول.
                </p>
                <form onSubmit={handleSaveCredentials} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="text-xs text-zinc-400">
                    كلمة السر الحالية (مطلوبة للتأكيد)
                    <PasswordInput
                      value={curPassword}
                      onChange={(e) => setCurPassword(e.target.value)}
                      autoComplete="current-password"
                      required
                    />
                  </label>
                  <label className="text-xs text-zinc-400">
                    اسم المستخدم الجديد
                    <input
                      dir="ltr"
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      autoComplete="username"
                      className={FIELD}
                      minLength={3}
                      maxLength={40}
                      required
                    />
                  </label>
                  <label className="text-xs text-zinc-400">
                    كلمة السر الجديدة (اتركها فارغة لو مش هتتغير)
                    <PasswordInput
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      autoComplete="new-password"
                      minLength={8}
                    />
                  </label>
                  <label className="text-xs text-zinc-400">
                    تأكيد كلمة السر الجديدة
                    <PasswordInput
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                    />
                  </label>
                  {credMsg && (
                    <p
                      className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold sm:col-span-2 ${
                        credMsg.ok
                          ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                          : "border-rose-500/35 bg-rose-500/10 text-rose-300"
                      }`}
                    >
                      {credMsg.text}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
                    <button
                      type="submit"
                      className="rounded-full bg-emerald-500 px-6 py-2.5 text-xs font-black text-zinc-950 transition hover:bg-emerald-400"
                    >
                      حفظ بيانات الدخول
                    </button>
                    {credCustom && (
                      <button
                        type="button"
                        onClick={handleResetCredentials}
                        className="rounded-full border border-rose-500/35 px-4 py-2.5 text-xs font-bold text-rose-300"
                      >
                        استعادة البيانات الافتراضية
                      </button>
                    )}
                  </div>
                </form>
              </section>
            )}

            {/* 4) نسخة احتياطية لإعدادات المالك */}
            {subTab === "backup" && (
              <section className={CARD}>
                <div>
                  <h2 className={SECTION_TITLE}>نسخة احتياطية لإعدادات المالك</h2>
                  <p className={HINT}>
                    تصدير أو استيراد إعدادات الشريط وشكل لوحة الإدارة فقط — بدون بيانات المتجر أو العملاء
                    أو الموظفين أو كلمة السر.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportOwnerBackup}
                    className="rounded-full border border-white/15 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/10"
                  >
                    تنزيل نسخة احتياطية (JSON)
                  </button>
                  <button
                    type="button"
                    onClick={() => ownerFileRef.current?.click()}
                    className="rounded-full border border-white/15 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/10"
                  >
                    استيراد نسخة احتياطية
                  </button>
                  <input
                    ref={ownerFileRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(e) => handleImportOwnerBackup(e.target.files?.[0] ?? null)}
                  />
                </div>
                {backupMsg && (
                  <p
                    className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
                      backupMsg.ok
                        ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                        : "border-rose-500/35 bg-rose-500/10 text-rose-300"
                    }`}
                  >
                    {backupMsg.text}
                  </p>
                )}
              </section>
            )}
          </div>
        )}

        {tab === "saas" && <OwnerSaasPanels />}

        {tab === "arch" && <OwnerArchitecturePanels />}
      </main>
    </div>
  );
}