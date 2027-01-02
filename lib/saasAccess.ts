// مصفوفة الصلاحيات المشتركة لمنصة SaaS — تفصل بين:
// 1) طبقة التحكم السيادية (Control Plane): المالك فقط (التفعيل والحدود والبنية).
// 2) طبقة تشغيل المتجر (Tenant Ops): تُفتح للفريق حسب الدور + بوابة Feature Flags التي يضبطها المالك.
//
// الملف نقي (بدون تخزين) ويُستخدم من لوحة المالك /owner ومن مساحة عمل الفريق /admin.

export type SaasModuleId =
  | "blueprints"
  | "domains"
  | "masquerade"
  | "tier"
  | "audit"
  | "webhooks"
  | "apikeys"
  | "currency"
  | "merch"
  | "telemetry"
  | "dunning"
  | "ratelimit"
  | "migrations"
  | "carts"
  | "loyalty"
  | "shipping"
  | "permissions"
  | "overage"
  | "semantic"
  | "cdn"
  | "einvoice";

export type SaasModuleGroup = "control" | "commerce" | "ops" | "growth" | "intelligence";

export interface SaasModuleMeta {
  id: SaasModuleId;
  num: number;
  icon: string;
  title: string;
  desc: string;
  group: SaasModuleGroup;
  /** وحدة سيادية: إدارتها للمالك فقط (قد يملك الفريق صلاحية تشغيل/عرض محدودة بالاستثناء). */
  controlPlane: boolean;
  /** وحدة تمر عبر بوابة التفعيل (Feature Flags) قبل الظهور للفريق. */
  flagGated: boolean;
}

export const SAAS_MODULES: SaasModuleMeta[] = [
  { id: "blueprints", num: 1, icon: "🧩", title: "Blueprints", desc: "قوالب متاجر جاهزة لكل نشاط", group: "control", controlPlane: true, flagGated: false },
  { id: "domains", num: 2, icon: "🌐", title: "النطاقات المخصصة + SSL", desc: "ربط دومين العميل وإصدار الشهادات", group: "control", controlPlane: true, flagGated: false },
  { id: "masquerade", num: 3, icon: "🎭", title: "الانتحال للدعم", desc: "دخول مؤقت 15 دقيقة لحساب الموظف", group: "control", controlPlane: true, flagGated: false },
  { id: "tier", num: 4, icon: "📊", title: "تسعير الشرائح", desc: "حدود الباقات ومراقبة الاستهلاك", group: "control", controlPlane: true, flagGated: false },
  { id: "audit", num: 5, icon: "⛓️", title: "سجل التدقيق غير القابل للتعديل", desc: "سلسلة Hash Chain موقّعة", group: "control", controlPlane: true, flagGated: false },
  { id: "webhooks", num: 6, icon: "🔁", title: "Webhooks مع Idempotency", desc: "إشعارات آمنة بدون تكرار", group: "commerce", controlPlane: false, flagGated: true },
  { id: "apikeys", num: 7, icon: "🔑", title: "مفاتيح API للعملاء", desc: "مفاتيح بصلاحيات دقيقة Scopes", group: "commerce", controlPlane: false, flagGated: true },
  { id: "currency", num: 8, icon: "💱", title: "العملات المتعددة والضرائب", desc: "تحويل فوري وضريبة إقليمية", group: "commerce", controlPlane: false, flagGated: true },
  { id: "merch", num: 9, icon: "🤖", title: "التوصيات الذكية", desc: "اقتراحات تكاملية ومشابهة والأكثر طلبًا", group: "commerce", controlPlane: false, flagGated: true },
  { id: "telemetry", num: 10, icon: "📡", title: "التليمتري وتتبع الأخطاء", desc: "ربط Sentry / Axiom / Datadog", group: "ops", controlPlane: true, flagGated: false },
  { id: "dunning", num: 11, icon: "💳", title: "دورة حياة الاشتراك", desc: "إعادة محاولة السحب والتحصيل", group: "ops", controlPlane: true, flagGated: false },
  { id: "ratelimit", num: 12, icon: "🛡️", title: "تحديد المعدل والجدار الناري", desc: "حماية الطلبات وحظر الـ IP", group: "ops", controlPlane: true, flagGated: false },
  { id: "migrations", num: 13, icon: "🧬", title: "الترحيل والنسخ", desc: "تحديثات Schema بدون توقف", group: "ops", controlPlane: true, flagGated: false },
  { id: "carts", num: 14, icon: "🛒", title: "استرداد السلات المتروكة", desc: "تذكيرات بريد وواتساب تلقائية", group: "growth", controlPlane: false, flagGated: true },
  { id: "loyalty", num: 15, icon: "🎁", title: "الولاء والنقاط", desc: "مستويات ومكافآت واستبدال نقاط", group: "growth", controlPlane: false, flagGated: true },
  { id: "shipping", num: 16, icon: "🚚", title: "تجميع الشحن", desc: "مقارنة شركات الشحن وتتبع AWB", group: "growth", controlPlane: false, flagGated: true },
  { id: "permissions", num: 17, icon: "🔐", title: "صلاحيات الموظفين الدقيقة", desc: "مصفوفة أدوار × صلاحيات", group: "growth", controlPlane: false, flagGated: false },
  { id: "overage", num: 18, icon: "📈", title: "فوترة الزيادة والترقية", desc: "احتساب التجاوز وترقية تلقائية", group: "growth", controlPlane: true, flagGated: false },
  { id: "semantic", num: 19, icon: "🧠", title: "البحث الدلالي", desc: "فهم النية ومرادفات عربية/إنجليزية", group: "intelligence", controlPlane: false, flagGated: false },
  { id: "cdn", num: 20, icon: "🖼️", title: "تحسين الصور و CDN", desc: "تحويل WebP وتوفير الحجم", group: "intelligence", controlPlane: false, flagGated: true },
  { id: "einvoice", num: 21, icon: "🧾", title: "الفاتورة الإلكترونية", desc: "ETA مصر / ZATCA / FTA الإمارات", group: "intelligence", controlPlane: false, flagGated: true },
];

