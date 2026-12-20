-- Run in an EXISTING Supabase project's SQL editor. This migration owns only
-- mao_* objects and the mao-products bucket; it does not change other apps.
create table if not exists public.mao_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 80),
  sort_order integer not null default 0
);
create table if not exists public.mao_products (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'Новая вещь',
  description text not null default '',
  price numeric(12,2) check (price >= 0),
  condition text not null default '',
  status text check (status in ('available','preorder')),
  category_id uuid references public.mao_categories(id) on delete set null,
  images jsonb not null default '[]'::jsonb check (jsonb_typeof(images) = 'array'),
  contact_username text,
  source_key text unique,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists mao_products_catalog_idx on public.mao_products(created_at desc) where deleted_at is null and status is not null;
create index if not exists mao_products_category_idx on public.mao_products(category_id);
create table if not exists public.mao_telegram_updates (
  update_id bigint primary key,
  completed_at timestamptz not null default now()
);
alter table public.mao_categories enable row level security;
alter table public.mao_products enable row level security;
alter table public.mao_telegram_updates enable row level security;
revoke all on public.mao_categories, public.mao_products, public.mao_telegram_updates from anon, authenticated;
grant all on public.mao_categories, public.mao_products, public.mao_telegram_updates to service_role;

-- A caption and each photo can arrive in any order or concurrently. Upsert
-- locks the single album row; JSON append and merge happen within that lock.
create or replace function public.mao_import_post(p_source_key text, p_post jsonb, p_image text default null)
returns uuid language plpgsql security invoker set search_path = public as $$
declare result_id uuid;
begin
  insert into public.mao_products(source_key,title,description,price,condition,status,contact_username,images)
  values(p_source_key,coalesce(p_post->>'title','Новая вещь'),coalesce(p_post->>'description',''),(p_post->>'price')::numeric,coalesce(p_post->>'condition',''),p_post->>'status',p_post->>'contact_username',case when p_image is null then '[]'::jsonb else jsonb_build_array(p_image) end)
  on conflict (source_key) do update set
    title = case when coalesce(p_post->>'description','') <> '' then excluded.title else mao_products.title end,
    description = case when coalesce(p_post->>'description','') <> '' then excluded.description else mao_products.description end,
    price = case when coalesce(p_post->>'description','') <> '' then excluded.price else mao_products.price end,
    condition = case when coalesce(p_post->>'description','') <> '' then excluded.condition else mao_products.condition end,
    status = coalesce(excluded.status,mao_products.status),
    contact_username = coalesce(excluded.contact_username,mao_products.contact_username),
    images = case when mao_products.deleted_at is not null or p_image is null or mao_products.images @> jsonb_build_array(p_image) then mao_products.images else mao_products.images || jsonb_build_array(p_image) end
  returning id into result_id;
  return result_id;
end $$;
revoke all on function public.mao_import_post(text,jsonb,text) from public, anon, authenticated;
grant execute on function public.mao_import_post(text,jsonb,text) to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('mao-products','mao-products',true,10485760,array['image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;
