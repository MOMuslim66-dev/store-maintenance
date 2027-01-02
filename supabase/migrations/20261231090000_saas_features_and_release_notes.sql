-- ============================================================================
-- BEBO MASR — Multi-tenant SaaS foundation
--   1) Feature catalog + per-tenant entitlements (checkout / plan / manual override)
--   2) Internal audit log for entitlement changes (append-only)
--   3) Admin-only release notes + per-user read receipts (RLS enforced)
--
-- Auth assumptions (Supabase Auth JWT app_metadata):
--   app_metadata.role      : 'owner' | 'admin' | 'general_manager' | ...
--   app_metadata.tenant_id : tenant UUID (required for tenant scoped reads)
--   app_metadata.plan_key  : current plan key (used by target_scope = 'plan')
--
-- NOTE: Authorization claims are read from app_metadata ONLY (never user_metadata).
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- Helpers
-- ----------------------------------------------------------------------------

create or replace function public.saas_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create or replace function public.saas_current_app_role()
returns text
language sql
stable
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '');
$$;

create or replace function public.saas_current_plan_key()
returns text
language sql
stable
as $$
  select coalesce(
    nullif(auth.jwt() -> 'app_metadata' ->> 'plan_key', ''),
    nullif(auth.jwt() -> 'app_metadata' ->> 'plan', ''),
    ''
  );
$$;

create or replace function public.saas_current_tenant_id()
returns uuid
language plpgsql
stable
as $$
declare
  v_raw text;
begin
  v_raw := auth.jwt() -> 'app_metadata' ->> 'tenant_id';
  if v_raw is null or v_raw = '' then
    return null;
  end if;
  begin
    return v_raw::uuid;
  exception when others then
    return null;
  end;
end;
$$;

create or replace function public.saas_is_platform_owner()
returns boolean
language sql
stable
as $$
  select public.saas_current_app_role() = 'owner';
$$;

create or replace function public.saas_is_release_reader()
returns boolean
language sql
stable
as $$
  select public.saas_current_app_role() in ('admin', 'general_manager');
$$;

-- ----------------------------------------------------------------------------
-- 1) features
-- ----------------------------------------------------------------------------

create table if not exists public.features (
  key text primary key
    check (key ~ '^[a-z0-9][a-z0-9_.-]{1,63}$'),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  description text not null default '',
  category text not null default 'general',
  default_enabled boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists features_category_active_idx
  on public.features (category, is_active);

drop trigger if exists features_touch_updated_at on public.features;
create trigger features_touch_updated_at
  before update on public.features
  for each row execute function public.saas_touch_updated_at();

-- ----------------------------------------------------------------------------
-- 2) tenant_entitlements
-- ----------------------------------------------------------------------------

create table if not exists public.tenant_entitlements (
  tenant_id uuid not null,
  feature_key text not null
    references public.features(key) on update cascade on delete restrict,
  enabled boolean not null default false,
  source text not null default 'manual_override'
    check (source in ('checkout', 'plan', 'manual_override')),
  updated_at timestamptz not null default timezone('utc', now()),
  updated_by uuid default auth.uid()
    references auth.users(id) on delete set null,
  constraint tenant_entitlements_pkey primary key (tenant_id, feature_key)
);

create index if not exists tenant_entitlements_tenant_enabled_idx
  on public.tenant_entitlements (tenant_id, enabled);
create index if not exists tenant_entitlements_feature_idx
  on public.tenant_entitlements (feature_key);

drop trigger if exists tenant_entitlements_touch_updated_at on public.tenant_entitlements;
create trigger tenant_entitlements_touch_updated_at
  before update on public.tenant_entitlements
  for each row execute function public.saas_touch_updated_at();

-- ----------------------------------------------------------------------------
-- 3) saas_audit_logs (append-only; manual overrides & entitlement sync)
-- ----------------------------------------------------------------------------

