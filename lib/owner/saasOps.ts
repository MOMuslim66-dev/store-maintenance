// (3) الإضافات التقنية والتشغيلية:
// 10) Telemetry & Error Tracking  11) Subscription Dunning  12) Rate Limiting & Firewall  13) Migration & Schema Versioning

import { getUiErrors, SCHEMA_VERSION } from "@/lib/owner/architecture";
import { appendImmutableAudit } from "@/lib/owner/saasControl";
import {
  cleanStr,
  isHttpsUrl,
  readSaasJson,
  removeSaasKey,
  roundMoney,
  saasId,
  writeSaasJson,
} from "@/lib/owner/saasStore";

/* ============================ 10) نظام الملاحظة والقياس ============================ */

export type TelemetryProvider = "sentry" | "axiom" | "datadog" | "custom";

export interface TelemetryConfig {
  enabled: boolean;
  provider: TelemetryProvider;
  endpoint: string;
  sampleRatePct: number;
  environment: "production" | "staging" | "development";
  captureErrors: boolean;
  capturePerformance: boolean;
}

export const DEFAULT_TELEMETRY_CONFIG: TelemetryConfig = {
  enabled: false,
  provider: "sentry",
  endpoint: "",
  sampleRatePct: 25,
  environment: "production",
  captureErrors: true,
  capturePerformance: true,
};

export interface TelemetryEvent {
  id: string;
  kind: "error" | "performance" | "test";
  provider: TelemetryProvider;
  message: string;
  source: string;
  durationMs: number | null;
  atMs: number;
  sent: boolean;
  httpStatus: number | null;
}

const TELEMETRY_CONFIG_KEY = "bebo_owner_saas_telemetry_config_v1";
const TELEMETRY_EVENTS_KEY = "bebo_owner_saas_telemetry_events_v1";

export function getTelemetryConfig(): TelemetryConfig {
  const raw = readSaasJson<Partial<TelemetryConfig>>(TELEMETRY_CONFIG_KEY, {});
  const providers: TelemetryProvider[] = ["sentry", "axiom", "datadog", "custom"];
  const envs: TelemetryConfig["environment"][] = ["production", "staging", "development"];
  return {
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : DEFAULT_TELEMETRY_CONFIG.enabled,
    provider: providers.includes(raw.provider as TelemetryProvider)
      ? (raw.provider as TelemetryProvider)
      : DEFAULT_TELEMETRY_CONFIG.provider,
    endpoint: cleanStr(raw.endpoint, 400),
    sampleRatePct: Math.min(100, Math.max(1, Number(raw.sampleRatePct) || 25)),
    environment: envs.includes(raw.environment as TelemetryConfig["environment"])
      ? (raw.environment as TelemetryConfig["environment"])
      : "production",
    captureErrors: typeof raw.captureErrors === "boolean" ? raw.captureErrors : true,
    capturePerformance: typeof raw.capturePerformance === "boolean" ? raw.capturePerformance : true,
  };
}

export function saveTelemetryConfig(patch: Partial<TelemetryConfig>): { ok: boolean; message: string; config?: TelemetryConfig } {
  const current = getTelemetryConfig();
  const next: TelemetryConfig = {
    ...current,
    ...patch,
    endpoint: patch.endpoint !== undefined ? cleanStr(patch.endpoint, 400) : current.endpoint,
    sampleRatePct:
      patch.sampleRatePct !== undefined
        ? Math.min(100, Math.max(1, Number(patch.sampleRatePct) || current.sampleRatePct))
        : current.sampleRatePct,
  };
  if (next.enabled && next.endpoint && !isHttpsUrl(next.endpoint)) {
    return { ok: false, message: "رابط التليمتري يجب أن يكون https:// صالح." };
  }
  if (!writeSaasJson(TELEMETRY_CONFIG_KEY, next)) {
    return { ok: false, message: "تعذّر حفظ إعدادات التليمتري." };
  }
  appendImmutableAudit("owner", "telemetry.config", `${next.provider} enabled=${next.enabled}`);
  return { ok: true, message: "تم حفظ إعدادات التليمتري.", config: next };
}

export function getTelemetryEvents(): TelemetryEvent[] {
  const list = readSaasJson<TelemetryEvent[]>(TELEMETRY_EVENTS_KEY, []);
  return Array.isArray(list) ? list : [];
}

