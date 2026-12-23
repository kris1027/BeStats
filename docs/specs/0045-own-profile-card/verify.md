# Verify: Your own profile card · spec 0045 · updated 2026-12-22
_Steps derived from spec 0045 acceptance criteria and its Value sourcing table. `/check verify` runs these; `/test` locks the durable ones._

Run them against the local stack (`pnpm dev:docker`, Metro on a free port, the dev client on the iOS Simulator and the Android emulator with `adb reverse` for Metro, `3000` and `54321`). To make only the counts fail, run in the local database `revoke execute on function public.my_profile() from authenticated`, and put it back with `grant execute on function public.my_profile() to authenticated`. A ticked box was checked during `/develop` on 2026-12-22, on the platforms it names. The rest were checked during `/check verify` on 2026-12-23: the server log, failing counts and tracking writes on iOS, offline on Android, the second device as a direct database write, and the screen reader step by the owner on their own phone (one platform, not both).

## UI / manual

- [x] iOS and Android: sign in with a username, open Account → the card shows the name, email, badge, follow counts and four equal cells that match the database → AC-1, AC-2
- [x] iOS: a watched special is left out of Episodes → AC-2
- [x] Android: switch Public to Private → the badge changes after the save → AC-3
- [x] Watch the server log during that switch → no summary request, no skeleton → AC-3
- [x] iOS: sign in with no username → no card, the username section first; claim a name → the card appears with "Not shared yet" → AC-3, AC-4
- [x] iOS: a user with nothing tracked → real zeros and "Mark what you watch and play to fill this in" → AC-5
- [x] Android: first open after sign in → skeletons in the count slots, the name and badge already there → AC-5
- [x] iOS: make the counts fail with nothing cached → "Couldn't load your counts" and Retry, no zeros; restore and tap Retry → the counts return → AC-6
- [x] While the counts fail → Sign out and the username field still work → AC-6
- [x] Network off with nothing cached → the same error, never an endless skeleton; with cached counts → they stay → AC-6
- [x] iOS and Android: sign out → the signed out panel, no card → AC-7
- [x] iOS: track a show, return to Account → Shows up by one → AC-8
- [x] Mark a movie, an episode, a season and a game → each count follows → AC-8
- [x] Change something on a second device, wait over 60 seconds, open Account → the new count shows → AC-8
- [x] VoiceOver and TalkBack → the card is one sentence with full numbers, Retry is its own button, nothing sounds tappable → AC-6, AC-9
- [x] iOS and Android: largest text size → everything wraps, nothing is cut → AC-9

## Commands

- [x] `pnpm test:db` → suites pass, 260 covers own row only, parity with `get_profile`, `anon` refused and the S4 revoke → AC-2, AC-11
- [x] `pnpm api:local` → a new account reads its own zeros, a user with no profile gets 404 → AC-10
- [x] `pnpm test` → route, core and component tests pass → AC-2, AC-9, AC-10, AC-12

## Acceptance criteria coverage

- AC-1, AC-2 card and counts · AC-3 badge · AC-4 no username · AC-5 loading and zeros · AC-6 failure and offline · AC-7 signed out · AC-8 freshness · AC-9 screen reader and text size · AC-10 `api:local` and route tests · AC-11 pgTAP 260 · AC-12 the shared pieces in `features/people/`, covered by component tests
