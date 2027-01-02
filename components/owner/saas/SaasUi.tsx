"use client";

// عناصر واجهة مشتركة للوحة منصة SaaS الخاصة بصاحب المشروع.

import React, { useEffect, useState } from "react";
import { OWNER_SAAS_EVENT } from "@/lib/owner/saasPlatform";

export const CARD = "space-y-4 rounded-2xl border border-white/10 bg-[#12141a] p-5 sm:p-6";
export const SUB = "space-y-3 rounded-xl border border-white/10 bg-black/25 p-4";
export const FIELD =
  "mt-1 w-full rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2.5 text-sm text-white outline-none transition focus:border-emerald-400/60";
export const LABEL = "block text-[11px] font-bold text-zinc-400";
export const BTN =
  "rounded-full bg-emerald-500 px-4 py-2 text-xs font-black text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-40";
export const BTN_GHOST =
  "rounded-full border border-white/15 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/10 disabled:opacity-40";
export const SMALL_BTN =
  "rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-white/10 disabled:opacity-30";
export const TEXTAREA = `${FIELD} min-h-[90px] leading-relaxed`;

export type Msg = { ok: boolean; text: string } | null;

export type Tone = "emerald" | "sky" | "violet" | "amber" | "rose" | "zinc" | "fuchsia";

const TONE_BADGE: Record<Tone, string> = {
  emerald: "border-emerald-400/30 bg-emerald-500/10 text-emerald-300",
  sky: "border-sky-400/30 bg-sky-500/10 text-sky-300",
  violet: "border-violet-400/30 bg-violet-500/10 text-violet-300",
  amber: "border-amber-400/30 bg-amber-500/10 text-amber-300",
  rose: "border-rose-400/30 bg-rose-500/10 text-rose-300",
  zinc: "border-white/15 bg-white/5 text-zinc-300",
  fuchsia: "border-fuchsia-400/30 bg-fuchsia-500/10 text-fuchsia-300",
};

const TONE_BAR: Record<Tone, string> = {
  emerald: "from-emerald-400 to-teal-300",
  sky: "from-sky-400 to-cyan-300",
  violet: "from-violet-400 to-indigo-300",
  amber: "from-amber-400 to-orange-300",
  rose: "from-rose-400 to-pink-300",
  zinc: "from-zinc-400 to-zinc-500",
  fuchsia: "from-fuchsia-400 to-pink-300",
};

export function Pill({
  tone = "zinc",
  children,
}: {
  tone?: Tone;
  children: React.ReactNode;
}) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-black ${TONE_BADGE[tone]}`}>
      {children}
    </span>
  );
}

export function MsgLine({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return (
    <p
      className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold leading-relaxed ${
        msg.ok
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
          : "border-rose-500/30 bg-rose-500/10 text-rose-300"
      }`}
    >
      {msg.text}
    </p>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone = "zinc",
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: Tone;
}) {
  return (
    <div className={`rounded-2xl border p-4 ${TONE_BADGE[tone]}`}>
      <p className="text-[10px] font-black uppercase tracking-wider opacity-70">{label}</p>
      <p className="mt-1 text-xl font-black leading-tight text-white sm:text-2xl">{value}</p>
      {hint && <p className="mt-1 text-[11px] font-bold leading-relaxed opacity-80">{hint}</p>}
    </div>
  );
}

export function Meter({ percent, tone = "emerald" }: { percent: number; tone?: Tone }) {
  const p = Math.min(100, Math.max(0, Number.isFinite(percent) ? percent : 0));
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
      <div
        className={`h-full rounded-full bg-gradient-to-l ${TONE_BAR[tone]} transition-all`}
        style={{ width: `${p}%` }}
      />
    </div>
  );
}

export function FeatureCard({
  id,
  num,
  title,
  icon,
  subtitle,
  badge,
  children,
}: {
  id: string;
  num: number;
  title: string;
  icon: string;
  subtitle: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      id={`saas-${id}`}
      className="scroll-mt-28 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.04] to-transparent"
    >
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 bg-black/20 px-5 py-4 sm:px-6">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06] text-xl">
            {icon}
          </span>
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-emerald-400">
              Module {String(num).padStart(2, "0")}
            </p>
            <h3 className="text-base font-extrabold text-white sm:text-lg">{title}</h3>
            <p className="mt-0.5 max-w-2xl text-[11px] leading-relaxed text-zinc-400">{subtitle}</p>
          </div>
        </div>
        {badge}
      </header>
      <div className="space-y-4 p-5 sm:p-6">{children}</div>
    </section>
  );
}

/** يعيد التصيير عند أي تغيير في مفاتيح منصة SaaS (ومنها تغييرات تبويب آخر). */
export function useSaasTick(): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const sync = () => setTick((t) => t + 1);
    window.addEventListener(OWNER_SAAS_EVENT, sync);
    window.addEventListener("owner-arch-updated", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(OWNER_SAAS_EVENT, sync);
      window.removeEventListener("owner-arch-updated", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return tick;
}

export function fmtNum(n: number, digits = 0): string {
  const v = Number(n);
  if (!Number.isFinite(v)) return "0";
  return v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function fmtDate(ms: number | null | undefined): string {
  if (!ms) return "—";
  try {
    return new Date(ms).toLocaleString("ar-EG", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return new Date(ms).toLocaleString();
  }
}

export function fmtDateShort(ms: number | null | undefined): string {
  if (!ms) return "—";
  try {
    return new Date(ms).toLocaleDateString("ar-EG", { year: "numeric", month: "2-digit", day: "2-digit" });
  } catch {
    return new Date(ms).toLocaleDateString();
  }
}

export function EmptyState({ icon = "📭", text }: { icon?: string; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/10 bg-black/20 px-4 py-7 text-center">
      <span className="text-2xl">{icon}</span>
      <p className="text-xs font-bold text-zinc-400">{text}</p>
    </div>
  );
}

export function ToggleRow({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-white/10 bg-black/20 px-3.5 py-2.5">
      <span>
        <span className="block text-xs font-bold text-zinc-200">{label}</span>
        {hint && <span className="mt-0.5 block text-[11px] text-zinc-500">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition ${
          checked ? "bg-emerald-500" : "bg-white/15"
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
            checked ? "start-0.5" : "start-[18px]"
          }`}
        />
      </button>
    </label>
  );
}
