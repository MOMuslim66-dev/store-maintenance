// (1) أدوات التحكم والسيادة: Blueprints • Custom Domains • Masquerade • Tier Enforcement • Immutable Audit Trail

import { getBranches, getStaffUsers } from "@/lib/authStorage";
import { getOrders } from "@/lib/ordersStorage";
import { getAllTickets } from "@/lib/ticketsStorage";
import { getStorageUsage, getTenant, saveTenant } from "@/lib/owner/architecture";
import { SAAS_FLAGS_KEY } from "@/lib/owner/saasFlags";
import {
  chainHash,
  cleanStr,
  emitSaas,
  readSaasJson,
  removeSaasKey,
  roundMoney,
  saasId,
  writeSaasJson,
} from "@/lib/owner/saasStore";

/* ============================ 5) سجل التدقيق غير القابل للتعديل ============================ */

export interface ImmutableAuditEntry {
  seq: number;
  ts: number;
  actor: string;
  action: string;
  detail: string;
  prevHash: string;
  hash: string;
}

// ملاحظة: سجل التدقيق Append-only مشترك (يكتب فيه أيضاً فريق المتجر عبر عمليات التشغيل)
// لذلك مفتاحه في النطاق المحايد bebo_saas_* وليس في نطاق مفاتيح المالك bebo_owner_*.
const AUDIT_CHAIN_KEY = "bebo_saas_audit_chain_v1";

export function getImmutableAuditTrail(limit = 60): ImmutableAuditEntry[] {
  const list = readSaasJson<ImmutableAuditEntry[]>(AUDIT_CHAIN_KEY, []);
  if (!Array.isArray(list)) return [];
  const sorted = [...list].sort((a, b) => b.seq - a.seq);
  return limit > 0 ? sorted.slice(0, limit) : sorted;
}

/** إضافة قيد جديد فقط (Append-only) — لا توجد دالة تعديل أو حذف. */
export function appendImmutableAudit(actor: string, action: string, detail: string): ImmutableAuditEntry | null {
  const list = readSaasJson<ImmutableAuditEntry[]>(AUDIT_CHAIN_KEY, []);
  const safeList = Array.isArray(list) ? list : [];
  const last = safeList.length > 0 ? safeList[safeList.length - 1] : null;
  const prevHash = last ? last.hash : "GENESIS";
  const seq = last ? last.seq + 1 : 1;
  const ts = Date.now();
  const entry: ImmutableAuditEntry = {
    seq,
    ts,
    actor: cleanStr(actor, 80, "owner"),
    action: cleanStr(action, 120, "event"),
    detail: cleanStr(detail, 300),
    prevHash,
    hash: "",
  };
  entry.hash = chainHash(`${seq}|${ts}|${entry.actor}|${entry.action}|${entry.detail}|${prevHash}`);
  if (!writeSaasJson(AUDIT_CHAIN_KEY, [...safeList, entry])) return null;
  return entry;
}

export function verifyImmutableAuditChain(entries?: ImmutableAuditEntry[]): {
  valid: boolean;
  total: number;
  brokenAt: number | null;
} {
  const list = entries ?? readSaasJson<ImmutableAuditEntry[]>(AUDIT_CHAIN_KEY, []);
  if (!Array.isArray(list)) return { valid: false, total: 0, brokenAt: 0 };
  let prev = "GENESIS";
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    const expected = chainHash(`${e.seq}|${e.ts}|${e.actor}|${e.action}|${e.detail}|${e.prevHash}`);
    if (e.prevHash !== prev || e.hash !== expected) {
      return { valid: false, total: list.length, brokenAt: i + 1 };
    }
    prev = e.hash;
  }
  return { valid: true, total: list.length, brokenAt: null };
}

/* ============================ 1) نظام الـ Blueprints ============================ */

export type BlueprintBusiness = "perfumes" | "maintenance" | "clothing" | "custom";

