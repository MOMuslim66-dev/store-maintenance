-- ============================================================================
-- BEBO MASR (بيبو مصر) — Store catalog: hierarchical filters & smart search
--   * bibo_brands / bibo_models / bibo_products
--   * Composite FK: model MUST belong to the product brand (brand -> model)
--   * Kind-specific attributes:
--       spare_part : quality, with_frame, warranty_months
--       accessory  : port_type, wattage, color
--   * search_text (generated, Arabic-normalized) + pg_trgm indexes
--   * RLS: public read of active catalog rows (storefront), writes service_role
--   * RPC bibo_search_catalog(...) -> products + dynamic facet counts (JSONB)
-- ============================================================================

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- ----------------------------------------------------------------------------
-- Helpers
-- ----------------------------------------------------------------------------

create or replace function public.bibo_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- تطبيع عربي/إنجليزي للبحث: حروف صغيرة، إزالة التشكيل والتطويل، توحيد الهمزات
-- (أ إ آ ٱ -> ا، ى -> ي، ة -> ه، ؤ -> و، ئ -> ي)
create or replace function public.bibo_normalize_text(input text)
returns text
language sql
immutable
as $$
  select btrim(
    regexp_replace(
      translate(
        lower(regexp_replace(coalesce(input, ''), '[\u064B-\u065F\u0670\u0640]', '', 'g')),
        'أإآٱىةؤئ',
        'اااايهوي'
      ),
      '\s+',
      ' ',
      'g'
    )
  );
$$;

-- مرادفات السوق المصرية (تعمل على التوكن المطبَّع) — تُرجع التوكن + بديلاته
create or replace function public.bibo_search_variants(p_token text)
returns text[]
language sql
immutable
as $$
  with t as (
    select public.bibo_normalize_text(coalesce(p_token, '')) as tok
  ),
  k as (
    select
      tok,
      case when left(tok, 2) = 'ال' and length(tok) > 4 then substr(tok, 3) else tok end as key
    from t
  ),
  extra as (
    select case k.key
      when 'فلاته' then array['سوكيت', 'فليكس', 'flex', 'ribbon']
      when 'فليكس' then array['فلاته', 'سوكيت', 'flex']
      when 'سوكيت' then array['فلاته', 'فليكس', 'flex', 'ribbon']
      when 'باغه' then array['بطاريه', 'battery']
      when 'بطاريه' then array['باغه', 'battery']
      when 'شاشه' then array['سكرين', 'screen', 'display', 'lcd']
      when 'سكرين' then array['شاشه', 'screen', 'display']
      when 'فريم' then array['اطار', 'frame']
      when 'بفريم' then array['اطار']
      when 'شاحن' then array['charger', 'adapter', 'محول']
      when 'سريع' then array['fast', 'quick']
      when 'سماعه' then array['هيدفون', 'headphone', 'headset', 'earphone', 'ايربودز']
      when 'ايربودز' then array['earbuds', 'earphone', 'headset', 'سماعه']
      when 'كابل' then array['سلك', 'وصله', 'cable', 'wire']
      when 'سلك' then array['كابل', 'وصله', 'cable']
      when 'وصله' then array['كابل', 'سلك', 'cable']
      when 'جراب' then array['كفر', 'كيس', 'case', 'cover']
      when 'كفر' then array['جراب', 'كيس', 'case', 'cover']
      when 'سكرينه' then array['حمايه', 'زجاج', 'protector', 'glass']
      -- اتجاه عكسي: إنجليزي -> عربي (بحث ثنائي اللغة)
      when 'flex' then array['فلاته', 'سوكيت', 'فليكس']
      when 'ribbon' then array['فلاته', 'سوكيت', 'فليكس']
      when 'battery' then array['بطاريه', 'باغه']
      when 'screen' then array['شاشه', 'سكرين']
      when 'display' then array['شاشه', 'سكرين']
      when 'lcd' then array['شاشه', 'سكرين']
      when 'frame' then array['فريم', 'اطار', 'بفريم']
      when 'charger' then array['شاحن']
      when 'adapter' then array['شاحن']
      when 'fast' then array['سريع']
      when 'quick' then array['سريع']
      when 'headphone' then array['سماعه', 'ايربودز', 'هيدفون']
      when 'headset' then array['سماعه', 'ايربودز', 'هيدفون']
      when 'earphone' then array['سماعه', 'ايربودز']
      when 'earbuds' then array['سماعه', 'ايربودز']
      when 'cable' then array['كابل', 'سلك', 'وصله']
      when 'wire' then array['كابل', 'سلك', 'وصله']
      when 'case' then array['جراب', 'كفر', 'كيس']
      when 'cover' then array['جراب', 'كفر', 'كيس']
      when 'protector' then array['سكرينه', 'حمايه', 'زجاج']
      when 'glass' then array['سكرينه', 'حمايه', 'زجاج']
      else array[]::text[]
    end as syn
    from k
  )
  select array(
    select distinct v
    from (
      select k.tok as v from k where k.tok <> ''
      union all
      select k.key from k where k.key <> ''
      union all
      select s from extra, unnest(extra.syn) as s
    ) x
    where v is not null and v <> ''
  );
