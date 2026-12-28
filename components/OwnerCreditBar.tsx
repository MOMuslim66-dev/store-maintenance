"use client";

// شريط حقوق صاحب المشروع. يظهر في كل صفحات المشروع (الموقع + لوحة الأدمن)
// لأنه متركّب في app/layout.tsx. إعداداته بتتقرا من lib/ownerBar.ts، وبتتعدّل
// بس من صفحة المالك /owner. الأدوات هنا بتستخدم فقط عشان تعرض أيقونة التعديل
// لصاحب الحساب نفسه؛ أي حد تاني بيشوف الشريط بس من غير تحكم.

import React, { useEffect, useState } from "react";
import {
  DEFAULT_OWNER_BAR,
  FONT_VAR_MAP,
  OwnerBarSettings,
  getOwnerBarSettings,
} from "@/lib/ownerBar";
import { isOwnerLoggedIn } from "@/lib/ownerAccess";

export default function OwnerCreditBar() {
  const [mounted, setMounted] = useState(false);
  const [settings, setSettings] = useState<OwnerBarSettings>(DEFAULT_OWNER_BAR);
  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    const refresh = () => {
      setSettings(getOwnerBarSettings());
      setIsOwner(isOwnerLoggedIn());
    };
    // تأجيل التهيئة خطوة واحدة لتفادي اختلاف الـ hydration.
    const timer = window.setTimeout(() => {
      setMounted(true);
      refresh();
    }, 0);
    window.addEventListener("owner-bar-updated", refresh);
    window.addEventListener("owner-session-updated", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("owner-bar-updated", refresh);
      window.removeEventListener("owner-session-updated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  if (!mounted || !settings.enabled) return null;

  const justify =
    settings.align === "right" ? "flex-end" : settings.align === "left" ? "flex-start" : "center";

  return (
    <div
      dir="rtl"
      style={{
        position: "fixed",
        [settings.position]: 0,
        left: 0,
        right: 0,
        zIndex: 2147483000,
        backgroundColor: settings.bgColor,
        color: settings.textColor,
        fontFamily: FONT_VAR_MAP[settings.fontFamily],
        fontSize: `${settings.fontSizePx}px`,
        padding: "6px 10px",
        display: "flex",
        justifyContent: justify,
        overflow: "hidden",
        whiteSpace: "nowrap",
        pointerEvents: isOwner ? "auto" : "none",
      }}
    >
      {settings.animation === "marquee" ? (
        <span
          style={{
            display: "inline-block",
            animation: `owner-bar-marquee ${settings.speedSec}s linear infinite`,
          }}
        >
          {settings.text}
        </span>
      ) : (
        <span
          style={
            settings.animation === "fade"
              ? { animation: `owner-bar-fade ${settings.speedSec}s ease-in-out infinite` }
              : undefined
          }
        >
          {settings.text}
        </span>
      )}
      {isOwner && (
        <a
          href="/owner"
          style={{ pointerEvents: "auto", marginInlineStart: 10, opacity: 0.7, textDecoration: "underline" }}
        >
          تعديل الشريط
        </a>
      )}
      <style>{`
        @keyframes owner-bar-marquee { 0% { transform: translateX(100%); } 100% { transform: translateX(-100%); } }
        @keyframes owner-bar-fade { 0%, 100% { opacity: 1; } 50% { opacity: 0.25; } }
      `}</style>
    </div>
  );
}