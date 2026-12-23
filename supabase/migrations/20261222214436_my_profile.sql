-- The caller's own profile, for the card at the top of Account (spec 0045). It
-- runs `get_profile` on the caller's own username, so the counts a user sees
-- of themselves come from the very code that counts them for a visitor and the
-- two can never disagree. It takes no argument, so no request can point it at
-- anyone else, and gives back no row while the caller has no username.
create or replace function public.my_profile()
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
stable
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_caller();
  v_username text;
begin
  select p.username
  into v_username
  from public.profiles as p
  where p.user_id = v_caller;

  if not found then
    return;
  end if;

  return query select g.* from public.get_profile(v_username) as g;
end;
$$;

-- Postgres grants EXECUTE to PUBLIC on every new function, and Supabase's
-- default privileges to the API roles, so both are taken back first.
alter function public.my_profile() owner to postgres;
revoke all on function public.my_profile() from public, anon, authenticated;
grant execute on function public.my_profile() to authenticated;
