-- Functions the browser calls (all prices are worked out here, never trusted from the browser)

create or replace function public.seller_active(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select not suspended and greatest(trial_ends_at, coalesce(paid_until, '-infinity'::timestamptz)) > now()
    from public.profiles where id = sid), false)
$$;

create or replace function public.norm_phone(p text) returns text
language sql immutable as $$
  select case when d ~ '^8801[3-9][0-9]{8}$' then substr(d, 3) else d end
  from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) x
$$;

-- ───────────── Public product page ─────────────
create or replace function public.get_public_page(p_slug text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pg public.pages; pr public.products; st public.seller_settings;
begin
  select * into pg from public.pages where slug = lower(p_slug) and published;
  if not found or not public.seller_active(pg.seller_id) then return null; end if;
  update public.pages set views = views + 1 where id = pg.id;
  select * into pr from public.products where id = pg.product_id and active;
  select * into st from public.seller_settings where seller_id = pg.seller_id;
  return jsonb_build_object(
    'id', pg.id, 'slug', pg.slug, 'title', pg.title, 'theme', pg.theme, 'sections', pg.sections,
    'product', case when pr.id is null then null else jsonb_build_object(
      'id', pr.id, 'name', pr.name, 'price', pr.price, 'compare_price', pr.compare_price, 'image_url', pr.image_url) end,
    'settings', jsonb_build_object(
      'pixel_id', st.pixel_id, 'delivery_inside', st.delivery_inside, 'delivery_outside', st.delivery_outside,
      'inside_label', st.inside_label, 'outside_label', st.outside_label, 'whatsapp', st.whatsapp)
  );
end $$;

-- ───────────── Place an order (Cash on Delivery) ─────────────
create or replace function public.place_order(
  p_page_id uuid, p_name text, p_phone text, p_address text, p_area text, p_qty int,
  p_note text default null, p_session text default null, p_event_id text default null,
  p_fbp text default null, p_fbc text default null, p_source text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pg public.pages; pr public.products; st public.seller_settings;
  ph text := public.norm_phone(p_phone); charge int; sub int; o public.orders; bad int;
  hdr jsonb := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
begin
  select * into pg from public.pages where id = p_page_id and published;
  if not found or not public.seller_active(pg.seller_id) then raise exception 'page_unavailable'; end if;
  select * into pr from public.products where id = pg.product_id and active;
  if not found then raise exception 'product_unavailable'; end if;
  select * into st from public.seller_settings where seller_id = pg.seller_id;

  p_name := btrim(coalesce(p_name, '')); p_address := btrim(coalesce(p_address, ''));
  if char_length(p_name) not between 2 and 80 then raise exception 'bad_name'; end if;
  if ph !~ '^01[3-9][0-9]{8}$' then raise exception 'bad_phone'; end if;
  if char_length(p_address) not between 5 and 300 then raise exception 'bad_address'; end if;
  if p_area not in ('inside','outside') then raise exception 'bad_area'; end if;
  if p_qty is null or p_qty not between 1 and 20 then raise exception 'bad_qty'; end if;

  -- same phone, same page: at most 3 orders in 10 minutes
  if (select count(*) from public.orders where page_id = pg.id and phone = ph and created_at > now() - interval '10 minutes') >= 3 then
    raise exception 'too_many';
  end if;
  -- seller's fraud rule: block numbers with many cancelled/returned orders on the platform
  if st.fraud_block_after > 0 then
    select count(*) into bad from public.orders where phone = ph and status in ('cancelled','returned');
    if bad >= st.fraud_block_after then raise exception 'blocked'; end if;
  end if;

  charge := case when p_area = 'inside' then st.delivery_inside else st.delivery_outside end;
  sub := pr.price * p_qty;
  insert into public.orders (seller_id, page_id, product_id, product_name, customer_name, phone, address, area,
    quantity, unit_price, subtotal, delivery_charge, total, note, source, event_id, fbp, fbc, client_ip, user_agent)
  values (pg.seller_id, pg.id, pr.id, pr.name, p_name, ph, p_address, p_area,
    p_qty, pr.price, sub, charge, sub + charge, nullif(left(btrim(coalesce(p_note,'')), 500), ''),
    nullif(left(p_source, 40), ''), left(p_event_id, 64), left(p_fbp, 200), left(p_fbc, 300),
    left(split_part(coalesce(hdr->>'cf-connecting-ip', hdr->>'x-forwarded-for', ''), ',', 1), 64),
    left(hdr->>'user-agent', 400))
  returning * into o;

  if p_session is not null then
    update public.incomplete_orders set status = 'converted', updated_at = now()
    where page_id = pg.id and session_id = p_session;
  end if;
  return jsonb_build_object('order_id', o.id, 'order_no', o.order_no, 'total', o.total,
    'subtotal', o.subtotal, 'delivery_charge', o.delivery_charge, 'product_name', o.product_name, 'quantity', o.quantity);
end $$;

-- ───────────── Incomplete checkout (saved while the customer types) ─────────────
create or replace function public.save_incomplete(
  p_page_id uuid, p_session text, p_name text, p_phone text, p_address text, p_qty int
) returns void
language plpgsql security definer set search_path = public as $$
declare pg public.pages; ph text := public.norm_phone(p_phone);
begin
  if p_session is null or char_length(p_session) not between 8 and 64 then return; end if;
  if ph !~ '^01[3-9][0-9]{8}$' then return; end if;   -- only worth saving with a real phone
  select * into pg from public.pages where id = p_page_id and published;
  if not found then return; end if;
  insert into public.incomplete_orders (seller_id, page_id, session_id, customer_name, phone, address, quantity)
  values (pg.seller_id, pg.id, p_session, left(p_name, 80), ph, left(p_address, 300), least(greatest(coalesce(p_qty,1),1),20))
  on conflict (page_id, session_id) do update
    set customer_name = excluded.customer_name, phone = excluded.phone, address = excluded.address,
        quantity = excluded.quantity, updated_at = now()
    where incomplete_orders.status = 'open';
end $$;

-- ───────────── Fraud check: this phone's history on the whole platform ─────────────
create or replace function public.fraud_check(p_phone text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare ph text := public.norm_phone(p_phone); r jsonb;
begin
  -- only for numbers that ordered from you (stops anyone looking up random numbers)
  if not public.is_admin() and not exists (select 1 from public.orders where seller_id = auth.uid() and phone = ph) then
    raise exception 'not_your_customer';
  end if;
  select jsonb_build_object(
    'total', count(*),
    'delivered', count(*) filter (where status = 'delivered'),
    'cancelled', count(*) filter (where status = 'cancelled'),
    'returned', count(*) filter (where status = 'returned'),
    'sellers', count(distinct seller_id)
  ) into r from public.orders where phone = ph;
  return r;
end $$;

-- ───────────── Secret keys (write-only from the browser) ─────────────
create or replace function public.set_seller_secrets(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  insert into public.seller_secrets (seller_id) values (auth.uid()) on conflict do nothing;
  foreach k in array array['capi_token','steadfast_api_key','steadfast_secret_key','pathao_client_id','pathao_client_secret','pathao_username','pathao_password'] loop
    if p ? k then
      execute format('update public.seller_secrets set %I = $1, updated_at = now() where seller_id = $2', k)
        using nullif(left(btrim(p->>k), 500), ''), auth.uid();
      if k like 'pathao%' then
        update public.seller_secrets set pathao_access_token = null, pathao_expires_at = null where seller_id = auth.uid();
      end if;
    end if;
  end loop;
end $$;

create or replace function public.seller_secret_status() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'capi', coalesce(s.capi_token is not null, false),
    'steadfast', coalesce(s.steadfast_api_key is not null and s.steadfast_secret_key is not null, false),
    'pathao', coalesce(s.pathao_client_id is not null and s.pathao_client_secret is not null and s.pathao_username is not null and s.pathao_password is not null, false))
  from (select 1) x left join public.seller_secrets s on s.seller_id = auth.uid()
$$;

-- ───────────── Reports ─────────────
create or replace function public.seller_report(p_from date, p_to date) returns jsonb
language sql stable security definer set search_path = public as $$
  with o as (
    select * from public.orders
    where seller_id = auth.uid() and created_at >= p_from::timestamptz and created_at < (p_to + 1)::timestamptz
  )
  select jsonb_build_object(
    'by_status', coalesce((select jsonb_object_agg(status, jsonb_build_object('count', c, 'amount', a))
                  from (select status, count(*) c, sum(total) a from o group by status) s), '{}'::jsonb),
    'total_count', (select count(*) from o),
    'total_amount', coalesce((select sum(total) from o), 0),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'count', c, 'amount', a) order by d)
                  from (select (created_at at time zone 'Asia/Dhaka')::date d, count(*) c, sum(total) a from o group by 1) x), '[]'::jsonb),
    'by_page', coalesce((select jsonb_agg(jsonb_build_object('title', p.title, 'views', p.views, 'orders', x.c) order by x.c desc)
                  from (select page_id, count(*) c from o group by page_id) x join public.pages p on p.id = x.page_id), '[]'::jsonb),
    'by_source', coalesce((select jsonb_object_agg(coalesce(source, 'direct'), c)
                  from (select source, count(*) c from o group by source) s), '{}'::jsonb)
  )
