"use client";

// واجهات وحدات المالك المعمارية (7–15):
// مركز النسخ الاحتياطي • المستأجر والميزات • مصمم اللوحة • رادار الأخطاء والتخزين •
// الويبهوكس • التراخيص والحصص • القواعد وقوالب الطباعة • الدعم وسجل التغييرات • الحوكمة والأمان.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  APP_VERSION,
  CHANGELOG,
  FEATURE_FLAG_DEFS,
  LICENSE_PLANS,
  RBAC_PERMISSIONS,
  RBAC_ROLES,
  WEBHOOK_EVENTS,
  activateLicenseKey,
  addWebhook,
  buildReceiptHtml,
  checkApiIntegrity,
  clearUiErrors,
  createSnapshot,
  deleteSnapshot,
  enqueueWebhookEvent,
  exportSettingsBundle,
  formatBytes,
  formatIssueReport,
  getChangelogSeenVersion,
  getDiagnosticsBundle,
  getFeatureFlags,
  getHiddenOwnerWidgets,
  getLicense,
  getMigrationInfo,
  getOwnerLayout,
  getPrintTemplate,
  getQuotaRows,
  getRbacMatrix,
  getRules,
  getSecurityPolicy,
  getStorageUsage,
  getSupportTickets,
  getTenant,
  getUiErrors,
  getWebhookDeliveries,
  getWebhooks,
  importSettingsBundle,
  listSnapshots,
  markChangelogSeen,
  markMigrationCheckpoint,
  removeWebhook,
  resetLicenseToTrial,
  revokeAllStaffSessions,
  resetOwnerLayout,
  resetOwnerWidgets,
  resetRbacMatrix,
  restoreSnapshot,
  retryDelivery,
  runLocalIntegrityChecks,
  saveOwnerLayout,
  savePrintTemplate,
  setOwnerWidgetHidden,
  saveRulesFromJson,
  saveSecurityPolicy,
  saveTenant,
  setFeatureFlags,
  setRbacPermission,
  setSupportTicketStatus,
  submitSupportTicket,
  toggleWebhook,
  validateRulesJson,
  type FeatureFlagKey,
  type IntegrityCheck,
  type RbacPermission,
  type RbacRole,
  type SnapshotMeta,
  type TenantSettings,
  type WebhookDelivery,
} from "@/lib/owner/architecture";
import {
  OWNER_WIDGET_DEFS,
  type OwnerWidgetId,
} from "@/lib/owner/architecture";
import {
  clearAllCustomerAccounts,
  deleteCustomerAccount,
  getCustomers,
  setCustomerPasswordById,
} from "@/lib/customerAuth";
import { getOrdersByCustomer } from "@/lib/ordersStorage";

const CARD = "space-y-4 rounded-2xl border border-white/10 bg-[#12141a] p-5 sm:p-6";
const SUB = "space-y-3 rounded-xl border border-white/10 bg-black/20 p-4";
const FIELD =
  "mt-1 w-full rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2.5 text-sm text-white outline-none focus:border-white/40";
const LABEL = "block text-[11px] font-bold text-zinc-400";
const BTN = "rounded-full bg-white px-4 py-2 text-xs font-black text-zinc-950 disabled:opacity-40";
const BTN_GHOST = "rounded-full border border-white/15 px-4 py-2 text-xs font-bold text-white disabled:opacity-40";
const SMALL_BTN = "rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-white/10 disabled:opacity-30";
const TEXTAREA = `${FIELD} min-h-[110px] font-mono text-xs leading-relaxed`;

type Msg = { ok: boolean; text: string } | null;

