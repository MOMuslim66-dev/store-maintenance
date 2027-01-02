"use client";

// درج «تحديثات النظام» داخل /admin — يظهر فقط لأصحاب دور Admin / General Manager.
// البيانات تأتي من Supabase عبر Server Actions محمية بالجلسة + RLS:
// - app_releases: لا يمكن قراءتها إلا للتحديثات المنشورة والمستهدفة لهذا الدور/العميل
// - app_release_reads: كل مستخدم يقرأ/يكتب سجلاته فقط
// الواجهة العامة (/) لا تستورد هذا المكوّن ولا تستطيع قراءة الجداول (RLS + revoke anon).

import React from "react";
import { useCallback, useEffect, useState } from "react";
import {
  fetchAdminReleaseStateAction,
  markAdminReleaseReadAction,
  markAllAdminReleasesReadAction,
} from "@/lib/saas/actions";
import type { AdminRelease, AdminReleaseState } from "@/lib/saas/types";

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

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let index = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    const key = `${keyPrefix}-${index++}`;
    if (token.startsWith("**")) {
      nodes.push(
        <strong key={key} className="font-black text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("`")) {
      nodes.push(
        <code key={key} className="rounded bg-white/10 px-1 py-0.5 font-mono text-[10px] text-emerald-300" dir="ltr">
          {token.slice(1, -1)}
        </code>
      );
    } else {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (link && /^https?:\/\//i.test(link[2])) {
        nodes.push(
          <a
            key={key}
            href={link[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sky-300 underline"
          >
            {link[1]}
          </a>
        );
      } else {
        nodes.push(link ? link[1] : token);
      }
    }
    last = regex.lastIndex;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

/** عارض Markdown مبسّط وآمن (بدون dangerouslySetInnerHTML). */
function ReleaseMarkdown({ body }: { body: string }) {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let paragraph: string[] = [];
  let blockIndex = 0;

  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    const text = paragraph.join(" ");
    blocks.push(
      <p key={`p-${blockIndex++}`} className="text-[11px] leading-relaxed text-zinc-300">
        {renderInline(text, `p${blockIndex}`)}
      </p>
    );
    paragraph = [];
  };

  const flushList = () => {
    if (!list || list.items.length === 0) {
      list = null;
      return;
    }
    const items = list.items;
    const key = `l-${blockIndex++}`;
    if (list.ordered) {
      blocks.push(
        <ol key={key} className="ms-4 list-decimal space-y-1 text-[11px] leading-relaxed text-zinc-300">
          {items.map((item, idx) => (
            <li key={`${key}-${idx}`}>{renderInline(item, `${key}-${idx}`)}</li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={key} className="ms-4 list-disc space-y-1 text-[11px] leading-relaxed text-zinc-300">
          {items.map((item, idx) => (
            <li key={`${key}-${idx}`}>{renderInline(item, `${key}-${idx}`)}</li>
          ))}
        </ul>
      );
    }
    list = null;
  };

  const flushAll = () => {
    flushParagraph();
    flushList();
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushAll();
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      flushAll();
      const level = heading[1].length;
      const key = `h-${blockIndex++}`;
      if (level === 1) {
        blocks.push(
          <h4 key={key} className="text-base font-black text-white">
            {renderInline(heading[2], key)}
          </h4>
        );
      } else if (level === 2) {
        blocks.push(
          <h5 key={key} className="text-sm font-extrabold text-white">
            {renderInline(heading[2], key)}
          </h5>
        );
      } else {
        blocks.push(
          <h6 key={key} className="text-xs font-extrabold text-zinc-100">
            {renderInline(heading[2], key)}
          </h6>
        );
      }
      continue;
    }
    if (/^[-*_]{3,}$/.test(line)) {
      flushAll();
      blocks.push(<hr key={`hr-${blockIndex++}`} className="border-white/10" />);
      continue;
    }
    const unordered = /^[-*]\s+(.*)$/.exec(line);
    if (unordered) {
      flushParagraph();
      if (!list || list.ordered) {
        flushList();
        list = { ordered: false, items: [] };
      }
      list.items.push(unordered[1]);
      continue;
    }
    const ordered = /^\d+[.)]\s+(.*)$/.exec(line);
    if (ordered) {
      flushParagraph();
      if (!list || !list.ordered) {
        flushList();
        list = { ordered: true, items: [] };
      }
      list.items.push(ordered[1]);
      continue;
    }
    flushList();
    paragraph.push(line);
  }
  flushAll();

  if (blocks.length === 0) {
    return <p className="text-[11px] text-zinc-500">لا يوجد نص لهذا التحديث.</p>;
  }
  return <div className="space-y-2">{blocks}</div>;
}

export default function ReleaseNotesDrawer({ canView }: { canView: boolean }) {
  const [state, setState] = useState<AdminReleaseState | null>(null);
  const [open, setOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!canView) {
      setState(null);
      return;
    }
    try {
      const res = await fetchAdminReleaseStateAction();
      setState(res);
    } catch {
      setState(null);
    }
  }, [canView]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  if (!canView || !state || !state.allowed) return null;

  const unread = state.unreadCount;
  const unreadCountLabel =
    unread === 1 ? "تحديث واحد غير مقروء" : `${unread} تحديثات غير مقروءة`;

  const markRead = async (release: AdminRelease) => {
    setBusyId(release.id);
    setError("");
    try {
      const res = await markAdminReleaseReadAction(release.id);
      if (!res.ok) setError(res.message);
      await load();
    } catch {
      setError("تعذّر تسجيل الاطلاع — حاول مرة أخرى.");
    } finally {
      setBusyId(null);
    }
  };

  const markAll = async () => {
    setBusyId("__all__");
    setError("");
    try {
      const res = await markAllAdminReleasesReadAction();
      if (!res.ok) setError(res.message);
      await load();
    } catch {
      setError("تعذّر تحديد التحديثات كمقروءة.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      {unread > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-400/30 bg-sky-500/[0.08] px-4 py-3 text-xs font-bold text-sky-100">
          <span className="flex items-center gap-2">
            <span aria-hidden="true">🔔</span>
            <span>
              تحديثات النظام: لديك <strong className="font-black text-white">{unread}</strong> {unread === 1 ? "تحديث" : "تحديثات"} غير مقروءة.
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              void load();
            }}
            className="rounded-full bg-sky-400 px-4 py-1.5 text-[11px] font-black text-zinc-950 transition hover:bg-sky-300"
          >
            عرض التحديثات
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          setOpen(true);
          void load();
        }}
        aria-label="تحديثات النظام"
        className="fixed bottom-5 end-5 z-40 flex items-center gap-2 rounded-full border border-sky-400/40 bg-[#0d1014] px-4 py-2.5 text-xs font-black text-sky-100 shadow-2xl shadow-sky-950/60 transition hover:bg-[#141a20]"
      >
        <span aria-hidden="true">🔔</span>
        <span>تحديثات النظام</span>
        {unread > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-black text-white">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex" dir="rtl">
          <button
            type="button"
            aria-label="إغلاق تحديثات النظام"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="تحديثات النظام"
            className="relative ms-auto flex h-full w-full max-w-lg flex-col border-s border-white/10 bg-[#0d1014] shadow-2xl"
          >
            <header className="flex items-start justify-between gap-3 border-b border-white/10 bg-black/25 px-5 py-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-sky-400">
                  System Release Notes
                </p>
                <h2 className="mt-0.5 text-lg font-black text-white">تحديثات النظام</h2>
                <p className="mt-0.5 text-[11px] font-bold text-zinc-400">
                  {state.configured === false
                    ? "Supabase غير مُهيأ بعد على السيرفر."
                    : unread > 0
                      ? `${unreadCountLabel} — اضغط «تم الاطلاع» بعد قراءة كل تحديث.`
                      : "كل التحديثات تمت قراءتها."}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {unread > 0 && (
                  <button
                    type="button"
                    disabled={busyId === "__all__"}
                    onClick={() => void markAll()}
                    className="rounded-full border border-white/15 px-3 py-1.5 text-[10px] font-bold text-zinc-200 transition hover:bg-white/10 disabled:opacity-40"
                  >
                    {busyId === "__all__" ? "..." : "تحديد الكل كمقروء"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="إغلاق"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-sm font-bold text-zinc-300 transition hover:bg-white/10"
                >
                  ✕
                </button>
              </div>
            </header>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {error && (
                <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-[11px] font-bold text-rose-300">
                  {error}
                </p>
              )}

              {state.releases.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 px-4 py-10 text-center text-xs font-bold text-zinc-500">
                  {state.configured === false
                    ? "لم يتم ضبط اتصال Supabase بعد؛ لن تظهر تحديثات النظام حتى يتم إعداد السيرفر."
                    : "لا توجد تحديثات منشورة موجهة لك حالياً."}
                </div>
              ) : (
                state.releases.map((release) => {
                  const isUnread = !release.read_at;
                  return (
                    <article
                      key={release.id}
                      className={`space-y-2.5 rounded-2xl border p-4 ${
                        isUnread
                          ? "border-sky-400/35 bg-sky-500/[0.06]"
                          : "border-white/10 bg-black/25"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="rounded-full border border-sky-400/30 bg-sky-500/10 px-2 py-0.5 font-mono text-[10px] font-black text-sky-300"
                              dir="ltr"
                            >
                              {release.version}
                            </span>
                            {isUnread && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-black text-rose-300">
                                <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                                جديد
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1 text-sm font-extrabold text-white">{release.title}</h3>
                        </div>
                        <span className="shrink-0 text-[10px] font-bold text-zinc-500">
                          {fmtDateTime(release.published_at)}
                        </span>
                      </div>

                      <ReleaseMarkdown body={release.body_markdown} />

                      <div className="flex items-center justify-end border-t border-white/10 pt-2.5">
                        {isUnread ? (
                          <button
                            type="button"
                            disabled={busyId === release.id}
                            onClick={() => void markRead(release)}
                            className="rounded-full bg-emerald-500 px-4 py-1.5 text-[11px] font-black text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-40"
                          >
                            {busyId === release.id ? "جاري التسجيل..." : "تم الاطلاع"}
                          </button>
                        ) : (
                          <span className="text-[10px] font-bold text-emerald-300">
                            ✓ تم الاطلاع في {fmtDateTime(release.read_at)}
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
