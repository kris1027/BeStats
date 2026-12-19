# Verify: Visibility choice and legal update · spec 0043 · updated 2026-12-18
_Steps derived from spec 0043 acceptance criteria and its Value sourcing table. `/check verify` runs these; `/test` locks the durable ones._

Run them against the local stack (`pnpm dev:docker`, Metro on a free port, the dev client on the iOS Simulator and the Android emulator with `adb reverse` for Metro, `3000` and `54321`). To reset a test account to "never asked", run in the local database: `update profiles set visibility = 'private', visibility_chosen_at = null, visibility_prompt_dismissed = false where username = '<name>'`. A ticked box was checked during `/develop` on 2026-12-18.

## UI / manual

- [x] Open Create account → a Profile visibility section sits below the password with Public picked and a footer explaining Public, the never line and that Account can change it → AC-1, Value sourcing (sign up default, `VISIBILITY_COPY`)
- [x] Create an account with a new name → the server log shows the username check, the claim `PUT /me/profile`, then `PUT /me/profile/visibility`, then `GET /me/profile`, in that order; the database row is `public` and chosen → AC-2, Value sourcing (the value sent)
- [x] Create an account while the visibility route fails (stop the server right after the claim, or point it at a broken database) → the account exists, stays private and unchosen, Account opens with "We couldn't save your profile choice. Choose it below." and no sheet appears this session → AC-2, AC-6
- [x] Reset a named account, relaunch on iOS → the sheet opens once after the launch animation, on the system sheet background, with both policy links and three actions; no `visibility-prompt` request appears until you act → AC-3, AC-4
- [x] Same on Android → the sheet opens with an opaque page background → AC-3, AC-4
- [x] With the account reset, open Sign in or another modal before the launch finishes → the sheet waits until you are back inside the tabs → AC-3
- [x] Tap Keep it private (iOS) or Make my profile public (Android) → one `PUT /me/profile/visibility`, the sheet closes, no `visibility-prompt` request, the row is chosen → AC-4, AC-5
- [x] Turn the network off and tap a choice → the sheet stays open with the error under the buttons and the buttons usable again → AC-4
- [x] Tap Not now (iOS) → exactly one `PUT /me/profile/visibility-prompt`, the sheet closes, the row has the flag set, and a relaunch shows no sheet → AC-5
- [x] Press Android back on the sheet → exactly one `PUT /me/profile/visibility-prompt` → AC-5
- [x] Swipe the sheet down on iOS → exactly one dismissal → AC-5
- [ ] With the sheet up, open `bestats://movies/550` (`xcrun simctl openurl booted bestats://movies/550`) → the movie opens, no `visibility-prompt` request is sent, and the sheet stays away until the next launch → AC-5
- [x] Make the dismissal fail (stop the server, then tap Not now) → the sheet closes, a toast says it will ask again, and it does not reopen this session → AC-5
- [x] Sign out while the sheet is open → the sheet closes and no dismissal is sent → AC-5
- [x] After Not now, open Account → "Not chosen yet. Nobody can find your profile." with two equal buttons and the footer explaining both choices and the follower rules → AC-7, Value sourcing (Account section)
- [x] Choose Public or Private on Account → the segmented control replaces the buttons with the confirmed value; switching saves at once and the database follows → AC-7, AC-8
- [x] Turn the network off and switch the segment → the control returns to the server's value and the error is added under the footer → AC-8
- [x] With VoiceOver on, make the first choice on Account → the new state is announced (the app announces it, since `@expo/ui` has no focus API) → AC-7

## Commands

- [x] `pnpm test` (server) → the profile, visibility and prompt route tests pass, including 400, 401, 409 `username_required` and the repeat save → AC-9, AC-10, AC-11
- [x] `pnpm api:local` → the visibility suite passes against real RLS: 409 before a name, another user's direct update changes nothing, a direct write to `visibility` is refused → AC-10, AC-11, AC-12
- [x] `supabase db reset` then `pnpm test:db` → `170-profiles-username`, `210-profile-visibility`, `020-security-configuration` and `140-security-sweep` pass → AC-12
- [x] `pnpm db:types:check` → the generated types match → AC-12
- [x] `pnpm test` (core and server legal tests) → `/privacy` and `/terms` carry the AC-13 and AC-14 text, `boundary.test.ts` passes against `LEGAL_LAST_UPDATED` 2026-12-19 → AC-13, AC-14, AC-15
- [x] Read `rationale.md`, Art. 25 assessment → the check and its result are recorded → AC-16
- [x] On merge day, if it is not 2026-12-19, move `LEGAL_LAST_UPDATED` and the date line in `docs/store-privacy-labels.md` → AC-15
- [x] Release in order: `supabase db push --remote`, then the server deploy, then any app build → Build plan, release order