$$;

-- هل يطابق نص المنتج المطبَّع عبارة البحث؟ (كل التوكنات مطلوبة، وكل توكن يطابق
-- نفسه أو أحد مرادفاته — يتجاهل كلمات مثل: في / من / على / إلى / أو / و / ال)
create or replace function public.bibo_search_matches(p_text text, p_query text)
returns boolean
language sql
immutable
as $$
  with q as (
    select public.bibo_normalize_text(p_query) as norm
  ),
  tokens as (
    select tok
    from q, regexp_split_to_table(q.norm, '\s+') as tok
    where tok <> ''
      and tok not in ('في', 'من', 'علي', 'الي', 'او', 'و', 'ال')
  )
  select case
    when not exists (select 1 from tokens) then true
    else not exists (
      select 1
      from tokens t
      where not exists (
        select 1
        from unnest(public.bibo_search_variants(t.tok)) as v
        where coalesce(p_text, '') like '%' || v || '%'
      )
    )
  end;
$$;

-- ----------------------------------------------------------------------------
-- 1) bibo_brands
-- ----------------------------------------------------------------------------

create table if not exists public.bibo_brands (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9_-]{1,48}$'),
  name_ar text not null check (char_length(btrim(name_ar)) between 2 and 80),
  name_en text not null check (char_length(btrim(name_en)) between 2 and 80),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 2) bibo_models (تابعة للماركة — لا يمكن ربط موديل بماركة أخرى)
-- ----------------------------------------------------------------------------

create table if not exists public.bibo_models (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.bibo_brands (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9_-]{1,48}$'),
  name_ar text not null check (char_length(btrim(name_ar)) between 2 and 80),
  name_en text not null check (char_length(btrim(name_en)) between 2 and 80),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint bibo_models_brand_slug_key unique (brand_id, slug),
  constraint bibo_models_brand_id_id_key unique (brand_id, id)
);

-- ----------------------------------------------------------------------------
-- 3) bibo_products
-- ----------------------------------------------------------------------------

create table if not exists public.bibo_products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique check (char_length(btrim(sku)) between 2 and 64),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9_-]{1,80}$'),
  name_ar text not null check (char_length(btrim(name_ar)) between 2 and 160),
  name_en text,
  kind text not null check (kind in ('spare_part', 'accessory')),
  brand_id uuid not null references public.bibo_brands (id) on delete restrict,
  model_id uuid,
  price numeric(12, 2) not null check (price >= 0),
  stock_qty integer not null default 0 check (stock_qty >= 0),
  image_url text,
  -- خواص قطع الغيار
  quality text check (quality is null or quality in ('original', 'service_pack', 'oled', 'copy')),
  with_frame boolean,
  warranty_months integer check (warranty_months is null or warranty_months between 0 and 120),
  -- خواص الإكسسوارات
  port_type text check (port_type is null or port_type ~ '^[a-z0-9][a-z0-9_.-]{0,24}$'),
  wattage numeric(6, 1) check (wattage is null or wattage between 0 and 1000),
  color text check (color is null or color ~ '^[a-z0-9][a-z0-9_-]{0,24}$'),
  -- كلمات بحث إضافية (مرادفات السوق) — تُطبَّع تلقائياً داخل search_text
  search_keywords text not null default '',
  search_text text generated always as (
    public.bibo_normalize_text(
      coalesce(name_ar, '') || ' ' || coalesce(name_en, '') || ' ' || coalesce(sku, '') || ' ' || coalesce(search_keywords, '')
    )
  ) stored,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint bibo_products_model_fk foreign key (brand_id, model_id)
    references public.bibo_models (brand_id, id) on delete restrict,
  constraint bibo_products_kind_attrs check (
    (kind = 'spare_part' and port_type is null and wattage is null and color is null)
    or
    (kind = 'accessory' and quality is null and with_frame is null and warranty_months is null)
  )
);

-- ----------------------------------------------------------------------------
-- Indexes
-- ----------------------------------------------------------------------------

create index if not exists bibo_models_brand_idx
  on public.bibo_models (brand_id, sort_order);

create index if not exists bibo_products_kind_idx
  on public.bibo_products (kind, is_active);

create index if not exists bibo_products_brand_model_idx
  on public.bibo_products (brand_id, model_id);

create index if not exists bibo_products_price_idx
  on public.bibo_products (price) where is_active;

