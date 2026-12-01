# Verify: design tokens live in core · spec 0039 · updated 2026-12-01
_Steps derived from spec 0039 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual
- [ ] Run `pnpm dev:docker`, open `/`, `/privacy`, `/terms` and `/no-such-page` at 390px wide → background, glass pills, text greys and the 404 match the `v0.0.107` look → AC-2, AC-5
- [ ] On `/`, press Tab → the focused link shows a 2px near white outline (`rgb(246, 247, 248)`) → AC-2
- [ ] Open `/opengraph-image` → black card, near white "BeStats", grey tagline, the same image as at `v0.0.107` → AC-5, AC-8
- [ ] Run `pnpm --filter @bestats/mobile exec expo start --clear`, open the app on the iOS simulator → it starts past the launch animation → AC-9
- [ ] On the simulator, visit Home, a show page (`bestats://shows/1396`), a game page (`bestats://games/1942`), Library and Account → each matches the `v0.0.107` look: warm page background, frosted plates, rims, text greys → AC-4, AC-5
- [ ] On the simulator, open a show's score sheet and trigger a toast (mark an episode watched) → the cyan score rim, the selected cyan tab with dark text and the toast plate match `v0.0.107` → AC-5
- [ ] Turn on Reduce Transparency in the simulator's Accessibility settings → plates turn opaque and stop blurring → AC-4

## Commands
- [ ] `pnpm typecheck && pnpm lint && pnpm test && pnpm build` → all pass, `/opengraph-image` is listed as static (○) → AC-8, AC-9
- [ ] Change one hex in `packages/core/src/tokens.ts`, run `pnpm --filter @bestats/core exec vitest run src/tokens.test.ts` → the drift test fails; run `pnpm tokens` → it passes; revert both → AC-3
- [ ] Set `frost-control` to `40%` in `tokens.ts`, run `src/tokens-contrast.test.ts` → the control plate check fails; brighten `color-page-top` instead → the page background check fails too; revert → AC-7
- [ ] Add `/* #ff0000 */` to `apps/web/app/globals.css`, run `design-tokens-boundary.test.ts` → it fails naming `globals.css`; revert → AC-1
- [ ] Add a colour to `tokens.ts` with no `src/global.css` line, run `apps/mobile` `token-vars.test.ts` → fails; remove an existing colour from `tokens.ts` instead → fails; revert → AC-4
- [ ] `git grep -n "tokens.generated.ts\|theme-tokens\|lib/color" -- apps packages ':!*.md'` → no match → AC-3, AC-8
- [ ] Compare `TOKENS`, `TOKENS_SRGB` and `GLASS` with the `v0.0.107` `tokens.generated.ts` for every kept name (radius-sm, radius-md and radius-xl as points) → zero differences → AC-5
- [ ] Check the source of each derived value: `TOKENS_SRGB` comes from `oklchToHex(TOKENS[name])` (every oklch token has one, nothing else does); the cyan stops of `glass-selected-personal` and `glass-rim-score` come from `mix(TOKENS["color-score-personal"], ...)` (change the cyan in a scratch run and both gradients follow it) → AC-4, AC-5
- [ ] Search both apps for each pruned name in rationale.md, *Token inventory* → no reader remains, and none is in `tokens.ts`, `globals.css` or `src/global.css` → AC-6

## Acceptance-criteria coverage
- AC-1 covered by the boundary command step · AC-2 by the web page and focus steps · AC-3 by the drift and grep steps · AC-4 by the simulator, Reduce Transparency, mobile name and derived value steps · AC-5 by the web, card, simulator, equivalence and derived value steps · AC-6 by the prune search · AC-7 by the contrast step · AC-8 by the card, build and grep steps · AC-9 by the checks and simulator start
