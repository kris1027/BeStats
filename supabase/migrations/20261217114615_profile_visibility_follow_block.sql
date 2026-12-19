-- Profile visibility, follow and block model (spec 0042, scope S1).
--
-- Copied by hand from `supabase/schemas/`, which stays the source of truth and
-- holds the reasons in full: the CLI's `db diff` reads neither `schema_paths`
-- nor grants. It only adds objects, and narrows one grant: `authenticated` may
-- insert and update the username columns of `profiles` and no others, which is
-- all the deployed server writes. Every existing profile ends up private with
-- no choice made, so nobody can find it. Proven by the pgTAP files 210 to 240.

create type public.profile_visibility as enum ('public', 'private');

alter table public.profiles
  add column visibility public.profile_visibility not null default 'private',
  add column visibility_chosen_at timestamptz,
  add constraint profiles_public_is_chosen_check
    check (visibility = 'private' or visibility_chosen_at is not null);

revoke insert, update on table public.profiles from authenticated;
grant insert (user_id, username, username_changed_at),
      update (user_id, username, username_changed_at)
  on table public.profiles to authenticated;

-- Where a follow stands (spec 0042). `declined` is kept as a row so the sender
-- still reads "requested"; no function ever returns it.
create type public.follow_status as enum ('pending', 'approved', 'declined');

-- One row per follower and followed person (spec 0042): `user_id` follows
-- `followed_id`. The status has no default on purpose: only `follow_user` in
-- `05-functions.sql` writes a new row, and it decides the status from the
-- followed person's visibility. No client role holds a grant on this table.
create table public.user_follows (
  user_id uuid not null references auth.users (id) on delete cascade,
  followed_id uuid not null references auth.users (id) on delete cascade,
  status public.follow_status not null,
  -- The order of both follower lists.
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_follows_pkey primary key (user_id, followed_id),
  constraint user_follows_not_self_check check (user_id <> followed_id),
  constraint user_follows_approved_at_check
    check ((status = 'approved') = (approved_at is not null))
);

-- Serves the other direction: follower counts, the requests waiting for one
-- person, and the cascade when the followed account is deleted.
create index user_follows_followed_idx
  on public.user_follows (followed_id, status);

-- One row per person and someone they blocked (spec 0042): `user_id` blocked
-- `blocked_id`. No follow exists between two people while either has blocked
-- the other; `block_user` deletes both and `follow_user` refuses new ones.
create table public.user_blocks (
  user_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint user_blocks_pkey primary key (user_id, blocked_id),
  constraint user_blocks_not_self_check check (user_id <> blocked_id)
);

-- For the cascade when the blocked account is deleted.
create index user_blocks_blocked_idx
  on public.user_blocks (blocked_id);

-- One bare time per new follow, for the cap of 100 in any rolling 24 hours
-- (spec 0042, AC-12). It never records who was followed, and `follow_user`
-- deletes the entries older than the window.
create table public.user_follow_log (
  id bigint generated always as identity,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint user_follow_log_pkey primary key (id)
);

create index user_follow_log_user_created_idx
  on public.user_follow_log (user_id, created_at);

create trigger user_follows_set_updated_at
  before update on public.user_follows
  for each row execute function public.set_updated_at();

alter table public.user_follows enable row level security;
alter table public.user_follows force row level security;
alter table public.user_blocks enable row level security;
alter table public.user_blocks force row level security;
alter table public.user_follow_log enable row level security;
alter table public.user_follow_log force row level security;

revoke all on table public.user_follows from public, anon, authenticated;
revoke all on table public.user_blocks from public, anon, authenticated;
revoke all on table public.user_follow_log from public, anon, authenticated;

-- user_follows (spec 0042)

create policy "Users select their own follows"
  on public.user_follows for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users insert their own follows"
  on public.user_follows for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update their own follows"
  on public.user_follows for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own follows"
  on public.user_follows for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- user_blocks (spec 0042)

create policy "Users select their own blocks"
  on public.user_blocks for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users insert their own blocks"
  on public.user_blocks for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update their own blocks"
  on public.user_blocks for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own blocks"
  on public.user_blocks for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- user_follow_log (spec 0042)

create policy "Users select their own follow log"
  on public.user_follow_log for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users insert their own follow log"
  on public.user_follow_log for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update their own follow log"
  on public.user_follow_log for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own follow log"
  on public.user_follow_log for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Social (spec 0042, AGENTS.md section 11): who may see a profile, who follows
