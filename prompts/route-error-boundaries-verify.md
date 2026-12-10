# Verify: route error boundaries · scope M10 · updated 2026-12-10
_Steps derived from the acceptance criteria in `prompts/route-error-boundaries.md` (M10 has no spec). `/check verify` runs these; `/test` locks the durable ones._

## UI / manual
- [x] In the iOS Simulator, temporarily add `throw new Error("secret@example.com")` at the top of `MovieScreen`'s render and open a movie from Home → "Something went wrong", "This screen couldn't be shown. Try again." and Retry show inside the movie screen; the header back button and the tab bar stay → AC-1
- [x] On the same screen, look for `secret@example.com` anywhere → it is not shown → AC-2
- [x] Tap back, then switch through every tab → Home and the other tabs work normally → AC-1
- [x] Remove the throw, save, and tap Retry on the panel (or reopen the movie) → the movie page loads → AC-3
- [x] Put the throw in the Account screen instead → the panel sits below the large title, never under it; the tab bar stays → AC-1, AC-4
- [x] Put the throw in the Sign in screen and open it from Account → the panel shows inside the modal; swipe down closes it → AC-1 (run 2026-12-11 on the reset password modal, `bestats://reset-password/app`, since a signed in session cannot open Sign in)
- [x] Repeat the movie step on the Android emulator → the Material card panel with Retry, no error text → AC-1, AC-2 (run 2026-12-11 on the reset password modal)
- [x] With VoiceOver on, open the crashed screen → the panel is announced and Retry is reachable → AC-1 (checked by hand 2026-12-11)

## Commands
- [x] `pnpm --filter @bestats/mobile exec jest src/ui/route-error.test.tsx` → 2 tests pass → AC-1, AC-2, AC-3, AC-4
- [x] `pnpm typecheck && pnpm lint && pnpm test` → all green

## Acceptance-criteria coverage
- AC-1 (crash shows the panel inside navigation): manual steps 1, 3, 5, 6, 7, 8 and the first test
- AC-2 (no error text): manual steps 2, 7 and both tests
- AC-3 (Retry renders again): manual step 4 and the first test
- AC-4 (nested layouts inherit): manual step 5 and the second test
