-- Super admin panel: see every page/product, take pages offline, announcements to sellers

create policy page_admin_read on public.pages for select to authenticated using (public.is_admin());
create policy prod_admin_read on public.products for select to authenticated using (public.is_admin());
create policy inc_admin_read on public.incomplete_orders for select to authenticated using (public.is_admin());

create or replace function public.admin_set_page_published(p_id uuid, p_published boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins_only'; end if;
  update public.pages set published = p_published where id = p_id;
end $$;

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 120),
  body text check (char_length(body) <= 1000),
  kind text not null default 'info' check (kind in ('info','warning','success')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.announcements enable row level security;
create policy ann_read on public.announcements for select to authenticated using (active or public.is_admin());
create policy ann_admin on public.announcements for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Overview chart: sign-ups, orders and approved income per day
create or replace function public.admin_daily(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins_only'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('day', d::date,
      'signups', (select count(*) from public.profiles where (created_at at time zone 'Asia/Dhaka')::date = d::date),
      'orders', (select count(*) from public.orders where (created_at at time zone 'Asia/Dhaka')::date = d::date),
      'income', (select coalesce(sum(amount),0) from public.bill_payments where status = 'approved' and (reviewed_at at time zone 'Asia/Dhaka')::date = d::date)
    ) order by d)
    from generate_series((now() at time zone 'Asia/Dhaka')::date - (least(p_days, 120) - 1), (now() at time zone 'Asia/Dhaka')::date, interval '1 day') d
  ), '[]'::jsonb);
end $$;

revoke execute on function public.admin_set_page_published(uuid, boolean), public.admin_daily(int) from public, anon;
grant execute on function public.admin_set_page_published(uuid, boolean), public.admin_daily(int) to authenticated;