function saveTelemetryEvents(list: TelemetryEvent[]): void {
  writeSaasJson(TELEMETRY_EVENTS_KEY, list.slice(0, 80));
}

/** يسحب أخطاء الواجهة المسجلة في رادار الأخطاء إلى سجل التليمتري (بدون تكرار). */
export function ingestUiErrors(): number {
  const cfg = getTelemetryConfig();
  if (!cfg.enabled || !cfg.captureErrors) return 0;
  const existing = getTelemetryEvents();
  const known = new Set(existing.map((e) => `${e.kind}|${e.source}|${e.message}`));
  const fresh: TelemetryEvent[] = [];
  for (const err of getUiErrors()) {
    const key = `error|${err.source}|${err.message}`;
    if (known.has(key)) continue;
    known.add(key);
    fresh.push({
      id: saasId("tel"),
      kind: "error",
      provider: cfg.provider,
      message: cleanStr(err.message, 300),
      source: cleanStr(err.source, 120, "ui"),
      durationMs: null,
      atMs: err.atMs,
      sent: false,
      httpStatus: null,
    });
  }
  if (fresh.length > 0) saveTelemetryEvents([...fresh, ...existing]);
  return fresh.length;
}

export async function sendTelemetryTestEvent(
  messageInput = "Bebo SaaS telemetry test event"
): Promise<{ ok: boolean; message: string; event: TelemetryEvent }> {
  const cfg = getTelemetryConfig();
  const event: TelemetryEvent = {
    id: saasId("tel"),
    kind: "test",
    provider: cfg.provider,
    message: cleanStr(messageInput, 300, "test"),
    source: "owner-console",
    durationMs: null,
    atMs: Date.now(),
    sent: false,
    httpStatus: null,
  };
  if (!cfg.enabled) {
    return { ok: false, message: "التليمتري معطّل — فعّله أولًا.", event };
  }
  if (!isHttpsUrl(cfg.endpoint)) {
    return { ok: false, message: "أضف رابط HTTPS صالح لمزود التليمتري أولًا.", event };
  }
  if (typeof fetch === "function") {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 6000) : null;
    try {
      const res = await fetch(cfg.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Bebo-Telemetry": cfg.provider },
        body: JSON.stringify({
          event: "test",
          environment: cfg.environment,
          message: event.message,
          sentAt: new Date(event.atMs).toISOString(),
        }),
        signal: controller ? controller.signal : undefined,
      });
      event.httpStatus = res.status;
      event.sent = res.ok;
    } catch {
      event.sent = false;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  saveTelemetryEvents([event, ...getTelemetryEvents()]);
  return {
    ok: event.sent,
    message: event.sent
      ? `تم إرسال الحدث التجريبي (HTTP ${event.httpStatus}).`
      : `تعذّر الإرسال${event.httpStatus ? ` (HTTP ${event.httpStatus})` : ""} — تحقق من الرابط.`,
    event,
  };
}

export function clearTelemetryEvents(): void {
  removeSaasKey(TELEMETRY_EVENTS_KEY);
}

export interface TelemetryOverview {
  config: TelemetryConfig;
  uiErrorCount: number;
  events: TelemetryEvent[];
  sentCount: number;
  failedCount: number;
  errorEventCount: number;
  lastSentAtMs: number | null;
}

export function getTelemetryOverview(): TelemetryOverview {
  const config = getTelemetryConfig();
  const events = getTelemetryEvents();
  const sent = events.filter((e) => e.sent);
  return {
    config,
    uiErrorCount: getUiErrors().length,
    events,
    sentCount: sent.length,
    failedCount: events.length - sent.length,
    errorEventCount: events.filter((e) => e.kind === "error").length,
    lastSentAtMs: sent.length > 0 ? Math.max(...sent.map((e) => e.atMs)) : null,
  };
}

/* ============================ 11) إدارة دورة حياة الاشتراك والفوترة (Dunning) ============================ */

export interface DunningConfig {
  maxAttempts: number;
  scheduleDays: number[];
  graceDays: number;
  emailReminders: boolean;
  whatsappReminders: boolean;
  suspendAfterMax: boolean;
}

