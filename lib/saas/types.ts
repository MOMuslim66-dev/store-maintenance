// أنواع مشتركة بين السيرفر والواجهة لميزات Multi-Tenant SaaS.

export type EntitlementSource = "checkout" | "plan" | "manual_override";

export type ReleaseScope = "all" | "plan" | "tenant";

export type ReleaseRole = "general_manager" | "admin";

export interface FeatureDefinition {
  key: string;
  name: string;
  description: string;
  category: string;
  default_enabled: boolean;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface TenantEntitlement {
  tenant_id: string;
  feature_key: string;
  enabled: boolean;
  source: EntitlementSource;
  updated_at: string;
  updated_by?: string | null;
}

export interface AuditLogEntry {
  id: number;
  tenant_id: string | null;
  actor_user_id: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface AppRelease {
  id: string;
  version: string;
  title: string;
  body_markdown: string;
  target_scope: ReleaseScope;
  target_plan: string | null;
  target_tenant_id: string | null;
  target_roles: ReleaseRole[];
  published_at: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AdminRelease extends AppRelease {
  read_at: string | null;
}

export interface OwnerFeatureOverview {
  configured: boolean;
  authenticated: boolean;
  isOwner: boolean;
  message?: string;
  features: FeatureDefinition[];
  entitlements: TenantEntitlement[];
  auditLogs: AuditLogEntry[];
}

export interface AdminReleaseState {
  configured: boolean;
  allowed: boolean;
  role: string | null;
  unreadCount: number;
  releases: AdminRelease[];
  message?: string;
}

export interface OwnerReleasesState {
  configured: boolean;
  authenticated: boolean;
  isOwner: boolean;
  releases: AppRelease[];
  message?: string;
}
