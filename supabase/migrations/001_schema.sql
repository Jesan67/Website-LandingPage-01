-- StoreForge Landing Pages: landing-page builder for Bangladeshi sellers
-- Run order: 001_schema.sql, then 002_functions.sql

create extension if not exists pgcrypto;

-- ───────────── Platform (one row, edited by the super admin) ─────────────
create table public.platform_settings (
  id int primary key default 1 check (id = 1),
  monthly_price int not null default 500,
  trial_days int not null default 7,
  bkash_number text,
  whatsapp text,
  updated_at timestamptz not null default now()
);
insert into public.platform_settings (id) values (1);

-- ───────────── Sellers ─────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 80),
  phone text check (phone is null or phone ~ '^01[3-9][0-9]{8}$'),
  business_name text check (char_length(business_name) <= 100),
  fb_page text check (char_length(fb_page) <= 200),
  address text check (char_length(address) <= 300),
  is_admin boolean not null default false,
  trial_ends_at timestamptz not null default now() + interval '7 days',
  paid_until timestamptz,
  suspended boolean not null default false,
  created_at timestamptz not null default now()
);

-- Settings the seller can read and change
create table public.seller_settings (
  seller_id uuid primary key references public.profiles(id) on delete cascade,
  pixel_id text check (pixel_id is null or pixel_id ~ '^[0-9]{5,20}$'),
  delivery_inside int not null default 60 check (delivery_inside between 0 and 2000),
  delivery_outside int not null default 120 check (delivery_outside between 0 and 2000),
  inside_label text not null default 'ঢাকার ভিতরে',
  outside_label text not null default 'ঢাকার বাইরে',
  whatsapp text check (whatsapp is null or whatsapp ~ '^[0-9]{10,15}$'),
  default_courier text check (default_courier in ('steadfast','pathao')),
  pathao_mode text not null default 'live' check (pathao_mode in ('live','sandbox')),
  pathao_store_id text,
  fraud_block_after int not null default 0 check (fraud_block_after between 0 and 50), -- 0 = never block
  updated_at timestamptz not null default now()
);

-- Secret keys: NO browser access at all. Written by set_seller_secrets(), read only by Edge Functions.
create table public.seller_secrets (
  seller_id uuid primary key references public.profiles(id) on delete cascade,
  capi_token text,
  steadfast_api_key text,
  steadfast_secret_key text,
  pathao_client_id text,
  pathao_client_secret text,
  pathao_username text,
  pathao_password text,
  pathao_access_token text,
  pathao_expires_at bigint,
  updated_at timestamptz not null default now()
);

-- ───────────── Products & pages ─────────────
create table public.products (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 150),
  price int not null check (price between 0 and 10000000),
  compare_price int check (compare_price is null or compare_price between 0 and 10000000),
  image_url text check (char_length(image_url) <= 1000),
  weight_kg numeric(5,2) not null default 0.5,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.products (seller_id);

create table public.pages (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  slug text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$'),
  title text not null check (char_length(title) between 1 and 150),
  template text,
  theme jsonb not null default '{"primary":"#8a1a35","accent":"#e8c27a","bg":"#fdf8f3"}'::jsonb,
  sections jsonb not null default '[]'::jsonb,
  published boolean not null default false,
  views int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sections_is_array check (jsonb_typeof(sections) = 'array'),
  constraint sections_size check (pg_column_size(sections) < 400000)
);
create index on public.pages (seller_id);

-- ───────────── Orders ─────────────
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_no bigint generated always as identity (start with 10001),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  page_id uuid references public.pages(id) on delete set null,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  customer_name text not null,
  phone text not null,
  address text not null,
  area text not null check (area in ('inside','outside')),
  quantity int not null check (quantity between 1 and 100),
  unit_price int not null,
  subtotal int not null,
  delivery_charge int not null,
  total int not null,
  note text,
  status text not null default 'pending'
    check (status in ('pending','confirmed','processing','hold','shipped','delivered','cancelled','returned')),
  source text,                     -- utm_source / ref from the page link
  courier text check (courier in ('steadfast','pathao')),
  consignment_id text,
  tracking_code text,
  courier_status text,
  event_id text,                   -- shared by Pixel and CAPI so Facebook counts the purchase once
  fbp text, fbc text, client_ip text, user_agent text,
  capi_sent boolean not null default false,
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.orders (seller_id, created_at desc);
create index on public.orders (phone);
create index on public.orders (seller_id, status);

