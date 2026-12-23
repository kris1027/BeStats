-- Spec 0042 AC-1 to AC-7 and AC-10: who sees what of a profile, how the
-- visibility is chosen, and what that choice does to waiting requests.
--
-- The people are inserted here, not in supabase/seed.sql, which other suites
-- count on as it is. Everything is rolled back.

begin;
select plan(67);

-- Fixed ids by name, so a test reads as people rather than uuids.
create function pg_temp.uid(p_name text) returns uuid language sql immutable
as $$ select md5('bestats-' || p_name)::uuid $$;

-- Runs one statement as a signed in user, through the same role and claim
-- PostgREST sets, and gives back its first value or the SQLSTATE it failed
-- with. A void function answers an empty string. The role and any write of a
-- failed call are undone with its subtransaction.
create function pg_temp.run_as(p_user uuid, p_sql text) returns text
language plpgsql as $$
declare
  result text;
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  execute p_sql into result;
  perform set_config('role', 'none', true);
  return result;
exception when others then
  return sqlstate;
end;
$$;

-- One line per profile read: access, visibility, followers/following, my
-- follow/their follow, then the four tracking counts. `~` is null, and no row
-- at all is `not found`.
create function pg_temp.seen(p_viewer uuid, p_username text) returns text
language sql as $$
  select coalesce(pg_temp.run_as(p_viewer, format(
    $q$select concat_ws(' ', g.access, coalesce(g.visibility::text, '~'),
         coalesce(g.follower_count::text, '~') || '/' || coalesce(g.following_count::text, '~'),
         coalesce(g.my_follow::text, '~') || '/' || coalesce(g.their_follow::text, '~'),
         coalesce(g.movies_watched::text, '~') || '/' || coalesce(g.episodes_watched::text, '~')
           || '/' || coalesce(g.shows_tracked::text, '~') || '/' || coalesce(g.games_finished::text, '~'))
       from public.find_profile(%L) as g$q$, p_username)), 'not found')
$$;

insert into auth.users (id, aud, role, email)
select pg_temp.uid(n), 'authenticated', 'authenticated', n || '@social.test'
from unnest(array['Owner', 'stranger', 'waiting', 'declined', 'approved', 'removed', 'blocked', 'blocker', 'unchosen', 'nameless', 'open']) as n;
insert into public.profiles (user_id, username, visibility, visibility_chosen_at)
values
  (pg_temp.uid('Owner'), 'Owner', 'private', now()),
  (pg_temp.uid('stranger'), 'stranger', 'private', now()),
  (pg_temp.uid('waiting'), 'waiting', 'private', now()),
  (pg_temp.uid('declined'), 'declined', 'private', now()),
  (pg_temp.uid('approved'), 'approved', 'private', now()),
  (pg_temp.uid('removed'), 'removed', 'private', now()),
  (pg_temp.uid('blocked'), 'blocked', 'private', now()),
  (pg_temp.uid('blocker'), 'blocker', 'private', now()),
  (pg_temp.uid('unchosen'), 'unchosen', 'private', null),
  (pg_temp.uid('open'), 'open', 'public', now());

-- What Owner tracks: one watched movie and one planned, two regular episodes and
-- a special, one tracked show, one finished game and one being played. One of the
-- episodes belongs to a show Owner does not track.
insert into public.user_movie_state (user_id, movie_id, in_watchlist, watched_at)
values (pg_temp.uid('Owner'), 1, false, now()), (pg_temp.uid('Owner'), 2, true, null);
insert into public.user_show_state (user_id, show_id) values (pg_temp.uid('Owner'), 10);
insert into public.user_episode_state
  (user_id, episode_id, show_id, season_number, episode_number, watched_at, rating)
values
  (pg_temp.uid('Owner'), 100, 10, 0, 1, now(), null),
  (pg_temp.uid('Owner'), 101, 10, 1, 1, now(), null),
  (pg_temp.uid('Owner'), 102, 10, 1, 2, null, 7),
  (pg_temp.uid('Owner'), 201, 20, 1, 1, now(), null);
