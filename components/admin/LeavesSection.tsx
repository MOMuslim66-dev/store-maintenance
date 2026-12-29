"use client";

// صفحة الإجازات (نسخة مبسطة). أي خطأ في شكل أو أزرار الإجازات تلاقيه هنا،
// وأي خطأ في الحفظ أو الصلاحيات تلاقيه في lib/authStorage.ts

import React, { useState } from "react";
import {
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  StaffUser,
  canReviewLeaveRequest,
  cancelLeaveRequest,
  deleteLeaveRequest,
  quickToggleLeaveAccess,
  returnLeaveToPending,
  reviewLeaveRequest,
  submitLeaveRequest,
  updateLeaveRequest,
} from "@/lib/authStorage";

const LEAVE_TYPES: LeaveType[] = ["عارضة", "اعتيادية", "مرضية", "طارئة"];

const STATUS_META: Record<LeaveStatus, { label: string; className: string }> = {
  pending: { label: "قيد المراجعة", className: "bg-amber-500/15 text-amber-300" },
  approved: { label: "مقبولة", className: "bg-emerald-500/15 text-emerald-300" },
  rejected: { label: "مرفوضة", className: "bg-rose-500/15 text-rose-300" },
};

const FIELD =
  "mt-1 w-full rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2.5 text-sm text-white";
const CARD = "rounded-2xl border border-white/10 bg-[#12141a]";
const TIME_PATTERN = /\s*\(وقت:\s*([^)]*)\)/;
const TIME_PATTERN_ALL = /\s*\(وقت:\s*[^)]*\)/g;

function countDays(from: string, to: string): number {
  const diff = Date.parse(to) - Date.parse(from);
  return Number.isNaN(diff) || diff < 0 ? 0 : Math.round(diff / 86400000) + 1;
}

interface Props {
  currentUser: StaffUser;
  leaves: LeaveRequest[];
  isGM: boolean;
  canApprove: boolean;
  onChanged: () => void;
  showToast: (message: string) => void;
}

