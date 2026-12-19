-- Help Center: sellers send messages to the StoreForge team; admins reply from /admin/support.

-- Contact details shown in the Help Center (WhatsApp already exists).
alter table public.platform_settings
  add column if not exists support_email text default 'storeforgebd@gmail.com',
  add column if not exists facebook_page text;

create or replace function public.admin_update_support(p_email text, p_facebook text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins_only'; end if;
  update public.platform_settings set
    support_email = nullif(btrim(p_email), ''),
    facebook_page = nullif(btrim(p_facebook), ''),
    updated_at = now()
  where id = 1;
end $$;

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_no bigint generated always as identity (start with 1001),
  seller_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  topic text not null default 'other' check (topic in ('pages','orders','courier','facebook','billing','account','other')),
  subject text not null check (char_length(btrim(subject)) between 3 and 120),
  message text not null check (char_length(btrim(message)) between 10 and 3000),
  status text not null default 'open' check (status in ('open','answered','closed')),
  admin_reply text check (char_length(admin_reply) <= 3000),
  replied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.support_tickets (seller_id, created_at desc);
create index on public.support_tickets (status, created_at desc);

alter table public.support_tickets enable row level security;
create policy "sellers see own tickets" on public.support_tickets for select using (seller_id = auth.uid() or public.is_admin());
create policy "sellers send tickets" on public.support_tickets for insert with check (seller_id = auth.uid());
-- no update/delete policies: replies go through admin_reply_ticket(), sellers close through close_my_ticket()

-- New tickets always start clean, and at most 5 per seller per day (stops spam).
create or replace function public.before_ticket_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.status := 'open'; new.admin_reply := null; new.replied_at := null;
  new.created_at := now(); new.updated_at := now();
  if (select count(*) from public.support_tickets
      where seller_id = new.seller_id and created_at > now() - interval '24 hours') >= 5 then
    raise exception 'too_many_tickets' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger support_tickets_before_insert before insert on public.support_tickets
  for each row execute function public.before_ticket_insert();

create or replace function public.admin_reply_ticket(p_id uuid, p_reply text, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins_only'; end if;
  if p_status not in ('open','answered','closed') then raise exception 'bad_status'; end if;
  update public.support_tickets set
    admin_reply = coalesce(nullif(btrim(p_reply), ''), admin_reply),
    replied_at = case when nullif(btrim(p_reply), '') is not null then now() else replied_at end,
    status = p_status, updated_at = now()
  where id = p_id;
end $$;

create or replace function public.close_my_ticket(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update public.support_tickets set status = 'closed', updated_at = now()
  where id = p_id and seller_id = auth.uid();
$$;

grant execute on function public.admin_update_support(text,text), public.admin_reply_ticket(uuid,text,text),
  public.close_my_ticket(uuid) to authenticated;