export const DEFAULT_DUNNING_CONFIG: DunningConfig = {
  maxAttempts: 4,
  scheduleDays: [1, 3, 5, 7],
  graceDays: 7,
  emailReminders: true,
  whatsappReminders: false,
  suspendAfterMax: true,
};

export interface DunningTimelineEntry {
  atMs: number;
  status: DunningInvoice["status"];
  note: string;
}

export interface DunningInvoice {
  id: string;
  invoiceNumber: string;
  customerName: string;
  customerEmail: string;
  amount: number;
  currency: string;
  cardLast4: string;
  status: "failed" | "retrying" | "recovered" | "paid" | "suspended";
  attempts: number;
  maxAttempts: number;
  createdAtMs: number;
  nextRetryAtMs: number | null;
  recoveredAtMs: number | null;
  timeline: DunningTimelineEntry[];
}

const DUNNING_CONFIG_KEY = "bebo_owner_saas_dunning_config_v1";
const DUNNING_INVOICES_KEY = "bebo_owner_saas_dunning_invoices_v1";
const DAY_MS = 24 * 60 * 60 * 1000;

export function getDunningConfig(): DunningConfig {
  const raw = readSaasJson<Partial<DunningConfig>>(DUNNING_CONFIG_KEY, {});
  const schedule = Array.isArray(raw.scheduleDays)
    ? raw.scheduleDays.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0).slice(0, 8)
    : [];
  return {
    maxAttempts: Math.min(10, Math.max(1, Math.round(Number(raw.maxAttempts) || DEFAULT_DUNNING_CONFIG.maxAttempts))),
    scheduleDays: schedule.length > 0 ? schedule.sort((a, b) => a - b) : DEFAULT_DUNNING_CONFIG.scheduleDays,
    graceDays: Math.min(30, Math.max(0, Math.round(Number(raw.graceDays) || 0))),
    emailReminders: typeof raw.emailReminders === "boolean" ? raw.emailReminders : true,
    whatsappReminders: typeof raw.whatsappReminders === "boolean" ? raw.whatsappReminders : false,
    suspendAfterMax: typeof raw.suspendAfterMax === "boolean" ? raw.suspendAfterMax : true,
  };
}

export function saveDunningConfig(patch: Partial<DunningConfig>): DunningConfig {
  const next = { ...getDunningConfig(), ...patch };
  writeSaasJson(DUNNING_CONFIG_KEY, next);
  return getDunningConfig();
}

export function getDunningInvoices(): DunningInvoice[] {
  const list = readSaasJson<DunningInvoice[]>(DUNNING_INVOICES_KEY, []);
  return Array.isArray(list) ? list : [];
}

function saveDunningInvoices(list: DunningInvoice[]): boolean {
  return writeSaasJson(DUNNING_INVOICES_KEY, list.slice(0, 120));
}

export function createDunningInvoice(input: {
  customerName: string;
  customerEmail?: string;
  amount: number;
  cardLast4?: string;
  failed?: boolean;
}): { ok: boolean; message: string; invoice?: DunningInvoice } {
  const name = cleanStr(input.customerName, 80);
  const amount = roundMoney(Number(input.amount) || 0);
  if (name.length < 2) return { ok: false, message: "اسم العميل مطلوب." };
  if (amount <= 0) return { ok: false, message: "قيمة الفاتورة يجب أن تكون أكبر من صفر." };
  const cfg = getDunningConfig();
  const now = Date.now();
  const failed = input.failed !== false;
  const last4 = cleanStr(input.cardLast4, 4).replace(/\D/g, "").padStart(4, "0").slice(-4);
  const existing = getDunningInvoices();
  const seq = existing.length + 1001;
  const invoice: DunningInvoice = {
    id: saasId("inv"),
    invoiceNumber: `SUB-${new Date(now).getFullYear()}-${seq}`,
    customerName: name,
    customerEmail: cleanStr(input.customerEmail, 120),
    amount,
    currency: "EGP",
    cardLast4: last4,
    status: failed ? "failed" : "paid",
    attempts: failed ? 1 : 0,
    maxAttempts: cfg.maxAttempts,
    createdAtMs: now,
    nextRetryAtMs: failed ? now + cfg.scheduleDays[0] * DAY_MS : null,
    recoveredAtMs: failed ? null : now,
    timeline: [
      {
        atMs: now,
        status: failed ? "failed" : "paid",
        note: failed
          ? `فشل السحب من البطاقة •••• ${last4} — سيتم إرسال تذكير وإعادة المحاولة بعد ${cfg.scheduleDays[0]} يوم.`
          : `تم السحب بنجاح من البطاقة •••• ${last4}.`,
      },
    ],
  };
  if (!saveDunningInvoices([invoice, ...existing])) {
    return { ok: false, message: "تعذّر حفظ الفاتورة." };
  }
  appendImmutableAudit("owner", "dunning.invoice_create", `${invoice.invoiceNumber} ${name} ${amount} EGP`);
  return {
    ok: true,
    message: failed ? "تم تسجيل فاتورة فاشلة وبدء دورة التحصيل." : "تم تسجيل فاتورة مدفوعة.",
    invoice,
  };
}

