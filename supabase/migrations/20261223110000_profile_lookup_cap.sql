-- The hourly cap on profile lookups (spec 0044, scope S4).
--
-- Copied by hand from `supabase/schemas/`, which stays the source of truth: the
-- CLI's `db diff` reads neither `schema_paths` nor grants. It adds one closed
-- table and one function, and takes `get_profile` away from clients, which no
-- released app or server calls. `my_profile` keeps reading it with its owner's
-- rights. Proven by the pgTAP file 270.

-- One bare time per profile lookup, for the cap of 300 in any rolling hour
-- (spec 0044, AC-16). It never records the name looked up or whose account
-- answered, and `find_profile` deletes the entries older than the window.
create table public.profile_lookup_log (
  id bigint generated always as identity,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint profile_lookup_log_pkey primary key (id)
);

create index profile_lookup_log_user_created_idx
  on public.profile_lookup_log (user_id, created_at);

alter table public.profile_lookup_log enable row level security;
alter table public.profile_lookup_log force row level security;
revoke all on table public.profile_lookup_log from public, anon, authenticated;

create policy "Users select their own lookup log"
  on public.profile_lookup_log for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users insert their own lookup log"
  on public.profile_lookup_log for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update their own lookup log"
  on public.profile_lookup_log for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own lookup log"
  on public.profile_lookup_log for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- The only way a client reads a profile (spec 0044, AC-14): `get_profile` with a
-- cap of 300 lookups per caller in any rolling hour, so nobody can script
-- guesses at usernames. Every lookup counts, one that finds nothing too, or the
-- cap would not slow a sweep. A refused one writes nothing, so the cap clears by
-- itself. There is no lock: a burst at the same instant may pass it by a few,
-- which the owner accepted.
create or replace function public.find_profile(p_username text)
returns table (
  user_id uuid,
  username text,
  access public.profile_access_level,
  visibility public.profile_visibility,
  follower_count bigint,
  following_count bigint,
  my_follow public.follow_state,
  their_follow public.follow_state,
  movies_watched bigint,
  episodes_watched bigint,
  shows_tracked bigint,
  games_finished bigint
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_caller();
begin
  delete from public.profile_lookup_log as l
  where l.user_id = v_caller and l.created_at <= now() - interval '1 hour';

  if (
    select count(*) from public.profile_lookup_log as l
    where l.user_id = v_caller and l.created_at > now() - interval '1 hour'
  ) >= 300 then
    raise exception 'lookup_limit_reached' using errcode = 'BS009';
  end if;

  insert into public.profile_lookup_log (user_id) values (v_caller);

  return query select g.* from public.get_profile(p_username) as g;
end;
$$;

alter function public.find_profile(text) owner to postgres;
revoke all on function public.find_profile(text) from public, anon, authenticated;
grant execute on function public.find_profile(text) to authenticated;

revoke execute on function public.get_profile(text) from authenticated;
