-- Page limits: free trial = 1 landing page, paid plan = 5 landing pages.
-- Enforced in the database so it can't be skipped from the browser.

create or replace function public.page_limit(sid uuid) returns int
language sql stable security definer set search_path = public as $$
  select case
    when p.is_admin then 1000
    when p.paid_until is not null and p.paid_until > now() then 5
    else 1
  end
  from public.profiles p where p.id = sid
$$;

create or replace function public.enforce_page_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int; used int; paid boolean;
begin
  -- lock the seller's profile row so two quick clicks can't both slip through
  select (paid_until is not null and paid_until > now()) into paid
    from public.profiles where id = new.seller_id for update;
  lim := public.page_limit(new.seller_id);
  select count(*) into used from public.pages where seller_id = new.seller_id;
  if used >= lim then
    if paid then raise exception 'page_limit_paid' using errcode = 'P0001';
    else raise exception 'page_limit_trial' using errcode = 'P0001'; end if;
  end if;
  return new;
end $$;

drop trigger if exists pages_limit on public.pages;
create trigger pages_limit before insert on public.pages
  for each row execute function public.enforce_page_limit();

grant execute on function public.page_limit(uuid) to authenticated;