create index if not exists bibo_products_in_stock_idx
  on public.bibo_products (stock_qty) where is_active and stock_qty > 0;

create index if not exists bibo_products_search_trgm_idx
  on public.bibo_products using gin (search_text gin_trgm_ops);

create index if not exists bibo_products_name_trgm_idx
  on public.bibo_products using gin (name_ar gin_trgm_ops, name_en gin_trgm_ops);

-- ----------------------------------------------------------------------------
-- updated_at triggers
-- ----------------------------------------------------------------------------

drop trigger if exists bibo_brands_touch_updated_at on public.bibo_brands;
create trigger bibo_brands_touch_updated_at
  before update on public.bibo_brands
  for each row execute function public.bibo_touch_updated_at();

drop trigger if exists bibo_models_touch_updated_at on public.bibo_models;
create trigger bibo_models_touch_updated_at
  before update on public.bibo_models
  for each row execute function public.bibo_touch_updated_at();

drop trigger if exists bibo_products_touch_updated_at on public.bibo_products;
create trigger bibo_products_touch_updated_at
  before update on public.bibo_products
  for each row execute function public.bibo_touch_updated_at();

-- ----------------------------------------------------------------------------
-- Grants + RLS (قراءة عامة للسجلات النشطة فقط — الكتابة عبر service_role)
-- ----------------------------------------------------------------------------

alter table public.bibo_brands enable row level security;
alter table public.bibo_models enable row level security;
alter table public.bibo_products enable row level security;

revoke all on public.bibo_brands from anon, authenticated;
revoke all on public.bibo_models from anon, authenticated;
revoke all on public.bibo_products from anon, authenticated;

grant select on public.bibo_brands to anon, authenticated;
grant select on public.bibo_models to anon, authenticated;
grant select on public.bibo_products to anon, authenticated;

grant select, insert, update, delete on public.bibo_brands to service_role;
grant select, insert, update, delete on public.bibo_models to service_role;
grant select, insert, update, delete on public.bibo_products to service_role;

drop policy if exists "bibo_brands_public_read_active" on public.bibo_brands;
create policy "bibo_brands_public_read_active"
  on public.bibo_brands for select to anon, authenticated
  using (is_active);

drop policy if exists "bibo_models_public_read_active" on public.bibo_models;
create policy "bibo_models_public_read_active"
  on public.bibo_models for select to anon, authenticated
  using (is_active);

drop policy if exists "bibo_products_public_read_active" on public.bibo_products;
create policy "bibo_products_public_read_active"
  on public.bibo_products for select to anon, authenticated
  using (is_active);

