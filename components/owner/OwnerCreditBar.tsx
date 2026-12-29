"use client";

// شريط صاحب المشروع (الحقوق / رقم التواصل / التنبيه).
// يقرأ من مفتاح bebo_owner_bar_v1 فقط، واللي بيكتب فيه صفحة /owner وحدها.

import React, { useSyncExternalStore } from "react";
import {
  DEFAULT_OWNER_BAR,
  FONT_VAR_MAP,
  OWNER_BAR_KEY,
  OWNER_BAR_UPDATED_EVENT,
  OwnerBarAlign,
  OwnerBarSettings,
  parseOwnerBarSettings,
} from "@/lib/owner/ownerBar";

const ALIGN_CLASS: Record<OwnerBarAlign, string> = {
  right: "text-right",
  center: "text-center",
  left: "text-left",
};

let cachedRaw: string | null = null;
let cachedSettings: OwnerBarSettings = DEFAULT_OWNER_BAR;

function subscribe(onStoreChange: () => void): () => void {
  window.addEventListener(OWNER_BAR_UPDATED_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(OWNER_BAR_UPDATED_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function getSnapshot(): OwnerBarSettings {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(OWNER_BAR_KEY);
  } catch {
    raw = null;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedSettings = parseOwnerBarSettings(raw);
  }
  return cachedSettings;
}

function getServerSnapshot(): OwnerBarSettings {
  return DEFAULT_OWNER_BAR;
}

export default function OwnerCreditBar({
  slot = "bottom",
}: {
  slot?: "top" | "bottom";
}) {
  const settings = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  if (!settings.enabled || !settings.text?.trim() || settings.position !== slot) {
    return null;
  }

  const animationStyle: React.CSSProperties =
    settings.animation === "marquee"
      ? { animation: `owner-marquee ${settings.speedSec}s linear infinite` }
      : settings.animation === "fade"
        ? { animation: `owner-fade ${Math.max(1.5, settings.speedSec / 4)}s ease-in-out infinite` }
        : {};

  const content = (
    <span className={settings.animation === "marquee" ? "inline-block whitespace-nowrap px-6" : ""}>
      {settings.linkUrl ? (
        <a
          href={settings.linkUrl}
          target={/^https?:\/\//i.test(settings.linkUrl) ? "_blank" : undefined}
          rel={/^https?:\/\//i.test(settings.linkUrl) ? "noopener noreferrer" : undefined}
          className="hover:underline"
        >
          {settings.text}
        </a>
      ) : (
        settings.text
      )}
    </span>
  );

  return (
    <div
      dir="rtl"
      style={{
        backgroundColor: settings.bgColor,
        color: settings.textColor,
        fontFamily: FONT_VAR_MAP[settings.fontFamily],
        fontSize: `${settings.fontSizePx}px`,
      }}
      className={`z-50 w-full shrink-0 border-white/10 px-4 py-2 font-bold ${
        slot === "top"
          ? "sticky top-0 border-b"
          : "sticky bottom-0 border-t"
      } ${settings.animation === "marquee" ? "overflow-hidden" : ALIGN_CLASS[settings.align]}`}
    >
      <div style={animationStyle}>{content}</div>
    </div>
  );
}