-- Checkouts the customer started but did not finish
create table public.incomplete_orders (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  page_id uuid not null references public.pages(id) on delete cascade,
  session_id text not null check (char_length(session_id) between 8 and 64),
  customer_name text, phone text, address text, quantity int,
  status text not null default 'open' check (status in ('open','converted','contacted','fake')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (page_id, session_id)
);
create index on public.incomplete_orders (seller_id, updated_at desc);

-- ───────────── Billing (bKash Send Money, checked by the super admin) ─────────────
create table public.bill_payments (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  months int not null check (months between 1 and 12),
  amount int not null,
  sender_number text not null check (sender_number ~ '^01[3-9][0-9]{8}$'),
  trxid text not null check (trxid ~ '^[A-Za-z0-9]{8,12}$'),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  unique (trxid)
);

-- ───────────── Row level security ─────────────
alter table public.platform_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.seller_settings enable row level security;
alter table public.seller_secrets enable row level security;
alter table public.products enable row level security;
alter table public.pages enable row level security;
alter table public.orders enable row level security;
alter table public.incomplete_orders enable row level security;
alter table public.bill_payments enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

-- platform settings: everyone signed in may read (price, bKash number); admin writes through RPC
create policy ps_read on public.platform_settings for select to authenticated using (true);

-- profiles: own row; admin sees all. Sellers may NOT change is_admin / billing columns (see trigger).
create policy prof_own on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy prof_upd on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy set_own on public.seller_settings for all to authenticated
  using (seller_id = auth.uid()) with check (seller_id = auth.uid());
-- seller_secrets: no policies on purpose → no browser access

create policy prod_own on public.products for all to authenticated
  using (seller_id = auth.uid()) with check (seller_id = auth.uid());
create policy page_own on public.pages for all to authenticated
  using (seller_id = auth.uid()) with check (seller_id = auth.uid());

create policy ord_read on public.orders for select to authenticated using (seller_id = auth.uid() or public.is_admin());
create policy ord_upd on public.orders for update to authenticated using (seller_id = auth.uid()) with check (seller_id = auth.uid());
create policy ord_del on public.orders for delete to authenticated using (seller_id = auth.uid());

create policy inc_read on public.incomplete_orders for select to authenticated using (seller_id = auth.uid());
create policy inc_upd on public.incomplete_orders for update to authenticated using (seller_id = auth.uid()) with check (seller_id = auth.uid());
create policy inc_del on public.incomplete_orders for delete to authenticated using (seller_id = auth.uid());

create policy bill_read on public.bill_payments for select to authenticated using (seller_id = auth.uid() or public.is_admin());
create policy bill_ins on public.bill_payments for insert to authenticated
  with check (seller_id = auth.uid() and status = 'pending' and admin_note is null and reviewed_at is null);

-- Sellers cannot edit protected columns of their own profile
create or replace function public.protect_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.is_admin := old.is_admin;
    new.trial_ends_at := old.trial_ends_at;
    new.paid_until := old.paid_until;
    new.suspended := old.suspended;
  end if;
  return new;
end $$;
create trigger protect_profile before update on public.profiles for each row execute function public.protect_profile();

-- Orders: sellers may only change workflow columns, never prices or customer-entered tracking data
create or replace function public.protect_order() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    new.seller_id := old.seller_id; new.order_no := old.order_no;
    new.unit_price := old.unit_price; new.subtotal := old.subtotal; new.total := old.total;
    new.event_id := old.event_id; new.fbp := old.fbp; new.fbc := old.fbc;
    new.client_ip := old.client_ip; new.user_agent := old.user_agent; new.capi_sent := old.capi_sent;
    new.consignment_id := old.consignment_id; new.tracking_code := old.tracking_code; new.courier := old.courier;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger protect_order before update on public.orders for each row execute function public.protect_order();

create or replace function public.touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger touch_pages before update on public.pages for each row execute function public.touch();
create trigger touch_settings before update on public.seller_settings for each row execute function public.touch();

-- New sign-up → profile + settings rows
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare d int;
begin
  select trial_days into d from public.platform_settings where id = 1;
  insert into public.profiles (id, full_name, phone, business_name, trial_ends_at)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data->>'full_name', ''), 80),
    case when (new.raw_user_meta_data->>'phone') ~ '^01[3-9][0-9]{8}$' then new.raw_user_meta_data->>'phone' end,
    left(new.raw_user_meta_data->>'business_name', 100),
    now() + make_interval(days => coalesce(d, 7))
  );
  insert into public.seller_settings (seller_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ───────────── Images (Storage) ─────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('images', 'images', true, 1048576, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do nothing;

-- Public bucket: images load by URL for everyone; listing is limited to the seller's own folder
create policy img_read on storage.objects for select to authenticated
  using (bucket_id = 'images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy img_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy img_del on storage.objects for delete to authenticated
  using (bucket_id = 'images' and (storage.foldername(name))[1] = auth.uid()::text);