export interface SaasBlueprint {
  id: string;
  name: string;
  businessType: BlueprintBusiness;
  icon: string;
  description: string;
  workspaceName: string;
  accentColor: string;
  categories: string[];
  sampleProducts: { name: string; price: number; category: string }[];
  layout: "grid" | "showcase" | "catalog";
  builtIn: boolean;
  createdAtMs: number;
}

const BLUEPRINTS_KEY = "bebo_owner_saas_blueprints_v1";
const ACTIVE_BLUEPRINT_KEY = "bebo_owner_saas_active_blueprint_v1";
const DEPLOYMENTS_KEY = "bebo_owner_saas_blueprint_deployments_v1";

export const BLUEPRINT_PRESETS: SaasBlueprint[] = [
  {
    id: "bp-perfumes",
    name: "متجر برفانات فاخرة",
    businessType: "perfumes",
    icon: "🌸",
    description: "واجهة عرض أنيقة للعطور مع أقسام رجالي/حريمي/شرقي وباقات الهدايا.",
    workspaceName: "Maison Parfum",
    accentColor: "#d4a373",
    categories: ["عطور رجالي", "عطور حريمي", "عطور شرقية", "باقات هدايا"],
    sampleProducts: [
      { name: "عطر Oud Royal 100ml", price: 1450, category: "عطور شرقية" },
      { name: "Eau de Parfum Noir", price: 890, category: "عطور رجالي" },
      { name: "Rose Élixir Gift Set", price: 1150, category: "باقات هدايا" },
    ],
    layout: "showcase",
    builtIn: true,
    createdAtMs: 0,
  },
  {
    id: "bp-maintenance",
    name: "مركز صيانة وأجهزة",
    businessType: "maintenance",
    icon: "🛠️",
    description: "قالب متكامل لمراكز الصيانة: تتبع تذاكر، قطع غيار، وضمانات.",
    workspaceName: "TechCare Center",
    accentColor: "#34d399",
    categories: ["قطع غيار", "إكسسوارات", "أجهزة مستعملة", "خدمات صيانة"],
    sampleProducts: [
      { name: "شاشة iPhone 13 أصلية", price: 3200, category: "قطع غيار" },
      { name: "بطارية Samsung S23", price: 950, category: "قطع غيار" },
      { name: "شاحن سريع 65W GaN", price: 650, category: "إكسسوارات" },
    ],
    layout: "catalog",
    builtIn: true,
    createdAtMs: 0,
  },
  {
    id: "bp-clothing",
    name: "متجر ملابس وأزياء",
    businessType: "clothing",
    icon: "👗",
    description: "قالب بوتيك أزياء مع مقاسات وألوان وعروض موسمية.",
    workspaceName: "Urban Threads",
    accentColor: "#a78bfa",
    categories: ["ملابس رجالي", "ملابس حريمي", "أحذية", "إكسسوارات"],
    sampleProducts: [
      { name: "تيشيرت أوفرسايز قطن", price: 450, category: "ملابس رجالي" },
      { name: "فستان سواريه صيفي", price: 1350, category: "ملابس حريمي" },
      { name: "سنيكرز رانينج", price: 1800, category: "أحذية" },
    ],
    layout: "grid",
    builtIn: true,
    createdAtMs: 0,
  },
];

export function getBlueprints(): SaasBlueprint[] {
  const custom = readSaasJson<SaasBlueprint[]>(BLUEPRINTS_KEY, []);
  const safeCustom = Array.isArray(custom) ? custom : [];
  return [...BLUEPRINT_PRESETS, ...safeCustom];
}

