-- ============================================================================
-- TEAM FURY — STOREFRONT, REVIEWS, CONTACTS, PROFILES & STORAGE SCHEMA
-- Run this FIRST in your new Supabase project's SQL Editor:
-- Dashboard -> SQL Editor -> New Query -> Paste -> Run
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. profiles (for /admin Supabase Auth role checks)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  role        text not null default 'user' check (role in ('user', 'admin')),
  created_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'profiles' and policyname = 'Users can read own profile'
  ) then
    create policy "Users can read own profile"
      on public.profiles for select
      using (auth.uid() = id);
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 2. products
-- ----------------------------------------------------------------------------
create table if not exists public.products (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique,
  title             text not null,
  image             text,
  profile_url       text,
  price             numeric(12,2) not null default 0,
  discounted_price  numeric(12,2) not null default 0,
  badge             text,
  current_rank      text,
  peak_rank         text,
  skins             integer not null default 0,
  knives            integer not null default 0,
  battle_passes     integer not null default 0,
  region            text,
  level             integer not null default 0,
  verified          boolean not null default false,
  instant_delivery  boolean not null default false,
  is_active         boolean not null default true,
  description       text,
  created_at        timestamptz not null default now()
);

create index if not exists products_active_created_idx on public.products (is_active, created_at desc);
create index if not exists products_slug_idx on public.products (slug);

alter table public.products enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'products' and policyname = 'Public can read active products'
  ) then
    create policy "Public can read active products"
      on public.products for select
      using (is_active = true);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'products' and policyname = 'Authenticated admins can manage products'
  ) then
    create policy "Authenticated admins can manage products"
      on public.products for all
      to authenticated
      using (true)
      with check (true);
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 3. product_items (Valorant skins per product)
-- ----------------------------------------------------------------------------
create table if not exists public.product_items (
  id                 uuid primary key default gen_random_uuid(),
  parent_product_id  uuid not null references public.products (id) on delete cascade,
  skin_id            text not null,
  display_name       text not null,
  display_icon       text,
  created_at         timestamptz not null default now()
);

create index if not exists product_items_parent_idx on public.product_items (parent_product_id);

alter table public.product_items enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'product_items' and policyname = 'Public can read product items'
  ) then
    create policy "Public can read product items"
      on public.product_items for select
      using (true);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'product_items' and policyname = 'Public/admin can manage product items'
  ) then
    create policy "Public/admin can manage product items"
      on public.product_items for all
      using (true)
      with check (true);
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 4. reviews
-- ----------------------------------------------------------------------------
create table if not exists public.reviews (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  avatar      text not null,
  rating      integer not null check (rating between 1 and 5),
  rank        text not null default '',
  date        timestamptz not null default now(),
  review      text not null,
  platform    text not null default 'Others',
  verified    boolean not null default false,
  active      boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists reviews_active_created_idx on public.reviews (active, created_at desc);

alter table public.reviews enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'reviews' and policyname = 'Public can read active reviews'
  ) then
    create policy "Public can read active reviews"
      on public.reviews for select
      using (active = true);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'reviews' and policyname = 'Public can submit pending reviews'
  ) then
    create policy "Public can submit pending reviews"
      on public.reviews for insert
      with check (active = false);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'reviews' and policyname = 'Authenticated admins can manage reviews'
  ) then
    create policy "Authenticated admins can manage reviews"
      on public.reviews for all
      to authenticated
      using (true)
      with check (true);
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 5. contacts
-- ----------------------------------------------------------------------------
create table if not exists public.contacts (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  email       text not null,
  subject     text not null,
  message     text not null,
  phone       text,
  created_at  timestamptz not null default now()
);

create index if not exists contacts_created_idx on public.contacts (created_at desc);

alter table public.contacts enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'contacts' and policyname = 'Public can submit contact messages'
  ) then
    create policy "Public can submit contact messages"
      on public.contacts for insert
      with check (true);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'contacts' and policyname = 'Authenticated admins can manage contacts'
  ) then
    create policy "Authenticated admins can manage contacts"
      on public.contacts for all
      to authenticated
      using (true)
      with check (true);
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 6. Public Storage bucket for product thumbnails (Thumbnails)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('Thumbnails', 'Thumbnails', true)
on conflict (id) do nothing;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Public read Thumbnails'
  ) then
    create policy "Public read Thumbnails"
      on storage.objects for select
      using (bucket_id = 'Thumbnails');
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Authenticated manage Thumbnails'
  ) then
    create policy "Authenticated manage Thumbnails"
      on storage.objects for all
      to authenticated
      using (bucket_id = 'Thumbnails')
      with check (bucket_id = 'Thumbnails');
  end if;
end $$;