export interface DunningRunResult {
  processed: number;
  recovered: number;
  stillFailing: number;
  suspended: number;
  messages: string[];
}

/** تشغيل دورة التحصيل: يعيد المحاولة للفواتير المستحقة. alternate = تنجح من المحاولة الثانية. */
export function runDunningCycle(
  nowMs = Date.now(),
  outcome: "alternate" | "always_pay" | "always_fail" = "alternate",
  force = false
): DunningRunResult {
  const cfg = getDunningConfig();
  const list = getDunningInvoices();
  const result: DunningRunResult = { processed: 0, recovered: 0, stillFailing: 0, suspended: 0, messages: [] };
  const next = list.map((inv) => {
    if (inv.status !== "failed" && inv.status !== "retrying") return inv;
    if (!force && inv.nextRetryAtMs !== null && inv.nextRetryAtMs > nowMs) return inv;
    result.processed++;
    const attempts = inv.attempts + 1;
    const succeeds = outcome === "always_pay" || (outcome === "alternate" && attempts >= 2);
    if (succeeds) {
      result.recovered++;
      result.messages.push(`${inv.invoiceNumber}: تم التحصيل بنجاح (محاولة ${attempts}).`);
      return {
        ...inv,
        attempts,
        status: "recovered" as const,
        nextRetryAtMs: null,
        recoveredAtMs: nowMs,
        timeline: [
          ...inv.timeline,
          { atMs: nowMs, status: "recovered" as const, note: `نجحت إعادة المحاولة رقم ${attempts} — تم استرجاع الاشتراك.` },
        ],
      };
    }
    if (attempts >= Math.min(inv.maxAttempts, cfg.maxAttempts)) {
      result.suspended++;
      result.messages.push(`${inv.invoiceNumber}: استُنفدت المحاولات — ${cfg.suspendAfterMax ? "تم تعليق الاشتراك" : "إيقاف تلقائي معطّل"}.`);
      return {
        ...inv,
        attempts,
        status: "suspended" as const,
        nextRetryAtMs: null,
        timeline: [
          ...inv.timeline,
          {
            atMs: nowMs,
            status: "suspended" as const,
            note: `فشلت المحاولة ${attempts} من ${Math.min(inv.maxAttempts, cfg.maxAttempts)} — ${cfg.suspendAfterMax ? "تعليق الاشتراك وإشعار العميل." : "إبقاء الاشتراك في فترة السماح."}`,
          },
        ],
      };
    }
    result.stillFailing++;
    const delayDays = cfg.scheduleDays[Math.min(attempts, cfg.scheduleDays.length - 1)] || 1;
    result.messages.push(`${inv.invoiceNumber}: فشلت المحاولة ${attempts} — المحاولة القادمة بعد ${delayDays} يوم.`);
    return {
      ...inv,
      attempts,
      status: "retrying" as const,
      nextRetryAtMs: nowMs + delayDays * DAY_MS,
      timeline: [
        ...inv.timeline,
        {
          atMs: nowMs,
          status: "retrying" as const,
          note: `فشلت المحاولة ${attempts} — ${cfg.emailReminders ? "أُرسل تذكير بريد" : ""}${cfg.whatsappReminders ? " + واتساب" : ""}. المحاولة القادمة بعد ${delayDays} يوم.`,
        },
      ],
    };
  });
  if (result.processed > 0) saveDunningInvoices(next);
  return result;
}

