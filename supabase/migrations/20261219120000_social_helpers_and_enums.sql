-- Settles the 2026-12-19 code review of spec 0042 (plan
-- prompts/social-code-review-findings.md). Behaviour is unchanged, except:
--
--   - `profile_access` returns the enum `profile_access_level`, and the value
--     `blocked` is now `blocked_by_you`, which says whose block it is;
--   - `get_profile.access`, `my_follow`, `their_follow` and `follow_user`
--     return enums, so the generated types are unions, not `string`;
--   - the caller check, the pair lock, the library access check and the
--     sender's view of a follow each live in one helper;
--   - no helper, `profile_access` included, is executable by `service_role`.
--
-- Three functions change their return type, which `create or replace` cannot
-- do, so they are dropped first. Nothing depends on them, and the whole
-- migration runs in one transaction, so their grants are back before any
-- caller can see the gap. The applied migrations stay as they are.

drop function public.get_profile(text);
drop function public.follow_user(uuid);
drop function public.profile_access(uuid, uuid);

-- What a function tells a caller about a follow (spec 0042). It has no
-- `declined`: the sender of a declined request reads `requested`.
create type public.follow_state as enum ('none', 'requested', 'following');

-- What `profile_access` decides a viewer may see of an owner (spec 0042).
-- `blocked_by_you` is the viewer's own block; being blocked reads `none`.
create type public.profile_access_level as enum (
  'self', 'full', 'limited', 'blocked_by_you', 'none'
);

-- The signed in caller, or `42501`. The one place a social function learns who
-- is asking, so no argument can ever stand in for it.
create or replace function public.require_caller()
returns uuid
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_caller uuid := auth.uid();
begin
  if v_caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  return v_caller;
end;
$$;

-- The first statement of every action between two people: lock both
-- `profiles` rows, always in `user_id` order, before reading anything. One
-- order means they cannot deadlock each other, and calling this with `perform`,
-- a statement of its own, means each later statement of the caller sees what
-- the other transaction committed. Never fold the lock into a CTE with the
-- reads. A missing row is simply not locked.
create or replace function public.lock_profile_pair(p_one uuid, p_two uuid)
returns void
language plpgsql
volatile
security invoker
set search_path = ''
as $$
begin
  perform 1 from public.profiles as p
  where p.user_id in (p_one, p_two)
  order by p.user_id
  for no key update;
end;
$$;

-- The one place that decides what a viewer may see of an owner. The first rule
-- that matches wins, so a block always beats a follow. `blocked_by_you` is the
-- viewer's own block; being blocked by the owner is `none`, like a missing
-- account.
create or replace function public.profile_access(p_viewer uuid, p_owner uuid)
returns public.profile_access_level
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when p_viewer is null or p_owner is null then 'none'
    when p_viewer = p_owner then
      case
        when exists (select 1 from public.profiles as p where p.user_id = p_owner)
          then 'self'
        else 'none'
      end
    when exists (
      select 1 from public.user_blocks as b
      where b.user_id = p_viewer and b.blocked_id = p_owner
    ) then 'blocked_by_you'
    when exists (
      select 1 from public.user_blocks as b
      where b.user_id = p_owner and b.blocked_id = p_viewer
    ) then 'none'
    when not exists (
      select 1 from public.profiles as p
      where p.user_id = p_owner and p.visibility_chosen_at is not null
    ) then 'none'
    when exists (
      select 1 from public.profiles as p
      where p.user_id = p_owner and p.visibility = 'public'
    ) or exists (
      select 1 from public.user_follows as f
      where f.user_id = p_viewer
        and f.followed_id = p_owner
        and f.status = 'approved'
    ) then 'full'
    else 'limited'
  end::public.profile_access_level;
$$;

-- The library reads answer for the owner, anyone on a public profile and an
-- approved follower. Everyone else gets `BS005`, never an empty list, so access
-- lost between two calls does not look like an empty library.
create or replace function public.require_library_access(p_owner uuid)
returns void
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if public.profile_access(public.require_caller(), p_owner) not in ('self', 'full') then
    raise exception 'not_found' using errcode = 'BS005';
  end if;
end;
$$;

-- What the sender of a follow reads. A declined request still reads
-- `requested`, so a decline is silent (AC-10); no row reads `none`.
create or replace function public.sender_follow_state(p_status public.follow_status)
returns public.follow_state
language sql
immutable
security invoker
set search_path = ''
as $$
  select case
    when p_status is null then 'none'
    when p_status = 'approved' then 'following'
    else 'requested'
  end::public.follow_state;
$$;