insert into public.user_game_state (user_id, game_id, status)
values (pg_temp.uid('Owner'), 5, 'finished'), (pg_temp.uid('Owner'), 6, 'playing');

-- Each person reaches their state through the functions, the way a client would.
select is(
  pg_temp.run_as(pg_temp.uid('waiting'), $$select public.follow_user(pg_temp.uid('Owner'))$$),
  'requested',
  'waiting sends a request to the private profile'
);
select is(
  pg_temp.run_as(pg_temp.uid('declined'), $$select public.follow_user(pg_temp.uid('Owner'))$$),
  'requested',
  'declined sends a request to the private profile'
);
select is(
  pg_temp.run_as(pg_temp.uid('approved'), $$select public.follow_user(pg_temp.uid('Owner'))$$),
  'requested',
  'approved sends a request to the private profile'
);
select is(
  pg_temp.run_as(pg_temp.uid('removed'), $$select public.follow_user(pg_temp.uid('Owner'))$$),
  'requested',
  'removed sends a request to the private profile'
);
select is(
  pg_temp.run_as(pg_temp.uid('Owner'), $$select public.decline_follow(pg_temp.uid('declined'))$$),
  '',
  'Owner declines one'
);
select is(
  pg_temp.run_as(pg_temp.uid('Owner'), $$select public.approve_follow(pg_temp.uid('approved'))$$),
  '',
  'approves one'
);
select is(
  pg_temp.run_as(pg_temp.uid('Owner'), $$select public.approve_follow(pg_temp.uid('removed'))$$),
  '',
  'approves another'
);
select is(
  pg_temp.run_as(pg_temp.uid('Owner'), $$select public.remove_follower(pg_temp.uid('removed'))$$),
  '',
  'and removes that one again'
);
select is(
  pg_temp.run_as(pg_temp.uid('Owner'), $$select public.block_user(pg_temp.uid('blocked'))$$),
  '',
  'Owner blocks someone'
);
select is(
  pg_temp.run_as(pg_temp.uid('blocker'), $$select public.block_user(pg_temp.uid('Owner'))$$),
  '',
  'and someone blocks Owner'
);

-- AC-5, AC-6, AC-8, AC-10: what each of them sees. The two requests stay at
-- `requested`, so a decline looks the same as waiting.
select is(
  pg_temp.seen(pg_temp.uid('Owner'), 'Owner'),
  'self private 1/0 none/none 1/2/1/1',
  'the owner sees everything; the special, the unwatched episode and the game being played count nowhere'
);
select is(
  pg_temp.seen(pg_temp.uid('approved'), 'Owner'),
  'full private 1/0 following/none 1/2/1/1',
  'an approved follower sees everything'
);
select is(
  pg_temp.seen(pg_temp.uid('stranger'), 'Owner'),
  'limited private 1/0 none/none ~/~/~/~',
  'a stranger sees the name and the follow counts only'
);
select is(
  pg_temp.seen(pg_temp.uid('waiting'), 'Owner'),
  'limited private 1/0 requested/none ~/~/~/~',
  'so does someone whose request waits'
);
select is(
  pg_temp.seen(pg_temp.uid('declined'), 'Owner'),
  'limited private 1/0 requested/none ~/~/~/~',
  'someone declined sees exactly what someone waiting sees'
);
select is(
  pg_temp.seen(pg_temp.uid('removed'), 'Owner'),
  'limited private 1/0 none/none ~/~/~/~',
  'a removed follower is a stranger again'
);
select is(
  pg_temp.seen(pg_temp.uid('blocked'), 'Owner'),
  'not found',
  'someone Owner blocked finds nobody'
);
select is(
  pg_temp.seen(pg_temp.uid('blocker'), 'Owner'),
  'blocked_by_you ~ ~/~ ~/~ ~/~/~/~',
  'the person who blocked Owner sees the name and the mark only'
);
select is(
  pg_temp.seen(pg_temp.uid('nameless'), 'Owner'),
  'limited private 1/0 none/none ~/~/~/~',
  'a person with no username can still look'
);
select is(
  pg_temp.seen(pg_temp.uid('stranger'), 'open'),
  'full public 0/0 none/none 0/0/0/0',
  'anyone signed in sees a public profile in full'
);