create table if not exists public.saas_audit_logs (
  id bigint generated always as identity primary key,
  tenant_id uuid,
  actor_user_id uuid,
  actor_role text,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists saas_audit_logs_tenant_created_idx
  on public.saas_audit_logs (tenant_id, created_at desc);
create index if not exists saas_audit_logs_created_idx
  on public.saas_audit_logs (created_at desc);
create index if not exists saas_audit_logs_entity_idx
  on public.saas_audit_logs (entity_type, entity_id);

-- Audit every entitlement mutation. Manual overrides get a dedicated action.
create or replace function public.saas_log_entitlement_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid;
  v_role text;
  v_action text;
begin
  v_actor := coalesce(
    case when tg_op <> 'DELETE' then new.updated_by else null end,
    auth.uid()
  );
  v_role := nullif(public.saas_current_app_role(), '');

  if v_role is null then
    v_role := nullif(auth.role(), '');
  end if;

  if tg_op = 'INSERT' then
    v_action := case
      when new.source = 'manual_override' then 'feature.manual_override.set'
      else 'feature.entitlement.sync'
    end;
    insert into public.saas_audit_logs
      (tenant_id, actor_user_id, actor_role, action, entity_type, entity_id, details)
    values
      (new.tenant_id, v_actor, v_role, v_action, 'tenant_entitlement', new.feature_key,
       jsonb_build_object('enabled', new.enabled, 'source', new.source));
    return new;

  elsif tg_op = 'UPDATE' then
    v_action := case
      when new.source = 'manual_override' or old.source = 'manual_override'
        then 'feature.manual_override.update'
      else 'feature.entitlement.sync'
    end;
    insert into public.saas_audit_logs
      (tenant_id, actor_user_id, actor_role, action, entity_type, entity_id, details)
    values
      (new.tenant_id, v_actor, v_role, v_action, 'tenant_entitlement', new.feature_key,
       jsonb_build_object(
         'enabled', new.enabled,
         'source', new.source,
         'previous_enabled', old.enabled,
         'previous_source', old.source
       ));
    return new;

  else
    insert into public.saas_audit_logs
      (tenant_id, actor_user_id, actor_role, action, entity_type, entity_id, details)
    values
      (old.tenant_id, coalesce(auth.uid(), old.updated_by), v_role,
       'feature.entitlement.delete', 'tenant_entitlement', old.feature_key,
       jsonb_build_object(
         'enabled', old.enabled,
         'source', old.source,
         'previous_enabled', old.enabled,
         'previous_source', old.source
       ));
    return old;
  end if;
end;
$$;

drop trigger if exists tenant_entitlements_audit on public.tenant_entitlements;
create trigger tenant_entitlements_audit
  after insert or update or delete on public.tenant_entitlements
  for each row execute function public.saas_log_entitlement_change();

-- ----------------------------------------------------------------------------
-- 4) app_releases + app_release_reads
-- ----------------------------------------------------------------------------

create table if not exists public.app_releases (
  id uuid primary key default gen_random_uuid(),
  version text not null unique
    check (char_length(btrim(version)) between 1 and 40),
  title text not null
    check (char_length(btrim(title)) between 2 and 160),
  body_markdown text not null default '',
  target_scope text not null default 'all'
    check (target_scope in ('all', 'plan', 'tenant')),
  target_plan text,
  target_tenant_id uuid,
  target_roles text[] not null default array['general_manager', 'admin']::text[],
  published_at timestamptz,
  created_by uuid default auth.uid()
    references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint app_releases_scope_target_check check (
    (target_scope = 'all' and target_plan is null and target_tenant_id is null)
    or (target_scope = 'plan' and target_plan is not null and target_tenant_id is null)
    or (target_scope = 'tenant' and target_tenant_id is not null and target_plan is null)
  ),
  constraint app_releases_target_roles_check check (
    cardinality(target_roles) >= 1
    and target_roles <@ array['general_manager', 'admin']::text[]
  )
);