-- A profile by exact username, ignoring case. No row means not found, the same
-- answer for a block, a profile whose owner has not chosen and a name nobody
-- has. A `limited` row leaves the four tracking counts null and a
-- `blocked_by_you` row leaves everything but the identity null.
create or replace function public.get_profile(p_username text)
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
  v_owner uuid;
  v_username text;
  v_visibility public.profile_visibility;
  v_access public.profile_access_level;
begin
  select p.user_id, p.username, p.visibility
  into v_owner, v_username, v_visibility
  from public.profiles as p
  where lower(p.username) = lower(p_username);

  v_access := public.profile_access(v_caller, v_owner);
  if v_access = 'none' then
    return;
  end if;

  user_id := v_owner;
  username := v_username;
  access := v_access;

  if v_access <> 'blocked_by_you' then
    visibility := v_visibility;
    follower_count := (
      select count(*) from public.user_follows as f
      where f.followed_id = v_owner and f.status = 'approved'
    );
    following_count := (
      select count(*) from public.user_follows as f
      where f.user_id = v_owner and f.status = 'approved'
    );
    my_follow := public.sender_follow_state((
      select f.status from public.user_follows as f
      where f.user_id = v_caller and f.followed_id = v_owner
    ));
    -- The caller is the one asked here, so a request they declined is gone
    -- for them.
    their_follow := coalesce((
      select case f.status
        when 'approved' then 'following'
        when 'pending' then 'requested'
        else 'none'
      end::public.follow_state
      from public.user_follows as f
      where f.user_id = v_owner and f.followed_id = v_caller
    ), 'none');
  end if;

  if v_access in ('self', 'full') then
    movies_watched := (
      select count(*) from public.user_movie_state as m
      where m.user_id = v_owner and m.watched_at is not null
    );
    -- Regular seasons only, untracked shows included (AC-8).
    episodes_watched := (
      select count(*) from public.user_episode_state as e
      where e.user_id = v_owner
        and e.watched_at is not null
        and e.season_number >= 1
    );
    shows_tracked := (
      select count(*) from public.user_show_state as s
      where s.user_id = v_owner
    );
    games_finished := (
      select count(*) from public.user_game_state as g
      where g.user_id = v_owner and g.status = 'finished'
    );
  end if;

  return next;
end;
$$;