function MsgLine({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return (
    <p className={`text-xs font-bold ${msg.ok ? "text-emerald-300" : "text-rose-300"}`}>{msg.text}</p>
  );
}

function StatusDot({ status }: { status: IntegrityCheck["status"] }) {
  const cls =
    status === "ok"
      ? "bg-emerald-400"
      : status === "warn"
        ? "bg-amber-400"
        : "bg-rose-500";
  return <span className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${cls}`} />;
}

/* ============================ 7) مركز النسخ الاحتياطي ============================ */

function BackupCenterWidget() {
  const [checks, setChecks] = useState<IntegrityCheck[]>([]);
  const [snapshots, setSnapshots] = useState<SnapshotMeta[]>([]);
  const [label, setLabel] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const [apiBusy, setApiBusy] = useState(false);

  const refresh = useCallback(() => {
    setChecks(runLocalIntegrityChecks());
    setSnapshots(listSnapshots());
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(refresh, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  const migration = useMemo(() => getMigrationInfo(), []);

  const handleCreate = () => {
    const res = createSnapshot(label);
    setMsg({ ok: res.ok, text: res.message });
    setLabel("");
    refresh();
  };

  const handleRestore = (meta: SnapshotMeta) => {
    if (!window.confirm(`استعادة «${meta.label}»؟ سيتم استبدال كل بيانات المتجر والإدارة الحالية ببيانات النسخة.`)) return;
    const res = restoreSnapshot(meta.id);
    setMsg({ ok: res.ok, text: res.message });
    refresh();
  };

  const handleDelete = (meta: SnapshotMeta) => {
    if (!window.confirm(`حذف السنابشات «${meta.label}» نهائيًا؟`)) return;
    deleteSnapshot(meta.id);
    refresh();
  };

  const handleApiCheck = async () => {
    setApiBusy(true);
    const api = await checkApiIntegrity();
    setChecks((prev) => [...prev.filter((c) => c.id !== "api"), api]);
    setApiBusy(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400">
        <span className="rounded-full border border-white/15 px-3 py-1">
          إصدار المخطط: <b className="text-white">v{migration.schemaVersion}</b>
        </span>
        <span className="rounded-full border border-white/15 px-3 py-1">
          آخر فحص ترحيل: <b className="text-white">{migration.lastMigrationAt ? new Date(migration.lastMigrationAt).toLocaleString("ar-EG") : "لم يُسجَّل"}</b>
        </span>
        <button type="button" onClick={() => { markMigrationCheckpoint(); refresh(); setMsg({ ok: true, text: "تم تسجيل نقطة فحص الترحيل." }); }} className={SMALL_BTN}>
          تسجيل نقطة فحص
        </button>
      </div>

      <div className={SUB}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-extrabold text-zinc-200">فحص السلامة (JSON • التخزين • المخطط • المفاتيح)</p>
          <button type="button" onClick={handleApiCheck} disabled={apiBusy} className={SMALL_BTN}>
            {apiBusy ? "جاري فحص الـ API..." : "فحص اتصال API"}
          </button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {checks.map((c) => (
            <div key={c.id} className="flex items-start gap-2.5 rounded-lg border border-white/5 bg-white/[0.02] p-2.5 text-xs">
              <span className="mt-1"><StatusDot status={c.status} /></span>
              <div>
                <p className="font-bold text-zinc-200">{c.label}</p>
                <p className="text-[11px] text-zinc-500">{c.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={SUB}>
        <p className="text-xs font-extrabold text-zinc-200">سنابشات كاملة (تُحفظ آخر 5 نسخ داخل المتصفح)</p>
        <div className="flex flex-wrap gap-2">
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="اسم النسخة (اختياري) — مثال: قبل تحديث الأسعار"
            className={`${FIELD} mt-0 min-w-[220px] flex-1`}
          />
          <button type="button" onClick={handleCreate} className={BTN}>
            حفظ سنابشات الآن
          </button>
        </div>
        <MsgLine msg={msg} />
        <div className="space-y-2">
          {snapshots.length === 0 && <p className="text-xs text-zinc-500">لا توجد نسخ محفوظة بعد.</p>}
          {snapshots.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs">
              <div>
                <p className="font-bold text-white">{s.label}</p>
                <p className="text-[11px] text-zinc-500">
                  {s.createdAt} • {s.keysCount} مفتاح • {formatBytes(s.bytes)}
                </p>
              </div>
              <div className="flex gap-1.5">
                <button type="button" onClick={() => handleRestore(s)} className={SMALL_BTN}>
                  استعادة
                </button>
                <button type="button" onClick={() => handleDelete(s)} className={`${SMALL_BTN} border-rose-500/40 text-rose-300`}>
                  حذف
                </button>
              </div>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-zinc-500">
          السنابشات يستثني جلسات الدخول وكلمات السر المشفّرة، فلا يمكن سرقة الدخول من النسخة.
        </p>
      </div>
    </div>
  );
}

/* ============================ 8) المستأجر + الميزات ============================ */

function PlatformWidget() {
  const [tenant, setTenant] = useState<TenantSettings>(() => getTenant());
  const [flags, setFlags] = useState(() => getFeatureFlags());
  const [msg, setMsg] = useState<Msg>(null);
  const [importText, setImportText] = useState("");

  const saveBrand = (e: React.FormEvent) => {
    e.preventDefault();
    const saved = saveTenant(tenant);
    setTenant(saved);
    setMsg({ ok: true, text: "تم حفظ إعدادات العلامة والمستأجر." });
  };

  const toggleFlag = (key: FeatureFlagKey) => {
    const next = setFeatureFlags({ [key]: !flags[key] });
    setFlags(next);
    setMsg({ ok: true, text: "تم تحديث مفاتيح الميزات." });
  };

  const handleExport = () => {
    const text = exportSettingsBundle();
    setImportText(text);
    try {
      void navigator.clipboard?.writeText(text);
      setMsg({ ok: true, text: "تم نسخ حزمة الإعدادات (JSON) للحافظة." });
    } catch {
      setMsg({ ok: true, text: "تم توليد حزمة الإعدادات بالأسفل." });
    }
  };

  const handleImport = () => {
    const res = importSettingsBundle(importText);
    setMsg({ ok: res.ok, text: res.message });
    if (res.ok) {
      setTenant(getTenant());
      setFlags(getFeatureFlags());
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={saveBrand} className={SUB}>
        <p className="text-xs font-extrabold text-zinc-200">هوية العلامة / White-label (Multi-tenant)</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className={LABEL}>
            اسم مساحة العمل
            <input value={tenant.workspaceName} onChange={(e) => setTenant({ ...tenant, workspaceName: e.target.value })} className={FIELD} />
          </label>
          <label className={LABEL}>
            معرّف المستأجر (tenant_id)
            <input value={tenant.tenantId} onChange={(e) => setTenant({ ...tenant, tenantId: e.target.value })} className={`${FIELD} font-mono`} />
          </label>
          <label className={LABEL}>
            الخط
            <select
              value={tenant.brand.fontFamily}
              onChange={(e) => setTenant({ ...tenant, brand: { ...tenant.brand, fontFamily: e.target.value } })}
              className={FIELD}
            >
              {["cairo", "tajawal", "almarai", "amiri", "changa", "poppins", "inter"].map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </label>
          <label className={LABEL}>
            اللون الأساسي
            <div className="mt-1 flex items-center gap-2">
              <input type="color" value={tenant.brand.primaryColor} onChange={(e) => setTenant({ ...tenant, brand: { ...tenant.brand, primaryColor: e.target.value } })} className="h-10 w-14 rounded-lg border border-white/15 bg-transparent" />
              <input value={tenant.brand.primaryColor} onChange={(e) => setTenant({ ...tenant, brand: { ...tenant.brand, primaryColor: e.target.value } })} className={`${FIELD} mt-0 flex-1 font-mono`} />
            </div>
          </label>
          <label className={LABEL}>
            لون التمييز
            <div className="mt-1 flex items-center gap-2">
              <input type="color" value={tenant.brand.accentColor} onChange={(e) => setTenant({ ...tenant, brand: { ...tenant.brand, accentColor: e.target.value } })} className="h-10 w-14 rounded-lg border border-white/15 bg-transparent" />
              <input value={tenant.brand.accentColor} onChange={(e) => setTenant({ ...tenant, brand: { ...tenant.brand, accentColor: e.target.value } })} className={`${FIELD} mt-0 flex-1 font-mono`} />
            </div>
          </label>
          <label className={LABEL}>
            رابط الشعار (اختياري)
            <input value={tenant.brand.logoUrl} onChange={(e) => setTenant({ ...tenant, brand: { ...tenant.brand, logoUrl: e.target.value } })} placeholder="https://..." className={FIELD} />
          </label>
          <label className={LABEL}>
            بادئة الفاتورة
            <input value={tenant.brand.invoicePrefix} onChange={(e) => setTenant({ ...tenant, brand: { ...tenant.brand, invoicePrefix: e.target.value } })} className={`${FIELD} font-mono`} />
          </label>
          <label className={LABEL}>
            بادئة التذكرة
            <input value={tenant.brand.ticketPrefix} onChange={(e) => setTenant({ ...tenant, brand: { ...tenant.brand, ticketPrefix: e.target.value } })} className={`${FIELD} font-mono`} />
          </label>
          <label className={LABEL}>
            بادئة الطلب
            <input value={tenant.brand.orderPrefix} onChange={(e) => setTenant({ ...tenant, brand: { ...tenant.brand, orderPrefix: e.target.value } })} className={`${FIELD} font-mono`} />
          </label>
        </div>
        <div className="flex items-center gap-3">
          <button type="submit" className={BTN}>حفظ هوية العلامة</button>
          <MsgLine msg={msg} />
        </div>
      </form>

      <div className={SUB}>
        <p className="text-xs font-extrabold text-zinc-200">مفاتيح الميزات (تشغيل/إيقاف الوحدات حسب الخطة)</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {FEATURE_FLAG_DEFS.map((def) => (
            <label key={def.key} className="flex cursor-pointer items-start gap-3 rounded-lg border border-white/10 bg-white/[0.02] p-3 text-xs">
              <input type="checkbox" checked={flags[def.key]} onChange={() => toggleFlag(def.key)} className="mt-0.5 h-4 w-4 accent-emerald-400" />
              <span>
                <span className="block font-bold text-white">{def.label}</span>
                <span className="block text-[11px] text-zinc-500">{def.description}</span>
              </span>
            </label>
          ))}
        </div>
        <p className="text-[11px] text-zinc-500">
          تعطيل «المتجر الإلكتروني» أو «تتبع الصيانة» يخفي التبويب المقابل من واجهة العملاء فورًا. باقي المفاتيح تتحكم في ظهور وحدات لوحة المالك.
        </p>
      </div>

      <div className={SUB}>
        <p className="text-xs font-extrabold text-zinc-200">تصدير / استيراد حزمة الإعدادات (JSON)</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleExport} className={BTN_GHOST}>تصدير (توليد + نسخ)</button>
          <button type="button" onClick={handleImport} disabled={!importText.trim()} className={BTN}>استيراد من النص</button>
        </div>
        <textarea
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
          placeholder='الصق هنا حزمة الإعدادات JSON ثم اضغط "استيراد من النص"'
          className={TEXTAREA}
          dir="ltr"
        />
        <MsgLine msg={msg} />
      </div>
    </div>
  );
}

/* ============================ 9) مصمم لوحة المالك ============================ */

function LayoutWidget() {
  const [layout, setLayout] = useState<OwnerWidgetId[]>(() => getOwnerLayout());
  const [hidden, setHidden] = useState<OwnerWidgetId[]>(() => getHiddenOwnerWidgets());
  const [preview, setPreview] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [msg, setMsg] = useState<Msg>(null);

  const persist = (next: OwnerWidgetId[]) => {
    setLayout(next);
    saveOwnerLayout(next);
  };

  const toggleHidden = (id: OwnerWidgetId) => {
    // لا يمكن إخفاء «مصمم لوحة المالك» نفسه وإلا فقدنا وسيلة إظهار باقي الودجات.
    if (id === "layout") {
      setMsg({ ok: false, text: "لا يمكن إخفاء مصمم لوحة المالك نفسه." });
      return;
    }
    const next = setOwnerWidgetHidden(id, !hidden.includes(id));
    setHidden(next);
    setMsg({ ok: true, text: "تم تحديث ظهور الودجات." });
  };

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= layout.length) return;
    const next = [...layout];
    [next[idx], next[target]] = [next[target], next[idx]];
    persist(next);
    setMsg({ ok: true, text: "تم حفظ الترتيب." });
  };

  const previewWidth = preview === "desktop" ? "100%" : preview === "tablet" ? "640px" : "360px";
  const previewCols = preview === "desktop" ? 2 : 1;
  const meta = (id: OwnerWidgetId) =>
    OWNER_WIDGET_DEFS.find((w) => w.id === id)?.label ?? id;

  return (
    <div className="space-y-4">
      <div className={SUB}>
        <p className="text-xs font-extrabold text-zinc-200">ترتيب ودجات لوحة المالك (تفعيل/إخفاء + إعادة ترتيب)</p>
        <div className="space-y-2">
          {layout.map((id, idx) => (
            <div key={id} className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs">
              <label className="flex cursor-pointer items-center gap-2 text-zinc-200">
                <input
                  type="checkbox"
                  checked={!hidden.includes(id)}
                  disabled={id === "layout"}
                  onChange={() => toggleHidden(id)}
                  className="h-4 w-4 accent-emerald-400 disabled:opacity-40"
                />
                <span className="font-mono text-zinc-500">#{idx + 1}</span>
                <span className={hidden.includes(id) ? "text-zinc-500 line-through" : ""}>{meta(id)}</span>
              </label>
              <span className="flex gap-1.5">
                <button type="button" disabled={idx === 0} onClick={() => move(idx, -1)} className={SMALL_BTN}>▲ أعلى</button>
                <button type="button" disabled={idx === layout.length - 1} onClick={() => move(idx, 1)} className={SMALL_BTN}>▼ أسفل</button>
              </span>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              resetOwnerLayout();
              resetOwnerWidgets();
              setLayout(getOwnerLayout());
              setHidden(getHiddenOwnerWidgets());
              setMsg({ ok: true, text: "تمت استعادة الترتيب والظهور الافتراضي." });
            }}
            className={BTN_GHOST}
          >
            استعادة الترتيب الافتراضي
          </button>
          <MsgLine msg={msg} />
        </div>
      </div>

      <div className={SUB}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-extrabold text-zinc-200">معاينة اللوحة حسب المقاس</p>
          <div className="flex gap-1.5">
            {(["desktop", "tablet", "mobile"] as const).map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => setPreview(size)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                  preview === size ? "bg-white text-zinc-950" : "border border-white/15 text-zinc-300"
                }`}
              >
                {size === "desktop" ? "كمبيوتر" : size === "tablet" ? "تابلت" : "موبايل"}
              </button>
            ))}
          </div>
        </div>
        <div className="mx-auto rounded-2xl border border-dashed border-white/15 bg-black/30 p-3 transition-all" style={{ maxWidth: previewWidth }}>
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${previewCols}, minmax(0, 1fr))` }}>
            {layout.filter((id) => !hidden.includes(id)).map((id) => (
              <div key={id} className="rounded-xl border border-white/10 bg-[#12141a] px-3 py-4 text-center text-[11px] font-bold text-zinc-300">
                {meta(id)}
              </div>
            ))}
          </div>
        </div>
        <p className="text-[11px] text-zinc-500">
          المعاينة تقديرية حسب عرض الشاشة (كمبيوتر: عمودان • تابلت/موبايل: عمود واحد). الترتيب يُطبَّق على تبويب «التشغيل اليومي».
        </p>
      </div>
    </div>
  );
}

/* ============================ 10) رادار الأخطاء + التخزين + الترحيل ============================ */

function ErrorsStorageWidget() {
  const [errors, setErrors] = useState(() => getUiErrors());
  const [usage, setUsage] = useState(() => getStorageUsage());
  const [report, setReport] = useState("");
  const [copied, setCopied] = useState(false);

  const refresh = useCallback(() => {
    setErrors(getUiErrors());
    setUsage(getStorageUsage());
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(refresh, 0);
    const handler = () => refresh();
    window.addEventListener("owner-errors-updated", handler);
    window.addEventListener("owner-arch-updated", handler);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("owner-errors-updated", handler);
      window.removeEventListener("owner-arch-updated", handler);
    };
  }, [refresh]);

  const migration = useMemo(() => getMigrationInfo(), []);
  const diag = useMemo(() => getDiagnosticsBundle(), []);

  const handleGenerateReport = () => {
    const text = formatIssueReport();
    setReport(text);
    try {
      void navigator.clipboard?.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // تجاهل
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={SUB}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-extrabold text-zinc-200">رادار أخطاء الواجهة ({errors.length})</p>
            <div className="flex gap-1.5">
              <button type="button" onClick={handleGenerateReport} className={SMALL_BTN}>
                {copied ? "تم نسخ التقرير ✓" : "توليد ونسخ تقرير مشكلة"}
              </button>
              <button type="button" onClick={() => { clearUiErrors(); refresh(); }} className={`${SMALL_BTN} border-rose-500/40 text-rose-300`}>
                مسح الأخطاء
              </button>
            </div>
          </div>
          <div className="max-h-52 space-y-1.5 overflow-auto">
            {errors.length === 0 && <p className="text-xs text-zinc-500">لا توجد أخطاء مسجّلة. رادار الأخطاء يراقب أخطاء JavaScript وفشل الشبكة (5xx) تلقائيًا.</p>}
            {errors.map((e) => (
              <div key={e.id} className="rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2 text-[11px]">
                <p className="font-bold text-rose-300">{e.message} <span className="text-zinc-500">×{e.count}</span></p>
                <p className="text-zinc-500">[{e.kind}] {e.route || "—"} {e.source ? `• ${e.source}` : ""} • {e.at}</p>
              </div>
            ))}
          </div>
          {report && (
            <pre className="max-h-40 overflow-auto rounded-lg border border-white/10 bg-black/40 p-2.5 text-[10px] whitespace-pre-wrap text-zinc-300">
              {report}
            </pre>
          )}
        </div>

        <div className={SUB}>
          <p className="text-xs font-extrabold text-zinc-200">مراقبة حجم التخزين المحلي</p>
          <p className="text-xs text-zinc-300">
            {formatBytes(usage.totalBytes)} من ~{formatBytes(usage.quotaBytes)} ({usage.usedPct}%)
          </p>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full rounded-full ${usage.usedPct >= 90 ? "bg-rose-500" : usage.usedPct >= 70 ? "bg-amber-400" : "bg-emerald-400"}`}
              style={{ width: `${Math.min(100, usage.usedPct)}%` }}
            />
          </div>
          <div className="max-h-36 space-y-1 overflow-auto">
            {usage.keys.slice(0, 10).map((k) => (
              <div key={k.key} className="flex items-center justify-between gap-2 text-[11px]">
                <span className="truncate font-mono text-zinc-400" dir="ltr">{k.key}</span>
                <span className="shrink-0 font-bold text-zinc-300">{formatBytes(k.bytes)}</span>
              </div>
            ))}
          </div>

          <div className="mt-3 border-t border-white/10 pt-3">
            <p className="mb-1.5 text-xs font-extrabold text-zinc-200">نسبة الترحيل من localStorage إلى API</p>
            <p className="text-xs text-zinc-300">
              {migration.migratedModules} / {migration.totalModules} وحدة ({migration.ratioPct}%) • المخطط v{migration.schemaVersion}
            </p>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-sky-400" style={{ width: `${migration.ratioPct}%` }} />
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1 text-[10px] text-zinc-500">
              {migration.modules.map((m) => (
                <span key={m.key}>{m.label}: <b className={m.source === "api" ? "text-emerald-300" : "text-zinc-400"}>{m.source === "api" ? "API" : "محلي"}</b></span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className={SUB}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-extrabold text-zinc-200">بيانات التشخيص السريعة</p>
          <span className="rounded-full border border-white/15 px-3 py-1 text-[11px] text-zinc-400">
            الإصدار <b className="text-white">v{diag.version}</b> • الخطة <b className="text-white">{LICENSE_PLANS[getLicense().plan].label}</b>
          </span>
        </div>
      </div>
    </div>
  );
}

/* ============================ 11) Webhooks / Outbox ============================ */

function WebhooksWidget() {
  const [hooks, setHooks] = useState(() => getWebhooks());
  const [deliveries, setDeliveries] = useState<WebhookDelivery[]>(() => getWebhookDeliveries());
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [secret, setSecret] = useState("");
  const [events, setEvents] = useState<string[]>(["*"]);
  const [msg, setMsg] = useState<Msg>(null);
  const [busyId, setBusyId] = useState("");
  const [openId, setOpenId] = useState("");

  const refresh = useCallback(() => {
    setHooks(getWebhooks());
    setDeliveries(getWebhookDeliveries());
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(refresh, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  const toggleEvent = (ev: string) => {
    setEvents((prev) => (prev.includes(ev) ? prev.filter((x) => x !== ev) : [...prev, ev]));
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addWebhook({ name, url, secret, events });
    setMsg({ ok: res.ok, text: res.message });
    if (res.ok) {
      setName("");
      setUrl("");
      setSecret("");
      setEvents(["*"]);
      refresh();
    }
  };

  const handleTest = async () => {
    const count = await enqueueWebhookEvent("order.created", {
      test: true,
      orderNumber: `TEST-${Date.now()}`,
      total: 100,
      note: "حدث تجريبي من لوحة المالك",
    });
    setMsg(
      count > 0
        ? { ok: true, text: `تم إضافة ${count} عملية تسليم للـ Outbox. اضغط «إرسال/إعادة محاولة» لتنفيذ التسليم.` }
        : { ok: false, text: "لا يوجد ويبهوك مفعّل مشترك في حدث order.created." }
    );
    refresh();
  };

  const handleRetry = async (id: string) => {
    setBusyId(id);
    const updated = await retryDelivery(id);
    setBusyId("");
    if (updated) {
      setMsg({
        ok: updated.status === "delivered",
        text:
          updated.status === "delivered"
            ? `تم التسليم بنجاح (HTTP ${updated.lastStatus ?? 200}).`
            : `فشل التسليم: ${updated.lastError || `HTTP ${updated.lastStatus ?? "?"}`}`,
      });
    }
    refresh();
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleAdd} className={SUB}>
        <p className="text-xs font-extrabold text-zinc-200">إضافة Webhook (توقيع HMAC-SHA256 على كل طلب)</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className={LABEL}>
            الاسم
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: Zapier / Make / ERP" className={FIELD} />
          </label>
          <label className={LABEL}>
            الرابط (https://...)
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com/webhook" className={`${FIELD} font-mono`} dir="ltr" />
          </label>
          <label className={LABEL}>
            السر المشترك (اختياري)
            <input value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="secret" className={`${FIELD} font-mono`} dir="ltr" />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          {WEBHOOK_EVENTS.map((ev) => (
            <label key={ev} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 px-3 py-1 text-[11px] text-zinc-300">
              <input type="checkbox" checked={events.includes(ev)} onChange={() => toggleEvent(ev)} className="accent-emerald-400" />
              <span className="font-mono">{ev}</span>
            </label>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className={BTN}>إضافة الويبهوك</button>
          <button type="button" onClick={handleTest} className={BTN_GHOST}>إرسال حدث تجريبي (order.created)</button>
        </div>
        <MsgLine msg={msg} />
      </form>

      <div className={SUB}>
        <p className="text-xs font-extrabold text-zinc-200">الويبهوكس المسجّلة ({hooks.length})</p>
        {hooks.length === 0 && <p className="text-xs text-zinc-500">لا توجد ويبهوكس. أضف واحدًا لبدء إرسال أحداث الطلبات والتذاكر والمصروفات.</p>}
        <div className="space-y-2">
          {hooks.map((h) => (
            <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs">
              <div className="min-w-0">
                <p className="font-bold text-white">{h.name} <span className={h.active ? "text-emerald-300" : "text-zinc-500"}>• {h.active ? "مفعّل" : "موقوف"}</span></p>
                <p className="truncate font-mono text-[11px] text-zinc-500" dir="ltr">{h.url}</p>
                <p className="text-[11px] text-zinc-500">الأحداث: {h.events.join(", ")} • {h.createdAt}</p>
              </div>
              <div className="flex gap-1.5">
                <button type="button" onClick={() => { toggleWebhook(h.id); refresh(); }} className={SMALL_BTN}>
                  {h.active ? "إيقاف" : "تفعيل"}
                </button>
                <button type="button" onClick={() => { removeWebhook(h.id); refresh(); }} className={`${SMALL_BTN} border-rose-500/40 text-rose-300`}>
                  حذف
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={SUB}>
        <p className="text-xs font-extrabold text-zinc-200">سجل التسليم / Outbox ({deliveries.length})</p>
        {deliveries.length === 0 && <p className="text-xs text-zinc-500">لا توجد عمليات تسليم بعد.</p>}
        <div className="space-y-2">
          {deliveries.slice(0, 30).map((d) => (
            <div key={d.id} className="rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                      d.status === "delivered"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : d.status === "failed"
                          ? "bg-rose-500/15 text-rose-300"
                          : "bg-amber-500/15 text-amber-300"
                    }`}
                  >
                    {d.status === "delivered" ? "تم التسليم" : d.status === "failed" ? "فشل" : "بالانتظار"}
                  </span>
                  <span className="font-mono text-zinc-200">{d.event}</span>
                  <span className="text-[11px] text-zinc-500">محاولات: {d.attempts}{d.lastStatus ? ` • HTTP ${d.lastStatus}` : ""}</span>
                </span>
                <span className="flex gap-1.5">
                  <button type="button" onClick={() => setOpenId(openId === d.id ? "" : d.id)} className={SMALL_BTN}>
                    {openId === d.id ? "إخفاء الحمولة" : "عرض الحمولة"}
                  </button>
                  <button type="button" disabled={busyId === d.id} onClick={() => void handleRetry(d.id)} className={SMALL_BTN}>
                    {busyId === d.id ? "جاري الإرسال..." : d.attempts > 0 ? "إعادة محاولة" : "إرسال"}
                  </button>
                </span>
              </div>
              <p className="mt-1 truncate text-[11px] text-zinc-500" dir="ltr">{d.url} • {d.createdAt}</p>
              {d.lastError && <p className="mt-1 text-[11px] text-rose-300">آخر خطأ: {d.lastError}</p>}
              {openId === d.id && (
                <div className="mt-2 space-y-1.5">
                  <pre className="max-h-40 overflow-auto rounded-lg border border-white/10 bg-black/40 p-2.5 text-[10px] whitespace-pre-wrap text-zinc-300" dir="ltr">{d.payload}</pre>
                  <p className="font-mono text-[10px] break-all text-zinc-500" dir="ltr">X-Bebo-Signature: {d.signature}</p>
                </div>
              )}
            </div>
          ))}
        </div>
        <p className="text-[11px] text-zinc-500">
          بعض المتصفحات تحجب الطلبات المباشرة إلى نطاقات خارجية (CORS) — في هذه الحالة يظهر «فشل» وهذا متوقع؛ عند الترحيل للسيرفر يتم الإرسال من الخادم دون قيود CORS.
        </p>
      </div>
    </div>
  );
}

/* ============================ 12) التراخيص والحصص ============================ */

function LicenseWidget() {
  const [data, setData] = useState(() => getQuotaRows());
  const [keyInput, setKeyInput] = useState("");
  const [msg, setMsg] = useState<Msg>(null);

  const refresh = () => setData(getQuotaRows());

  const handleActivate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = activateLicenseKey(keyInput);
    setMsg({ ok: res.ok, text: res.message });
    if (res.ok) {
      setKeyInput("");
      refresh();
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
          <p className="text-[11px] font-bold text-zinc-400">الخطة الحالية</p>
          <p className="mt-1 text-lg font-black text-white">{LICENSE_PLANS[data.license.plan].label}</p>
          <p className="mt-0.5 font-mono text-[11px] text-zinc-500">{data.license.key || "وضع التجربة"}</p>
        </div>
        <div className={`rounded-xl border p-3.5 ${data.expired ? "border-rose-500/30 bg-rose-500/[0.06]" : "border-emerald-500/30 bg-emerald-500/[0.06]"}`}>
          <p className="text-[11px] font-bold text-zinc-400">حالة الترخيص</p>
          <p className={`mt-1 text-lg font-black ${data.expired ? "text-rose-300" : "text-emerald-300"}`}>
            {data.expired ? "منتهي" : `ساري — متبقي ${data.daysLeft} يوم`}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">ينتهي في {new Date(data.license.expiresAt).toLocaleDateString("ar-EG")}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
          <p className="text-[11px] font-bold text-zinc-400">مفتاح التفعيل</p>
          <p className="mt-1 text-xs text-zinc-300">الصيغة: <span className="font-mono">BEBO-PRO-XXXX-XXXX</span></p>
          <p className="mt-0.5 text-[11px] text-zinc-500">BASIC / PRO / ENT — صلاحية 365 يومًا.</p>
        </div>
      </div>

      <form onSubmit={handleActivate} className={`${SUB} flex flex-wrap items-end gap-2`}>
        <label className={`${LABEL} min-w-[220px] flex-1`}>
          تفعيل مفتاح جديد
          <input value={keyInput} onChange={(e) => setKeyInput(e.target.value)} placeholder="BEBO-PRO-AB12-CD34" className={`${FIELD} font-mono`} dir="ltr" />
        </label>
        <button type="submit" className={BTN}>تفعيل</button>
        <button
          type="button"
          onClick={() => {
            if (!window.confirm("إرجاع الخطة إلى الوضع التجريبي (14 يوم)؟")) return;
            resetLicenseToTrial();
            setMsg({ ok: true, text: "تم الإرجاع للوضع التجريبي." });
            refresh();
          }}
          className={BTN_GHOST}
        >
          إرجاع للتجريبي
        </button>
      </form>
      <MsgLine msg={msg} />

      <div className={SUB}>
        <p className="text-xs font-extrabold text-zinc-200">عدّادات الاستخدام مقابل حدود الخطة</p>
        <div className="space-y-3">
          {data.rows.map((r) => (
            <div key={r.key}>
              <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                <span className="text-zinc-300">{r.label}</span>
                <span className={`font-bold ${r.exceeded ? "text-rose-300" : "text-zinc-200"}`}>
                  {r.used} / {r.limit} {r.unit} {r.exceeded ? "• تجاوز الحد" : ""}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full ${r.exceeded ? "bg-rose-500" : r.pct >= 80 ? "bg-amber-400" : "bg-emerald-400"}`}
                  style={{ width: `${r.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ============================ 13) القواعد + قوالب الطباعة ============================ */

function RulesPrintWidget() {
  const [rulesText, setRulesText] = useState(() => JSON.stringify(getRules(), null, 2));
  const [rulesMsg, setRulesMsg] = useState<Msg>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [template, setTemplate] = useState(() => getPrintTemplate());
  const [printMsg, setPrintMsg] = useState<Msg>(null);

  const handleValidate = () => {
    const res = validateRulesJson(rulesText);
    setErrors(res.errors);
    setRulesMsg({ ok: res.ok, text: res.ok ? `القواعد صالحة (${res.rules.length} قاعدة).` : "توجد أخطاء في القواعد." });
  };

  const handleSave = () => {
    const res = saveRulesFromJson(rulesText);
    setErrors(res.errors);
    setRulesMsg({ ok: res.ok, text: res.ok ? "تم حفظ القواعد." : "لم يتم الحفظ — راجع الأخطاء." });
  };

  const handlePreview = () => {
    const html = buildReceiptHtml({
      number: `${getTenant().brand.invoicePrefix}-1001`,
      date: new Date().toLocaleString("ar-EG"),
      customer: "عميل تجريبي",
      payment: "نقدي",
      items: [
        { name: "شاشة iPhone 13", qty: 1, price: 3500 },
        { name: "بطارية Samsung A52", qty: 2, price: 450 },
      ],
      total: 4400,
    });
    const win = window.open("", "_blank", "width=520,height=760");
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
    } else {
      setPrintMsg({ ok: false, text: "المتصفح منع فتح نافذة المعاينة. اسمح بالنوافذ المنبثقة." });
    }
  };

  return (
    <div className="space-y-4">
      <div className={SUB}>
        <p className="text-xs font-extrabold text-zinc-200">محرك القواعد (عمولات/خصومات JSON)</p>
        <p className="text-[11px] text-zinc-500">
          كل قاعدة: name, type (commission|discount), role (sales|technician|all), minAmount, maxAmount (أو null), rate (0–100), active, note.
        </p>
        <textarea value={rulesText} onChange={(e) => setRulesText(e.target.value)} className={TEXTAREA} dir="ltr" spellCheck={false} />
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleValidate} className={BTN_GHOST}>تحقق فقط</button>
          <button type="button" onClick={handleSave} className={BTN}>حفظ القواعد</button>
          <button type="button" onClick={() => setRulesText(JSON.stringify(getRules(), null, 2))} className={BTN_GHOST}>إعادة تحميل المحفوظ</button>
        </div>
        <MsgLine msg={rulesMsg} />
        {errors.length > 0 && (
          <ul className="list-inside list-disc space-y-1 rounded-lg border border-rose-500/30 bg-rose-500/[0.06] p-3 text-[11px] text-rose-300">
            {errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        )}
      </div>

      <div className={SUB}>
        <p className="text-xs font-extrabold text-zinc-200">مصمم قالب الإيصال / الفاتورة</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={LABEL}>
            عنوان الإيصال
            <input value={template.receiptTitle} onChange={(e) => setTemplate({ ...template, receiptTitle: e.target.value })} className={FIELD} />
          </label>
          <label className={LABEL}>
            اسم المتجر
            <input value={template.shopName} onChange={(e) => setTemplate({ ...template, shopName: e.target.value })} className={FIELD} />
          </label>
        </div>
        <label className={LABEL}>
          الشروط / التذييل
          <textarea value={template.footerTerms} onChange={(e) => setTemplate({ ...template, footerTerms: e.target.value })} className={`${FIELD} min-h-[70px]`} />
        </label>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["showLogo", "الشعار"],
              ["showCustomer", "اسم العميل"],
              ["showPayment", "طريقة الدفع"],
              ["showTotals", "الإجمالي"],
              ["showDateTime", "التاريخ والوقت"],
              ["showQr", "QR Code"],
              ["showBarcode", "باركود"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 px-3 py-1 text-[11px] text-zinc-300">
              <input
                type="checkbox"
                checked={template[key]}
                onChange={(e) => setTemplate({ ...template, [key]: e.target.checked })}
                className="accent-emerald-400"
              />
              {label}
            </label>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handlePreview} className={BTN_GHOST}>معاينة وطباعة إيصال تجريبي</button>
          <button
            type="button"
            onClick={() => {
              savePrintTemplate(template);
              setPrintMsg({ ok: true, text: "تم حفظ قالب الطباعة." });
            }}
            className={BTN}
          >
            حفظ القالب
          </button>
        </div>
        <MsgLine msg={printMsg} />
      </div>
    </div>
  );
}

/* ============================ 14) الدعم وسجل التغييرات ============================ */

function SupportChangelogWidget() {
  const [seen, setSeen] = useState("");
  const [tickets, setTickets] = useState(() => getSupportTickets());
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [msg, setMsg] = useState<Msg>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setSeen(getChangelogSeenVersion()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = submitSupportTicket({ subject, message });
    if (!t) {
      setMsg({ ok: false, text: "اكتب عنوان المشكلة." });
      return;
    }
    setSubject("");
    setMessage("");
    setMsg({ ok: true, text: `تم تسجيل تذكرة الدعم ${t.id}.` });
    setTickets(getSupportTickets());
  };

  return (
    <div className="space-y-4">
      <div className={SUB}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-extrabold text-zinc-200">ما الجديد — الإصدار v{APP_VERSION}</p>
          {seen !== APP_VERSION ? (
            <button
              type="button"
              onClick={() => { markChangelogSeen(APP_VERSION); setSeen(APP_VERSION); }}
              className={SMALL_BTN}
            >
              تحديد الكل كمقروء
            </button>
          ) : (
            <span className="text-[11px] text-emerald-300">تمت القراءة ✓</span>
          )}
        </div>
        <div className="space-y-3">
          {CHANGELOG.map((entry) => (
            <div key={entry.version} className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
              <p className="text-xs font-bold text-white">
                v{entry.version} <span className="text-zinc-500">• {entry.date} • {entry.title}</span>
                {seen !== entry.version && entry.version === APP_VERSION && (
                  <span className="ms-2 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-300">جديد</span>
                )}
              </p>
              <ul className="mt-1.5 list-inside list-disc space-y-1 text-[11px] text-zinc-400">
                {entry.items.map((it, i) => (
                  <li key={i}>{it}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={submit} className={SUB}>
        <p className="text-xs font-extrabold text-zinc-200">بوابة الدعم — إرسال مشكلة (تُرفق تلقائيًا: المسار، الإصدار، الميزات المفعّلة)</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={LABEL}>
            عنوان المشكلة
            <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="مثال: زر الحفظ لا يعمل في صفحة العروض" className={FIELD} />
          </label>
          <label className={LABEL}>
            وصف المشكلة (اختياري)
            <input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="خطوات إعادة إنتاج المشكلة..." className={FIELD} />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className={BTN}>إرسال تذكرة دعم</button>
          <button
            type="button"
            onClick={() => {
              try {
                void navigator.clipboard?.writeText(formatIssueReport(message));
                setMsg({ ok: true, text: "تم نسخ تقرير المشكلة الكامل." });
              } catch {
                setMsg({ ok: false, text: "تعذّر النسخ للحافظة." });
              }
            }}
            className={BTN_GHOST}
          >
            نسخ تقرير المشكلة
          </button>
        </div>
        <MsgLine msg={msg} />
        <div className="space-y-1.5">
          {tickets.length === 0 && <p className="text-xs text-zinc-500">لا توجد تذاكر دعم مسجّلة.</p>}
          {tickets.slice(0, 15).map((t) => (
            <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-[11px]">
              <div>
                <p className="font-bold text-zinc-200">{t.subject}</p>
                <p className="text-zinc-500">
                  {t.id} • v{t.version} • {t.route || "—"} • {t.createdAt}
                </p>
                {t.message && <p className="text-zinc-400">{t.message}</p>}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSupportTicketStatus(t.id, t.status === "open" ? "closed" : "open");
                  setTickets(getSupportTickets());
                }}
                className={SMALL_BTN}
              >
                {t.status === "open" ? "إغلاق التذكرة" : "إعادة فتح"}
              </button>
            </div>
          ))}
        </div>
      </form>
    </div>
  );
}

/* ============================ 15) الحوكمة والأمان ============================ */

function GovernanceWidget() {
  const [matrix, setMatrix] = useState(() => getRbacMatrix());
  const [policy, setPolicy] = useState(() => getSecurityPolicy());
  const [msg, setMsg] = useState<Msg>(null);

  const toggle = (role: RbacRole, perm: RbacPermission, current: boolean) => {
    setRbacPermission(role, perm, !current);
    setMatrix(getRbacMatrix());
    setMsg({ ok: true, text: "تم تحديث مصفوفة الصلاحيات." });
  };

  const savePolicy = (e: React.FormEvent) => {
    e.preventDefault();
    const saved = saveSecurityPolicy(policy);
    setPolicy(saved);
    setMsg({ ok: true, text: "تم حفظ سياسة الأمان." });
  };

  return (
    <div className="space-y-4">
      <div className={SUB}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-extrabold text-zinc-200">مصفوفة الصلاحيات RBAC (المالك • المدير • المبيعات • الفني)</p>
          <button
            type="button"
            onClick={() => {
              if (!window.confirm("استعادة المصفوفة الافتراضية؟")) return;
              resetRbacMatrix();
              setMatrix(getRbacMatrix());
              setMsg({ ok: true, text: "تمت استعادة المصفوفة الافتراضية." });
            }}
            className={SMALL_BTN}
          >
            استعادة الافتراضي
          </button>
        </div>
        <div className="overflow-auto">
          <table className="w-full min-w-[520px] text-right text-xs">
            <thead className="bg-white/[0.04] text-zinc-400">
              <tr>
                <th className="p-2.5">الصلاحية</th>
                {RBAC_ROLES.map((r) => (
                  <th key={r.key} className="p-2.5 text-center">{r.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {RBAC_PERMISSIONS.map((p) => (
                <tr key={p.key} className="border-t border-white/5">
                  <td className="p-2.5 text-zinc-200">{p.label} <span className="font-mono text-[10px] text-zinc-500">{p.key}</span></td>
                  {RBAC_ROLES.map((r) => (
                    <td key={r.key} className="p-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={matrix[r.key][p.key]}
                        onChange={() => toggle(r.key, p.key, matrix[r.key][p.key])}
                        className="h-4 w-4 accent-emerald-400"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-zinc-500">
          مصفوفة الحوكمة تُطبَّق على مستوى API عند الترحيل للسيرفر؛ حاليًا تُستخدم كمرجع للسياسات وتُخزَّن في المتصفح.
        </p>
      </div>

      <form onSubmit={savePolicy} className={SUB}>
        <p className="text-xs font-extrabold text-zinc-200">سياسة الأمان: إخفاء PII • نافذة الوقت • القائمة البيضاء للـ IP • إلغاء الجلسات</p>
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-white/10 bg-white/[0.02] p-3 text-xs">
          <input
            type="checkbox"
            checked={policy.piiMasking}
            onChange={(e) => setPolicy({ ...policy, piiMasking: e.target.checked })}
            className="mt-0.5 h-4 w-4 accent-emerald-400"
          />
          <span>
            <span className="block font-bold text-white">إخفاء بيانات العملاء الحساسة (PII Masking)</span>
            <span className="block text-[11px] text-zinc-500">إخفاء أرقام الهواتف والبريد في CRM ولوحة المالك (مثال: 0101••••78).</span>
          </span>
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={LABEL}>
            بداية نافذة السماح اليومية
            <input type="time" value={policy.allowedFrom} onChange={(e) => setPolicy({ ...policy, allowedFrom: e.target.value })} className={FIELD} />
          </label>
          <label className={LABEL}>
            نهاية نافذة السماح اليومية
            <input type="time" value={policy.allowedTo} onChange={(e) => setPolicy({ ...policy, allowedTo: e.target.value })} className={FIELD} />
          </label>
        </div>
        <label className={LABEL}>
          عناوين IP المسموحة (مفصولة بفاصلة — للتطبيق على مستوى السيرفر لاحقًا)
          <input
            value={policy.allowedIps}
            onChange={(e) => setPolicy({ ...policy, allowedIps: e.target.value })}
            placeholder="192.168.1.10, 41.33.20.5"
            className={`${FIELD} font-mono`}
            dir="ltr"
          />
        </label>
        <p className="text-[11px] text-zinc-500">
          نافذة الوقت (00:00 إلى 23:59 = مفتوحة دائمًا). قيود IP لا يمكن فرضها من المتصفح؛ تُطبَّق عند نقل التحقق إلى السيرفر.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className={BTN}>حفظ سياسة الأمان</button>
          <button
            type="button"
            onClick={() => {
              if (!window.confirm("إلغاء جميع جلسات الموظفين النشطة الآن؟ سيتم تسجيل خروج أي موظف داخل هذا المتصفح.")) return;
              const res = revokeAllStaffSessions();
              setMsg({ ok: true, text: `تم إلغاء ${res.revokedSessions} جلسة نشطة وإخراج الموظفين.` });
            }}
            className={`${BTN_GHOST} border-rose-500/40 text-rose-300`}
          >
            إلغاء جميع جلسات الموظفين عن بُعد
          </button>
        </div>
        <MsgLine msg={msg} />
        {policy.staffRevokedAt && (
          <p className="text-[11px] text-zinc-500">آخر إلغاء جماعي للجلسات: {new Date(policy.staffRevokedAt).toLocaleString("ar-EG")}</p>
        )}
      </form>
    </div>
  );
}

/* ============================ حسابات العملاء (صيانة محلية) ============================ */

function CustomerAccountsWidget() {
  const [customers, setCustomers] = useState<ReturnType<typeof getCustomers>>([]);
  const [msg, setMsg] = useState<Msg>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const refresh = () => {
      setCustomers(getCustomers());
      setLoaded(true);
    };
    const timer = window.setTimeout(refresh, 0);
    window.addEventListener("customers-updated", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("customers-updated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const handleResetPassword = (id: string, name: string) => {
    const next = window.prompt(`كلمة سر جديدة لحساب «${name}» (6 أحرف على الأقل):`, "123456");
    if (next === null) return;
    const res = setCustomerPasswordById(id, next);
    setMsg({ ok: res.ok, text: res.message });
    if (res.ok) setCustomers(getCustomers());
  };

  const handleDelete = (id: string, name: string) => {
    if (!window.confirm(`حذف حساب العميل «${name}» نهائيًا من هذا المتصفح؟`)) return;
    const ok = deleteCustomerAccount(id);
    setMsg(ok ? { ok: true, text: "تم حذف الحساب." } : { ok: false, text: "الحساب غير موجود." });
    setCustomers(getCustomers());
  };

  const handleClearAll = () => {
    if (customers.length === 0) return;
    if (!window.confirm(`حذف كل حسابات العملاء (${customers.length}) من هذا المتصفح؟`)) return;
    clearAllCustomerAccounts();
    setCustomers(getCustomers());
    setMsg({ ok: true, text: "تم حذف كل حسابات العملاء المحفوظة محليًا." });
  };

  return (
    <div className="space-y-3">
      <p className="rounded-xl border border-sky-500/25 bg-sky-500/[0.06] px-3.5 py-2.5 text-[11px] leading-relaxed text-sky-100">
        حسابات العملاء محفوظة في <span className="font-mono">localStorage</span> داخل متصفح هذا الجهاز فقط
        (المفتاح <span className="font-mono">bebo_masr_customers_v1</span>)؛ لذلك لا يمكن قراءتها من جهاز آخر
        قبل ربط API/قاعدة بيانات. من هنا يمكنك مراجعة المسجلين، تعيين كلمة سر جديدة، أو حذف الحسابات لإعادة التسجيل كزائر.
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-zinc-200">
          الحسابات المسجلة: <span className="text-[var(--owner-accent,#34d399)]">{customers.length}</span>
        </p>
        <button
          type="button"
          onClick={handleClearAll}
          disabled={customers.length === 0}
          className={`${BTN_GHOST} border-rose-500/40 text-rose-300`}
        >
          حذف كل الحسابات
        </button>
      </div>
      {loaded && customers.length === 0 && (
        <p className="rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-3 text-xs text-zinc-400">
          لا توجد حسابات عملاء مسجلة على هذا المتصفح. يمكن للزائر إنشاء حساب جديد من «حسابي» في المتجر.
        </p>
      )}
      {customers.length > 0 && (
        <div className="space-y-2">
          {customers.map((c) => (
            <div
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-3 text-xs"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="font-extrabold text-white">{c.name || "بدون اسم"}</p>
                <p dir="ltr" className="text-right font-mono text-[11px] text-zinc-300">{c.phone || "—"}</p>
                <p dir="ltr" className="text-right font-mono text-[11px] text-zinc-500">{c.email || "بدون بريد"}</p>
                <p className="text-[10px] text-zinc-500">
                  طلبات: {getOrdersByCustomer(c.id).length} • مفضلة: {c.favorites?.length || 0}
                  {c.createdAt ? ` • مسجل منذ: ${c.createdAt}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => handleResetPassword(c.id, c.name)} className={SMALL_BTN}>
                  تعيين كلمة سر
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(c.id, c.name)}
                  className={`${SMALL_BTN} border-rose-500/40 text-rose-300`}
                >
                  حذف الحساب
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <MsgLine msg={msg} />
    </div>
  );
}

/* ============================ الحاوية ============================ */

type ArchWidgetId = Exclude<OwnerWidgetId, "pulse" | "pettyCash" | "maintenance" | "inventory" | "crm" | "tools">;

const ARCH_LABELS: Record<ArchWidgetId, string> = {
  customers: "حسابات العملاء — تصفير كلمة السر أو الحذف",
  backup: "مركز النسخ الاحتياطي والسلامة",
  platform: "المستأجر والعلامة والميزات",
  layout: "مصمم لوحة المالك — الترتيب والمعاينة",
  errors: "رادار الأخطاء والتخزين والترحيل",
  webhooks: "Webhooks والأتمتة (Outbox)",
  license: "التراخيص والاشتراك والحصص",
  rules: "القواعد وقوالب الطباعة",
  support: "الدعم وسجل التغييرات",
  governance: "الحوكمة والأمان (RBAC • PII)",
};

const ARCH_IDS = Object.keys(ARCH_LABELS) as ArchWidgetId[];

function renderArchWidget(id: ArchWidgetId): React.ReactNode {
  switch (id) {
    case "customers":
      return <CustomerAccountsWidget />;
    case "backup":
      return <BackupCenterWidget />;
    case "platform":
      return <PlatformWidget />;
    case "layout":
      return <LayoutWidget />;
    case "errors":
      return <ErrorsStorageWidget />;
    case "webhooks":
      return <WebhooksWidget />;
    case "license":
      return <LicenseWidget />;
    case "rules":
      return <RulesPrintWidget />;
    case "support":
      return <SupportChangelogWidget />;
    case "governance":
      return <GovernanceWidget />;
    default:
      return null;
  }
}

export default function OwnerArchitecturePanels() {
  const [layout, setLayout] = useState<OwnerWidgetId[]>(() => getOwnerLayout());
  const [hidden, setHidden] = useState<OwnerWidgetId[]>(() => getHiddenOwnerWidgets());

  useEffect(() => {
    const sync = () => {
      setLayout(getOwnerLayout());
      setHidden(getHiddenOwnerWidgets());
    };
    const timer = window.setTimeout(sync, 0);
    window.addEventListener("owner-arch-updated", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("owner-arch-updated", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const ordered = layout.filter(
    (id): id is ArchWidgetId => id in ARCH_LABELS && !hidden.includes(id)
  );
  const visibleIds = ARCH_IDS.filter((id) => !hidden.includes(id));

  const jumpItems = ordered
    .filter((id) => id !== "layout")
    .map((id) => ({ id, label: ARCH_LABELS[id] }));

  return (
    <div className="space-y-4">
      {jumpItems.length > 0 && (
        <nav className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.03] p-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <span className="shrink-0 px-2 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            انتقال سريع
          </span>
          {jumpItems.map((item) => (
            <a
              key={item.id}
              href={`#owner-widget-${item.id}`}
              className="shrink-0 whitespace-nowrap rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] font-bold text-zinc-300 transition hover:border-emerald-400/50 hover:text-white"
            >
              {item.label}
            </a>
          ))}
        </nav>
      )}
      {ordered.map((id) => (
        <section key={id} id={`owner-widget-${id}`} className={`${CARD} scroll-mt-36`}>
          <h2 className="text-base font-extrabold text-white">{ARCH_LABELS[id]}</h2>
          {renderArchWidget(id)}
        </section>
      ))}
      {visibleIds.length === 0 && (
        <p className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] px-5 py-4 text-xs text-amber-200">
          كل ودجات المنصة والحوكمة مخفية حاليًا. يمكنك إظهارها من «مصمم لوحة المالك» أعلى الصفحة.
        </p>
      )}
    </div>
  );
}
