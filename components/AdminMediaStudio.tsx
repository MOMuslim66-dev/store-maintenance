"use client";

import React, { useEffect, useState } from "react";
import {
  DEFAULT_ANNOUNCEMENT_CONFIG,
  DEFAULT_INTRO_CONFIG,
  getAnnouncementConfig,
  getIntroConfig,
  saveAnnouncementConfig,
  saveIntroConfig,
} from "@/lib/storeStorage";
import { getOwnerDesignSettings, saveOwnerDesignSettings } from "@/lib/ownerDesign";

/**
 * استوديو الوسائط: يتحكم في الإعدادات الحقيقية التي تقرأها الصفحة العامة:
 * - اللوجو: designExt.logoUrl (نفس مفتاح استوديو التصميم bebo_masr_design_studio_v1)
 * - شاشة الدخول (Intro): bebo_masr_intro_config_v1
 * - شريط التنبيهات: bebo_masr_announcement_config_v1
 */
export interface MediaStudioConfig {
  logoUrl: string;
  introEnabled: boolean;
  introTitle: string;
  introSubtitle: string;
  introDurationMs: number;
  tickerEnabled: boolean;
  tickerText: string;
  tickerSpeedSec: number;
}

const DEFAULT_MEDIA_CONFIG: MediaStudioConfig = {
  logoUrl: "",
  introEnabled: DEFAULT_INTRO_CONFIG.enabled,
  introTitle: DEFAULT_INTRO_CONFIG.title,
  introSubtitle: DEFAULT_INTRO_CONFIG.subtitle,
  introDurationMs: DEFAULT_INTRO_CONFIG.durationMs,
  tickerEnabled: DEFAULT_ANNOUNCEMENT_CONFIG.enabled,
  tickerText: DEFAULT_ANNOUNCEMENT_CONFIG.text,
  tickerSpeedSec: DEFAULT_ANNOUNCEMENT_CONFIG.speedSeconds,
};

