# Verify: Profile visibility, follow and block model · spec 0042 · updated 2026-12-19
_Steps come from the acceptance criteria in spec 0042. `/check verify` runs these, and `/test` locks in the ones worth keeping._

## Commands
- [x] `pnpm exec supabase db reset`, then `pnpm test:db` → every file passes, including 210 to 240 and the extended 010, 020, 030, 140, 170 and 200 → AC-1 to AC-18
- [x] `pnpm db:types:check`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` → all pass → AC-20
- [x] `pnpm exec supabase db advisors` → every new definer function it reports is named in `140-security-sweep` → AC-18
- [x] Read `AGENTS.md` sections 1, 7, 8 and 11 and `supabase/AGENTS.md` → they describe visibility, follows and blocks, and no line still rules out public profiles → AC-20

## Setup for the manual steps
The seed has two users and no usernames, so add this to the local database only, then run `supabase db reset` when you finish (leftover rows fail 030 and 040).
- Give seed users A and B a username with `PUT /api/v1/me/profile`. Sign up a third account, C, in the app or through local Auth, with a username.
- B keeps its seed movie, show, episode and game, so the library reads have something to return.
- For each race, put the named starting state in and commit it first, as `postgres`. All three have chosen a visibility.

## Direct API (PostgREST, local stack, signed in as A and B)
- [x] As A, POST `/rest/v1/rpc/get_profile` with B's username before B chooses → `[]`, the same as for a made up name → AC-1
- [x] As B, `get_profile` with your own username in other letter case → `self`; with only its first letters → `[]` → AC-4, AC-5
- [x] As A, before choosing, call `follow_user` on any ID → `BS007` → AC-11
- [x] As A, PATCH `/rest/v1/profiles` with `{ visibility: "public" }` → `42501`; changing a username through `PUT /api/v1/me/profile` still works → AC-2
- [x] As A, GET `/rest/v1/user_follows`, `/user_blocks` and `/user_follow_log` → `42501` each → AC-18
- [x] B chooses private; A chooses, then follows B → `requested`; A's `get_profile` is `limited` with null tracking counts, and `profile_movies` fails with `BS005` → AC-5, AC-9
- [x] B declines → A still reads `requested`, also in `my_sent_requests`; B's `my_follow_requests` is empty → AC-10
- [x] B calls `approve_follow` for A after that decline → `BS005`, and A still reads `requested` → AC-13
- [x] B goes public → A reads `my_follow: none`, and B has no follower → AC-3
- [x] A follows B → `following`; `profile_shows` returns positions and season summaries, with no time and no single episode → AC-7, AC-8
- [x] B blocks A → A's lookup is `[]`, and A's `follow_user` and `block_user` answer as for a random ID; B's lookup of A shows `blocked_by_you` (renamed from `blocked` on 2026-12-19) → AC-6, AC-14, AC-15
- [x] With the public key and no user token, call any new function → `42501` → AC-18

## Races (two `psql` sessions as `postgres`)
In each session run `begin;`, then `select set_config('request.jwt.claims', '{"sub":"<user id>","role":"authenticated"}', true);` and `set local role authenticated;`. Run the first action in session 1 without committing, then the second in session 2. Session 2 must wait. Commit session 1, then session 2, and read the rows as `postgres`.

- [x] B (public) goes private; A follows B → A ends `pending` → AC-19
- [x] A follows public B; B goes private → A stays `approved` → AC-3, AC-19
- [x] B blocks A; A follows B → A gets `BS005`, and no follow row exists → AC-19
- [x] A follows B; B blocks A → no follow row exists → AC-14, AC-19
- [x] A has a pending request to B; B approves A, and B blocks A → no follow row exists → AC-14, AC-19
- [x] A has 99 log rows from the last hour; A follows B, and A follows C → the second gets `BS006` → AC-12, AC-19
- [x] A follows B; B follows A → both succeed, with no deadlock error → AC-19

## Production
- [x] After approval, push the migration as `docs/deploy.md` says → `migration list` shows it applied on both sides, and the app still reads and changes a username → AC-1, AC-2

## Proven by pgTAP only
AC-16 (each list is its owner's alone), AC-17 (cascade) and the full access matrix of AC-5 and AC-6 need more people than the manual setup has. `210` to `240` and `200` cover them.