-- ----------------------------------------------------------------------------
-- RPC: bibo_search_catalog — products + dynamic facets in a single round-trip
--   * Each dimension's facet counts are computed with all filters applied
--     EXCEPT that dimension (disjunctive faceting), so counts update live.
--   * Zero-count options are still returned (from the catalog) so the UI can
--     disable them; fully empty groups are hidden by the UI.
--   * Hierarchical: models facet is returned only when p_brand_id is set.
--     Brand counts ignore model_id so the user can always switch brand
--     (the client resets model when brand changes).
-- ----------------------------------------------------------------------------
create or replace function public.bibo_search_catalog(
  p_search text default null,
  p_kind text default null,
  p_brand_id uuid default null,
  p_model_id uuid default null,
  p_quality text[] default null,
  p_with_frame boolean default null,
  p_warranty integer[] default null,
  p_port_type text[] default null,
  p_wattage numeric[] default null,
  p_color text[] default null,
  p_in_stock boolean default false,
  p_min_price numeric default null,
  p_max_price numeric default null,
  p_sort text default 'relevance',
  p_limit integer default 24,
  p_offset integer default 0
)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
with params as (
  select
    nullif(btrim(coalesce(p_search, '')), '') as search,
    p_kind as kind,
    p_brand_id as brand_id,
    p_model_id as model_id,
    case when p_quality is null or cardinality(p_quality) = 0 then null else p_quality end as quality,
    p_with_frame as with_frame,
    case when p_warranty is null or cardinality(p_warranty) = 0 then null else p_warranty end as warranty,
    case when p_port_type is null or cardinality(p_port_type) = 0 then null else p_port_type end as port_type,
    case when p_wattage is null or cardinality(p_wattage) = 0 then null else p_wattage end as wattage,
    case when p_color is null or cardinality(p_color) = 0 then null else p_color end as color,
    (p_in_stock is true) as in_stock,
    p_min_price as min_price,
    p_max_price as max_price,
    coalesce(nullif(p_sort, ''), 'relevance') as sort,
    greatest(1, least(coalesce(p_limit, 24), 60)) as limit_n,
    greatest(0, coalesce(p_offset, 0)) as offset_n
),
base as (
  select
    p.id, p.sku, p.slug, p.name_ar, p.name_en, p.kind, p.price, p.stock_qty, p.image_url,
    p.quality, p.with_frame, p.warranty_months, p.port_type, p.wattage, p.color,
    p.brand_id, b.name_ar as brand_name_ar, b.name_en as brand_name_en, b.slug as brand_slug,
    p.model_id, m.name_ar as model_name_ar, m.name_en as model_name_en, m.slug as model_slug,
    p.search_text, p.created_at,
    (params.search is null or public.bibo_search_matches(p.search_text, params.search)) as f_search,
    (params.kind is null or p.kind = params.kind) as f_kind,
    (params.brand_id is null or p.brand_id = params.brand_id) as f_brand,
    (params.model_id is null or p.model_id = params.model_id) as f_model,
    coalesce(params.quality is null or p.quality = any (params.quality), false) as f_quality,
    coalesce(params.with_frame is null or p.with_frame = params.with_frame, false) as f_with_frame,
    coalesce(params.warranty is null or p.warranty_months = any (params.warranty), false) as f_warranty,
    coalesce(params.port_type is null or p.port_type = any (params.port_type), false) as f_port,
    coalesce(params.wattage is null or p.wattage = any (params.wattage), false) as f_watt,
    coalesce(params.color is null or p.color = any (params.color), false) as f_color,
    (not params.in_stock or p.stock_qty > 0) as f_stock,
    ((params.min_price is null or p.price >= params.min_price)
      and (params.max_price is null or p.price <= params.max_price)) as f_price
  from public.bibo_products p
  join public.bibo_brands b on b.id = p.brand_id and b.is_active
  left join public.bibo_models m on m.id = p.model_id and m.is_active
  cross join params
  where p.is_active
),
scored as (
  select b.*,
    (b.f_search and b.f_kind and b.f_brand and b.f_model and b.f_quality and b.f_with_frame
      and b.f_warranty and b.f_port and b.f_watt and b.f_color and b.f_stock and b.f_price) as is_match
  from base b
),
matched as (
  select * from scored where is_match
),
ranked as (
  select m.*,
    row_number() over (
      order by
        case when (select sort from params) = 'relevance' then (m.stock_qty > 0) end desc nulls last,
        case when (select sort from params) = 'price_asc' then m.price end asc nulls last,
        case when (select sort from params) = 'price_desc' then m.price end desc nulls last,
        case when (select sort from params) = 'newest' then m.created_at end desc nulls last,
        case when (select sort from params) in ('relevance', 'name') then m.name_ar end asc nulls last,
        m.id
    ) as rn
  from matched m
),
paged as (
  select
    r.id, r.sku, r.slug, r.name_ar, r.name_en, r.kind, r.price, r.stock_qty, r.image_url,
    r.quality, r.with_frame, r.warranty_months, r.port_type, r.wattage, r.color,
    r.brand_id, r.brand_name_ar, r.brand_name_en, r.brand_slug,
    r.model_id, r.model_name_ar, r.model_name_en, r.model_slug,
    r.rn
  from ranked r
  where r.rn > (select offset_n from params)
    and r.rn <= (select offset_n + limit_n from params)
),
-- ===================== Facets (disjunctive) =====================
brand_counts as (
  select s.brand_id as value, count(*)::int as cnt
  from scored s
  where s.f_search and s.f_kind and s.f_quality and s.f_with_frame and s.f_warranty
    and s.f_port and s.f_watt and s.f_color and s.f_stock and s.f_price
  group by s.brand_id
),
brands_facet as (
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'value', b.id, 'label', b.name_ar, 'labelEn', b.name_en, 'slug', b.slug,
      'count', coalesce(c.cnt, 0)
    )
    order by coalesce(c.cnt, 0) desc, b.sort_order, b.name_ar
  ), '[]'::jsonb) as arr
  from public.bibo_brands b
  left join brand_counts c on c.value = b.id
  where b.is_active
),
model_counts as (
  select s.model_id as value, count(*)::int as cnt
  from scored s
  where s.f_search and s.f_kind and s.f_brand and s.f_quality and s.f_with_frame and s.f_warranty
    and s.f_port and s.f_watt and s.f_color and s.f_stock and s.f_price
    and s.model_id is not null
  group by s.model_id
),
models_facet as (
  select case
    when (select brand_id from params) is null then '[]'::jsonb
    else coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'value', m.id, 'label', m.name_ar, 'labelEn', m.name_en, 'slug', m.slug,
          'brandId', m.brand_id, 'count', coalesce(c.cnt, 0)
        )
        order by coalesce(c.cnt, 0) desc, m.sort_order, m.name_ar
      )
      from public.bibo_models m
      left join model_counts c on c.value = m.id
      where m.is_active and m.brand_id = (select brand_id from params)
    ), '[]'::jsonb)
  end as arr
),
quality_counts as (
  select s.quality as value, count(*)::int as cnt
  from scored s
  where s.f_search and s.f_kind and s.f_brand and s.f_model and s.f_with_frame and s.f_warranty
    and s.f_port and s.f_watt and s.f_color and s.f_stock and s.f_price
    and s.quality is not null
  group by s.quality
),
quality_facet as (
  select coalesce(jsonb_agg(
    jsonb_build_object('value', q.value, 'count', coalesce(c.cnt, 0))
    order by q.ord
  ), '[]'::jsonb) as arr
  from (values ('original', 1), ('service_pack', 2), ('oled', 3), ('copy', 4)) as q(value, ord)
  left join quality_counts c on c.value = q.value
),
frame_counts as (
  select s.with_frame as value, count(*)::int as cnt
  from scored s
  where s.f_search and s.f_kind and s.f_brand and s.f_model and s.f_quality and s.f_warranty
    and s.f_port and s.f_watt and s.f_color and s.f_stock and s.f_price
    and s.with_frame is not null
  group by s.with_frame
),
frame_facet as (
  select coalesce(jsonb_agg(
    jsonb_build_object('value', f.value, 'count', coalesce(c.cnt, 0))
    order by f.ord
  ), '[]'::jsonb) as arr
  from (values (true, 1), (false, 2)) as f(value, ord)
  left join frame_counts c on c.value = f.value
),
warranty_counts as (
  select s.warranty_months as value, count(*)::int as cnt
  from scored s
  where s.f_search and s.f_kind and s.f_brand and s.f_model and s.f_quality and s.f_with_frame
    and s.f_port and s.f_watt and s.f_color and s.f_stock and s.f_price
    and s.warranty_months is not null
  group by s.warranty_months
),
warranty_opts as (
  select distinct p.warranty_months as value
  from public.bibo_products p
  where p.is_active and p.kind = 'spare_part' and p.warranty_months is not null
),
warranty_facet as (
  select coalesce(jsonb_agg(
    jsonb_build_object('value', w.value, 'count', coalesce(c.cnt, 0))
    order by w.value
  ), '[]'::jsonb) as arr
  from warranty_opts w
  left join warranty_counts c on c.value = w.value
),
port_counts as (
  select s.port_type as value, count(*)::int as cnt
  from scored s
  where s.f_search and s.f_kind and s.f_brand and s.f_model and s.f_quality and s.f_with_frame
    and s.f_warranty and s.f_watt and s.f_color and s.f_stock and s.f_price
    and s.port_type is not null
  group by s.port_type
),
port_opts as (
  select distinct p.port_type as value
  from public.bibo_products p
  where p.is_active and p.kind = 'accessory' and p.port_type is not null
),
port_facet as (
  select coalesce(jsonb_agg(
    jsonb_build_object('value', o.value, 'count', coalesce(c.cnt, 0))
    order by coalesce(c.cnt, 0) desc, o.value
  ), '[]'::jsonb) as arr
  from port_opts o
  left join port_counts c on c.value = o.value
),
watt_counts as (
  select s.wattage as value, count(*)::int as cnt
  from scored s
  where s.f_search and s.f_kind and s.f_brand and s.f_model and s.f_quality and s.f_with_frame
    and s.f_warranty and s.f_port and s.f_color and s.f_stock and s.f_price
    and s.wattage is not null
  group by s.wattage
),
watt_opts as (
  select distinct p.wattage as value
  from public.bibo_products p
  where p.is_active and p.kind = 'accessory' and p.wattage is not null
),
watt_facet as (
  select coalesce(jsonb_agg(
    jsonb_build_object('value', o.value, 'count', coalesce(c.cnt, 0))
    order by o.value
  ), '[]'::jsonb) as arr
  from watt_opts o
  left join watt_counts c on c.value = o.value
),
color_counts as (
  select s.color as value, count(*)::int as cnt
  from scored s
  where s.f_search and s.f_kind and s.f_brand and s.f_model and s.f_quality and s.f_with_frame
    and s.f_warranty and s.f_port and s.f_watt and s.f_stock and s.f_price
    and s.color is not null
  group by s.color
),
color_opts as (
  select distinct p.color as value
  from public.bibo_products p
  where p.is_active and p.kind = 'accessory' and p.color is not null
),
color_facet as (
  select coalesce(jsonb_agg(
    jsonb_build_object('value', o.value, 'count', coalesce(c.cnt, 0))
    order by coalesce(c.cnt, 0) desc, o.value
  ), '[]'::jsonb) as arr
  from color_opts o
  left join color_counts c on c.value = o.value
),
price_facet as (
  select jsonb_build_object('min', min(s.price), 'max', max(s.price)) as obj
  from scored s
  where s.f_search and s.f_kind and s.f_brand and s.f_model and s.f_quality and s.f_with_frame
    and s.f_warranty and s.f_port and s.f_watt and s.f_color and s.f_stock
)
select jsonb_build_object(
  'total', (select count(*)::int from matched),
  'limit', (select limit_n from params),
  'offset', (select offset_n from params),
  'products', coalesce((
    select jsonb_agg(to_jsonb(x) - 'rn' order by x.rn)
    from paged x
  ), '[]'::jsonb),
  'facets', jsonb_build_object(
    'brands', (select arr from brands_facet),
    'models', (select arr from models_facet),
    'quality', (select arr from quality_facet),
    'withFrame', (select arr from frame_facet),
    'warranty', (select arr from warranty_facet),
    'portType', (select arr from port_facet),
    'wattage', (select arr from watt_facet),
    'color', (select arr from color_facet),
    'price', (select obj from price_facet)
  )
);
$$;

