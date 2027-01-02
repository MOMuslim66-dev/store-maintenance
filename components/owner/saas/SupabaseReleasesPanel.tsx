"use client";

// لوحة المالك (Supabase) — تحديثات النظام (Release Notes):
// إنشاء إصدار جديد (Markdown) وتحديد المستهدفين (كل العملاء / خطة / عميل محدد)
// والأدوار المسموح لها بالقراءة (General Manager / Admin)، ثم النشر أو الحفظ كمسودة.
// القراءة في /admin محمية بـ RLS + دالة الفحص على السيرفر.

import React, { useCallback, useEffect, useState } from "react";
import { fetchOwnerReleases, publishAppRelease } from "@/lib/saas/actions";
import type { OwnerReleasesState, ReleaseRole, ReleaseScope } from "@/lib/saas/types";
import {
  BTN,
  BTN_GHOST,
  FIELD,
  LABEL,
  MsgLine,
  Pill,
  TEXTAREA,
  fmtNum,
  type Msg,
  type Tone,
} from "./SaasUi";

function fmtDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  try {
    return d.toLocaleString("ar-EG", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return d.toLocaleString();
  }
}

const SCOPE_LABEL: Record<ReleaseScope, string> = {
  all: "كل العملاء",
  plan: "عملاء خطة محددة",
  tenant: "عميل محدد",
};

const ROLE_LABEL: Record<ReleaseRole, string> = {
  general_manager: "المدير العام (General Manager)",
  admin: "أدمن (Admin)",
};

function scopeSummary(scope: ReleaseScope, plan: string | null, tenant: string | null): string {
  if (scope === "plan") return `خطة: ${plan || "—"}`;
  if (scope === "tenant") return `عميل: ${tenant || "—"}`;
  return "كل العملاء";
}