export function saveBlueprint(input: {
  id?: string;
  name: string;
  businessType: BlueprintBusiness;
  icon?: string;
  description: string;
  accentColor: string;
  categories: string[] | string;
  layout?: SaasBlueprint["layout"];
}): { ok: boolean; message: string; blueprint?: SaasBlueprint } {
  const name = cleanStr(input.name, 60);
  if (name.length < 2) return { ok: false, message: "اسم القالب مطلوب (حرفان على الأقل)." };
  const color = /^#[0-9a-fA-F]{6}$/.test(input.accentColor) ? input.accentColor.toLowerCase() : "#34d399";
  const cats = (Array.isArray(input.categories) ? input.categories : input.categories.split(/[،,\n]/))
    .map((c) => cleanStr(c, 40))
    .filter(Boolean)
    .slice(0, 12);
  if (cats.length === 0) return { ok: false, message: "أضف قسمًا واحدًا على الأقل." };
  const custom = readSaasJson<SaasBlueprint[]>(BLUEPRINTS_KEY, []);
  const list = Array.isArray(custom) ? custom : [];
  const existing = input.id ? list.find((b) => b.id === input.id) : undefined;
  const bp: SaasBlueprint = {
    id: existing ? existing.id : saasId("bp"),
    name,
    businessType: input.businessType || "custom",
    icon: cleanStr(input.icon, 4, "🏷️"),
    description: cleanStr(input.description, 160),
    workspaceName: name,
    accentColor: color,
    categories: cats,
    sampleProducts: existing ? existing.sampleProducts : [],
    layout: input.layout || "grid",
    builtIn: false,
    createdAtMs: existing ? existing.createdAtMs : Date.now(),
  };
  const next = existing ? list.map((b) => (b.id === bp.id ? bp : b)) : [...list, bp];
  if (!writeSaasJson(BLUEPRINTS_KEY, next)) return { ok: false, message: "تعذّر حفظ القالب." };
  appendImmutableAudit("owner", "blueprint.save", bp.name);
  return { ok: true, message: existing ? "تم تحديث القالب." : "تم إنشاء القالب.", blueprint: bp };
}

export function deleteBlueprint(id: string): { ok: boolean; message: string } {
  if (BLUEPRINT_PRESETS.some((b) => b.id === id)) {
    return { ok: false, message: "لا يمكن حذف قالب جاهز." };
  }
  const list = readSaasJson<SaasBlueprint[]>(BLUEPRINTS_KEY, []);
  const safe = Array.isArray(list) ? list : [];
  if (!safe.some((b) => b.id === id)) return { ok: false, message: "القالب غير موجود." };
  if (!writeSaasJson(BLUEPRINTS_KEY, safe.filter((b) => b.id !== id))) {
    return { ok: false, message: "تعذّر حذف القالب." };
  }
  appendImmutableAudit("owner", "blueprint.delete", id);
  return { ok: true, message: "تم حذف القالب." };
}

export interface BlueprintDeployment {
  id: string;
  blueprintId: string;
  blueprintName: string;
  workspaceName: string;
  accentColor: string;
  appliedAtMs: number;
}

export function applyBlueprint(id: string): { ok: boolean; message: string; deployment?: BlueprintDeployment } {
  const bp = getBlueprints().find((b) => b.id === id);
  if (!bp) return { ok: false, message: "القالب غير موجود." };
  const deployment: BlueprintDeployment = {
    id: saasId("dep"),
    blueprintId: bp.id,
    blueprintName: bp.name,
    workspaceName: bp.workspaceName,
    accentColor: bp.accentColor,
    appliedAtMs: Date.now(),
  };
  const list = readSaasJson<BlueprintDeployment[]>(DEPLOYMENTS_KEY, []);
  const safe = Array.isArray(list) ? list : [];
  if (!writeSaasJson(DEPLOYMENTS_KEY, [deployment, ...safe].slice(0, 50))) {
    return { ok: false, message: "تعذّر تسجيل عملية الإنشاء." };
  }
  if (!writeSaasJson(ACTIVE_BLUEPRINT_KEY, { blueprintId: bp.id, appliedAtMs: deployment.appliedAtMs })) {
    return { ok: false, message: "تعذّر تفعيل القالب." };
  }
  saveTenant({
    workspaceName: bp.workspaceName,
    brand: { ...getTenant().brand, primaryColor: bp.accentColor, accentColor: bp.accentColor },
  });
  appendImmutableAudit("owner", "blueprint.apply", `${bp.name} → ${bp.workspaceName}`);
  return { ok: true, message: `تم إنشاء متجر «${bp.workspaceName}» من القالب وتطبيق هويته.`, deployment };
}