export const SAAS_MODULE_BY_ID: Record<SaasModuleId, SaasModuleMeta> = SAAS_MODULES.reduce(
  (acc, m) => {
    acc[m.id] = m;
    return acc;
  },
  {} as Record<SaasModuleId, SaasModuleMeta>
);

export type SaasRoleKey =
  | "owner"
  | "general_manager"
  | "maintenance_supervisor"
  | "warehouse_keeper"
  | "sales"
  | "website_coordinator";

export type SaasAccessLevel = "manage" | "operate" | "view";

export const SAAS_ACCESS_LABELS: Record<SaasAccessLevel, string> = {
  manage: "إدارة كاملة",
  operate: "تشغيل",
  view: "عرض فقط",
};

export const SAAS_ROLE_META: {
  key: SaasRoleKey;
  label: string;
  icon: string;
  scope: string;
}[] = [
  { key: "owner", label: "صاحب المنصة (Owner)", icon: "👑", scope: "كل الوحدات السيادية والتحكم المركزي" },
  { key: "general_manager", label: "المدير العام", icon: "🏢", scope: "إدارة وربط وامتثال النشاط" },
  { key: "maintenance_supervisor", label: "مشرف الصيانة", icon: "🔧", scope: "شحن تذاكر الإصلاح وحدود القطع" },
  { key: "warehouse_keeper", label: "أمين المخزن", icon: "📦", scope: "الشحن الداخلي ومتابعة الاستهلاك" },
  { key: "sales", label: "السيلز / الكاشير", icon: "🛍️", scope: "تنفيذ الولاء وتذكير السلات وعرض الضرائب" },
  { key: "website_coordinator", label: "المصمم / منسق الموقع", icon: "🎨", scope: "التوصيات والوسائط وتطبيق القالب" },
];

const ALL_MODULE_IDS = SAAS_MODULES.map((m) => m.id);

const OWNER_FULL_ACCESS = ALL_MODULE_IDS.reduce(
  (acc, id) => {
    acc[id] = "manage";
    return acc;
  },
  {} as Record<SaasModuleId, SaasAccessLevel>
);

/**
 * مصفوفة الصلاحيات لكل دور:
 * - المالك: كل الوحدات إدارة كاملة.
 * - المدير العام: وحدات التشغيل والربط والامتثال فقط (6,7,8,14,15,17,21) — لا يرى الوحدات السيادية أبدًا.
 * - باقي الأدوار: أجزاء تشغيلية/عرض محددة.
 */