revoke all on function public.bibo_search_catalog(
  text, text, uuid, uuid, text[], boolean, integer[], text[], numeric[], text[],
  boolean, numeric, numeric, text, integer, integer
) from public;

grant execute on function public.bibo_search_catalog(
  text, text, uuid, uuid, text[], boolean, integer[], text[], numeric[], text[],
  boolean, numeric, numeric, text, integer, integer
) to anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Seed data (idempotent) — mart brands, authorized models, spare parts + accessories
-- ----------------------------------------------------------------------------

insert into public.bibo_brands (id, slug, name_ar, name_en, sort_order) values
  ('11111111-1111-4111-8111-000000000001', 'apple',   'آبل',     'Apple',   1),
  ('11111111-1111-4111-8111-000000000002', 'samsung', 'سامسونج', 'Samsung', 2),
  ('11111111-1111-4111-8111-000000000003', 'xiaomi',  'شاومي',   'Xiaomi',  3),
  ('11111111-1111-4111-8111-000000000004', 'oppo',    'أوبو',    'Oppo',    4),
  ('11111111-1111-4111-8111-000000000005', 'infinix', 'إنفينكس', 'Infinix', 5),
  ('11111111-1111-4111-8111-000000000006', 'realme',  'ريلمي',   'Realme',  6)