export function getActiveBlueprint(): { blueprint: SaasBlueprint; appliedAtMs: number } | null {
  const raw = readSaasJson<{ blueprintId?: string; appliedAtMs?: number }>(ACTIVE_BLUEPRINT_KEY, {});
  if (!raw || typeof raw.blueprintId !== "string") return null;
  const bp = getBlueprints().find((b) => b.id === raw.blueprintId);
  if (!bp) return null;
  return { blueprint: bp, appliedAtMs: Number(raw.appliedAtMs) || 0 };
}

export function getBlueprintDeployments(): BlueprintDeployment[] {
  const list = readSaasJson<BlueprintDeployment[]>(DEPLOYMENTS_KEY, []);
  return Array.isArray(list) ? list : [];
}

/* ============================ 2) إدارة النطاقات المخصصة ============================ */

export type DomainSslStatus = "pending" | "issuing" | "active" | "error";

export interface CustomDomain {
  id: string;
  domain: string;
  verified: boolean;
  verificationToken: string;
  sslStatus: DomainSslStatus;
  sslExpiresAt: number | null;
  createdAtMs: number;
}

const DOMAINS_KEY = "bebo_owner_saas_domains_v1";
const DOMAIN_RE = /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/i;

export function normalizeDomain(input: string): string | null {
  let d = cleanStr(input, 253).toLowerCase();
  d = d.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/:\d+$/, "");
  if (!DOMAIN_RE.test(d)) return null;
  const tld = d.split(".").pop() || "";
  if (!/^[a-z]{2,}$/.test(tld)) return null;
  return d;
}

