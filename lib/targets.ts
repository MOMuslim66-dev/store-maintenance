// حساب نسبة التارجت للسيلز والفنيين.
// يقرأ نفس مفاتيح البيانات التي تستخدمها لوحة الإدارة (لا يغيّرها):
//   bebo_masr_target_commission_rules_v1  (نسب العمولة + الحد الأدنى للتارجت)
//   bebo_masr_sales_ledger_v1             (سجل المبيعات)
//   bebo_masr_tickets_v1                  (تذاكر الصيانة)
// ويستخدمه: لوحة المدير (TargetBoard) + بطاقة تحفيز السيلز.

import { getSalesLedger, getCurrentMonthKey, getStaffMetaMap } from "@/lib/staffSystem";
import { getAllTickets } from "@/lib/ticketsStorage";

export interface TargetRule {
  defaultRate: number;
  minTarget: number;
  overrides: Record<string, { rate?: number; minTarget?: number }>;
}

export interface TargetRules {
  sales: TargetRule;
  technicians: TargetRule;
}

export const TARGET_RULES_KEY = "bebo_masr_target_commission_rules_v1";

export const DEFAULT_TARGET_RULES: TargetRules = {
  sales: { defaultRate: 5, minTarget: 20, overrides: {} },
  technicians: { defaultRate: 8, minTarget: 15, overrides: {} },
};

export interface TargetRow {
  code: string;
  name: string;
  role: "sales" | "technicians";
  count: number;
  target: number;
  percent: number;
  remaining: number;
  reached: boolean;
  amount: number;
  commission: number;
}

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function getTargetRules(): TargetRules {
  if (!canUseStorage()) return DEFAULT_TARGET_RULES;
  try {
    const raw = window.localStorage.getItem(TARGET_RULES_KEY);
    if (!raw) return DEFAULT_TARGET_RULES;
    const parsed = JSON.parse(raw) as Partial<TargetRules>;
    return {
      sales: { ...DEFAULT_TARGET_RULES.sales, ...(parsed.sales || {}) },
      technicians: { ...DEFAULT_TARGET_RULES.technicians, ...(parsed.technicians || {}) },
    };
  } catch {
    return DEFAULT_TARGET_RULES;
  }
}

export function resolveRuleForCode(rules: TargetRules, role: "sales" | "technicians", code: string): TargetRule {
  const base = rules[role];
  const override = base.overrides?.[code.toUpperCase()];
  return {
    defaultRate: override?.rate ?? base.defaultRate,
    minTarget: override?.minTarget ?? base.minTarget,
    overrides: base.overrides,
  };
}

function monthOfTicket(updatedAt: string): string {
  // updatedAt في التذاكر بصيغة YYYY-MM-DD
  const value = (updatedAt || "").trim();
  if (/^\d{4}-\d{2}/.test(value)) return value.slice(0, 7);
  const parsed = Date.parse(value);
  if (Number.isFinite(parsed)) {
    const d = new Date(parsed);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }
  return "";
}

export function buildSalesTargetRows(monthKey = getCurrentMonthKey()): TargetRow[] {
  const rules = getTargetRules();
  const ledger = getSalesLedger().filter((s) => s.monthKey === monthKey);
  const grouped = new Map<string, { name: string; count: number; amount: number; commission: number }>();

  for (const entry of ledger) {
    const code = (entry.sellerCode || "").toUpperCase();
    if (!code) continue;
    const current = grouped.get(code) || {
      name: entry.sellerName || code,
      count: 0,
      amount: 0,
      commission: 0,
    };
    current.count += 1;
    current.amount += Number(entry.amount) || 0;
    if (entry.status === "confirmed") {
      current.commission += Number(entry.commissionAmount) || 0;
    }
    grouped.set(code, current);
  }

  return Array.from(grouped.entries())
    .map(([code, data]) => {
      const rule = resolveRuleForCode(rules, "sales", code);
      const target = Math.max(0, rule.minTarget);
      const percent = target > 0 ? Math.min(100, Math.round((data.count / target) * 100)) : 100;
      return {
        code,
        name: data.name,
        role: "sales" as const,
        count: data.count,
        target,
        percent,
        remaining: Math.max(0, target - data.count),
        reached: target === 0 || data.count >= target,
        amount: data.amount,
        commission: data.commission,
      };
    })
    .sort((a, b) => b.percent - a.percent);
}

export function buildTechnicianTargetRows(monthKey = getCurrentMonthKey()): TargetRow[] {
  const rules = getTargetRules();
  const tickets = Object.values(getAllTickets()).filter((t) => monthOfTicket(t.updatedAt) === monthKey);
  const grouped = new Map<string, { count: number; amount: number }>();

  for (const ticket of tickets) {
    const code = (ticket.technicianCode || "").toUpperCase();
    if (!code) continue;
    const current = grouped.get(code) || { count: 0, amount: 0 };
    current.count += 1;
    current.amount += Number(ticket.repairCost) || 0;
    grouped.set(code, current);
  }

  const metaMap = getStaffMetaMap();

  return Array.from(grouped.entries())
    .map(([code, data]) => {
      const rule = resolveRuleForCode(rules, "technicians", code);
      const target = Math.max(0, rule.minTarget);
      const percent = target > 0 ? Math.min(100, Math.round((data.count / target) * 100)) : 100;
      const meta = metaMap[code];
      return {
        code,
        name: meta ? code : code,
        role: "technicians" as const,
        count: data.count,
        target,
        percent,
        remaining: Math.max(0, target - data.count),
        reached: target === 0 || data.count >= target,
        amount: data.amount,
        commission: Math.round((data.amount * rule.defaultRate) / 100),
      };
    })
    .sort((a, b) => b.percent - a.percent);
}

export function buildMyTargetRow(
  role: "sales" | "technicians",
  code: string,
  monthKey = getCurrentMonthKey()
): TargetRow | null {
  const upper = (code || "").toUpperCase();
  if (!upper) return null;
  const rows = role === "sales" ? buildSalesTargetRows(monthKey) : buildTechnicianTargetRows(monthKey);
  const found = rows.find((r) => r.code === upper);
  if (found) return found;

  const rule = resolveRuleForCode(getTargetRules(), role, upper);
  const target = Math.max(0, rule.minTarget);
  return {
    code: upper,
    name: upper,
    role,
    count: 0,
    target,
    percent: target === 0 ? 100 : 0,
    remaining: target,
    reached: target === 0,
    amount: 0,
    commission: 0,
  };
}