-- whom and who is blocked.
--
-- No client role holds any grant on `user_follows`, `user_blocks` or
-- `user_follow_log`, so the functions below are the only way in. Each one a
-- client may call is SECURITY DEFINER, because it has to read another person's
-- rows, and is therefore a boundary of its own. All of them:
--
--   - take the caller from `auth.uid()`, never from an argument, and raise
--     `42501` without one;
--   - ask `profile_access` before they return anything about another person,
--     or else touch only rows the caller is part of;
--   - return no time, no date and nothing that names a declined request;
--   - qualify every column with a table alias, because `returns table` makes
--     variables with the same names;
--   - are named by exact signature in `140-security-sweep`.
--
-- App error codes: `BS005` not found, `BS006` follow limit reached, `BS007`
-- the caller has no username or has not chosen a visibility, `BS008` the caller
-- blocked this person. `BS005` is one answer for a missing account, a block and
-- a profile whose owner has not chosen, so a refusal never says which it was.

-- The one place that decides what a viewer may see of an owner. The first rule
-- that matches wins, so a block always beats a follow. SECURITY INVOKER and
-- executable by no client role: it is called only from the functions below,
-- with their rights.
create or replace function public.profile_access(p_viewer uuid, p_owner uuid)
returns text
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
    ) then 'blocked'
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
  end;
$$;