export function markDunningInvoicePaid(id: string, nowMs = Date.now()): { ok: boolean; message: string } {
  const list = getDunningInvoices();
  const inv = list.find((i) => i.id === id);
  if (!inv) return { ok: false, message: "الفاتورة غير موجودة." };
  if (inv.status === "recovered" || inv.status === "paid") return { ok: false, message: "الفاتورة محصّلة بالفعل." };
  const updated: DunningInvoice = {
    ...inv,
    status: "recovered",
    nextRetryAtMs: null,
    recoveredAtMs: nowMs,
    timeline: [...inv.timeline, { atMs: nowMs, status: "recovered", note: "تم تأكيد الدفع يدويًا من لوحة المالك." }],
  };
  saveDunningInvoices(list.map((i) => (i.id === id ? updated : i)));
  appendImmutableAudit("owner", "dunning.manual_paid", inv.invoiceNumber);
  return { ok: true, message: `تم تأكيد تحصيل ${inv.invoiceNumber}.` };
}

export function deleteDunningInvoice(id: string): boolean {
  return saveDunningInvoices(getDunningInvoices().filter((i) => i.id !== id));
}

export interface DunningStats {
  total: number;
  activeFailed: number;
  recovered: number;
  suspended: number;
  mrr: number;
  recoveredAmount: number;
  recoveryRatePct: number;
  nextRetryAtMs: number | null;
}

export function getDunningStats(): DunningStats {
  const list = getDunningInvoices();
  const activeFailed = list.filter((i) => i.status === "failed" || i.status === "retrying");
  const recovered = list.filter((i) => i.status === "recovered");
  const suspended = list.filter((i) => i.status === "suspended");
  const activeMrr = list.filter((i) => i.status !== "suspended");
  const nextDates = activeFailed.map((i) => i.nextRetryAtMs).filter((n): n is number => typeof n === "number");
  const resolved = recovered.length + suspended.length;
  return {
    total: list.length,
    activeFailed: activeFailed.length,
    recovered: recovered.length,
    suspended: suspended.length,
    mrr: roundMoney(activeMrr.reduce((s, i) => s + i.amount, 0)),
    recoveredAmount: roundMoney(recovered.reduce((s, i) => s + i.amount, 0)),
    recoveryRatePct: resolved > 0 ? Math.round((recovered.length / resolved) * 100) : 0,
    nextRetryAtMs: nextDates.length > 0 ? Math.min(...nextDates) : null,
  };
}

/* ============================ 12) حماية المنصة: Rate Limiting & Firewall ============================ */

export type RateScope = "ip" | "token" | "route";
export type RateAction = "throttle" | "challenge" | "block";

export interface SaasRateRule {
  id: string;
  scope: RateScope;
  target: string;
  limit: number;
  windowSec: number;
  action: RateAction;
  enabled: boolean;
  builtIn?: boolean;
}

export interface FirewallBlock {
  id: string;
  ip: string;
  reason: string;
  createdAtMs: number;
  expiresAtMs: number | null;
}

export interface RateLimitEvent {
  atMs: number;
  scope: RateScope;
  target: string;
  ruleId: string;
  action: RateAction;
  count: number;
}

export const DEFAULT_RATE_RULES: SaasRateRule[] = [
  { id: "rl-ip", scope: "ip", target: "*", limit: 120, windowSec: 60, action: "block", enabled: true, builtIn: true },
  { id: "rl-token", scope: "token", target: "*", limit: 600, windowSec: 60, action: "throttle", enabled: true, builtIn: true },
  { id: "rl-checkout", scope: "route", target: "/api/checkout", limit: 20, windowSec: 60, action: "challenge", enabled: true, builtIn: true },
  { id: "rl-login", scope: "route", target: "/api/admin-login", limit: 8, windowSec: 300, action: "block", enabled: true, builtIn: true },
];

const RATE_RULES_KEY = "bebo_owner_saas_rate_rules_v1";
const RATE_BUCKETS_KEY = "bebo_owner_saas_rate_buckets_v1";
const RATE_EVENTS_KEY = "bebo_owner_saas_rate_events_v1";
const FIREWALL_KEY = "bebo_owner_saas_firewall_v1";

