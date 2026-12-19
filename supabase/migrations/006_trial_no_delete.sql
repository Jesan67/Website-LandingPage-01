-- Free-trial sellers can edit their landing page but not delete it
-- (otherwise they could delete and create again to get around the 1-page trial limit).
-- Paid sellers and admins can delete. Account deletion (cascade, no signed-in user) is not blocked.
create or replace function public.enforce_page_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and auth.uid() = old.seller_id and not exists (
    select 1 from public.profiles
    where id = old.seller_id and (is_admin or (paid_until is not null and paid_until > now()))
  ) then
    raise exception 'delete_needs_plan' using errcode = 'P0001';
  end if;
  return old;
end $$;

drop trigger if exists pages_no_trial_delete on public.pages;
create trigger pages_no_trial_delete before delete on public.pages
  for each row execute function public.enforce_page_delete();