-- The other direction: `their_follow`, where a declined request is gone.
select is(
  pg_temp.seen(pg_temp.uid('Owner'), 'waiting'),
  'limited private 0/0 none/requested ~/~/~/~',
  'Owner sees who asked'
);
select is(
  pg_temp.seen(pg_temp.uid('Owner'), 'declined'),
  'limited private 0/0 none/none ~/~/~/~',
  'a declined request is gone for the one who declined'
);
select is(
  pg_temp.seen(pg_temp.uid('Owner'), 'approved'),
  'limited private 0/1 none/following ~/~/~/~',
  'following is one way: an approved follower stays private to Owner'
);

-- AC-1: before the choice the profile answers like a name nobody has.
select is(
  (select visibility::text || ' ' || coalesce(visibility_chosen_at::text, 'not chosen') from public.profiles where user_id = pg_temp.uid('unchosen')),
  'private not chosen',
  'a profile starts private with no choice made'
);
select is(
  pg_temp.seen(pg_temp.uid('stranger'), 'unchosen'),
  'not found',
  'nobody else finds it'
);
select is(
  pg_temp.seen(pg_temp.uid('stranger'), 'nobody_at_all'),
  'not found',
  'which is the answer for a name nobody has'
);
select is(
  pg_temp.seen(pg_temp.uid('unchosen'), 'unchosen'),
  'self private 0/0 none/none 0/0/0/0',
  'its owner still reads it'
);

-- AC-4: exact, ignoring case.
select is(
  pg_temp.seen(pg_temp.uid('approved'), 'oWNER'),
  'full private 1/0 following/none 1/2/1/1',
  'the case of the name does not matter'
);
select is(
  pg_temp.run_as(pg_temp.uid('stranger'), $$select g.username from public.find_profile('OWNER') as g$$),
  'Owner',
  'the name comes back as its owner typed it'
);
select is(
  (select count(*) from unnest(array['Own', 'Owner ', ' Owner', 'Own%', 'Owne_', '']) as n where pg_temp.seen(pg_temp.uid('stranger'), n) <> 'not found'),
  0::bigint,
  'a part of it, a space, a wildcard and an empty name match nothing'
);
select is(
  pg_temp.run_as(pg_temp.uid('stranger'), $$select count(*) from public.find_profile(null)$$),
  '0',
  'a null name matches nothing, without an error'
);

