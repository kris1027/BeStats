-- Account deletion locks the caller's profile first (spec 0042, Locks).
--
-- Copied by hand from `supabase/schemas/05-functions.sql`, which holds the
-- reasons in full. It replaces one function body and changes no signature, owner
-- or grant; those are repeated so the boundary can be read here. Before this, a
-- deletion held the `auth.users` row while it waited for the profile that
-- `follow_user` had locked, and Postgres cancelled one of the two. Proven by the
-- pgTAP file 250.

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  perform 1 from public.profiles as p
  where p.user_id = auth.uid()
  for no key update;

  delete from auth.users where id = auth.uid();
end;
$$;

alter function public.delete_own_account() owner to postgres;
revoke all on function public.delete_own_account() from public, anon, authenticated;
grant execute on function public.delete_own_account() to authenticated;