export default function SupabaseReleasesPanel() {
  const [state, setState] = useState<OwnerReleasesState | null>(null);
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  const [version, setVersion] = useState("");
  const [title, setTitle] = useState("");
  const [bodyMarkdown, setBodyMarkdown] = useState("");
  const [targetScope, setTargetScope] = useState<ReleaseScope>("all");
  const [targetPlan, setTargetPlan] = useState("");
  const [targetTenantId, setTargetTenantId] = useState("");
  const [roleGM, setRoleGM] = useState(true);
  const [roleAdmin, setRoleAdmin] = useState(true);
  const [publishNow, setPublishNow] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchOwnerReleases();
      setState(res);
    } catch {
      setState(null);
      setMsg({ ok: false, text: "تعذّر تحميل التحديثات من السيرفر." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const targetRoles: ReleaseRole[] = [];
    if (roleGM) targetRoles.push("general_manager");
    if (roleAdmin) targetRoles.push("admin");
    if (targetRoles.length === 0) {
      setMsg({ ok: false, text: "اختر دوراً واحداً على الأقل (Admin / General Manager)." });
      return;
    }
    setPublishing(true);
    try {
      const res = await publishAppRelease({
        version: version.trim(),
        title: title.trim(),
        bodyMarkdown: bodyMarkdown.trim(),
        targetScope,
        targetPlan: targetScope === "plan" ? targetPlan.trim() : undefined,
        targetTenantId: targetScope === "tenant" ? targetTenantId.trim() : undefined,
        targetRoles,
        publishNow,
      });
      setMsg({ ok: res.ok, text: res.message });
      if (res.ok) {
        setVersion("");
        setTitle("");
        setBodyMarkdown("");
        setTargetScope("all");
        setTargetPlan("");
        setTargetTenantId("");
        setRoleGM(true);
        setRoleAdmin(true);
        setPublishNow(true);
        await load();
      }
    } catch {
      setMsg({ ok: false, text: "تعذّر نشر التحديث على السيرفر." });
    } finally {
      setPublishing(false);
    }
  };

  const configured = state?.configured ?? true;
  const signedIn = Boolean(state?.authenticated && state?.isOwner);
  const releases = state?.releases || [];

  return (
    <section
      id="saas-supabase-releases"
      className="scroll-mt-28 overflow-hidden rounded-3xl border border-fuchsia-400/25 bg-gradient-to-b from-fuchsia-400/[0.06] to-transparent"
    >
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 bg-black/20 px-5 py-4 sm:px-6">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-fuchsia-400/25 bg-fuchsia-500/10 text-xl">
            📣
          </span>
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-fuchsia-400">
              Server Truth • Release Notes
            </p>
            <h3 className="text-base font-extrabold text-white sm:text-lg">نشر تحديثات النظام (Release Notes)</h3>
            <p className="mt-0.5 max-w-2xl text-[11px] leading-relaxed text-zinc-400">
              أنشئ تحديثاً وحدّد من يراه: كل العملاء، خطة معينة، أو عميل محدد — مع قصر القراءة على أدوار{" "}
              <strong className="text-zinc-200">Admin / General Manager</strong> فقط. تظهر التحديثات المنشورة في درج
              «تحديثات النظام» داخل <code className="font-mono text-[10px] text-fuchsia-300" dir="ltr">/admin</code> مع
              عداد غير المقروء وزر «تم الاطلاع»، بينما تُمنع القراءة تماماً من الواجهة العامة{" "}
              <code className="font-mono text-[10px] text-fuchsia-300" dir="ltr">/</code> عبر RLS.
            </p>
          </div>
        </div>
        <Pill tone={signedIn ? "emerald" : "amber"}>
          {signedIn ? `${fmtNum(releases.length)} تحديث` : configured ? "تحتاج جلسة Supabase" : "Supabase غير مُهيأ"}
        </Pill>
      </header>

      <div className="space-y-4 p-5 sm:p-6">
        {!configured && (
          <div className="rounded-xl border border-amber-400/25 bg-amber-500/[0.06] px-3.5 py-3 text-[11px] leading-relaxed text-amber-200">
            Supabase غير مُهيأ على السيرفر بعد؛ لن تظهر التحديثات في <code className="font-mono text-[10px]" dir="ltr">/admin</code>{" "}
            حتى ضبط متغيرات البيئة وتنفيذ SQL Migration.
          </div>
        )}
        {configured && state?.message && (
          <div className="rounded-xl border border-amber-400/25 bg-amber-500/[0.06] px-3.5 py-2.5 text-xs font-bold text-amber-200">
            {state.message}
          </div>
        )}

        <MsgLine msg={msg} />

        <form onSubmit={submit} className="space-y-3 rounded-2xl border border-white/10 bg-black/25 p-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-black text-white">إنشاء تحديث جديد</h4>
            <button type="button" onClick={() => void load()} disabled={loading} className={BTN_GHOST}>
              {loading ? "جاري التحديث..." : "تحديث القائمة"}
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={LABEL}>رقم الإصدار (version)</span>
              <input
                dir="ltr"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="v1.4.0"
                className={`${FIELD} font-mono text-xs`}
              />
            </label>
            <label className="block">
              <span className={LABEL}>عنوان التحديث</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="تحسينات الشحن والولاء"
                className={FIELD}
              />
            </label>
          </div>

          <label className="block">
            <span className={LABEL}>نص التحديث (Markdown)</span>
            <textarea
              value={bodyMarkdown}
              onChange={(e) => setBodyMarkdown(e.target.value)}
              placeholder={"## الجديد\n- إضافة ...\n\n## إصلاحات\n- حل مشكلة ..."}
              className={`${TEXTAREA} min-h-[140px] font-mono text-xs`}
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block">
              <span className={LABEL}>الفئة المستهدفة</span>
              <select
                value={targetScope}
                onChange={(e) => setTargetScope(e.target.value as ReleaseScope)}
                className={FIELD}
              >
                <option value="all">كل العملاء (all)</option>
                <option value="plan">عملاء خطة معينة (plan)</option>
                <option value="tenant">عميل محدد (tenant)</option>
              </select>
            </label>
            {targetScope === "plan" && (
              <label className="block">
                <span className={LABEL}>مفتاح الخطة (target_plan)</span>
                <input
                  dir="ltr"
                  value={targetPlan}
                  onChange={(e) => setTargetPlan(e.target.value)}
                  placeholder="pro"
                  className={`${FIELD} font-mono text-xs`}
                />
              </label>
            )}
            {targetScope === "tenant" && (
              <label className="block sm:col-span-2">
                <span className={LABEL}>Tenant ID المستهدف (UUID)</span>
                <input
                  dir="ltr"
                  value={targetTenantId}
                  onChange={(e) => setTargetTenantId(e.target.value)}
                  placeholder="00000000-0000-0000-0000-000000000000"
                  className={`${FIELD} font-mono text-xs`}
                />
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-white/10 bg-black/20 px-3.5 py-2.5 text-[11px] font-bold text-zinc-300">
            <span className="text-zinc-400">الأدوار المسموح لها بالقراءة:</span>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={roleGM}
                onChange={(e) => setRoleGM(e.target.checked)}
                className="h-4 w-4 accent-fuchsia-500"
              />
              {ROLE_LABEL.general_manager}
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={roleAdmin}
                onChange={(e) => setRoleAdmin(e.target.checked)}
                className="h-4 w-4 accent-fuchsia-500"
              />
              {ROLE_LABEL.admin}
            </label>
            <label className="ms-auto flex items-center gap-2 text-emerald-300">
              <input
                type="checkbox"
                checked={publishNow}
                onChange={(e) => setPublishNow(e.target.checked)}
                className="h-4 w-4 accent-emerald-500"
              />
              نشر فوري (بدون تحديد = حفظ كمسودة)
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button type="submit" disabled={publishing} className={BTN}>
              {publishing ? "جاري الحفظ..." : publishNow ? "نشر التحديث" : "حفظ كمسودة"}
            </button>
          </div>
        </form>

        <div className="space-y-2">
          <h4 className="text-xs font-black text-white">التحديثات المنشورة والمسودات ({fmtNum(releases.length)})</h4>
          {releases.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/10 bg-black/20 px-4 py-6 text-center text-xs font-bold text-zinc-500">
              {signedIn ? "لا توجد تحديثات بعد — أنشئ أول تحديث من النموذج أعلاه." : "سجّل الدخول بجلسة Owner لعرض التحديثات."}
            </p>
          ) : (
            <div className="space-y-2">
              {releases.map((rel) => {
                const published = Boolean(rel.published_at);
                const tone: Tone = published ? "emerald" : "amber";
                return (
                  <article key={rel.id} className="rounded-2xl border border-white/10 bg-black/25 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full border border-fuchsia-400/30 bg-fuchsia-500/10 px-2 py-0.5 font-mono text-[10px] font-black text-fuchsia-300" dir="ltr">
                            {rel.version}
                          </span>
                          <h5 className="text-sm font-extrabold text-white">{rel.title}</h5>
                        </div>
                        <p className="mt-1 text-[10px] font-bold text-zinc-500">
                          {SCOPE_LABEL[rel.target_scope]} • {scopeSummary(rel.target_scope, rel.target_plan, rel.target_tenant_id)} •{" "}
                          {rel.target_roles.map((r) => ROLE_LABEL[r] || r).join(" + ")}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <Pill tone={tone}>{published ? "منشور" : "مسودة"}</Pill>
                        <span className="text-[10px] font-bold text-zinc-500">
                          {published ? `نُشر: ${fmtDateTime(rel.published_at)}` : `أُنشئ: ${fmtDateTime(rel.created_at)}`}
                        </span>
                      </div>
                    </div>
                    {rel.body_markdown && (
                      <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-xl border border-white/10 bg-black/30 p-3 font-sans text-[11px] leading-relaxed text-zinc-300">
                        {rel.body_markdown}
                      </pre>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