-- AC-2: the columns are closed, the function is the way in, and the username
-- still works.
select is(
  pg_temp.run_as(pg_temp.uid('stranger'), $$update public.profiles set visibility = 'public' where user_id = auth.uid()$$),
  '42501',
  'a direct update of the visibility is refused'
);
select is(
  pg_temp.run_as(pg_temp.uid('stranger'), $$update public.profiles set visibility_chosen_at = now() where user_id = auth.uid()$$),
  '42501',
  'so is one of the time it was chosen'
);
select is(
  pg_temp.run_as(pg_temp.uid('nameless'), $$insert into public.profiles (user_id, username, visibility) values (auth.uid(), 'nameless', 'public')$$),
  '42501',
  'a direct insert cannot set the visibility'
);
select is(
  pg_temp.run_as(pg_temp.uid('nameless'), $$insert into public.profiles (user_id, username, visibility_chosen_at) values (auth.uid(), 'nameless', now())$$),
  '42501',
  'nor the time'
);
select is(
  pg_temp.run_as(pg_temp.uid('nameless'), $$select public.set_profile_visibility('public')$$),
  'BS007',
  'a person with no username has nothing to show yet'
);
select is(
  pg_temp.run_as(pg_temp.uid('nameless'), $$insert into public.profiles (user_id, username) values (auth.uid(), 'nameless') on conflict (user_id) do update set user_id = excluded.user_id, username = excluded.username returning username$$),
  'nameless',
  'claiming a username works, through the upsert PostgREST writes'
);
select is(
  pg_temp.run_as(pg_temp.uid('nameless'), $$insert into public.profiles (user_id, username) values (auth.uid(), 'other_name') on conflict (user_id) do update set user_id = excluded.user_id, username = excluded.username$$),
  'BS002',
  'and the weekly lock still holds'
);
select is(
  (select visibility::text || ' ' || coalesce(visibility_chosen_at::text, 'not chosen') from public.profiles where user_id = pg_temp.uid('nameless')),
  'private not chosen',
  'a name claimed that way starts private with no choice made (AC-1)'
);
select is(
  pg_temp.seen(pg_temp.uid('stranger'), 'nameless'),
  'not found',
  'so claiming a name does not let anyone find it'
);
select is(
  pg_temp.run_as(pg_temp.uid('nameless'), $$select public.set_profile_visibility(null)$$),
  '22004',
  'a null choice is refused'
);
select is(
  pg_temp.run_as(null, $$select public.set_profile_visibility('public')$$),
  '42501',
  'no caller, no choice'
);
select is(
  pg_temp.run_as(null, $$select count(*) from public.find_profile('open')$$),
  '42501',
  'and no profile read'
);
select throws_ok(
  $$update public.profiles set visibility = 'public' where user_id = pg_temp.uid('unchosen')$$,
  '23514', null, 'not even postgres can make a profile public with no choice recorded'
);

-- The time is written by the first choice and by a change, not by a repeat. It is
-- aged first, because `now()` stands still inside this transaction.
select is(
  pg_temp.run_as(pg_temp.uid('unchosen'), $$select public.set_profile_visibility('private')$$),
  '',
  'choosing private is a choice'
);
select is(
  (select visibility::text || ' ' || (visibility_chosen_at = now())::text from public.profiles where user_id = pg_temp.uid('unchosen')),
  'private true',
  'and it is recorded'
);
select is(
  pg_temp.seen(pg_temp.uid('stranger'), 'unchosen'),
  'limited private 0/0 none/none ~/~/~/~',
  'from then on the profile can be found'
);
update public.profiles set visibility_chosen_at = now() - interval '1 day' where user_id = pg_temp.uid('unchosen');
select is(
  pg_temp.run_as(pg_temp.uid('unchosen'), $$select public.set_profile_visibility('private')$$),
  '',
  'the same choice again is a success'
);
select is(
  (select visibility::text || ' ' || (visibility_chosen_at = now())::text from public.profiles where user_id = pg_temp.uid('unchosen')),
  'private false',
  'that changes nothing'
);
select is(
  pg_temp.run_as(pg_temp.uid('unchosen'), $$select public.set_profile_visibility('public')$$),
  '',
  'a switch is a success'
);
select is(
  (select visibility::text || ' ' || (visibility_chosen_at = now())::text from public.profiles where user_id = pg_temp.uid('unchosen')),
  'public true',
  'and moves the time'
);

-- AC-3: going public settles the waiting requests, going private keeps followers.
-- Three requests that are not Owner's to settle stand beside them: one Owner
-- sent, and two sent to someone else. The old follower's time is aged, because
-- `now()` stands still inside this transaction.
insert into public.user_follows (user_id, followed_id, status)
values
  (pg_temp.uid('Owner'), pg_temp.uid('removed'), 'pending'),
  (pg_temp.uid('stranger'), pg_temp.uid('removed'), 'pending'),
  (pg_temp.uid('blocker'), pg_temp.uid('removed'), 'declined');
