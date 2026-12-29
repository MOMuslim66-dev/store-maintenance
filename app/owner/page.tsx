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
  OwnerAdminTheme,
  DEFAULT_OWNER_ADMIN_THEME,
  getOwnerAdminTheme,
  saveOwnerAdminTheme,
} from "@/lib/owner/ownerAdminTheme";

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
  const [adminTheme, setAdminTheme] = useState<OwnerAdminTheme>(DEFAULT_OWNER_ADMIN_THEME);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    // تأجيل قراءة الحالة من localStorage لتفادي اختلاف الـ hydration.
    const timer = window.setTimeout(() => {
      setLoggedIn(isOwnerLoggedIn());
      setAuthChecked(true);
      setBar(getOwnerBarSettings());
      setAdminTheme(getOwnerAdminTheme());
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

  const updateAdminTheme = (patch: Partial<OwnerAdminTheme>) => {
    const next = { ...adminTheme, ...patch };
    setAdminTheme(next);
    saveOwnerAdminTheme(patch);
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
            <p className="mt-2 text-xs text-zinc-500">تتحكم في شكل لوحة الإدارة وشريط الحقوق فقط — لا تلمس المتجر ولا الصيانة.</p>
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
          <h2 className="text-lg font-extrabold text-white">شريط الحقوق والتنبيه (ظاهر في كل صفحات المشروع)</h2>
          <p className="text-xs text-zinc-500">
            اكتب حقوق المشروع أو رقمك مباشرة في النص، أو اربط النص برقم واتساب / اتصال من الحقل التالي.
          </p>
          <label className="flex items-center gap-2 text-xs text-zinc-400">
            <input type="checkbox" checked={bar.enabled} onChange={(e) => updateBar({ enabled: e.target.checked })} />
            إظهار الشريط
          </label>
          <label className="block text-xs text-zinc-400">النص
            <textarea value={bar.text} onChange={(e) => updateBar({ text: e.target.value })} className={FIELD} rows={2} />
          </label>
          <label className="block text-xs text-zinc-400">رابط اختياري للنص (واتساب / tel: / رابط الحقوق)
            <input
              dir="ltr"
              value={bar.linkUrl}
              onChange={(e) => updateBar({ linkUrl: e.target.value })}
              placeholder="https://wa.me/2010... أو tel:2010..."
              className={FIELD}
            />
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
              <label className="text-xs text-zinc-400">مدة الحركة: {bar.speedSec} ثانية (أقل = أسرع)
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
            <label className="text-xs text-zinc-400">لون النص
              <input type="color" value={bar.textColor} onChange={(e) => updateBar({ textColor: e.target.value })} className={`${FIELD} h-11 p-1`} />
            </label>
            <label className="text-xs text-zinc-400">لون الخلفية
              <input type="color" value={bar.bgColor} onChange={(e) => updateBar({ bgColor: e.target.value })} className={`${FIELD} h-11 p-1`} />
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

        <section className={CARD}>
          <h2 className="text-lg font-extrabold text-white">شكل لوحة الإدارة (لا يؤثر على المتجر إطلاقًا)</h2>
          <p className="text-xs text-zinc-500">
            هذا تحكّم مستقل في خلفية لوحة /admin فقط. شكل المتجر نفسه (اللوجو، الألوان، الخلفية) بقى من اختصاص
            المصمم من لوحته الخاصة، ومتفرّق خزّن تمامًا عن الإعدادات دي.
          </p>
          <label className="flex items-center gap-2 text-xs text-zinc-400">
            <input type="checkbox" checked={adminTheme.enabled} onChange={(e) => updateAdminTheme({ enabled: e.target.checked })} />
            تفعيل شكل مخصص للوحة الإدارة
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs text-zinc-400">لون خلفية اللوحة
              <input type="color" value={adminTheme.bgColor} onChange={(e) => updateAdminTheme({ bgColor: e.target.value })} className={`${FIELD} h-11 p-1`} />
            </label>
            <label className="text-xs text-zinc-400">لون أسطح العناصر (الكروت)
              <input type="color" value={adminTheme.surfaceColor} onChange={(e) => updateAdminTheme({ surfaceColor: e.target.value })} className={`${FIELD} h-11 p-1`} />
            </label>
            <label className="text-xs text-zinc-400">لون التمييز (الأزرار المهمة)
              <input type="color" value={adminTheme.accentColor} onChange={(e) => updateAdminTheme({ accentColor: e.target.value })} className={`${FIELD} h-11 p-1`} />
            </label>
            <label className="text-xs text-zinc-400">لون شريط العنوان العلوي
              <input type="color" value={adminTheme.headerBgColor} onChange={(e) => updateAdminTheme({ headerBgColor: e.target.value })} className={`${FIELD} h-11 p-1`} />
            </label>
            <label className="text-xs text-zinc-400">صورة خلفية (رابط اختياري)
              <input value={adminTheme.bgImage} onChange={(e) => updateAdminTheme({ bgImage: e.target.value })} placeholder="https://..." className={FIELD} />
            </label>
          </div>
        </section>
      </div>
    </div>
  );
}