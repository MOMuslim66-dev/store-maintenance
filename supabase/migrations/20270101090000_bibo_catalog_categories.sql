-- ============================================================================
-- BEBO MASR — Store catalog: categories support
--   * Adds optional explicit category column on public.bibo_products
--     (NULL => derived from kind + name, same rules as deriveBiboCategory in TS)
--   * Replaces bibo_search_catalog with a new signature that accepts p_category
--     and returns facets.category (disjunctive facet: ignores the category
--     filter itself while respecting search/kind/other filters)
--   * Products JSON now includes a "category" field
--   * Idempotent: safe to re-run
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Optional explicit category column (tenant admin can override derivation)
-- ----------------------------------------------------------------------------
alter table public.bibo_products
  add column if not exists category text;

comment on column public.bibo_products.category is
  'قسم المنتج الظاهر في المتجر (اختياري). عند تركه فارغًا يُستنتج من النوع والاسم عبر bibo_product_category().';

-- ----------------------------------------------------------------------------
-- 2) Category derivation helper — mirrors deriveBiboCategory() in TypeScript
--    spare_part => 'قطع غيار'
--    name matches charger/gan/... => 'شواحن'
--    name matches headphones/earbuds/... => 'سماعات'
--    otherwise => 'إكسسوارات'
-- ----------------------------------------------------------------------------
create or replace function public.bibo_product_category(
  p_kind text,
  p_name_ar text,
  p_name_en text
)
returns text
language sql
immutable
as $$
  select case
    when p_kind = 'spare_part' then 'قطع غيار'
    when public.bibo_normalize_text(
           coalesce(p_name_ar, '') || ' ' || coalesce(p_name_en, '')
         ) ~ '(شاحن|charger|adapter|gan|power bank|باور بانك)'
      then 'شواحن'
    when public.bibo_normalize_text(
           coalesce(p_name_ar, '') || ' ' || coalesce(p_name_en, '')
         ) ~ '(سماعه|سماعة|هيدفون|headphone|headset|earbuds|earphone|ايربودز)'
      then 'سماعات'
    else 'إكسسوارات'
  end
$$;