export function getRateLimitRuleList(): SaasRateRule[] {
  const raw = readSaasJson<SaasRateRule[]>(RATE_RULES_KEY, []);
  return Array.isArray(raw) && raw.length > 0 ? raw : DEFAULT_RATE_RULES;
}

export function saveRateLimitRule(input: {
  scope: RateScope;
  target: string;
  limit: number;
  windowSec: number;
  action: RateAction;
}): { ok: boolean; message: string; rule?: SaasRateRule } {
  const target = cleanStr(input.target, 120, "*");
  const limit = Math.round(Number(input.limit) || 0);
  const windowSec = Math.round(Number(input.windowSec) || 0);
  if (limit < 1 || limit > 1_000_000) return { ok: false, message: "الحد يجب أن يكون بين 1 و 1,000,000." };
  if (windowSec < 1 || windowSec > 86400) return { ok: false, message: "النافذة الزمنية بين 1 و 86400 ثانية." };
  const rule: SaasRateRule = {
    id: saasId("rl"),
    scope: input.scope,
    target,
    limit,
    windowSec,
    action: input.action,
    enabled: true,
  };
  const list = getRateLimitRuleList();
  if (!writeSaasJson(RATE_RULES_KEY, [...list, rule])) return { ok: false, message: "تعذّر حفظ القاعدة." };
  appendImmutableAudit("owner", "rate_limit.rule_add", `${rule.scope}:${rule.target} ${rule.limit}/${rule.windowSec}s ${rule.action}`);
  return { ok: true, message: "تمت إضافة قاعدة الحد.", rule };
}

export function toggleRateLimitRule(id: string): boolean {
  const list = getRateLimitRuleList();
  const next = list.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r));
  return writeSaasJson(RATE_RULES_KEY, next);
}

export function deleteRateLimitRule(id: string): boolean {
  const list = getRateLimitRuleList();
  const next = list.filter((r) => r.id !== id);
  if (next.length === 0) return writeSaasJson(RATE_RULES_KEY, []);
  return writeSaasJson(RATE_RULES_KEY, next);
}

