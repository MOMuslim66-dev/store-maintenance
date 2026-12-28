"use client";

// صفحة صاحب المشروع (المطوّر). مفصولة تمامًا عن /admin: لا تستخدم قائمة
// الموظفين ولا نظام الصلاحيات بتاعهم، والدخول هنا ببيانات مدمجة في
// lib/ownerAccess.ts، مش من localStorage، فمحدش من لوحة الأدمن -ولا حتى
// المدير العام- يقدر يشوفها أو يمسحها أو يوقفها.

import React, { useEffect, useState } from "react";
import {
  getOwnerLockRemaining,
  getOwnerSessionRemaining,
  isOwnerLoggedIn,
  loginOwner,
  logoutOwner,
} from "@/lib/ownerAccess";
import {
  DEFAULT_OWNER_BAR,
  OwnerBarAlign,
  OwnerBarAnimation,
  OwnerBarFont,
  OwnerBarPosition,
  OwnerBarSettings,
  getOwnerBarSettings,
  saveOwnerBarSettings,
} from "@/lib/ownerBar";
import {
  OwnerDesignSettings,
  getOwnerDesignSettings,
  saveOwnerDesignSettings,
} from "@/lib/ownerDesign";

const FIELD = "mt-1 w-full rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2.5 text-sm text-white";
const CARD = "space-y-4 rounded-2xl border border-white/10 bg-[#12141a] p-6";