create index if not exists app_releases_published_idx
  on public.app_releases (published_at desc nulls last);
create index if not exists app_releases_scope_idx
  on public.app_releases (target_scope, target_plan, target_tenant_id);

drop trigger if exists app_releases_touch_updated_at on public.app_releases;
create trigger app_releases_touch_updated_at
  before update on public.app_releases
  for each row execute function public.saas_touch_updated_at();

create table if not exists public.app_release_reads (
  release_id uuid not null
    references public.app_releases(id) on delete cascade,
  user_id uuid not null
    references auth.users(id) on delete cascade,
  read_at timestamptz not null default timezone('utc', now()),
  constraint app_release_reads_pkey primary key (release_id, user_id)
);

create index if not exists app_release_reads_user_idx
  on public.app_release_reads (user_id, read_at desc);

-- Visibility helper used by RLS + read receipts.
create or replace function public.saas_is_release_visible(p_release_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.app_releases r
    where r.id = p_release_id
      and r.published_at is not null
      and r.published_at <= timezone('utc', now())
      and public.saas_is_release_reader()
      and public.saas_current_app_role() = any (r.target_roles)
      and (
        r.target_scope = 'all'
        or (r.target_scope = 'plan' and r.target_plan = public.saas_current_plan_key())
        or (r.target_scope = 'tenant' and r.target_tenant_id = public.saas_current_tenant_id())
      )
  );
$$;

