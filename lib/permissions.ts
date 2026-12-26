import type { StaffRole } from "@/lib/staffSystem";
import { getAuthSession } from "@/lib/authStorage";

export type PermissionKey =
  | "view_admin"
  | "manage_staff"
  | "approve_leaves"
  | "manage_products"
  | "manage_categories"
  | "edit_branding_draft"
  | "publish_branding"
  | "manage_maintenance"
  | "manage_device_requests"
  | "view_reports";

export const ROLE_PERMISSIONS: Record<StaffRole, PermissionKey[]> = {
  owner: [
    "view_admin",
    "manage_staff",
    "approve_leaves",
    "manage_products",
    "manage_categories",
    "edit_branding_draft",
    "publish_branding",
    "manage_maintenance",
    "manage_device_requests",
    "view_reports",
  ],
  designer_branding: [
    "view_admin",
    "manage_categories",
    "edit_branding_draft",
    "publish_branding",
  ],
  inventory_manager: [
    "view_admin",
    "manage_products",
    "manage_categories",
    "manage_device_requests",
    "view_reports",
  ],
  technician: [
    "view_admin",
    "manage_maintenance",
    "manage_device_requests",
  ],
  cashier: [
    "view_admin",
    "manage_maintenance",
    "view_reports",
  ],
};

export function hasRolePermission(role: StaffRole | null | undefined, permission: PermissionKey): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function canCurrentUser(permission: PermissionKey): boolean {
  const session = getAuthSession();
  if (!session) return false;
  return hasRolePermission(session.role, permission);
}

export function getCurrentUserRole(): StaffRole | null {
  return getAuthSession()?.role ?? null;
}
