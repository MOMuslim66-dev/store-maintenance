import type { ExtendedRoleKey } from "@/lib/staffSystem";
import { getCurrentStaff, normalizeAdminRole } from "@/lib/authStorage";
import { getStaffMetaMap, resolveRoleKeyForUser } from "@/lib/staffSystem";

export type PermissionKey =
  | "view_admin"
  | "manage_staff"
  | "approve_leaves"
  | "approve_password_resets"
  | "manage_branches"
  | "manage_products"
  | "manage_categories"
  | "edit_branding_draft"
  | "publish_branding"
  | "manage_maintenance"
  | "issue_spare_parts"
  | "view_spare_stock"
  | "upload_inventory_sheets"
  | "approve_inventory_sheets"
  | "confirm_warehouse_returns"
  | "manage_stock_transfers"
  | "create_sales"
  | "view_commissions"
  | "edit_commission_rates"
  | "view_reports"
  | "view_audit_log"
  | "purge_audit_log"
  | "manage_design";

export const ROLE_PERMISSIONS: Record<ExtendedRoleKey, PermissionKey[]> = {
  general_manager: [
    "view_admin",
    "manage_staff",
    "approve_leaves",
    "approve_password_resets",
    "manage_branches",
    "manage_products",
    "manage_categories",
    "edit_branding_draft",
    "publish_branding",
    "manage_maintenance",
    "issue_spare_parts",
    "view_spare_stock",
    "upload_inventory_sheets",
    "approve_inventory_sheets",
    "confirm_warehouse_returns",
    "manage_stock_transfers",
    "create_sales",
    "view_commissions",
    "edit_commission_rates",
    "view_reports",
    "view_audit_log",
    "purge_audit_log",
    "manage_design",
  ],
  branch_manager: [
    "view_admin",
    "approve_leaves",
    "manage_maintenance",
    "view_spare_stock",
    "manage_stock_transfers",
    "create_sales",
    "view_commissions",
    "view_reports",
  ],
  maintenance_supervisor: [
    "view_admin",
    "manage_maintenance",
    "issue_spare_parts",
    "view_spare_stock",
    "approve_inventory_sheets",
  ],
  warehouse_keeper: [
    "view_admin",
    "view_spare_stock",
    "upload_inventory_sheets",
    "confirm_warehouse_returns",
    "manage_stock_transfers",
  ],
  sales: ["view_admin", "create_sales", "view_commissions"],
  website_coordinator: [
    "view_admin",
    "manage_products",
    "manage_categories",
    "manage_design",
    "edit_branding_draft",
    "publish_branding",
    "approve_inventory_sheets",
  ],
  designer: [
    "view_admin",
    "manage_design",
    "edit_branding_draft",
    "publish_branding",
  ],
  custom: ["view_admin"],
};

export function normalizeToSixRoles(role?: string | null): ExtendedRoleKey {
  if (!role) return "sales";
  const mapped = normalizeAdminRole(role);
  if (mapped === "general_manager") return "general_manager";
  if (mapped === "branch_manager") return "branch_manager";
  if (mapped === "maintenance_supervisor") return "maintenance_supervisor";
  if (mapped === "warehouse_keeper") return "warehouse_keeper";
  if (mapped === "website_coordinator") return "website_coordinator";
  if (mapped === "sales") return "sales";
  if (mapped === "designer") return "designer";
  return "custom";
}

export function hasRolePermission(
  role: ExtendedRoleKey | string | null | undefined,
  permission: PermissionKey
): boolean {
  if (!role) return false;
  const normalized = normalizeToSixRoles(role);
  return ROLE_PERMISSIONS[normalized]?.includes(permission) ?? false;
}

export function canCurrentUser(permission: PermissionKey): boolean {
  const user = getCurrentStaff();
  if (!user) return false;
  const metaMap = getStaffMetaMap();
  const primary = resolveRoleKeyForUser(user, metaMap);
  if (hasRolePermission(primary, permission)) return true;
  return (user.secondaryRoles || []).some((r) => hasRolePermission(r, permission));
}

/**
 * بوابة لوحة المصمم.
 * تُسمح لأي حساب يملك manage_design، أو أي حساب يملك صلاحيتي
 * تعديل ونشر الهوية البصرية معًا (edit_branding_draft + publish_branding)
 * حتى لا تُقفل اللوحة على أدوار البراندنج القديمة.
 */
export function canAccessDesignStudio(): boolean {
  if (canCurrentUser("manage_design")) return true;
  return canCurrentUser("edit_branding_draft") && canCurrentUser("publish_branding");
}

export function canManageStorefrontSections(): boolean {
  return (
    canAccessDesignStudio() ||
    canCurrentUser("manage_categories") ||
    canCurrentUser("manage_products")
  );
}

export function canDrawFromWarehouse(): boolean {
  return (
    canCurrentUser("manage_stock_transfers") ||
    canCurrentUser("approve_inventory_sheets") ||
    canAccessDesignStudio()
  );
}

export function canPurgeAuditLogs(): boolean {
  return canCurrentUser("purge_audit_log");
}

export function assertPermission(permission: PermissionKey): void {
  if (!canCurrentUser(permission)) {
    throw new Error(`PERMISSION_DENIED:${permission}`);
  }
}

export function getCurrentUserRole(): ExtendedRoleKey | null {
  const user = getCurrentStaff();
  if (!user) return null;
  return resolveRoleKeyForUser(user, getStaffMetaMap());
}