-- ----------------------------------------------------------------------------
-- 5) Internal webhook RPC: apply purchased/plan entitlements
--    - service_role only (called from /api/internal/entitlements)
--    - preserves manual_override rows (owner's explicit decision wins)
--    - idempotent upsert (safe for webhook retries)
-- ----------------------------------------------------------------------------

create or replace function public.saas_apply_tenant_entitlements(
  p_tenant_id uuid,
  p_features text[],
  p_source text default 'checkout'
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_features text[];
  v_unknown text[];
  v_count integer := 0;
begin
  if not (auth.role() = 'service_role' or public.saas_is_platform_owner()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_tenant_id is null then
    raise exception 'tenant_id is required' using errcode = '22023';
  end if;

  if p_source is null or p_source not in ('checkout', 'plan') then
    raise exception 'source must be checkout or plan' using errcode = '22023';
  end if;

  select coalesce(array_agg(distinct t.x), array[]::text[])
    into v_features
  from unnest(coalesce(p_features, array[]::text[])) as t(x)
  where t.x is not null and btrim(t.x) <> '';

  if cardinality(v_features) = 0 then
    return 0;
  end if;

  select coalesce(array_agg(u.x), array[]::text[])
    into v_unknown
  from unnest(v_features) as u(x)
  where not exists (
    select 1 from public.features f where f.key = u.x and f.is_active
  );

  if cardinality(v_unknown) > 0 then
    raise exception 'unknown or inactive features: %', array_to_string(v_unknown, ', ')
      using errcode = '22023';
  end if;

  insert into public.tenant_entitlements as te (tenant_id, feature_key, enabled, source, updated_at, updated_by)
  select p_tenant_id, f.key, true, p_source, timezone('utc', now()), auth.uid()
  from public.features f
  where f.key = any (v_features)
    and f.is_active
  on conflict (tenant_id, feature_key) do update
    set enabled = excluded.enabled,
        source = excluded.source,
        updated_at = timezone('utc', now()),
        updated_by = auth.uid()
    where te.source <> 'manual_override';

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.saas_apply_tenant_entitlements(uuid, text[], text) from public;
revoke all on function public.saas_apply_tenant_entitlements(uuid, text[], text) from anon;
revoke all on function public.saas_apply_tenant_entitlements(uuid, text[], text) from authenticated;
grant execute on function public.saas_apply_tenant_entitlements(uuid, text[], text) to service_role;

-- ----------------------------------------------------------------------------
-- 6) Row Level Security
-- ----------------------------------------------------------------------------

alter table public.features enable row level security;
alter table public.tenant_entitlements enable row level security;
alter table public.saas_audit_logs enable row level security;
alter table public.app_releases enable row level security;
alter table public.app_release_reads enable row level security;

-- features: authenticated can read active catalog; owner manages everything.
drop policy if exists features_select_authenticated on public.features;
create policy features_select_authenticated
  on public.features for select to authenticated
  using (is_active or public.saas_is_platform_owner());

drop policy if exists features_owner_write on public.features;
create policy features_owner_write
  on public.features for all to authenticated
  using (public.saas_is_platform_owner())
  with check (public.saas_is_platform_owner());

-- tenant_entitlements: owner full access; tenant users read their own tenant only.
drop policy if exists tenant_entitlements_select on public.tenant_entitlements;
create policy tenant_entitlements_select
  on public.tenant_entitlements for select to authenticated
  using (
    public.saas_is_platform_owner()
    or tenant_id = public.saas_current_tenant_id()
  );

drop policy if exists tenant_entitlements_owner_write on public.tenant_entitlements;
create policy tenant_entitlements_owner_write
  on public.tenant_entitlements for all to authenticated
  using (public.saas_is_platform_owner())
  with check (public.saas_is_platform_owner());

-- saas_audit_logs: append-only, readable by platform owner only.
drop policy if exists saas_audit_logs_owner_select on public.saas_audit_logs;
create policy saas_audit_logs_owner_select
  on public.saas_audit_logs for select to authenticated
  using (public.saas_is_platform_owner());

-- app_releases: owner manages all; readers (admin/GM) see matching published rows only.
drop policy if exists app_releases_owner_all on public.app_releases;
create policy app_releases_owner_all
  on public.app_releases for all to authenticated
  using (public.saas_is_platform_owner())
  with check (public.saas_is_platform_owner());

drop policy if exists app_releases_reader_select on public.app_releases;
create policy app_releases_reader_select
  on public.app_releases for select to authenticated
  using (
    public.saas_is_release_reader()
    and published_at is not null
    and published_at <= timezone('utc', now())
    and public.saas_current_app_role() = any (target_roles)
    and (
      target_scope = 'all'
      or (target_scope = 'plan' and target_plan = public.saas_current_plan_key())
      or (target_scope = 'tenant' and target_tenant_id = public.saas_current_tenant_id())
    )
  );

-- app_release_reads: each user sees/manages own receipts; only visible releases can be marked read.
drop policy if exists app_release_reads_select on public.app_release_reads;
create policy app_release_reads_select
  on public.app_release_reads for select to authenticated
  using (user_id = auth.uid() or public.saas_is_platform_owner());

drop policy if exists app_release_reads_insert on public.app_release_reads;
create policy app_release_reads_insert
  on public.app_release_reads for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.saas_is_release_visible(release_id)
  );

drop policy if exists app_release_reads_update on public.app_release_reads;
create policy app_release_reads_update
  on public.app_release_reads for update to authenticated
  using (
    user_id = auth.uid()
    and public.saas_is_release_visible(release_id)
  )
  with check (
    user_id = auth.uid()
    and public.saas_is_release_visible(release_id)
  );

-- ----------------------------------------------------------------------------
-- 7) Grants (anon gets nothing on these tables; public "/" cannot read releases)
-- ----------------------------------------------------------------------------

revoke all on public.features from anon;
revoke all on public.tenant_entitlements from anon;
revoke all on public.saas_audit_logs from anon;
revoke all on public.app_releases from anon;
revoke all on public.app_release_reads from anon;

grant select, insert, update, delete on public.features to authenticated;
grant select, insert, update, delete on public.tenant_entitlements to authenticated;
grant select on public.saas_audit_logs to authenticated;
grant select, insert, update, delete on public.app_releases to authenticated;
grant select, insert, update, delete on public.app_release_reads to authenticated;