-- Positions repeat the owner's own page order without giving away a time.
create or replace function public.profile_movies(p_user_id uuid)
returns table (movie_id integer, state text, rating smallint, list_position bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_library_access(p_user_id);

  -- A movie is planned or watched, never both (a check on the table), so the
  -- two states never overlap and a row with neither is left out.
  return query
  select
    m.movie_id,
    case when m.in_watchlist then 'planned' else 'watched' end,
    m.rating,
    row_number() over (
      partition by m.in_watchlist
      order by
        case when m.in_watchlist then m.watchlisted_at else m.watched_at end desc,
        m.movie_id
    )
  from public.user_movie_state as m
  where m.user_id = p_user_id
    and (m.in_watchlist or m.watched_at is not null);
end;
$$;

-- Tracked shows with a summary per regular season (AC-8). The summary is what
-- core's `classifyShow` and `showRating` need, and a raw server input: S4 turns
-- it into a page and a rating before anything reaches the app (AGENTS.md
-- section 7). Sums and counts cross the boundary rather than means, which keeps
-- full precision. `user_tracked_shows` runs with the rights of this function's
-- owner, who bypasses row level security, so the filter on `p_user_id` is the
-- boundary.
create or replace function public.profile_shows(p_user_id uuid)
returns table (
  show_id integer,
  activity_position bigint,
  tracked_position bigint,
  watched_position bigint,
  seasons jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_library_access(p_user_id);

  return query
  with season_rows as (
    select
      e.show_id,
      e.season_number,
      count(*) filter (where e.watched_at is not null) as watched_count,
      max(e.episode_number) filter (where e.watched_at is not null) as furthest_episode,
      coalesce(sum(e.rating), 0) as rating_sum,
      count(e.rating) as rating_count
    from public.user_episode_state as e
    where e.user_id = p_user_id
      and e.season_number >= 1
      and (e.watched_at is not null or e.rating is not null)
    group by e.show_id, e.season_number
  ),
  show_seasons as (
    select
      r.show_id,
      jsonb_agg(
        jsonb_build_object(
          'season_number', r.season_number,
          'watched_count', r.watched_count,
          'furthest_episode', r.furthest_episode,
          'rating_sum', r.rating_sum,
          'rating_count', r.rating_count
        )
        order by r.season_number
      ) as seasons
    from season_rows as r
    group by r.show_id
  )
  select
    t.show_id,
    row_number() over (order by t.last_activity_at desc, t.show_id),
    row_number() over (order by t.tracked_at desc, t.show_id),
    row_number() over (order by coalesce(t.last_watched_at, t.tracked_at) desc, t.show_id),
    coalesce(s.seasons, '[]'::jsonb)
  from public.user_tracked_shows as t
  left join show_seasons as s on s.show_id = t.show_id
  where t.user_id = p_user_id;
end;
$$;

create or replace function public.profile_games(p_user_id uuid)
returns table (
  game_id integer,
  status public.game_status,
  rating smallint,
  list_position bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_library_access(p_user_id);

  return query
  select
    g.game_id,
    g.status,
    g.rating,
    row_number() over (
      partition by g.status
      order by
        case g.status
          when 'want_to_play' then g.added_at
          when 'playing' then g.started_at
          when 'finished' then g.finished_at
        end desc,
        g.game_id
    )
  from public.user_game_state as g
  where g.user_id = p_user_id;
end;
$$;

-- The five lists only their owner reads (AC-16): no argument, so the caller is
-- the only person they can be about. The joins on `profiles` drop nothing:
-- everyone on these lists has a username, and a profile row goes only when the
-- account does. They stay five functions, one per list the spec names.
create or replace function public.my_followers()
returns table (user_id uuid, username text, list_position bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_caller();
begin
  return query
  select p.user_id, p.username,
    row_number() over (order by f.approved_at desc, p.user_id)
  from public.user_follows as f
  join public.profiles as p on p.user_id = f.user_id
  where f.followed_id = v_caller and f.status = 'approved';
end;
$$;

create or replace function public.my_following()
returns table (user_id uuid, username text, list_position bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_caller();
begin
  return query
  select p.user_id, p.username,
    row_number() over (order by f.approved_at desc, p.user_id)
  from public.user_follows as f
  join public.profiles as p on p.user_id = f.followed_id
  where f.user_id = v_caller and f.status = 'approved';
end;
$$;

create or replace function public.my_follow_requests()
returns table (user_id uuid, username text, list_position bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_caller();
begin
  return query
  select p.user_id, p.username,
    row_number() over (order by f.created_at desc, p.user_id)
  from public.user_follows as f
  join public.profiles as p on p.user_id = f.user_id
  where f.followed_id = v_caller and f.status = 'pending';
end;
$$;

-- Waiting and declined requests together, with nothing that tells them apart:
-- a sender must not learn of a decline (AC-10).
create or replace function public.my_sent_requests()
returns table (user_id uuid, username text, list_position bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_caller();
begin
  return query
  select p.user_id, p.username,
    row_number() over (order by f.created_at desc, p.user_id)
  from public.user_follows as f
  join public.profiles as p on p.user_id = f.followed_id
  where f.user_id = v_caller and f.status in ('pending', 'declined');
end;
$$;

create or replace function public.my_blocked()
returns table (user_id uuid, username text, list_position bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_caller();
begin
  return query
  select p.user_id, p.username,
    row_number() over (order by b.created_at desc, p.user_id)
  from public.user_blocks as b
  join public.profiles as p on p.user_id = b.blocked_id
  where b.user_id = v_caller;
end;
$$;

-- The only way to write the visibility columns (AC-2), and where going public
-- settles the requests that waited for an answer. Declined requests are
-- deleted rather than approved: approving them would give a refused person
-- access that lasts after the profile goes private again. Saving the same
-- choice again changes nothing.
--
-- The caller's row is locked first, the one every follow of this person also
-- has to lock, so no request can slip in between.
create or replace function public.set_profile_visibility(p_visibility public.profile_visibility)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_caller();
begin
  if p_visibility is null then
    raise exception 'visibility is required' using errcode = '22004';
  end if;

  perform 1 from public.profiles as p
  where p.user_id = v_caller
  for no key update;
  if not found then
    raise exception 'profile_not_ready' using errcode = 'BS007';
  end if;

  update public.profiles as p
  set visibility = p_visibility,
      visibility_chosen_at = now()
  where p.user_id = v_caller
    and (p.visibility_chosen_at is null or p.visibility <> p_visibility);

  if p_visibility = 'public' then
    update public.user_follows as f
    set status = 'approved',
        approved_at = now()
    where f.followed_id = v_caller and f.status = 'pending';

    delete from public.user_follows as f
    where f.followed_id = v_caller and f.status = 'declined';
  end if;
end;
$$;

-- The seven actions between two people start with `lock_profile_pair`.

-- The checks run in the order spec 0042 fixes, and the status comes from the
-- target's visibility alone, so no client can choose it (AC-9). The log, not
-- the follows, is what the cap counts: a cancelled follow leaves no row, and
-- counting rows would let someone ask and cancel without end (AC-12).
create or replace function public.follow_user(p_user_id uuid)
returns public.follow_state
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_caller();
  v_access public.profile_access_level;
  v_status public.follow_status;
begin
  perform public.lock_profile_pair(v_caller, p_user_id);

  if not exists (
    select 1 from public.profiles as p
    where p.user_id = v_caller and p.visibility_chosen_at is not null
  ) then
    raise exception 'profile_not_ready' using errcode = 'BS007';
  end if;

  v_access := public.profile_access(v_caller, p_user_id);
  if v_access = 'blocked_by_you' then
    raise exception 'blocked_by_you' using errcode = 'BS008';
  end if;
  if v_access not in ('full', 'limited') then
    raise exception 'not_found' using errcode = 'BS005';
  end if;

  select f.status into v_status
  from public.user_follows as f
  where f.user_id = v_caller and f.followed_id = p_user_id;
  if found then
    return public.sender_follow_state(v_status);
  end if;

  delete from public.user_follow_log as l
  where l.user_id = v_caller and l.created_at <= now() - interval '24 hours';
  if (
    select count(*) from public.user_follow_log as l
    where l.user_id = v_caller and l.created_at > now() - interval '24 hours'
  ) >= 100 then
    raise exception 'follow_limit_reached' using errcode = 'BS006';
  end if;

  select case when p.visibility = 'public' then 'approved' else 'pending' end::public.follow_status
  into v_status
  from public.profiles as p
  where p.user_id = p_user_id;

  insert into public.user_follow_log (user_id) values (v_caller);
  insert into public.user_follows (user_id, followed_id, status, approved_at)
  values (
    v_caller, p_user_id, v_status,
    case when v_status = 'approved' then now() end
  );

  return public.sender_follow_state(v_status);
end;
$$;

-- Unfollow and cancel are one action, whatever the row's status, so cancelling
-- a declined request answers exactly as cancelling a waiting one.
create or replace function public.unfollow_user(p_user_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_caller();
begin
  perform public.lock_profile_pair(v_caller, p_user_id);

  delete from public.user_follows as f
  where f.user_id = v_caller and f.followed_id = p_user_id;
end;
$$;

-- `BS005` when nothing is waiting: the request was cancelled, declined or never
-- sent. Approving an existing follower again is a success and keeps their place
-- in the list.
create or replace function public.approve_follow(p_user_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_caller();
begin
  perform public.lock_profile_pair(v_caller, p_user_id);

  update public.user_follows as f
  set status = 'approved',
      approved_at = now()
  where f.user_id = p_user_id
    and f.followed_id = v_caller
    and f.status = 'pending';

  if not found and not exists (
    select 1 from public.user_follows as f
    where f.user_id = p_user_id
      and f.followed_id = v_caller
      and f.status = 'approved'
  ) then
    raise exception 'not_found' using errcode = 'BS005';
  end if;
end;
$$;

-- The row stays as `declined`, so the sender still reads `requested`. An
-- approved follower is not a request: that is `remove_follower`, and a stale
-- screen gets `BS005` rather than losing a follower.
create or replace function public.decline_follow(p_user_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_caller();
begin
  perform public.lock_profile_pair(v_caller, p_user_id);

  if exists (
    select 1 from public.user_follows as f
    where f.user_id = p_user_id
      and f.followed_id = v_caller
      and f.status = 'approved'
  ) then
    raise exception 'not_found' using errcode = 'BS005';
  end if;

  update public.user_follows as f
  set status = 'declined'
  where f.user_id = p_user_id
    and f.followed_id = v_caller
    and f.status = 'pending';
end;
$$;

create or replace function public.remove_follower(p_user_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_caller();
begin
  perform public.lock_profile_pair(v_caller, p_user_id);

  delete from public.user_follows as f
  where f.user_id = p_user_id
    and f.followed_id = v_caller
    and f.status = 'approved';
end;
$$;

-- An existing block is a success before access is checked, so repeating it
-- still works when the other person has blocked the caller since. Without one,
-- a person who was blocked first gets `BS005`, as for an account that does not
-- exist (AC-15). Blocking is a safety action, so unlike `follow_user` it does
-- not wait for the caller's own visibility choice.
create or replace function public.block_user(p_user_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_caller();
begin
  perform public.lock_profile_pair(v_caller, p_user_id);

  if exists (
    select 1 from public.user_blocks as b
    where b.user_id = v_caller and b.blocked_id = p_user_id
  ) then
    return;
  end if;

  if public.profile_access(v_caller, p_user_id) not in ('full', 'limited') then
    raise exception 'not_found' using errcode = 'BS005';
  end if;

  insert into public.user_blocks (user_id, blocked_id)
  values (v_caller, p_user_id);

  delete from public.user_follows as f
  where (f.user_id = v_caller and f.followed_id = p_user_id)
     or (f.user_id = p_user_id and f.followed_id = v_caller);
end;
$$;

-- Restores nothing: the follows a block deleted stay deleted (AC-14).
create or replace function public.unblock_user(p_user_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_caller();
begin
  perform public.lock_profile_pair(v_caller, p_user_id);

  delete from public.user_blocks as b
  where b.user_id = v_caller and b.blocked_id = p_user_id;
end;
$$;

-- Postgres grants EXECUTE to PUBLIC on every new function, and Supabase's
-- default privileges to the API roles, so both are taken back first. The
-- helpers are then left to their owner alone, `service_role` included, and
-- every other function is given to `authenticated` alone.
alter function public.require_caller() owner to postgres;
alter function public.lock_profile_pair(uuid, uuid) owner to postgres;
alter function public.profile_access(uuid, uuid) owner to postgres;
alter function public.require_library_access(uuid) owner to postgres;
alter function public.sender_follow_state(public.follow_status) owner to postgres;
alter function public.get_profile(text) owner to postgres;
alter function public.profile_movies(uuid) owner to postgres;
alter function public.profile_shows(uuid) owner to postgres;
alter function public.profile_games(uuid) owner to postgres;
alter function public.my_followers() owner to postgres;
alter function public.my_following() owner to postgres;
alter function public.my_follow_requests() owner to postgres;
alter function public.my_sent_requests() owner to postgres;
alter function public.my_blocked() owner to postgres;
alter function public.set_profile_visibility(public.profile_visibility) owner to postgres;
alter function public.follow_user(uuid) owner to postgres;
alter function public.unfollow_user(uuid) owner to postgres;
alter function public.approve_follow(uuid) owner to postgres;
alter function public.decline_follow(uuid) owner to postgres;
alter function public.remove_follower(uuid) owner to postgres;
alter function public.block_user(uuid) owner to postgres;
alter function public.unblock_user(uuid) owner to postgres;
revoke all on function public.require_caller() from public, anon, authenticated, service_role;
revoke all on function public.lock_profile_pair(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.profile_access(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.require_library_access(uuid) from public, anon, authenticated, service_role;
revoke all on function public.sender_follow_state(public.follow_status) from public, anon, authenticated, service_role;
revoke all on function public.get_profile(text) from public, anon, authenticated;
revoke all on function public.profile_movies(uuid) from public, anon, authenticated;
revoke all on function public.profile_shows(uuid) from public, anon, authenticated;
revoke all on function public.profile_games(uuid) from public, anon, authenticated;
revoke all on function public.my_followers() from public, anon, authenticated;
revoke all on function public.my_following() from public, anon, authenticated;
revoke all on function public.my_follow_requests() from public, anon, authenticated;
revoke all on function public.my_sent_requests() from public, anon, authenticated;
revoke all on function public.my_blocked() from public, anon, authenticated;
revoke all on function public.set_profile_visibility(public.profile_visibility) from public, anon, authenticated;
revoke all on function public.follow_user(uuid) from public, anon, authenticated;
revoke all on function public.unfollow_user(uuid) from public, anon, authenticated;
revoke all on function public.approve_follow(uuid) from public, anon, authenticated;
revoke all on function public.decline_follow(uuid) from public, anon, authenticated;
revoke all on function public.remove_follower(uuid) from public, anon, authenticated;
revoke all on function public.block_user(uuid) from public, anon, authenticated;
revoke all on function public.unblock_user(uuid) from public, anon, authenticated;
grant execute on function public.get_profile(text) to authenticated;
grant execute on function public.profile_movies(uuid) to authenticated;
grant execute on function public.profile_shows(uuid) to authenticated;
grant execute on function public.profile_games(uuid) to authenticated;
grant execute on function public.my_followers() to authenticated;
grant execute on function public.my_following() to authenticated;
grant execute on function public.my_follow_requests() to authenticated;
grant execute on function public.my_sent_requests() to authenticated;
grant execute on function public.my_blocked() to authenticated;
grant execute on function public.set_profile_visibility(public.profile_visibility) to authenticated;
grant execute on function public.follow_user(uuid) to authenticated;
grant execute on function public.unfollow_user(uuid) to authenticated;
grant execute on function public.approve_follow(uuid) to authenticated;
grant execute on function public.decline_follow(uuid) to authenticated;
grant execute on function public.remove_follower(uuid) to authenticated;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;