function isSafeMediaInput(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/")) return true;
  if (trimmed.startsWith("data:image/") && !trimmed.includes("svg+xml")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function loadMediaStudioConfig(): MediaStudioConfig {
  if (typeof window === "undefined") return DEFAULT_MEDIA_CONFIG;
  try {
    const intro = getIntroConfig();
    const announcement = getAnnouncementConfig();
    const design = getOwnerDesignSettings();
    return {
      logoUrl: design.logoUrl || "",
      introEnabled: intro.enabled,
      introTitle: intro.title,
      introSubtitle: intro.subtitle,
      introDurationMs: intro.durationMs,
      tickerEnabled: announcement.enabled,
      tickerText: announcement.text,
      tickerSpeedSec: announcement.speedSeconds,
    };
  } catch {
    return DEFAULT_MEDIA_CONFIG;
  }
}

export default function AdminMediaStudio() {
  const [config, setConfig] = useState<MediaStudioConfig>(DEFAULT_MEDIA_CONFIG);
  const [savedNotice, setSavedNotice] = useState<string>("");

  useEffect(() => {
    // تأجيل القراءة من localStorage خطوة واحدة لتفادي اختلاف الـ hydration
    // وتفادي تحديث الحالة بشكل متزامن داخل الـ effect.
    const timer = window.setTimeout(() => {
      setConfig(loadMediaStudioConfig());
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const handleUploadLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!result || !isSafeMediaInput(result)) return;
      setConfig((prev) => ({ ...prev, logoUrl: result }));
      setSavedNotice("تم تحميل ملف اللوجو للمعاينة. اضغط حفظ لنشره.");
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSafeMediaInput(config.logoUrl)) {
      setSavedNotice("رابط اللوجو غير صالح. استخدم https:// أو مساراً محلياً.");
      return;
    }
    try {
      const intro = getIntroConfig();
      saveIntroConfig({
        ...intro,
        enabled: config.introEnabled,
        title: config.introTitle.trim() || DEFAULT_INTRO_CONFIG.title,
        subtitle: config.introSubtitle.trim(),
        durationMs: Math.min(6000, Math.max(400, Number(config.introDurationMs) || 1400)),
      });

      const announcement = getAnnouncementConfig();
      saveAnnouncementConfig({
        ...announcement,
        enabled: config.tickerEnabled,
        text: config.tickerText.trim(),
        speedSeconds: Math.min(60, Math.max(5, Number(config.tickerSpeedSec) || 18)),
      });

      // دمج اللوجو مع باقي إعدادات التصميم دون المساس بها.
      saveOwnerDesignSettings({ logoUrl: config.logoUrl.trim() });
    } catch {
      setSavedNotice("تعذر الحفظ بسبب مساحة التخزين.");
      return;
    }
    setSavedNotice("تم حفظ إعدادات الـ Intro والتنبيهات واللوجو ونشرها على الموقع.");
  };

  return (
    <form
      onSubmit={handleSave}
      className="space-y-5 rounded-2xl border border-white/10 bg-[#12141a] p-5 text-sm text-zinc-100"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-white">استوديو الوسائط (Intro • تنبيهات • لوجو)</h2>
          <p className="text-xs text-zinc-400">
            تحكم في شعار الموقع (PNG / GIF / رابط)، شاشة الدخول، وشريط التنبيهات المتحرك.
          </p>
        </div>
        <button
          type="submit"
          className="rounded-full bg-emerald-400 px-5 py-2 text-xs font-black text-zinc-950 hover:bg-emerald-300"
        >
          حفظ إعدادات الوسائط
        </button>
      </div>

      {savedNotice && (
        <p className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-bold text-emerald-200">
          {savedNotice}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-white/10 bg-[#0b0c10] p-4">
          <p className="font-bold text-white">الشعار (Logo)</p>
          <input
            type="text"
            value={config.logoUrl}
            onChange={(e) => setConfig((prev) => ({ ...prev, logoUrl: e.target.value }))}
            placeholder="رابط اللوجو (PNG / GIF / HTTPS)"
            className="w-full rounded-xl border border-white/15 bg-[#12141a] px-3 py-2 text-xs text-white outline-none"
          />
          <label className="inline-block cursor-pointer rounded-xl border border-white/15 bg-[#12141a] px-4 py-2 text-xs font-bold text-white hover:bg-white/10">
            <span>رفع ملف شعار من الجهاز</span>
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={handleUploadLogo} className="hidden" />
          </label>
          {config.logoUrl && isSafeMediaInput(config.logoUrl) && (
            <div className="pt-2">
              <img
                src={config.logoUrl}
                alt="معاينة اللوجو"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
                className="h-14 w-auto rounded-lg border border-white/10 bg-white/5 object-contain p-1"
              />
            </div>
          )}
          <p className="text-[11px] text-zinc-500">
            ملاحظة: ظهور اللوجو بدل اسم الموقع يعتمد أيضاً على خيار «استخدام اللوجو بدل الاسم» في استوديو التصميم.
          </p>
        </div>

        <div className="space-y-3 rounded-xl border border-white/10 bg-[#0b0c10] p-4">
          <label className="flex items-center gap-2 font-bold text-white">
            <input
              type="checkbox"
              checked={config.introEnabled}
              onChange={(e) => setConfig((prev) => ({ ...prev, introEnabled: e.target.checked }))}
            />
            <span>تفعيل شاشة الدخول (Intro)</span>
          </label>
          <input
            type="text"
            value={config.introTitle}
            onChange={(e) => setConfig((prev) => ({ ...prev, introTitle: e.target.value }))}
            placeholder="عنوان شاشة الدخول"
            className="w-full rounded-xl border border-white/15 bg-[#12141a] px-3 py-2 text-xs text-white outline-none"
          />
          <input
            type="text"
            value={config.introSubtitle}
            onChange={(e) => setConfig((prev) => ({ ...prev, introSubtitle: e.target.value }))}
            placeholder="الوصف المختصر"
            className="w-full rounded-xl border border-white/15 bg-[#12141a] px-3 py-2 text-xs text-white outline-none"
          />
          <label className="block text-xs text-zinc-400">
            مدة العرض (مللي ثانية)
            <input
              type="number"
              min={400}
              max={6000}
              step={100}
              value={config.introDurationMs}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, introDurationMs: Number(e.target.value) || 1400 }))
              }
              className="mt-1 w-full rounded-xl border border-white/15 bg-[#12141a] px-3 py-2 text-xs text-white outline-none"
            />
          </label>
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-white/10 bg-[#0b0c10] p-4">
        <label className="flex items-center gap-2 font-bold text-white">
          <input
            type="checkbox"
            checked={config.tickerEnabled}
            onChange={(e) => setConfig((prev) => ({ ...prev, tickerEnabled: e.target.checked }))}
          />
          <span>تفعيل شريط التنبيهات المتحرك</span>
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_160px]">
          <input
            type="text"
            value={config.tickerText}
            onChange={(e) => setConfig((prev) => ({ ...prev, tickerText: e.target.value }))}
            placeholder="نص شريط التنبيهات"
            className="w-full rounded-xl border border-white/15 bg-[#12141a] px-3 py-2 text-xs text-white outline-none"
          />
          <input
            type="number"
            min={5}
            max={60}
            value={config.tickerSpeedSec}
            onChange={(e) =>
              setConfig((prev) => ({ ...prev, tickerSpeedSec: Number(e.target.value) || 18 }))
            }
            placeholder="السرعة (ثانية)"
            className="w-full rounded-xl border border-white/15 bg-[#12141a] px-3 py-2 text-xs text-white outline-none"
          />
        </div>
      </div>
    </form>
  );
}