export const SAAS_ROLE_ACCESS: Record<SaasRoleKey, Partial<Record<SaasModuleId, SaasAccessLevel>>> = {
  owner: OWNER_FULL_ACCESS,
  general_manager: {
    webhooks: "manage",
    apikeys: "manage",
    currency: "manage",
    carts: "manage",
    loyalty: "manage",
    permissions: "manage",
    einvoice: "manage",
  },
  maintenance_supervisor: {
    shipping: "operate",
    permissions: "view",
  },
  warehouse_keeper: {
    shipping: "operate",
    tier: "view",
    overage: "view",
  },
  sales: {
    currency: "view",
    loyalty: "operate",
    carts: "operate",
  },
  website_coordinator: {
    blueprints: "operate",
    merch: "manage",
    cdn: "manage",
  },
};

/** تحويل دور الموظف في /admin إلى دور SaaS. "custom" لا يحصل على أي وحدة (null). */
export function mapAdminRoleToSaasRole(roleKey: string, isGeneralManager = false): SaasRoleKey | null {
  if (isGeneralManager) return "general_manager";
  switch (roleKey) {
    case "general_manager":
    case "branch_manager":
      return "general_manager";
    case "maintenance_supervisor":
    case "technician":
      return "maintenance_supervisor";
    case "warehouse_keeper":
      return "warehouse_keeper";
    case "sales":
      return "sales";
    case "website_coordinator":
    case "designer":
      return "website_coordinator";
    default:
      return null;
  }
}

export interface ResolvedSaasModule {
  module: SaasModuleMeta;
  access: SaasAccessLevel;
  /** false = مطفأة من بوابة Feature Flags (المالك أغلقها للمتجر). */
  enabled: boolean;
}

/**
 * يحدد الوحدات التي يملكها الدور + مستوى الوصول + هل هي مفعّلة للمتجر.
 * - المالك يرى كل الوحدات دائمًا.
 * - غير المالك: لا تظهر له إلا الوحدات الموجودة في مصفوفة دوره (لا تظهر له الوحدات السيادية إطلاقًا)
 *   ولو كانت مغلقة ببوابة التفعيل تظهر بحالة enabled=false.
 */
export function resolveSaasModulesForRole(
  role: SaasRoleKey,
  flags?: Partial<Record<SaasModuleId, boolean>>
): ResolvedSaasModule[] {
  if (role === "owner") {
    return SAAS_MODULES.map((mod) => ({ module: mod, access: "manage", enabled: true }));
  }
  const matrix = SAAS_ROLE_ACCESS[role] || {};
  const out: ResolvedSaasModule[] = [];
  for (const mod of SAAS_MODULES) {
    const access = matrix[mod.id];
    if (!access) continue;
    const enabled = mod.flagGated ? flags?.[mod.id] !== false : true;
    out.push({ module: mod, access, enabled });
  }
  return out;
}

/** الوحدات الظاهرة فعليًا للفريق: مسموحة بالدور + مفعّلة ببوابة Feature Flags. */
export function getVisibleSaasModules(
  role: SaasRoleKey,
  flags?: Partial<Record<SaasModuleId, boolean>>
): ResolvedSaasModule[] {
  return resolveSaasModulesForRole(role, flags).filter((r) => r.enabled);
}

export function getSaasAccessLevel(role: SaasRoleKey, moduleId: SaasModuleId): SaasAccessLevel | null {
  return SAAS_ROLE_ACCESS[role]?.[moduleId] || null;
}

/** أسماء الأدوار التي تملك صلاحية على وحدة معينة (لعرضها بجانب Feature Flags). */
export function getRolesForModule(moduleId: SaasModuleId): { role: SaasRoleKey; access: SaasAccessLevel }[] {
  const out: { role: SaasRoleKey; access: SaasAccessLevel }[] = [];
  for (const meta of SAAS_ROLE_META) {
    const access = SAAS_ROLE_ACCESS[meta.key]?.[moduleId];
    if (access) out.push({ role: meta.key, access });
  }
  return out;
}