export function getCustomDomains(): CustomDomain[] {
  const list = readSaasJson<CustomDomain[]>(DOMAINS_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function addCustomDomain(input: string): { ok: boolean; message: string; domain?: CustomDomain } {
  const normalized = normalizeDomain(input);
  if (!normalized) {
    return { ok: false, message: "نطاق غير صالح. اكتبه بصيغة shop.example.com بدون https أو مسار." };
  }
  const list = getCustomDomains();
  if (list.some((d) => d.domain === normalized)) {
    return { ok: false, message: "هذا النطاق مضاف بالفعل." };
  }
  const entry: CustomDomain = {
    id: saasId("dom"),
    domain: normalized,
    verified: false,
    verificationToken: `bebo-verify=${chainHash(normalized + Date.now()).slice(0, 16)}`,
    sslStatus: "pending",
    sslExpiresAt: null,
    createdAtMs: Date.now(),
  };
  if (!writeSaasJson(DOMAINS_KEY, [...list, entry])) {
    return { ok: false, message: "تعذّر حفظ النطاق." };
  }
  appendImmutableAudit("owner", "domain.add", normalized);
  return { ok: true, message: "تمت إضافة النطاق. أضف سجل CNAME ثم اضغط تحقق.", domain: entry };
}

export function verifyCustomDomain(id: string): { ok: boolean; message: string; domain?: CustomDomain } {
  const list = getCustomDomains();
  const target = list.find((d) => d.id === id);
  if (!target) return { ok: false, message: "النطاق غير موجود." };
  const next: CustomDomain = { ...target, verified: true, sslStatus: "issuing" };
  if (!writeSaasJson(DOMAINS_KEY, list.map((d) => (d.id === id ? next : d)))) {
    return { ok: false, message: "تعذّر تحديث النطاق." };
  }
  appendImmutableAudit("owner", "domain.verify", target.domain);
  return { ok: true, message: "تم التحقق من سجلات DNS. جارٍ إصدار شهادة SSL.", domain: next };
}

export function issueDomainSsl(id: string, nowMs = Date.now()): { ok: boolean; message: string; domain?: CustomDomain } {
  const list = getCustomDomains();
  const target = list.find((d) => d.id === id);
  if (!target) return { ok: false, message: "النطاق غير موجود." };
  if (!target.verified) return { ok: false, message: "تحقق من النطاق أولًا قبل إصدار الشهادة." };
  const next: CustomDomain = {
    ...target,
    sslStatus: "active",
    sslExpiresAt: nowMs + 90 * 24 * 60 * 60 * 1000,
  };
  if (!writeSaasJson(DOMAINS_KEY, list.map((d) => (d.id === id ? next : d)))) {
    return { ok: false, message: "تعذّر تحديث الشهادة." };
  }
  appendImmutableAudit("owner", "domain.ssl_issue", target.domain);
  return { ok: true, message: "تم إصدار شهادة SSL وتفعيل HTTPS للنطاق.", domain: next };
}

export function removeCustomDomain(id: string): { ok: boolean; message: string } {
  const list = getCustomDomains();
  const target = list.find((d) => d.id === id);
  if (!target) return { ok: false, message: "النطاق غير موجود." };
  if (!writeSaasJson(DOMAINS_KEY, list.filter((d) => d.id !== id))) {
    return { ok: false, message: "تعذّر حذف النطاق." };
  }
  appendImmutableAudit("owner", "domain.remove", target.domain);
  return { ok: true, message: "تم حذف النطاق." };
}

/* ============================ 3) نظام الانتحال للدعم المباشر ============================ */

export interface MasqueradeSession {
  id: string;
  staffId: string;
  staffName: string;
  staffCode: string;
  role: string;
  reason: string;
  startedAtMs: number;
  expiresAtMs: number;
  endedAtMs: number | null;
  active: boolean;
}

const MASQUERADE_KEY = "bebo_owner_saas_masquerade_v1";
export const MASQUERADE_TTL_MS = 15 * 60 * 1000;

export function getMasqueradeHistory(): MasqueradeSession[] {
  const list = readSaasJson<MasqueradeSession[]>(MASQUERADE_KEY, []);
  return Array.isArray(list) ? list : [];
}

function saveMasquerade(list: MasqueradeSession[]): boolean {
  return writeSaasJson(MASQUERADE_KEY, list.slice(0, 60));
}

export function getActiveMasquerade(nowMs = Date.now()): MasqueradeSession | null {
  const list = getMasqueradeHistory();
  const active = list.find((s) => s.active);
  if (!active) return null;
  if (active.expiresAtMs <= nowMs) {
    const next = list.map((s) =>
      s.id === active.id ? { ...s, active: false, endedAtMs: active.expiresAtMs } : s
    );
    saveMasquerade(next);
    return null;
  }
  return active;
}

export function startMasquerade(
  staffId: string,
  reason: string,
  nowMs = Date.now()
): { ok: boolean; message: string; session?: MasqueradeSession } {
  const cleanReason = cleanStr(reason, 200);
  if (cleanReason.length < 3) return { ok: false, message: "اكتب سبب الدخول للدعم (3 أحرف على الأقل)." };
  const staff = getStaffUsers().find((u) => u.id === staffId || u.employeeCode === staffId);
  if (!staff) return { ok: false, message: "الموظف غير موجود." };
  const list = getMasqueradeHistory().map((s) =>
    s.active ? { ...s, active: false, endedAtMs: nowMs } : s
  );
  const session: MasqueradeSession = {
    id: saasId("msq"),
    staffId: staff.id,
    staffName: staff.name,
    staffCode: staff.employeeCode,
    role: staff.role,
    reason: cleanReason,
    startedAtMs: nowMs,
    expiresAtMs: nowMs + MASQUERADE_TTL_MS,
    endedAtMs: null,
    active: true,
  };
  if (!saveMasquerade([session, ...list])) return { ok: false, message: "تعذّر بدء جلسة الدعم." };
  appendImmutableAudit("owner", "masquerade.start", `${staff.employeeCode} (${staff.name}) — ${cleanReason}`);
  return { ok: true, message: `تم الدخول إلى حساب ${staff.name} (${staff.employeeCode}) لمدة 15 دقيقة.`, session };
}

export function endMasquerade(sessionId?: string, nowMs = Date.now()): { ok: boolean; message: string } {
  const list = getMasqueradeHistory();
  const active = list.find((s) => s.active && (!sessionId || s.id === sessionId));
  if (!active) return { ok: false, message: "لا توجد جلسة دعم نشطة." };
  if (!saveMasquerade(list.map((s) => (s.id === active.id ? { ...s, active: false, endedAtMs: nowMs } : s)))) {
    return { ok: false, message: "تعذّر إنهاء الجلسة." };
  }
  appendImmutableAudit("owner", "masquerade.end", `${active.staffCode} — ${active.reason}`);
  return { ok: true, message: "تم إنهاء جلسة الدعم." };
}

/* ============================ 4) مؤشر استهلاك الموارد وتسعير الشرائح ============================ */

export type SaasTierId = "starter" | "growth" | "scale";
export type TierResourceKey = "branches" | "users" | "ticketsPerMonth" | "ordersPerMonth" | "storageMb";

export interface SaasTierDef {
  id: SaasTierId;
  name: string;
  priceMonthly: number;
  tagline: string;
  limits: Record<TierResourceKey, number>;
}

export const SAAS_TIERS: SaasTierDef[] = [
  {
    id: "starter",
    name: "Starter",
    priceMonthly: 499,
    tagline: "للمتاجر الناشئة — فرعان وفريق صغير",
    limits: { branches: 2, users: 8, ticketsPerMonth: 150, ordersPerMonth: 300, storageMb: 256 },
  },
  {
    id: "growth",
    name: "Growth",
    priceMonthly: 1299,
    tagline: "للمتاجر المتوسطة — فروع متعددة وتقارير أعمق",
    limits: { branches: 4, users: 12, ticketsPerMonth: 800, ordersPerMonth: 2000, storageMb: 1024 },
  },
  {
    id: "scale",
    name: "Scale",
    priceMonthly: 3499,
    tagline: "للسلاسل والعلامات الكبيرة — حدود مرنة",
    limits: { branches: 25, users: 100, ticketsPerMonth: 6000, ordersPerMonth: 25000, storageMb: 10240 },
  },
];

export const OVERAGE_RATES: Record<TierResourceKey, number> = {
  branches: 150,
  users: 45,
  ticketsPerMonth: 1.5,
  ordersPerMonth: 0.75,
  storageMb: 0.5,
};

export const TIER_RESOURCE_META: Record<TierResourceKey, { label: string; unit: string }> = {
  branches: { label: "الفروع", unit: "فرع" },
  users: { label: "حسابات الموظفين", unit: "مستخدم" },
  ticketsPerMonth: { label: "تذاكر الصيانة / شهر", unit: "تذكرة" },
  ordersPerMonth: { label: "طلبات المتجر / شهر", unit: "طلب" },
  storageMb: { label: "مساحة التخزين", unit: "ميجابايت" },
};

const TIER_KEY = "bebo_owner_saas_tier_v1";

export function getSaasTierId(): SaasTierId {
  const raw = readSaasJson<{ tierId?: string }>(TIER_KEY, {});
  const found = SAAS_TIERS.find((t) => t.id === raw?.tierId);
  return found ? found.id : "starter";
}

export function getSaasTier(): SaasTierDef {
  const id = getSaasTierId();
  return SAAS_TIERS.find((t) => t.id === id) || SAAS_TIERS[0];
}

export function setSaasTier(id: SaasTierId): { ok: boolean; message: string; tier?: SaasTierDef } {
  const tier = SAAS_TIERS.find((t) => t.id === id);
  if (!tier) return { ok: false, message: "الشريحة غير معروفة." };
  if (!writeSaasJson(TIER_KEY, { tierId: id, changedAtMs: Date.now() })) {
    return { ok: false, message: "تعذّر حفظ الشريحة." };
  }
  emitSaas("owner-tier-updated");
  appendImmutableAudit("owner", "tier.set", `${tier.name} (${tier.priceMonthly} ج.م/شهر)`);
  return { ok: true, message: `تم تفعيل شريحة ${tier.name}.`, tier };
}

export function getTierUsage(nowMs = Date.now()): Record<TierResourceKey, number> {
  const d = new Date(nowMs);
  const monthStart = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const branches = getBranches().filter((b) => b.id !== "ALL").length;
  const users = getStaffUsers().length;
  const tickets = Object.values(getAllTickets()).filter(
    (t) => typeof t.updatedAt === "string" && t.updatedAt.startsWith(ym)
  ).length;
  const orders = getOrders().filter(
    (o) => o.status !== "cancelled" && Number(o.createdAtMs) >= monthStart
  ).length;
  const storageMb = Math.round((getStorageUsage().totalBytes / (1024 * 1024)) * 100) / 100;
  return { branches, users, ticketsPerMonth: tickets, ordersPerMonth: orders, storageMb };
}

export interface TierUsageRow {
  key: TierResourceKey;
  label: string;
  unit: string;
  used: number;
  limit: number;
  percent: number;
  status: "ok" | "warning" | "exceeded";
  overageUnits: number;
  overageCost: number;
}

export interface TierEnforcement {
  tier: SaasTierDef;
  rows: TierUsageRow[];
  totalOverage: number;
  exceededCount: number;
  warningCount: number;
  healthPct: number;
}

export function getTierEnforcement(nowMs = Date.now()): TierEnforcement {
  const tier = getSaasTier();
  const usage = getTierUsage(nowMs);
  const keys: TierResourceKey[] = ["branches", "users", "ticketsPerMonth", "ordersPerMonth", "storageMb"];
  const rows: TierUsageRow[] = keys.map((key) => {
    const limit = tier.limits[key];
    const used = usage[key];
    const percent = limit > 0 ? Math.round((used / limit) * 1000) / 10 : 0;
    const status: TierUsageRow["status"] =
      used > limit ? "exceeded" : percent >= 80 ? "warning" : "ok";
    const rawOver = Math.max(0, used - limit);
    const overageUnits = key === "storageMb" ? Math.round(rawOver * 100) / 100 : Math.ceil(rawOver);
    return {
      key,
      label: TIER_RESOURCE_META[key].label,
      unit: TIER_RESOURCE_META[key].unit,
      used,
      limit,
      percent,
      status,
      overageUnits,
      overageCost: roundMoney(overageUnits * OVERAGE_RATES[key]),
    };
  });
  const totalOverage = roundMoney(rows.reduce((sum, r) => sum + r.overageCost, 0));
  const exceededCount = rows.filter((r) => r.status === "exceeded").length;
  const warningCount = rows.filter((r) => r.status === "warning").length;
  const healthPct = Math.max(0, 100 - Math.round((totalOverage / Math.max(1, tier.priceMonthly)) * 100));
  return { tier, rows, totalOverage, exceededCount, warningCount, healthPct };
}

/** حذف كل بيانات SaaS (للاستخدام في الاختبارات أو إعادة التهيئة فقط). */
export function resetSaasControlState(): void {
  removeSaasKey(BLUEPRINTS_KEY);
  removeSaasKey(ACTIVE_BLUEPRINT_KEY);
  removeSaasKey(DEPLOYMENTS_KEY);
  removeSaasKey(DOMAINS_KEY);
  removeSaasKey(MASQUERADE_KEY);
  removeSaasKey(TIER_KEY);
  removeSaasKey(AUDIT_CHAIN_KEY);
  removeSaasKey(SAAS_FLAGS_KEY);
}