update public.user_follows set approved_at = now() - interval '1 day'
where user_id = pg_temp.uid('approved') and followed_id = pg_temp.uid('Owner');
select is(
  pg_temp.run_as(pg_temp.uid('Owner'), $$select public.set_profile_visibility('public')$$),
  '',
  'Owner goes public'
);
select is(
  (select string_agg(u.n || ' ' || f.status::text || ' ' || (f.approved_at is not null)::text, ', ' order by u.n) from public.user_follows as f join unnest(array['waiting', 'declined', 'approved']) as u(n) on f.user_id = pg_temp.uid(u.n) where f.followed_id = pg_temp.uid('Owner')),
  'approved approved true, waiting approved true',
  'the waiting request is approved and the declined one is gone'
);
select is(
  (select string_agg(u.n || ' ' || f.status::text, ', ' order by u.n) from public.user_follows as f join unnest(array['Owner', 'stranger', 'blocker']) as u(n) on f.user_id = pg_temp.uid(u.n) where f.followed_id = pg_temp.uid('removed')),
  (select string_agg(v.t, ', ' order by v.n) from (values ('Owner', 'Owner pending'), ('stranger', 'stranger pending'), ('blocker', 'blocker declined')) as v(n, t)),
  'the request Owner sent, and those sent to someone else, are left as they were'
);
select is(
  (select f.approved_at from public.user_follows as f where f.user_id = pg_temp.uid('approved') and f.followed_id = pg_temp.uid('Owner')),
  now() - interval '1 day',
  'a follower approved before keeps their place in the list'
);
select is(
  (select string_agg(p.username, ' ' order by p.username) from public.profiles as p where p.visibility = 'public' and p.user_id in (select pg_temp.uid(n) from unnest(array['Owner', 'stranger', 'waiting', 'declined', 'approved', 'removed', 'blocked', 'blocker', 'nameless']) as n)),
  'Owner',
  'and nobody else went public with Owner'
);
select is(
  pg_temp.seen(pg_temp.uid('declined'), 'Owner'),
  'full public 2/0 none/none 1/2/1/1',
  'the declined sender reads none, and sees a public profile'
);
select is(
  pg_temp.seen(pg_temp.uid('blocked'), 'Owner'),
  'not found',
  'a public profile is still hidden from the person it blocked'
);
select is(
  pg_temp.run_as(pg_temp.uid('Owner'), $$select public.set_profile_visibility('private')$$),
  '',
  'Owner goes private again'
);
select is(
  pg_temp.seen(pg_temp.uid('waiting'), 'Owner'),
  'full private 2/0 following/none 1/2/1/1',
  'the follower approved on the way keeps the full view'
);
select is(
  pg_temp.seen(pg_temp.uid('declined'), 'Owner'),
  'limited private 2/0 none/none ~/~/~/~',
  'the declined one has none'
);

-- Spec 0043 AC-12: the sheet's Not now flag. It starts false, only its owner
-- can set it, and no function shows it to anyone else. The update returns the
-- row, since RLS turns someone else's row into no row and no error.
select is(
  (select bool_or(visibility_prompt_dismissed) from public.profiles),
  false,
  'every profile starts with the prompt not dismissed'
);
select is(
  pg_temp.run_as(pg_temp.uid('unchosen'), $$update public.profiles set visibility_prompt_dismissed = true where user_id = auth.uid() returning user_id::text$$),
  pg_temp.uid('unchosen')::text,
  'the owner can dismiss the prompt on their own row'
);
select is(
  pg_temp.run_as(pg_temp.uid('stranger'), format($$update public.profiles set visibility_prompt_dismissed = true where user_id = %L returning user_id::text$$, pg_temp.uid('Owner'))),
  null,
  'nobody can dismiss it for someone else'
);
select is(
  (select visibility_prompt_dismissed from public.profiles where user_id = pg_temp.uid('Owner')),
  false,
  'so Owner''s flag is untouched'
);
select is(
  pg_temp.run_as(pg_temp.uid('ghost'), $$update public.profiles set visibility_prompt_dismissed = true where user_id = auth.uid() returning user_id::text$$),
  null,
  'a caller with no profile row updates nothing, with no error'
);
select is_empty(
  $$select p.oid::regprocedure::text from pg_proc as p
    where p.pronamespace = 'public'::regnamespace
      and p.prosrc like '%visibility_prompt_dismissed%'$$,
  'no function reads or returns the prompt flag'
);

select * from finish();
rollback;