on conflict (id) do nothing;

insert into public.bibo_models (id, brand_id, slug, name_ar, name_en, sort_order) values
  ('22222222-2222-4222-8222-000000000001', '11111111-1111-4111-8111-000000000001', 'iphone-11',      'iPhone 11',      'iPhone 11',      1),
  ('22222222-2222-4222-8222-000000000002', '11111111-1111-4111-8111-000000000001', 'iphone-12',      'iPhone 12',      'iPhone 12',      2),
  ('22222222-2222-4222-8222-000000000003', '11111111-1111-4111-8111-000000000001', 'iphone-13',      'iPhone 13',      'iPhone 13',      3),
  ('22222222-2222-4222-8222-000000000004', '11111111-1111-4111-8111-000000000002', 'galaxy-a12',     'Galaxy A12',     'Galaxy A12',     1),
  ('22222222-2222-4222-8222-000000000005', '11111111-1111-4111-8111-000000000002', 'galaxy-a32',     'Galaxy A32',     'Galaxy A32',     2),
  ('22222222-2222-4222-8222-000000000006', '11111111-1111-4111-8111-000000000002', 'galaxy-s21',     'Galaxy S21',     'Galaxy S21',     3),
  ('22222222-2222-4222-8222-000000000007', '11111111-1111-4111-8111-000000000003', 'redmi-note-10',  'Redmi Note 10',  'Redmi Note 10',  1),
  ('22222222-2222-4222-8222-000000000008', '11111111-1111-4111-8111-000000000003', 'redmi-9a',       'Redmi 9A',       'Redmi 9A',       2),
  ('22222222-2222-4222-8222-000000000009', '11111111-1111-4111-8111-000000000004', 'oppo-a15',       'Oppo A15',       'Oppo A15',       1),
  ('22222222-2222-4222-8222-000000000010', '11111111-1111-4111-8111-000000000004', 'oppo-a54',       'Oppo A54',       'Oppo A54',       2),
  ('22222222-2222-4222-8222-000000000011', '11111111-1111-4111-8111-000000000005', 'hot-10',         'Infinix Hot 10', 'Infinix Hot 10', 1),
  ('22222222-2222-4222-8222-000000000012', '11111111-1111-4111-8111-000000000006', 'c25',            'Realme C25',     'Realme C25',     1)
on conflict (id) do nothing;