export function getFirewallBlocks(): FirewallBlock[] {
  const list = readSaasJson<FirewallBlock[]>(FIREWALL_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function blockIp(input: string, reason: string, minutes = 60, nowMs = Date.now()): { ok: boolean; message: string; block?: FirewallBlock } {
  const ip = cleanStr(input, 64);
  const ipv4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;
  const isCidr = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}\/(3[0-2]|[12]?\d)$/;
  if (!ipv4.test(ip) && !isCidr.test(ip)) return { ok: false, message: "عنوان IP غير صالح." };
  const list = getFirewallBlocks();
  if (list.some((b) => b.ip === ip)) return { ok: false, message: "العنوان محظور بالفعل." };
  const block: FirewallBlock = {
    id: saasId("fw"),
    ip,
    reason: cleanStr(reason, 160, "حظر يدوي من صاحب المشروع"),
    createdAtMs: nowMs,
    expiresAtMs: minutes > 0 ? nowMs + minutes * 60 * 1000 : null,
  };
  if (!writeSaasJson(FIREWALL_KEY, [block, ...list])) return { ok: false, message: "تعذّر حفظ الحظر." };
  appendImmutableAudit("owner", "firewall.block", `${ip} — ${block.reason}`);
  return { ok: true, message: `تم حظر ${ip}${minutes > 0 ? ` لمدة ${minutes} دقيقة` : " دائميًا"}.`, block };
}

export function unblockIp(id: string): boolean {
  const list = getFirewallBlocks();
  return writeSaasJson(FIREWALL_KEY, list.filter((b) => b.id !== id));
}

export function getRateLimitEvents(): RateLimitEvent[] {
  const list = readSaasJson<RateLimitEvent[]>(RATE_EVENTS_KEY, []);
  return Array.isArray(list) ? list : [];
}

export interface RateLimitDecision {
  allowed: boolean;
  matchedRule: SaasRateRule | null;
  count: number;
  remaining: number;
  retryAfterSec: number;
  action: RateAction | null;
}

/** فحص فعلي بنافذة منزلقة على مستوى IP / Token / Route. */
export function checkRateLimit(
  scope: RateScope,
  target: string,
  nowMs = Date.now()
): RateLimitDecision {
  const rules = getRateLimitRuleList().filter((r) => r.enabled && r.scope === scope);
  const rule =
    rules.find((r) => r.target === target) ||
    rules.find((r) => r.target === "*") ||
    null;
  const cleanTarget = cleanStr(target, 120, "unknown");
  const firewall = getFirewallBlocks().find(
    (b) => b.ip === cleanTarget && (b.expiresAtMs === null || b.expiresAtMs > nowMs)
  );
  if (firewall) {
    return {
      allowed: false,
      matchedRule: rule,
      count: 0,
      remaining: 0,
      retryAfterSec: firewall.expiresAtMs ? Math.ceil((firewall.expiresAtMs - nowMs) / 1000) : 3600,
      action: "block",
    };
  }
  if (!rule) {
    return { allowed: true, matchedRule: null, count: 0, remaining: Number.MAX_SAFE_INTEGER, retryAfterSec: 0, action: null };
  }
  const buckets = readSaasJson<Record<string, number[]>>(RATE_BUCKETS_KEY, {});
  const key = `${scope}:${rule.target === "*" ? cleanTarget : rule.target}:${cleanTarget}`;
  const windowMs = rule.windowSec * 1000;
  const hits = (Array.isArray(buckets[key]) ? buckets[key] : []).filter((t) => typeof t === "number" && t > nowMs - windowMs && t <= nowMs);
  hits.push(nowMs);
  buckets[key] = hits.slice(-2000);
  writeSaasJson(RATE_BUCKETS_KEY, buckets);
  const count = hits.length;
  const allowed = count <= rule.limit;
  if (!allowed) {
    const oldest = hits[Math.max(0, count - rule.limit - 1)] ?? nowMs;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
    const events = getRateLimitEvents();
    writeSaasJson(RATE_EVENTS_KEY, [
      { atMs: nowMs, scope, target: cleanTarget, ruleId: rule.id, action: rule.action, count },
      ...events,
    ].slice(0, 50));
    return { allowed: false, matchedRule: rule, count, remaining: 0, retryAfterSec, action: rule.action };
  }
  return { allowed: true, matchedRule: rule, count, remaining: rule.limit - count, retryAfterSec: 0, action: null };
}

export function resetRateLimitBuckets(): void {
  removeSaasKey(RATE_BUCKETS_KEY);
  removeSaasKey(RATE_EVENTS_KEY);
}

export function resetRateLimitRules(): void {
  removeSaasKey(RATE_RULES_KEY);
}

/* ============================ 13) نظام الترحيل وإدارة النسخ (Migration & Schema Versioning) ============================ */

export interface SaasMigrationDef {
  version: number;
  key: string;
  name: string;
  description: string;
  zeroDowntime: boolean;
  durationMs: number;
}

export interface SaasMigration extends SaasMigrationDef {
  applied: boolean;
  appliedAtMs: number | null;
}

const MIGRATIONS_KEY = "bebo_owner_saas_migrations_v1";

export const SAAS_MIGRATIONS: SaasMigrationDef[] = [
  {
    version: SCHEMA_VERSION + 1,
    key: "v4_control_plane",
    name: "Control Plane Tables",
    description: "جداول Blueprints والنطاقات وجلسات الدعم وعدّادات الشرائح وسجل التدقيق المتسلسل.",
    zeroDowntime: true,
    durationMs: 84,
  },
  {
    version: SCHEMA_VERSION + 2,
    key: "v5_commerce_extensions",
    name: "Commerce Extensions",
    description: "مفاتيح Idempotency للويبهوكس، API Keys للعملاء، العملات والضرائب، وفهارس التوصيات.",
    zeroDowntime: true,
    durationMs: 96,
  },
  {
    version: SCHEMA_VERSION + 3,
    key: "v6_ops_guardrails",
    name: "Ops & Guardrails",
    description: "جداول التليمتري، دورة التحصيل Dunning، حدود المعدل وقواعد الجدار الناري.",
    zeroDowntime: true,
    durationMs: 72,
  },
  {
    version: SCHEMA_VERSION + 4,
    key: "v7_growth_suite",
    name: "Growth Suite",
    description: "استرداد السلات، نقاط الولاء، شركات الشحن، والصلاحيات الدقيقة للموظفين.",
    zeroDowntime: true,
    durationMs: 110,
  },
  {
    version: SCHEMA_VERSION + 5,
    key: "v8_ai_and_localization",
    name: "AI & Local Compliance",
    description: "فهرس البحث الدلالي، أصول Media CDN، وحقول الفاتورة الإلكترونية.",
    zeroDowntime: true,
    durationMs: 128,
  },
];

interface MigrationState {
  applied?: Record<string, { appliedAtMs: number; durationMs: number }>;
}

function readMigrationState(): MigrationState {
  const raw = readSaasJson<MigrationState>(MIGRATIONS_KEY, {});
  return raw && typeof raw === "object" ? raw : {};
}

export function getSaasMigrations(): SaasMigration[] {
  const state = readMigrationState();
  const applied = state.applied && typeof state.applied === "object" ? state.applied : {};
  return SAAS_MIGRATIONS.map((m) => {
    const meta = applied[m.key];
    return {
      ...m,
      applied: Boolean(meta),
      appliedAtMs: meta ? Number(meta.appliedAtMs) || null : null,
    };
  });
}

export function getSaasSchemaVersion(): number {
  const applied = getSaasMigrations().filter((m) => m.applied);
  return applied.length > 0 ? Math.max(...applied.map((m) => m.version)) : SCHEMA_VERSION;
}

export function runPendingSaasMigrations(nowMs = Date.now()): {
  ok: boolean;
  appliedKeys: string[];
  currentVersion: number;
  message: string;
} {
  const state = readMigrationState();
  const applied = { ...(state.applied || {}) };
  const pending = SAAS_MIGRATIONS.filter((m) => !applied[m.key]);
  if (pending.length === 0) {
    return { ok: true, appliedKeys: [], currentVersion: getSaasSchemaVersion(), message: "كل الترحيلات مطبقة بالفعل — النسخة محدثة." };
  }
  const appliedKeys: string[] = [];
  let cursor = nowMs;
  for (const m of pending) {
    cursor += m.durationMs;
    applied[m.key] = { appliedAtMs: cursor, durationMs: m.durationMs };
    appliedKeys.push(m.key);
  }
  if (!writeSaasJson(MIGRATIONS_KEY, { applied, lastRunAtMs: nowMs })) {
    return { ok: false, appliedKeys: [], currentVersion: getSaasSchemaVersion(), message: "تعذّر حفظ حالة الترحيل." };
  }
  appendImmutableAudit("owner", "migration.run", appliedKeys.join(", "));
  return {
    ok: true,
    appliedKeys,
    currentVersion: getSaasSchemaVersion(),
    message: `تم تطبيق ${appliedKeys.length} ترحيل بدون تعطيل الخدمة (Zero-downtime).`,
  };
}

export function rollbackLastSaasMigration(): { ok: boolean; message: string } {
  const migrations = getSaasMigrations().filter((m) => m.applied);
  if (migrations.length === 0) return { ok: false, message: "لا يوجد ترحيل مطبق للتراجع عنه." };
  const last = migrations.sort((a, b) => b.version - a.version)[0];
  const state = readMigrationState();
  const applied = { ...(state.applied || {}) };
  delete applied[last.key];
  if (!writeSaasJson(MIGRATIONS_KEY, { applied })) return { ok: false, message: "تعذّر التراجع." };
  appendImmutableAudit("owner", "migration.rollback", last.key);
  return { ok: true, message: `تم التراجع عن ${last.name} (v${last.version}).` };
}

export function resetSaasMigrations(): void {
  removeSaasKey(MIGRATIONS_KEY);
}

export function resetSaasOpsState(): void {
  removeSaasKey(TELEMETRY_CONFIG_KEY);
  removeSaasKey(TELEMETRY_EVENTS_KEY);
  removeSaasKey(DUNNING_CONFIG_KEY);
  removeSaasKey(DUNNING_INVOICES_KEY);
  removeSaasKey(RATE_RULES_KEY);
  removeSaasKey(RATE_BUCKETS_KEY);
  removeSaasKey(RATE_EVENTS_KEY);
  removeSaasKey(FIREWALL_KEY);
  removeSaasKey(MIGRATIONS_KEY);
}