export default function OwnerPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [lockSeconds, setLockSeconds] = useState(0);
  const [sessionMinutes, setSessionMinutes] = useState(0);

  const [bar, setBar] = useState<OwnerBarSettings>(DEFAULT_OWNER_BAR);
  const [design, setDesign] = useState<OwnerDesignSettings>(getOwnerDesignSettings());
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    // تأجيل قراءة الحالة من localStorage لتفادي اختلاف الـ hydration.
    const timer = window.setTimeout(() => {
      setLoggedIn(isOwnerLoggedIn());
      setAuthChecked(true);
      setBar(getOwnerBarSettings());
      setDesign(getOwnerDesignSettings());
      setLockSeconds(Math.ceil(getOwnerLockRemaining() / 1000));
      setSessionMinutes(Math.ceil(getOwnerSessionRemaining() / 60000));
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

  const updateDesign = (patch: Partial<OwnerDesignSettings>) => {
    const next = { ...design, ...patch };
    setDesign(next);
    saveOwnerDesignSettings(patch);
    flash();
  };

  if (!authChecked) return null;

  if (!loggedIn) {
    return (
      <div dir="rtl" className="flex min-h-screen items-center justify-center bg-[#0b0c10] px-4 text-zinc-100">
        <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#12141a] p-7 shadow-2xl">
          <div className="mb-6 text-center">
            <p className="text-xs font-bold tracking-[0.22em] text-zinc-400 uppercase">OWNER CONSOLE</p>
            <h1 className="mt-2 text-2xl font-black text-white">دخول صاحب المشروع</h1>
            <p className="mt-2 text-xs text-zinc-500">هذه الصفحة منفصلة تمامًا عن لوحة الإدارة.</p>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="اسم المستخدم" className={FIELD} />
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="الرقم السري" className={FIELD} />
            {error && <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-bold text-rose-300">{error}</p>}
            <button
              type="submit"
              disabled={lockSeconds > 0}
              className="w-full rounded-full bg-white py-3 text-sm font-black text-zinc-950 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {lockSeconds > 0 ? `مقفول (${lockSeconds} ث)` : "دخول"}
            </button>
          </form>
          <div className="mt-6 space-y-2 rounded-2xl border border-white/10 bg-[#0b0c10] p-4 text-[11px] leading-relaxed text-zinc-400">
            <p className="font-extrabold text-zinc-200">كيف تغيّر الاسم والرقم السري؟</p>
            <p>
              أنشئ ملف <code className="rounded bg-white/10 px-1">.env.local</code> في جذر المشروع وضع فيه:
            </p>
            <pre className="overflow-x-auto rounded-lg bg-black/50 p-2 text-[10px] text-emerald-300" dir="ltr">
{`NEXT_PUBLIC_OWNER_USERNAME=your_user
NEXT_PUBLIC_OWNER_PASSWORD=your_strong_password`}
            </pre>
            <p>ثم أعد تشغيل السيرفر. الحماية هنا على مستوى الواجهة (client-side) لأن البيانات حاليًا في المتصفح؛ عند الانتقال لقاعدة بيانات انقل التحقق إلى API + HttpOnly cookie.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen bg-[#0b0c10] px-4 py-10 text-zinc-100">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-black text-white">لوحة صاحب المشروع</h1>
          <div className="flex items-center gap-3">
            {sessionMinutes > 0 && (
              <span className="text-[11px] text-zinc-500">الجلسة تنتهي بعد {sessionMinutes} دقيقة</span>
            )}
            {savedMsg && <span className="text-xs font-bold text-emerald-300">{savedMsg}</span>}
            <button type="button" onClick={() => { logoutOwner(); setLoggedIn(false); }} className="rounded-full border border-white/15 px-4 py-2 text-xs text-white">خروج</button>
          </div>
        </div>

        <section className={CARD}>
          <h2 className="text-lg font-extrabold text-white">شريط الحقوق (ظاهر في كل صفحات المشروع)</h2>
          <label className="flex items-center gap-2 text-xs text-zinc-400">
            <input type="checkbox" checked={bar.enabled} onChange={(e) => updateBar({ enabled: e.target.checked })} />
            إظهار الشريط
          </label>
          <label className="block text-xs text-zinc-400">النص
            <textarea value={bar.text} onChange={(e) => updateBar({ text: e.target.value })} className={FIELD} rows={2} />
          </label>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <label className="text-xs text-zinc-400">المكان
              <select value={bar.position} onChange={(e) => updateBar({ position: e.target.value as OwnerBarPosition })} className={FIELD}>
                <option value="top">أعلى الصفحة</option>
                <option value="bottom">أسفل الصفحة</option>
              </select>
            </label>
            <label className="text-xs text-zinc-400">المحاذاة
              <select value={bar.align} onChange={(e) => updateBar({ align: e.target.value as OwnerBarAlign })} className={FIELD}>
                <option value="right">يمين</option>
                <option value="center">وسط</option>
                <option value="left">شمال</option>
              </select>
            </label>
            <label className="text-xs text-zinc-400">الحركة
              <select value={bar.animation} onChange={(e) => updateBar({ animation: e.target.value as OwnerBarAnimation })} className={FIELD}>
                <option value="static">ثابت</option>
                <option value="marquee">متحرك (شريط إخباري)</option>
                <option value="fade">وميض</option>
              </select>
            </label>
            <label className="text-xs text-zinc-400">الخط
              <select value={bar.fontFamily} onChange={(e) => updateBar({ fontFamily: e.target.value as OwnerBarFont })} className={FIELD}>
                <option value="cairo">Cairo</option>
                <option value="tajawal">Tajawal</option>
                <option value="almarai">Almarai</option>
                <option value="ibm">IBM Plex Arabic</option>
                <option value="geist">Geist</option>
              </select>
            </label>
            <label className="text-xs text-zinc-400">حجم الخط
              <input type="number" min={10} max={40} value={bar.fontSizePx} onChange={(e) => updateBar({ fontSizePx: Number(e.target.value) || 13 })} className={FIELD} />
            </label>
            {bar.animation !== "static" && (
              <label className="text-xs text-zinc-400">سرعة الحركة (ثواني)
                <input type="number" min={2} max={60} value={bar.speedSec} onChange={(e) => updateBar({ speedSec: Number(e.target.value) || 14 })} className={FIELD} />
              </label>
            )}
            <label className="text-xs text-zinc-400">لون النص
              <input type="color" value={bar.textColor} onChange={(e) => updateBar({ textColor: e.target.value })} className={`${FIELD} h-11 p-1`} />
            </label>
            <label className="text-xs text-zinc-400">لون الخلفية
              <input type="color" value={bar.bgColor} onChange={(e) => updateBar({ bgColor: e.target.value })} className={`${FIELD} h-11 p-1`} />
            </label>
          </div>
        </section>

        <section className={CARD}>
          <h2 className="text-lg font-extrabold text-white">شكل الموقع ولوحة الأدمن</h2>
          <p className="text-xs text-zinc-500">نفس الإعدادات اللي يعدّلها المدير العام من قسم الإعدادات، وبتتطبّق فورًا للجميع.</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs text-zinc-400">رابط اللوجو
              <input value={design.logoUrl} onChange={(e) => updateDesign({ logoUrl: e.target.value })} placeholder="https://..." className={FIELD} />
            </label>
            <label className="flex items-center gap-2 pt-6 text-xs text-zinc-400">
              <input type="checkbox" checked={design.useLogoInsteadOfName} onChange={(e) => updateDesign({ useLogoInsteadOfName: e.target.checked })} />
              استخدم اللوجو بدل اسم الموقع
            </label>
            <label className="text-xs text-zinc-400">لون اسم الموقع
              <input type="color" value={design.siteNameColor} onChange={(e) => updateDesign({ siteNameColor: e.target.value })} className={`${FIELD} h-11 p-1`} />
            </label>
            <label className="text-xs text-zinc-400">حجم اسم الموقع
              <input type="number" min={12} max={48} value={design.siteNameSizePx} onChange={(e) => updateDesign({ siteNameSizePx: Number(e.target.value) || 22 })} className={FIELD} />
            </label>
            <label className="text-xs text-zinc-400">اللون الأساسي للثيم
              <input type="color" value={design.themePrimaryColor} onChange={(e) => updateDesign({ themePrimaryColor: e.target.value })} className={`${FIELD} h-11 p-1`} />
            </label>
            <label className="text-xs text-zinc-400">لون الخلفية
              <input type="color" value={design.themeSurfaceColor} onChange={(e) => updateDesign({ themeSurfaceColor: e.target.value })} className={`${FIELD} h-11 p-1`} />
            </label>
            <label className="text-xs text-zinc-400">تباين الخلفية
              <input type="number" min={0} max={100} value={design.bgContrast} onChange={(e) => updateDesign({ bgContrast: Number(e.target.value) || 0 })} className={FIELD} />
            </label>
            <label className="text-xs text-zinc-400">قتامة الخلفية
              <input type="number" min={0} max={100} value={design.bgDimness} onChange={(e) => updateDesign({ bgDimness: Number(e.target.value) || 0 })} className={FIELD} />
            </label>
            <label className="text-xs text-zinc-400">ضبابية الخلفية (px)
              <input type="number" min={0} max={30} value={design.bgBlurPx} onChange={(e) => updateDesign({ bgBlurPx: Number(e.target.value) || 0 })} className={FIELD} />
            </label>
          </div>
        </section>
      </div>
    </div>
  );
}