export default function LeavesSection({
  currentUser,
  leaves,
  isGM,
  canApprove,
  onChanged,
  showToast,
}: Props) {
  const [leaveType, setLeaveType] = useState<LeaveType>("عارضة");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [time, setTime] = useState("09:00");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<LeaveStatus | "all">("all");
  const [search, setSearch] = useState("");

  const myCode = currentUser.employeeCode.toUpperCase();
  const isMine = (lv: LeaveRequest) => lv.employeeCode.toUpperCase() === myCode;

  // المدير العام يشوف الكل، ومدير الفرع يشوف طلباته وطلبات موظفي فرعه، والموظف طلباته فقط
  const visible = leaves.filter(
    (lv) => isGM || isMine(lv) || (canApprove && canReviewLeaveRequest(currentUser, lv))
  );
  const query = search.trim().toLowerCase();
  const shown = visible
    .filter(
      (lv) =>
        (filter === "all" || lv.status === filter) &&
        (!query || `${lv.staffName} ${lv.employeeCode}`.toLowerCase().includes(query))
    )
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  const countByStatus = (status: LeaveStatus) =>
    visible.filter((l) => l.status === status).length;
  const year = String(new Date().getFullYear());
  const myApprovedDays = leaves
    .filter((l) => isMine(l) && l.status === "approved" && l.fromDate.startsWith(year))
    .reduce((sum, l) => sum + countDays(l.fromDate, l.toDate), 0);

  // زملاء من نفس الفرع إجازتهم (مقبولة أو منتظرة) في نفس الأيام
  const overlapsFor = (lv: LeaveRequest) =>
    leaves.filter(
      (o) =>
        o.id !== lv.id &&
        o.employeeCode !== lv.employeeCode &&
        o.branchId === lv.branchId &&
        o.status !== "rejected" &&
        o.fromDate <= lv.toDate &&
        o.toDate >= lv.fromDate
    );

  const resetForm = () => {
    setEditingId(null);
    setFrom("");
    setTo("");
    setReason("");
    setTime("09:00");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const endDate = to || from;
    if (!from || !endDate) {
      setMessage({ ok: false, text: "يرجى تحديد تاريخ الإجازة." });
      return;
    }
    if (endDate < from) {
      setMessage({ ok: false, text: "تاريخ النهاية يجب أن يكون بعد أو مساوياً للبداية." });
      return;
    }
    const cleanReason = reason.replace(TIME_PATTERN_ALL, "").trim();
    const fullReason = time
      ? `${cleanReason || "إجازة"} (وقت: ${time})`
      : cleanReason;
    const res = editingId
      ? updateLeaveRequest(editingId, currentUser, {
          leaveType,
          fromDate: from,
          toDate: endDate,
          reason: fullReason,
        })
      : submitLeaveRequest(currentUser, leaveType, from, endDate, fullReason);
    setMessage({ ok: res.ok, text: res.message });
    if (res.ok) {
      resetForm();
      onChanged();
    }
  };

  const startEdit = (lv: LeaveRequest) => {
    setEditingId(lv.id);
    setMessage(null);
    setLeaveType(lv.leaveType);
    setFrom(lv.fromDate);
    setTo(lv.toDate);
    setReason(lv.reason.replace(TIME_PATTERN_ALL, ""));
    setTime(lv.reason.match(TIME_PATTERN)?.[1]?.trim() ?? "");
  };

  const review = (id: string, status: LeaveStatus) => {
    const note = (notes[id] || "").trim();
    reviewLeaveRequest(id, status, currentUser, note);
    setNotes((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    onChanged();
    showToast(status === "approved" ? "تمت الموافقة على الإجازة." : "تم رفض الإجازة.");
  };

  const toggle = (id: string, open: boolean) => {
    if (open && !window.confirm("فتح الطلب هيرجعه للمراجعة من جديد. تكمل؟")) return;
    const res = quickToggleLeaveAccess(id, currentUser, open);
    onChanged();
    showToast(res.message);
  };

  const cancel = (id: string) => {
    if (!window.confirm("إلغاء الطلب نهائياً؟")) return;
    const res = cancelLeaveRequest(id, currentUser);
    onChanged();
    showToast(res.message);
  };

  const remove = (id: string) => {
    if (!window.confirm("حذف نهائي للطلب؟ لا يمكن استرجاعه.")) return;
    const res = deleteLeaveRequest(id, currentUser);
    onChanged();
    showToast(res.message);
  };

  const days = countDays(from, to || from);

  return (
    <section className="space-y-5">
      {/* شريط ملخص مختصر */}
      <div className={`${CARD} flex flex-wrap items-center gap-x-6 gap-y-3 p-4 text-xs`}>
        <span className="text-sm font-extrabold text-white">ملخص الإجازات</span>
        <span className="text-amber-300">
          قيد المراجعة: <b>{countByStatus("pending")}</b>
        </span>
        <span className="text-emerald-300">
          مقبولة: <b>{countByStatus("approved")}</b>
        </span>
        <span className="text-rose-300">
          مرفوضة: <b>{countByStatus("rejected")}</b>
        </span>
        <span className="text-zinc-300">
          أيام إجازتي المقبولة {year}:{" "}
          <b className="text-white">{myApprovedDays}</b>
        </span>
      </div>

      {/* نموذج طلب إجازة */}
      <form
        onSubmit={handleSubmit}
        className={`${CARD} grid grid-cols-1 gap-3 p-5 text-xs text-zinc-400 sm:grid-cols-2 lg:grid-cols-5`}
      >
        <h2 className="text-base font-extrabold text-white sm:col-span-2 lg:col-span-5">
          {editingId ? "تعديل طلب الإجازة" : "طلب إجازة جديد"}
        </h2>
        <label>
          نوع الإجازة
          <select
            value={leaveType}
            onChange={(e) => setLeaveType(e.target.value as LeaveType)}
            className={FIELD}
          >
            {LEAVE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label>
          من يوم
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className={FIELD}
            required
          />
        </label>
        <label>
          إلى يوم
          <input
            type="date"
            value={to}
            min={from}
            onChange={(e) => setTo(e.target.value)}
            className={FIELD}
          />
        </label>
        <label>
          الوقت
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className={FIELD}
          />
        </label>
        <label>
          السبب
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className={FIELD}
            required
          />
        </label>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-5">
          <button
            type="submit"
            className="rounded-full bg-white px-6 py-2.5 text-xs font-black text-zinc-950"
          >
            {editingId ? "تحديث" : "إرسال"}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-full border border-white/15 px-5 py-2.5 text-xs text-white"
            >
              تراجع
            </button>
          )}
          {days > 0 && <span>عدد الأيام: {days}</span>}
          {message && (
            <span
              className={`font-bold ${message.ok ? "text-emerald-300" : "text-rose-300"}`}
            >
              {message.text}
            </span>
          )}
        </div>
      </form>

      {/* فلاتر */}
      <div className="flex flex-wrap items-center gap-2">
        {(["all", "pending", "approved", "rejected"] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-full px-5 py-2 text-xs font-extrabold ${
              filter === key
                ? "bg-white text-zinc-950"
                : "border border-white/15 bg-[#12141a] text-zinc-300"
            }`}
          >
            {key === "all" ? "الكل" : STATUS_META[key].label}
          </button>
        ))}
        {canApprove && (
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالاسم أو الكود"
            className="rounded-full border border-white/15 bg-[#0b0c10] px-4 py-2 text-xs text-white"
          />
        )}
      </div>

      {shown.length === 0 && (
        <p className={`${CARD} p-6 text-center text-xs text-zinc-400`}>لا توجد طلبات.</p>
      )}

      {shown.map((lv) => {
        const mine = isMine(lv);
        const locked = lv.quickUnlockOverride === false;
        const reviewable = canApprove && canReviewLeaveRequest(currentUser, lv);
        const overlaps = reviewable && lv.status === "pending" ? overlapsFor(lv) : [];
        return (
          <article key={lv.id} className={`${CARD} space-y-3 p-4 text-xs`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <p className="text-sm font-extrabold text-white">
                  {lv.staffName} ({lv.employeeCode}) — {lv.leaveType}
                </p>
                <p className="text-zinc-300">
                  {lv.fromDate} ← {lv.toDate} • {countDays(lv.fromDate, lv.toDate)} يوم
                </p>
                <p className="text-zinc-400">{lv.reason}</p>
                <p className="text-zinc-500">تاريخ الطلب: {lv.createdAt}</p>
                {lv.reviewedBy && (
                  <p className="text-zinc-500">
                    المراجعة: {lv.reviewedBy} • {lv.reviewedAt}
                    {lv.reviewNote ? ` • ${lv.reviewNote}` : ""}
                  </p>
                )}
              </div>
              <span
                className={`rounded-full px-3 py-1 font-bold ${STATUS_META[lv.status].className}`}
              >
                {STATUS_META[lv.status].label}
                {locked ? " • مقفول" : ""}
              </span>
            </div>

            {overlaps.length > 0 && (
              <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-amber-200">
                تنبيه تعارض مع: {overlaps.map((o) => o.staffName).join("، ")}
              </p>
            )}

            {/* الإجراءات الأساسية */}
            <div className="flex flex-wrap items-center gap-2">
              {mine && lv.status === "pending" && !locked && (
                <>
                  <button
                    type="button"
                    onClick={() => startEdit(lv)}
                    className="rounded-lg border border-white/15 px-3 py-1.5 text-white"
                  >
                    تعديل
                  </button>
                  <button
                    type="button"
                    onClick={() => cancel(lv.id)}
                    className="rounded-lg border border-rose-500/35 px-3 py-1.5 text-rose-300"
                  >
                    إلغاء الطلب
                  </button>
                </>
              )}
              {reviewable && lv.status === "pending" && (
                <>
                  <input
                    type="text"
                    value={notes[lv.id] || ""}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [lv.id]: e.target.value }))
                    }
                    placeholder="ملاحظة (اختياري)"
                    className="rounded-lg border border-white/15 bg-[#0b0c10] px-3 py-1.5 text-white"
                  />
                  <button
                    type="button"
                    onClick={() => review(lv.id, "approved")}
                    className="rounded-lg bg-emerald-500 px-3 py-1.5 font-black text-zinc-950"
                  >
                    قبول
                  </button>
                  <button
                    type="button"
                    onClick={() => review(lv.id, "rejected")}
                    className="rounded-lg border border-rose-500/40 px-3 py-1.5 font-bold text-rose-300"
                  >
                    رفض
                  </button>
                </>
              )}
              {isGM && (
                <button
                  type="button"
                  onClick={() => remove(lv.id)}
                  className="rounded-lg bg-rose-500/20 px-3 py-1.5 font-bold text-rose-200"
                >
                  حذف نهائي
                </button>
              )}
            </div>

            {/* خيارات إضافية (مخفية لتقليل الزحمة) */}
            {(isGM || mine) && (
              <details className="text-zinc-400">
                <summary className="cursor-pointer select-none text-[11px] font-bold text-zinc-400 hover:text-white">
                  خيارات إضافية
                </summary>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {(locked || lv.status !== "pending") && (
                    <button
                      type="button"
                      onClick={() => toggle(lv.id, true)}
                      className="rounded-lg border border-emerald-500/40 px-3 py-1.5 text-emerald-300"
                    >
                      فتح / رجوع للمراجعة
                    </button>
                  )}
                  {!locked && (
                    <button
                      type="button"
                      onClick={() => toggle(lv.id, false)}
                      className="rounded-lg border border-white/15 px-3 py-1.5 text-zinc-300"
                    >
                      قفل الطلب
                    </button>
                  )}
                  {isGM && lv.status !== "pending" && (
                    <button
                      type="button"
                      onClick={() => {
                        returnLeaveToPending(
                          lv.id,
                          currentUser,
                          notes[lv.id] || "إرجاع للمراجعة"
                        );
                        onChanged();
                      }}
                      className="rounded-lg border border-amber-500/40 px-3 py-1.5 text-amber-300"
                    >
                      إرجاع للمراجعة
                    </button>
                  )}
                </div>
              </details>
            )}
          </article>
        );
      })}
    </section>
  );
}