-- A profile by exact username, ignoring case. No row means not found, the same
-- answer for a block, a profile whose owner has not chosen and a name nobody
-- has. A `limited` row leaves the four tracking counts null and a `blocked` row
-- leaves everything but the identity null.
create or replace function public.get_profile(p_username text)
returns table (
  user_id uuid,
  username text,
  access text,
  visibility public.profile_visibility,
  follower_count bigint,
  following_count bigint,
  my_follow text,
  their_follow text,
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
  v_caller uuid := auth.uid();
  v_owner uuid;
  v_username text;
  v_visibility public.profile_visibility;
  v_access text;
begin
  if v_caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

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

  if v_access <> 'blocked' then
    visibility := v_visibility;
    follower_count := (
      select count(*) from public.user_follows as f
      where f.followed_id = v_owner and f.status = 'approved'
    );
    following_count := (
      select count(*) from public.user_follows as f
      where f.user_id = v_owner and f.status = 'approved'
    );
    -- The sender keeps reading `requested` after a decline, and the owner stops
    -- seeing the request: a decline is silent (AC-10).
    my_follow := coalesce((
      select case when f.status = 'approved' then 'following' else 'requested' end
      from public.user_follows as f
      where f.user_id = v_caller and f.followed_id = v_owner
    ), 'none');
    their_follow := coalesce((
      select case f.status
        when 'approved' then 'following'
        when 'pending' then 'requested'
        else 'none'
      end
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

-- The library reads answer for the owner, anyone on a public profile and an
-- approved follower. Everyone else gets `BS005`, never an empty list, so access
-- lost between two calls does not look like an empty library. Positions repeat
-- the owner's own page order without giving away a time.
create or replace function public.profile_movies(p_user_id uuid)
returns table (movie_id integer, state text, rating smallint, list_position bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if public.profile_access(auth.uid(), p_user_id) not in ('self', 'full') then
    raise exception 'not_found' using errcode = 'BS005';
  end if;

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

-- Tracked shows with a summary per regular season, never one episode's mark or
-- score (AC-8). The summary is what core's `classifyShow` and `showRating`
-- need. Sums and counts cross the boundary rather than means, which keeps full
-- precision. `user_tracked_shows` runs with the rights of this function's owner,
-- who bypasses row level security, so the filter on `p_user_id` is the boundary.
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
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if public.profile_access(auth.uid(), p_user_id) not in ('self', 'full') then
    raise exception 'not_found' using errcode = 'BS005';
  end if;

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
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if public.profile_access(auth.uid(), p_user_id) not in ('self', 'full') then
    raise exception 'not_found' using errcode = 'BS005';
  end if;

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
-- account does.
create or replace function public.my_followers()
returns table (user_id uuid, username text, list_position bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  return query
  select p.user_id, p.username,
    row_number() over (order by f.approved_at desc, p.user_id)
  from public.user_follows as f
  join public.profiles as p on p.user_id = f.user_id
  where f.followed_id = auth.uid() and f.status = 'approved';
end;
$$;

create or replace function public.my_following()
returns table (user_id uuid, username text, list_position bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  return query
  select p.user_id, p.username,
    row_number() over (order by f.approved_at desc, p.user_id)
  from public.user_follows as f
  join public.profiles as p on p.user_id = f.followed_id
  where f.user_id = auth.uid() and f.status = 'approved';
end;
$$;

create or replace function public.my_follow_requests()
returns table (user_id uuid, username text, list_position bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  return query
  select p.user_id, p.username,
    row_number() over (order by f.created_at desc, p.user_id)
  from public.user_follows as f
  join public.profiles as p on p.user_id = f.user_id
  where f.followed_id = auth.uid() and f.status = 'pending';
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
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  return query
  select p.user_id, p.username,
    row_number() over (order by f.created_at desc, p.user_id)
  from public.user_follows as f
  join public.profiles as p on p.user_id = f.followed_id
  where f.user_id = auth.uid() and f.status in ('pending', 'declined');
end;
$$;

create or replace function public.my_blocked()
returns table (user_id uuid, username text, list_position bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  return query
  select p.user_id, p.username,
    row_number() over (order by b.created_at desc, p.user_id)
  from public.user_blocks as b
  join public.profiles as p on p.user_id = b.blocked_id
  where b.user_id = auth.uid();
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
  v_caller uuid := auth.uid();
begin
  if v_caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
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

-- The seven actions between two people start with the same statement: lock both
-- `profiles` rows, always in `user_id` order, before reading anything. One
-- order means they cannot deadlock each other, and a lock taken in a statement
-- of its own means each later statement sees what the other transaction
-- committed. Never fold it into a CTE with the reads. A missing row is simply
-- not locked.

-- The checks run in the order spec 0042 fixes, and the status comes from the
-- target's visibility alone, so no client can choose it (AC-9). The log, not
-- the follows, is what the cap counts: a cancelled follow leaves no row, and
-- counting rows would let someone ask and cancel without end (AC-12).
create or replace function public.follow_user(p_user_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller uuid := auth.uid();
  v_access text;
  v_status public.follow_status;
begin
  if v_caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  perform 1 from public.profiles as p
  where p.user_id in (v_caller, p_user_id)
  order by p.user_id
  for no key update;

  if not exists (
    select 1 from public.profiles as p
    where p.user_id = v_caller and p.visibility_chosen_at is not null
  ) then
    raise exception 'profile_not_ready' using errcode = 'BS007';
  end if;

  v_access := public.profile_access(v_caller, p_user_id);
  if v_access = 'blocked' then
    raise exception 'blocked_by_you' using errcode = 'BS008';
  end if;
  if v_access not in ('full', 'limited') then
    raise exception 'not_found' using errcode = 'BS005';
  end if;

  select f.status into v_status
  from public.user_follows as f
  where f.user_id = v_caller and f.followed_id = p_user_id;
  if found then
    return case when v_status = 'approved' then 'following' else 'requested' end;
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

  return case when v_status = 'approved' then 'following' else 'requested' end;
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
  v_caller uuid := auth.uid();
begin
  if v_caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  perform 1 from public.profiles as p
  where p.user_id in (v_caller, p_user_id)
  order by p.user_id
  for no key update;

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
  v_caller uuid := auth.uid();
begin
  if v_caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  perform 1 from public.profiles as p
  where p.user_id in (v_caller, p_user_id)
  order by p.user_id
  for no key update;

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
  v_caller uuid := auth.uid();
begin
  if v_caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  perform 1 from public.profiles as p
  where p.user_id in (v_caller, p_user_id)
  order by p.user_id
  for no key update;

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
  v_caller uuid := auth.uid();
begin
  if v_caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  perform 1 from public.profiles as p
  where p.user_id in (v_caller, p_user_id)
  order by p.user_id
  for no key update;

  delete from public.user_follows as f
  where f.user_id = p_user_id
    and f.followed_id = v_caller
    and f.status = 'approved';
end;
$$;

-- An existing block is a success before access is checked, so repeating it
-- still works when the other person has blocked the caller since. Without one,
-- a person who was blocked first gets `BS005`, as for an account that does not
-- exist (AC-15).
create or replace function public.block_user(p_user_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller uuid := auth.uid();
begin
  if v_caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  perform 1 from public.profiles as p
  where p.user_id in (v_caller, p_user_id)
  order by p.user_id
  for no key update;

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
  v_caller uuid := auth.uid();
begin
  if v_caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  perform 1 from public.profiles as p
  where p.user_id in (v_caller, p_user_id)
  order by p.user_id
  for no key update;

  delete from public.user_blocks as b
  where b.user_id = v_caller and b.blocked_id = p_user_id;
end;
$$;

-- Postgres grants EXECUTE to PUBLIC on every new function, and Supabase's
-- default privileges to the client roles, so both are taken back first. Every
-- function but the helper is then given to `authenticated` alone.
alter function public.profile_access(uuid, uuid) owner to postgres;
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
revoke all on function public.profile_access(uuid, uuid) from public, anon, authenticated;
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