$$;

-- ───────────── Super admin ─────────────
create or replace function public.admin_list_sellers() returns table (
  id uuid, email text, full_name text, phone text, business_name text, created_at timestamptz,
  trial_ends_at timestamptz, paid_until timestamptz, suspended boolean, is_admin boolean,
  pages bigint, orders bigint
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins_only'; end if;
  return query
    select p.id, u.email::text, p.full_name, p.phone, p.business_name, p.created_at, p.trial_ends_at, p.paid_until,
           p.suspended, p.is_admin,
           (select count(*) from public.pages g where g.seller_id = p.id),
           (select count(*) from public.orders o where o.seller_id = p.id)
    from public.profiles p join auth.users u on u.id = p.id
    order by p.created_at desc;
end $$;

create or replace function public.admin_review_payment(p_id uuid, p_approve boolean, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare b public.bill_payments; base timestamptz;
begin
  if not public.is_admin() then raise exception 'admins_only'; end if;
  select * into b from public.bill_payments where id = p_id for update;
  if not found or b.status <> 'pending' then raise exception 'not_pending'; end if;
  update public.bill_payments set status = case when p_approve then 'approved' else 'rejected' end,
    admin_note = left(p_note, 300), reviewed_at = now() where id = p_id;
  if p_approve then
    select greatest(now(), trial_ends_at, coalesce(paid_until, now())) into base from public.profiles where id = b.seller_id;
    update public.profiles set paid_until = base + make_interval(months => b.months) where id = b.seller_id;
  end if;
end $$;

create or replace function public.admin_update_seller(p_id uuid, p_paid_until timestamptz, p_suspended boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins_only'; end if;
  update public.profiles set paid_until = p_paid_until, suspended = p_suspended where id = p_id;
end $$;

create or replace function public.admin_update_platform(p_price int, p_trial_days int, p_bkash text, p_whatsapp text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins_only'; end if;
  update public.platform_settings set monthly_price = p_price, trial_days = p_trial_days,
    bkash_number = nullif(btrim(p_bkash), ''), whatsapp = nullif(btrim(p_whatsapp), ''), updated_at = now() where id = 1;
end $$;

create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins_only'; end if;
  return jsonb_build_object(
    'sellers', (select count(*) from public.profiles),
    'active_paid', (select count(*) from public.profiles where paid_until > now()),
    'on_trial', (select count(*) from public.profiles where trial_ends_at > now() and (paid_until is null or paid_until < now())),
    'pages', (select count(*) from public.pages where published),
    'orders', (select count(*) from public.orders),
    'pending_payments', (select count(*) from public.bill_payments where status = 'pending'),
    'revenue', coalesce((select sum(amount) from public.bill_payments where status = 'approved'), 0)
  );
end $$;

-- Who may call what
revoke execute on all functions in schema public from public, anon;
grant execute on function public.get_public_page(text), public.place_order(uuid,text,text,text,text,int,text,text,text,text,text,text),
  public.save_incomplete(uuid,text,text,text,text,int) to anon, authenticated;
grant execute on function public.is_admin(), public.seller_active(uuid), public.fraud_check(text),
  public.set_seller_secrets(jsonb), public.seller_secret_status(), public.seller_report(date,date),
  public.admin_list_sellers(), public.admin_review_payment(uuid,boolean,text), public.admin_update_seller(uuid,timestamptz,boolean),
  public.admin_update_platform(int,int,text,text), public.admin_stats() to authenticated;
grant execute on function public.norm_phone(text) to anon, authenticated;