-- قطع غيار (spare_part): quality / with_frame / warranty_months فقط
insert into public.bibo_products (
  id, sku, slug, name_ar, name_en, kind, brand_id, model_id, price, stock_qty, image_url,
  quality, with_frame, warranty_months, search_keywords
) values
  ('33333333-3333-4333-8333-000000000001', 'SCR-IP11-FRM', 'screen-iphone-11-with-frame', 'شاشة بفريم iPhone 11', 'iPhone 11 Screen With Frame', 'spare_part',
   '11111111-1111-4111-8111-000000000001', '22222222-2222-4222-8222-000000000001', 1850, 6,
   'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=80',
   'original', true, 3, 'شاشه بفريم شاشه مع فريم سكرين screen with frame display lcd ايفون 11 iphone 11'),
  ('33333333-3333-4333-8333-000000000002', 'SCR-IP12-OLED', 'screen-iphone-12-oled-no-frame', 'شاشة iPhone 12 OLED بدون فريم', 'iPhone 12 OLED Screen No Frame', 'spare_part',
   '11111111-1111-4111-8111-000000000001', '22222222-2222-4222-8222-000000000002', 2400, 3, null,
   'oled', false, 3, 'شاشه سكرين شاشه بدون فريم oled screen display ايفون 12 iphone 12'),
  ('33333333-3333-4333-8333-000000000003', 'BAT-IP11', 'battery-iphone-11', 'بطارية باغة iPhone 11', 'iPhone 11 Battery', 'spare_part',
   '11111111-1111-4111-8111-000000000001', '22222222-2222-4222-8222-000000000001', 480, 14, null,
   'copy', null, 6, 'باغه بطاريه battery ايفون 11 iphone 11'),
  ('33333333-3333-4333-8333-000000000004', 'BAT-A12', 'battery-galaxy-a12', 'بطارية باغة Samsung Galaxy A12', 'Samsung Galaxy A12 Battery', 'spare_part',
   '11111111-1111-4111-8111-000000000002', '22222222-2222-4222-8222-000000000004', 320, 20, null,
   'service_pack', null, 12, 'باغه بطاريه battery سامسونج galaxy a12'),
  ('33333333-3333-4333-8333-000000000005', 'FLX-IP12-CHG', 'charging-flex-iphone-12', 'فلاتة سوكيت شحن iPhone 12', 'iPhone 12 Charging Port Flex', 'spare_part',
   '11111111-1111-4111-8111-000000000001', '22222222-2222-4222-8222-000000000002', 260, 9, null,
   'copy', null, 1, 'فلاته سوكيت فليكس شحن charging port flex ribbon cable ايفون 12 iphone 12'),
  ('33333333-3333-4333-8333-000000000006', 'FLX-A32-PWR', 'power-flex-galaxy-a32', 'فلاتة باور Samsung Galaxy A32', 'Galaxy A32 Power Flex', 'spare_part',
   '11111111-1111-4111-8111-000000000002', '22222222-2222-4222-8222-000000000005', 190, 0, null,
   'copy', null, 1, 'فلاته سوكيت فليكس باور power button flex ribbon سامسونج a32 galaxy a32'),
  ('33333333-3333-4333-8333-000000000007', 'SCR-RN10-FRM', 'screen-redmi-note-10-with-frame', 'شاشة بفريم Redmi Note 10', 'Redmi Note 10 Screen With Frame', 'spare_part',
   '11111111-1111-4111-8111-000000000003', '22222222-2222-4222-8222-000000000007', 980, 5, null,
   'service_pack', true, 3, 'شاشه بفريم شاشه مع فريم سكرين screen with frame display شاومي ريدمي نوت 10 redmi note 10'),
  ('33333333-3333-4333-8333-000000000008', 'SCR-OPA15-FRM', 'screen-oppo-a15-with-frame', 'شاشة بفريم Oppo A15', 'Oppo A15 Screen With Frame', 'spare_part',
   '11111111-1111-4111-8111-000000000004', '22222222-2222-4222-8222-000000000009', 720, 8, null,
   'copy', true, 3, 'شاشه بفريم شاشه مع فريم سكرين screen with frame display اوبو a15 oppo a15'),
  ('33333333-3333-4333-8333-000000000009', 'BAT-RC25', 'battery-realme-c25', 'بطارية باغة Realme C25', 'Realme C25 Battery', 'spare_part',
   '11111111-1111-4111-8111-000000000006', '22222222-2222-4222-8222-000000000012', 290, 11, null,
   'copy', null, 6, 'باغه بطاريه battery ريلمي c25 realme c25'),
  ('33333333-3333-4333-8333-000000000010', 'SCR-HOT10', 'screen-infinix-hot-10', 'شاشة Infinix Hot 10', 'Infinix Hot 10 Screen', 'spare_part',
   '11111111-1111-4111-8111-000000000005', '22222222-2222-4222-8222-000000000011', 650, 4, null,
   'copy', false, 3, 'شاشه بدون فريم سكرين display screen انفينكس hot 10 infinix hot 10')
on conflict do nothing;