-- service_role (Webhook/Server helpers) — يتجاوز RLS ويعمل على كل الجداول
grant select, insert, update, delete on public.features to service_role;
grant select, insert, update, delete on public.tenant_entitlements to service_role;
grant select, insert, update, delete on public.saas_audit_logs to service_role;
grant select, insert, update, delete on public.app_releases to service_role;
grant select, insert, update, delete on public.app_release_reads to service_role;

-- Function execution grants
grant execute on function public.saas_current_app_role() to authenticated;
grant execute on function public.saas_current_plan_key() to authenticated;
grant execute on function public.saas_current_tenant_id() to authenticated;
grant execute on function public.saas_is_platform_owner() to authenticated;
grant execute on function public.saas_is_release_reader() to authenticated;
grant execute on function public.saas_is_release_visible(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 8) Seed the 21 BEBO MASR SaaS feature keys (idempotent)
--    NOTE: keys are identical to SaasModuleId in lib/saasAccess.ts so the
--    /admin workspace can gate each module directly by entitlement.
-- ----------------------------------------------------------------------------

insert into public.features (key, name, description, category, default_enabled)
values
  ('blueprints', 'قوالب المتاجر (Blueprints)', 'قوالب جاهزة لكل نشاط تجاري', 'control', false),
  ('domains', 'النطاقات المخصصة + SSL', 'ربط دومين العميل وإصدار الشهادات', 'control', false),
  ('masquerade', 'الانتحال للدعم الفني', 'دخول مؤقت لحساب الموظف للدعم', 'control', false),
  ('tier', 'تسعير الشرائح والحدود', 'حدود الباقات ومراقبة الاستهلاك', 'control', false),
  ('audit', 'سجل التدقيق غير القابل للتعديل', 'سلسلة Hash Chain موقعة', 'control', false),
  ('webhooks', 'Webhooks مع Idempotency', 'إشعارات آمنة بدون تكرار', 'commerce', false),
  ('apikeys', 'مفاتيح API للعملاء', 'مفاتيح بصلاحيات دقيقة Scopes', 'commerce', false),
  ('currency', 'العملات المتعددة والضرائب', 'تحويل فوري وضريبة إقليمية', 'commerce', false),
  ('merch', 'التوصيات الذكية', 'اقتراحات تكاملية ومشابهة والأكثر طلبًا', 'commerce', false),
  ('telemetry', 'التليمتري وتتبع الأخطاء', 'ربط Sentry / Axiom / Datadog', 'ops', false),
  ('dunning', 'دورة حياة الاشتراك', 'إعادة محاولة السحب والتحصيل', 'ops', false),
  ('ratelimit', 'تحديد المعدل والجدار الناري', 'حماية الطلبات وحظر الـ IP', 'ops', false),
  ('migrations', 'الترحيل والنسخ', 'تحديثات Schema بدون توقف', 'ops', false),
  ('carts', 'استرداد السلات المتروكة', 'تذكيرات بريد وواتساب تلقائية', 'growth', false),
  ('loyalty', 'الولاء والنقاط', 'مستويات ومكافآت واستبدال نقاط', 'growth', false),
  ('shipping', 'تجميع الشحن', 'مقارنة شركات الشحن وتتبع AWB', 'growth', false),
  ('permissions', 'صلاحيات الموظفين الدقيقة', 'مصفوفة أدوار × صلاحيات', 'growth', false),
  ('overage', 'فوترة الزيادة والترقية', 'احتساب التجاوز وترقية تلقائية', 'growth', false),
  ('semantic', 'البحث الدلالي', 'فهم النية ومرادفات عربية/إنجليزية', 'intelligence', false),
  ('cdn', 'تحسين الصور و CDN', 'تحويل WebP وتوفير الحجم', 'intelligence', false),
  ('einvoice', 'الفاتورة الإلكترونية', 'ETA مصر / ZATCA / FTA الإمارات', 'intelligence', false)
on conflict (key) do nothing;