-- ----------------------------------------------------------------------------
-- 3) Replace bibo_search_catalog (old 16-arg signature must be dropped first)
-- ----------------------------------------------------------------------------
drop function if exists public.bibo_search_catalog(
  text, text, uuid, uuid, text[], boolean, integer[], text[], numeric[], text[],
  boolean, numeric, numeric, text, integer, integer
);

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
  p_offset integer default 0,
  p_category text default null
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
    nullif(btrim(coalesce(p_category, '')), '') as category,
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
-- كل المنتجات النشطة مع القسم الصريح أو المستنتج
prods as (
  select
    p.*,
    coalesce(
      nullif(btrim(p.category), ''),
      public.bibo_product_category(p.kind, p.name_ar, p.name_en)
    ) as resolved_category
  from public.bibo_products p
  where p.is_active
),
base as (
  select
    p.id, p.sku, p.slug, p.name_ar, p.name_en, p.kind, p.price, p.stock_qty, p.image_url,
    p.quality, p.with_frame, p.warranty_months, p.port_type, p.wattage, p.color,
    p.resolved_category as category,
    p.brand_id, b.name_ar as brand_name_ar, b.name_en as brand_name_en, b.slug as brand_slug,
    p.model_id, m.name_ar as model_name_ar, m.name_en as model_name_en, m.slug as model_slug,
    p.search_text, p.created_at,
    (params.search is null or public.bibo_search_matches(p.search_text, params.search)) as f_search,
    (params.kind is null or p.kind = params.kind) as f_kind,
    (params.category is null or p.resolved_category = params.category) as f_category,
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
  from prods p
  join public.bibo_brands b on b.id = p.brand_id and b.is_active
  left join public.bibo_models m on m.id = p.model_id and m.is_active
  cross join params
),
scored as (
  select b.*,
    (b.f_search and b.f_kind and b.f_category and b.f_brand and b.f_model and b.f_quality
      and b.f_with_frame and b.f_warranty and b.f_port and b.f_watt and b.f_color
      and b.f_stock and b.f_price) as is_match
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
    r.id, r.sku, r.slug, r.name_ar, r.name_en, r.kind, r.category, r.price, r.stock_qty, r.image_url,
    r.quality, r.with_frame, r.warranty_months, r.port_type, r.wattage, r.color,
    r.brand_id, r.brand_name_ar, r.brand_name_en, r.brand_slug,
    r.model_id, r.model_name_ar, r.model_name_en, r.model_slug,
    r.rn
  from ranked r
  where r.rn > (select offset_n from params)
    and r.rn <= (select offset_n + limit_n from params)
),
-- ===================== Facets (disjunctive) =====================
category_counts as (
  select s.category as value, count(*)::int as cnt
  from scored s
  where s.f_search and s.f_kind and s.f_brand and s.f_model and s.f_quality and s.f_with_frame
    and s.f_warranty and s.f_port and s.f_watt and s.f_color and s.f_stock and s.f_price
  group by s.category
),
category_opts as (
  select distinct b.category as value from base b
),
category_facet as (
  select coalesce(jsonb_agg(
    jsonb_build_object('value', o.value, 'label', o.value, 'count', coalesce(c.cnt, 0))
    order by coalesce(c.cnt, 0) desc, o.value
  ), '[]'::jsonb) as arr
  from category_opts o
  left join category_counts c on c.value = o.value
),
brand_counts as (
  select s.brand_id as value, count(*)::int as cnt
  from scored s
  where s.f_search and s.f_kind and s.f_category and s.f_quality and s.f_with_frame and s.f_warranty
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
  where s.f_search and s.f_kind and s.f_category and s.f_brand and s.f_quality and s.f_with_frame
    and s.f_warranty and s.f_port and s.f_watt and s.f_color and s.f_stock and s.f_price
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
  where s.f_search and s.f_kind and s.f_category and s.f_brand and s.f_model and s.f_with_frame
    and s.f_warranty and s.f_port and s.f_watt and s.f_color and s.f_stock and s.f_price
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
  where s.f_search and s.f_kind and s.f_category and s.f_brand and s.f_model and s.f_quality
    and s.f_warranty and s.f_port and s.f_watt and s.f_color and s.f_stock and s.f_price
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
  where s.f_search and s.f_kind and s.f_category and s.f_brand and s.f_model and s.f_quality
    and s.f_with_frame and s.f_port and s.f_watt and s.f_color and s.f_stock and s.f_price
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
  where s.f_search and s.f_kind and s.f_category and s.f_brand and s.f_model and s.f_quality
    and s.f_with_frame and s.f_warranty and s.f_watt and s.f_color and s.f_stock and s.f_price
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
  where s.f_search and s.f_kind and s.f_category and s.f_brand and s.f_model and s.f_quality
    and s.f_with_frame and s.f_warranty and s.f_port and s.f_color and s.f_stock and s.f_price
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
  where s.f_search and s.f_kind and s.f_category and s.f_brand and s.f_model and s.f_quality
    and s.f_with_frame and s.f_warranty and s.f_port and s.f_watt and s.f_stock and s.f_price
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
  where s.f_search and s.f_kind and s.f_category and s.f_brand and s.f_model and s.f_quality
    and s.f_with_frame and s.f_warranty and s.f_port and s.f_watt and s.f_color and s.f_stock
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
    'category', (select arr from category_facet),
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

revoke all on function public.bibo_product_category(text, text, text) from public;

revoke all on function public.bibo_search_catalog(
  text, text, uuid, uuid, text[], boolean, integer[], text[], numeric[], text[],
  boolean, numeric, numeric, text, integer, integer, text
) from public;

grant execute on function public.bibo_search_catalog(
  text, text, uuid, uuid, text[], boolean, integer[], text[], numeric[], text[],
  boolean, numeric, numeric, text, integer, integer, text
) to anon, authenticated, service_role;