-- إكسسوارات (accessory): port_type / wattage / color فقط
insert into public.bibo_products (
  id, sku, slug, name_ar, name_en, kind, brand_id, model_id, price, stock_qty, image_url,
  port_type, wattage, color, search_keywords
) values
  ('33333333-3333-4333-8333-000000000011', 'CHG-65W-GAN', 'charger-65w-gan', 'شاحن سريع 65W GaN', '65W GaN Fast Charger', 'accessory',
   '11111111-1111-4111-8111-000000000003', null, 950, 25,
   'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=900&q=80',
   'usb-c', 65, 'white', 'شاحن سريع شاحن fast charger quick charge gan 65w usb-c type-c شاومي'),
  ('33333333-3333-4333-8333-000000000012', 'CHG-25W-SAM', 'charger-25w-samsung', 'شاحن سريع 25W Samsung', 'Samsung 25W Fast Charger', 'accessory',
   '11111111-1111-4111-8111-000000000002', null, 420, 18, null,
   'usb-c', 25, 'black', 'شاحن سريع شاحن fast charger quick charge 25w usb-c سامسونج samsung'),
  ('33333333-3333-4333-8333-000000000013', 'CBL-TYPEC-100W', 'cable-type-c-100w', 'كابل Type-C مضفر 100W', '100W Braided USB-C Cable', 'accessory',
   '11111111-1111-4111-8111-000000000003', null, 180, 40,
   'https://images.unsplash.com/photo-1589492477829-5e65395b66cc?auto=format&fit=crop&w=900&q=80',
   'usb-c', 100, 'black', 'كابل سلك وصله type-c usb-c cable wire شحن سريع 100w'),
  ('33333333-3333-4333-8333-000000000014', 'PWB-20000-225W', 'power-bank-20000-22-5w', 'باور بانك 20000mAh 22.5W', '20000mAh 22.5W Power Bank', 'accessory',
   '11111111-1111-4111-8111-000000000003', null, 1250, 7, null,
   'usb-c', 22.5, 'black', 'باور بانك باوربانك متنقله power bank 20000mah شحن سريع 22.5w'),
  ('33333333-3333-4333-8333-000000000015', 'EAR-TWS-SAM', 'tws-earbuds-samsung', 'سماعة بلوتوث TWS', 'TWS Bluetooth Earbuds', 'accessory',
   '11111111-1111-4111-8111-000000000002', null, 890, 13,
   'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80',
   'wireless', null, 'white', 'سماعه بلوتوث لاسلكيه ايربودز earbuds tws wireless headset headphone سامسونج'),
  ('33333333-3333-4333-8333-000000000016', 'EAR-PRO-APL', 'wireless-earbuds-pro', 'سماعة لاسلكية Pro', 'Wireless Earbuds Pro', 'accessory',
   '11111111-1111-4111-8111-000000000001', null, 3200, 0,
   'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80',
   'lightning', null, 'white', 'سماعه لاسلكيه ايربودز برو earbuds airpods wireless headphone ابل apple'),
  ('33333333-3333-4333-8333-000000000017', 'CASE-IP13-SIL', 'silicone-case-iphone-13', 'جراب سيليكون iPhone 13', 'iPhone 13 Silicone Case', 'accessory',
   '11111111-1111-4111-8111-000000000001', '22222222-2222-4222-8222-000000000003', 250, 22, null,
   'other', null, 'blue', 'جراب كفر كيس سيليكون case cover silicone iphone 13 ايفون 13'),
  ('33333333-3333-4333-8333-000000000018', 'GLASS-IP11', 'glass-protector-iphone-11', 'سكرينة حماية زجاج iPhone 11', 'iPhone 11 Glass Screen Protector', 'accessory',
   '11111111-1111-4111-8111-000000000001', '22222222-2222-4222-8222-000000000001', 90, 50, null,
   'other', null, 'transparent', 'سكرينه حمايه زجاج protector glass screen iphone 11 ايفون 11'),
  ('33333333-3333-4333-8333-000000000019', 'CHG-33W-OPPO', 'charger-33w-oppo', 'شاحن سريع 33W Oppo', 'Oppo 33W Fast Charger', 'accessory',
   '11111111-1111-4111-8111-000000000004', null, 540, 9, null,
   'usb-c', 33, 'white', 'شاحن سريع شاحن fast charger quick charge 33w usb-c اوبو oppo'),
  ('33333333-3333-4333-8333-000000000020', 'CBL-LIGHTNING', 'cable-lightning-1m', 'كابل Lightning 1 متر', 'Lightning Cable 1m', 'accessory',
   '11111111-1111-4111-8111-000000000001', null, 220, 30, null,
   'lightning', 20, 'white', 'كابل سلك وصله lightning cable wire شاحن ايفون apple')
on conflict do nothing;

-- Done.

