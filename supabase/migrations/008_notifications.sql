-- Notifications: a bell in the seller dashboard and the admin panel.
-- Rows are created by database triggers, so every event is caught no matter where it comes from.

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  audience text not null check (audience in ('seller','admin')),
  kind text not null,
  title text not null,
  body text,
  link text,
  ref text,                      -- used to avoid sending the same reminder twice
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, audience, created_at desc);
create unique index notifications_ref_once on public.notifications (user_id, ref) where ref is not null;

alter table public.notifications enable row level security;
create policy "see own notifications" on public.notifications for select using (user_id = auth.uid());
-- no insert/update/delete policies: rows come from triggers; "read" goes through mark_notifications_read()

alter publication supabase_realtime add table public.notifications;

create or replace function public.notify(p_user uuid, p_aud text, p_kind text, p_title text, p_body text, p_link text, p_ref text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, audience, kind, title, body, link, ref)
  values (p_user, p_aud, p_kind, left(p_title, 150), left(p_body, 300), p_link, p_ref)
  on conflict do nothing;
  -- keep the table small
  delete from public.notifications where user_id = p_user and created_at < now() - interval '60 days';
end $$;

create or replace function public.notify_admins(p_kind text, p_title text, p_body text, p_link text)
returns void language sql security definer set search_path = public as $$
  select public.notify(id, 'admin', p_kind, p_title, p_body, p_link) from public.profiles where is_admin;
$$;

create or replace function public.taka_text(n int) returns text language sql immutable as $$
  select '৳' || to_char(n, 'FM999,999,999')
$$;

-- New order → seller
create or replace function public.trg_notify_order() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.notify(new.seller_id, 'seller', 'order', 'New order #' || new.order_no,
    new.customer_name || ' · ' || public.taka_text(new.total) || ' · ' || new.product_name, '/app/orders');
  return new;
end $$;
create trigger orders_notify after insert on public.orders for each row execute function public.trg_notify_order();

-- Help messages: new → admins, reply → seller
create or replace function public.trg_notify_ticket() returns trigger
language plpgsql security definer set search_path = public as $$
declare who text;
begin
  if tg_op = 'INSERT' then
    select coalesce(nullif(business_name, ''), nullif(full_name, ''), 'A seller') into who from public.profiles where id = new.seller_id;
    perform public.notify_admins('ticket', 'New help message #' || new.ticket_no, who || ': ' || new.subject, '/admin/support');
  elsif new.admin_reply is not null and new.admin_reply is distinct from old.admin_reply then
    perform public.notify(new.seller_id, 'seller', 'reply', 'The StoreForge team replied',
      'Message #' || new.ticket_no || ': ' || new.subject, '/app/help');
  end if;
  return new;
end $$;
create trigger support_tickets_notify after insert or update on public.support_tickets for each row execute function public.trg_notify_ticket();

-- Payments: new → admins, reviewed → seller
create or replace function public.trg_notify_payment() returns trigger
language plpgsql security definer set search_path = public as $$
declare who text; till timestamptz;
begin
  if tg_op = 'INSERT' then
    select coalesce(nullif(business_name, ''), nullif(full_name, ''), 'A seller') into who from public.profiles where id = new.seller_id;
    perform public.notify_admins('payment', 'New payment to check', who || ' · ' || public.taka_text(new.amount) || ' · TrxID ' || new.trxid, '/admin/payments');
  elsif new.status is distinct from old.status and new.status = 'approved' then
    -- same rule admin_review_payment uses to extend the plan (this trigger runs before that update)
    select greatest(now(), trial_ends_at, coalesce(paid_until, now())) + make_interval(months => new.months) into till
      from public.profiles where id = new.seller_id;
    perform public.notify(new.seller_id, 'seller', 'payment_ok', 'Payment approved',
      public.taka_text(new.amount) || ' received. Your plan is active until ' || to_char(till at time zone 'Asia/Dhaka', 'DD Mon YYYY') || '.', '/app/billing');
  elsif new.status is distinct from old.status and new.status = 'rejected' then
    perform public.notify(new.seller_id, 'seller', 'payment_bad', 'Payment not approved',
      coalesce(nullif(new.admin_note, ''), 'We could not find this payment. Please check the TrxID or message us.'), '/app/billing');
  end if;
  return new;
end $$;
create trigger bill_payments_notify after insert or update on public.bill_payments for each row execute function public.trg_notify_payment();

-- New seller → admins
create or replace function public.trg_notify_signup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_admins('signup', 'New seller signed up',
    coalesce(nullif(new.business_name, ''), nullif(new.full_name, ''), 'New seller') || coalesce(' · ' || new.phone, ''), '/admin/sellers/' || new.id);
  return new;
end $$;
create trigger profiles_notify after insert on public.profiles for each row execute function public.trg_notify_signup();

-- Plan reminders: called when a seller opens the dashboard. Sends each reminder once.
create or replace function public.plan_reminders() returns void
language plpgsql security definer set search_path = public as $$
declare p public.profiles; ends timestamptz; paid boolean; days int;
begin
  select * into p from public.profiles where id = auth.uid();
  if not found or p.is_admin then return; end if;
  paid := p.paid_until is not null and p.paid_until > now();
  ends := greatest(p.trial_ends_at, coalesce(p.paid_until, '-infinity'::timestamptz));
  days := ceil(extract(epoch from (ends - now())) / 86400);
  if ends > now() and days <= 3 then
    perform public.notify(p.id, 'seller', 'plan_soon',
      case when paid then 'Your plan ends in ' else 'Your free trial ends in ' end || days || case when days = 1 then ' day' else ' days' end,
      'Pay ৳500 by bKash to keep your pages online.', '/app/billing', 'ending:' || to_char(ends, 'YYYY-MM-DD'));
  elsif ends <= now() and ends > now() - interval '30 days' then
    perform public.notify(p.id, 'seller', 'plan_over',
      case when paid then 'Your plan has ended' else 'Your free trial has ended' end,
      'Your pages are offline. Pay by bKash and they come back with all your orders.', '/app/billing', 'ended:' || to_char(ends, 'YYYY-MM-DD'));
  end if;
end $$;

create or replace function public.mark_notifications_read(p_audience text, p_id uuid default null) returns void
language sql security definer set search_path = public as $$
  update public.notifications set read_at = now()
  where user_id = auth.uid() and audience = p_audience and read_at is null and (p_id is null or id = p_id);
$$;

revoke execute on function public.notify(uuid,text,text,text,text,text,text), public.notify_admins(text,text,text,text) from public, anon, authenticated;
grant execute on function public.plan_reminders(), public.mark_notifications_read(text,uuid) to authenticated;
