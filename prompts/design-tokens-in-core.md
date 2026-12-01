# M3: Design tokens live in core

## Goal

Move every shared design value (colours, the radius scale, blurs, frost opacities, page background strengths, the glass gradients and shadow) out of `apps/web/app/globals.css` into one hand written file, `packages/core/src/tokens.ts`. The mobile app imports it directly. `pnpm tokens` writes a small `apps/web/app/tokens.generated.css` from it for the three web pages and the 404. Tokens and web utilities that neither app reads go in the same change. Both apps look exactly the same afterwards.

The design is settled in [spec 0039](../docs/specs/0039-design-tokens-in-core/index.md) (status Proposed). This plan follows its build plan and acceptance criteria (AC-1 to AC-9) and adds only what the code inspection turned up.

## Inspected

- `apps/web/app/globals.css` (787 lines): the `@theme inline`, `@theme` and `:root` token blocks, the two frost fallback blocks, 33 `@utility` rules, `@layer base`.
- `packages/core/scripts/tokens.ts` (the CSS parser, `oklchToHex`, the `color-mix` maths, `renderTokens`), `packages/core/src/tokens.generated.ts`, `packages/core/src/tokens.test.ts`, `packages/core/tsconfig.json`, `biome.json`, root `package.json` (`"tokens": "node packages/core/scripts/tokens.ts"`).
- Mobile: `src/theme/token-vars.ts` and its test, `src/global.css`, `src/components/glass/plate.tsx` (holds `PLATE_ROLES` today), `rim.tsx` and `rim.test.ts`, `src/theme/glass-contrast.test.ts`, `src/lib/brand-assets.test.ts`, `scripts/brand-icons.mts` (`scripts/grain.mts` only mentions a token in a comment), `tsconfig.json` (extends Expo's base, `noEmit`).
- Web: `lib/color/contrast.ts` and its test, `app/glass-contrast.test.ts`, `app/page-background-contrast.test.ts`, `design-tokens-boundary.test.ts`, `app/opengraph-image.tsx`, `lib/seo/theme-tokens.ts` and its test, `tsconfig.json` (`noEmit`), every class name in `app/`, `components/` and `lib/`.
- The prune list in rationale.md, *Token inventory*, searched again today. It still holds: no reader of `accent`, `card-foreground`, `input`, `primary-foreground`, `secondary-foreground`, `page-glow`, `page-orb`, `radius-2xl/3xl/4xl` (only a test), `blur-glass`, `frost-sheet`, `navbar-height`, `hero-art-height`, `font-mono` or `font-heading` in either app. The web pages use only `glass`, `glass-rim`, `glass-plate`, `glass-shadow`, `rim` and the eight `page-*` utilities, plus `text-foreground`, `text-muted-foreground`, `text-text-secondary`, `outline-ring`, `rounded-sm` and `rounded-full`.

## Skills used

`develop` (this flow), `vitest` for the moved and new core suites, `expo-design-system` for the mobile theme wiring, `debug-nw` only if NativeWind stops picking up a variable. The Next.js 16 docs in `apps/web/node_modules/next/dist/docs/` for the OG route once the `"use cache"` scope goes.

## Decisions and assumptions

Everything in spec 0039 applies. On top of it:

1. **One OKLab formula, the correct one.** The two copies disagree today: `apps/web/lib/color/contrast.ts` has `1.707695601` in its last row, while `scripts/tokens.ts` has Björn Ottosson's `1.707614701`. The merged `channelsFromOklch` uses Ottosson's value. The equivalence script proves every `TOKENS_SRGB` hex is unchanged (the difference is far below one 8 bit step).
2. **`channelsFromOklch` keeps the script's `%` lightness form**, so the CSS Color 4 check (`oklch(62.8% 0.2577 29.23)` is `#ff0000`) moves with it.
3. **`allowImportingTsExtensions: true` in the web and mobile `tsconfig.json`.** The spec's explicit `.ts` imports inside core are type checked by each app too, and TypeScript refuses them without the flag. Both apps already set `noEmit`, which the flag needs. Metro, Jest, Turbopack and Vitest resolve an explicit `.ts` path as is.
4. **`TOKENS` is ordered by group** (meaning colours, plates, text, page, radius, blur, frost, page strengths) so the moved comments sit above their values. Nothing depends on key order; the equivalence script compares by name.
5. **`TOKENS_SRGB` is typed `Partial<Record<TokenName, string>>`**, as the spec says, and `GLASS` keeps the `{ angle, stops: { color, at }[] }` shape. `tokenColor` and the plate code need no other change.
6. **Branch**: `feat/design-tokens-in-core` off `main`, one small conventional commit per build plan task, one `chore(release)` bump as the last commit, then a PR. I won't push or open the PR until you say so.
7. The uncommitted `docs/scope/scope.md` change and the `docs/specs/0039-design-tokens-in-core/` folder from the `/architect` run, plus this plan, go in the first commit.
8. **AGENTS.md files are left to `/sync`**, as the spec's follow up says. I update only code comments in the files I touch that cite "globals.css is the only place a colour is written".

## Expected files

Added:
- `packages/core/src/tokens.ts`, `packages/core/src/color/oklch.ts` and `oklch.test.ts`, `packages/core/src/tokens-contrast.test.ts`.
- `apps/web/app/tokens.generated.css` (written by `pnpm tokens`).

Moved (`git mv`):
- `apps/web/lib/color/contrast.ts` and `contrast.test.ts` to `packages/core/src/color/`.

Changed:
- `packages/core/scripts/tokens.ts` (rewritten: renders CSS from core, no parser), `packages/core/src/tokens.test.ts` (drift test and meaning colours only).
- Mobile: `src/theme/token-vars.ts` and its test, `src/global.css`, `src/components/glass/plate.tsx`, `rim.tsx`, `rim.test.ts`, `src/theme/glass-contrast.test.ts`, `src/lib/brand-assets.test.ts`, `scripts/brand-icons.mts`, `tsconfig.json`.
- Web: `app/globals.css`, `app/opengraph-image.tsx`, `app/glass-contrast.test.ts`, `app/page-background-contrast.test.ts`, `design-tokens-boundary.test.ts`, `tsconfig.json`.
- `biome.json` (ignore entry), `docs/scope/scope.md` (M3 boxes), spec 0039 build plan ticks and `Status` line.

Deleted:
- `packages/core/src/tokens.generated.ts`, `apps/web/lib/seo/theme-tokens.ts` and its test, `apps/web/lib/color/` (empty after the move).

## Requirements

AC-1 to AC-9 of spec 0039, unchanged. In short: `tokens.ts` in core is the one hand written source; `globals.css` holds no token value and reads every colour as `var(--color-*)`; `pnpm tokens` writes the web CSS and a core test fails when it is stale; mobile reads core directly and `token-vars.test.ts` checks `global.css` both ways; every kept value equals `v0.0.107` (three radii as resolved points); the prune list goes; one contrast suite in core; the OG card reads core and stays prerendered; all checks pass and the app starts on the simulator.

## Security considerations

None new. Static styling only: no user data, no request, no secret, no new dependency. `tokens.ts` stays pure (`purity.test.ts`). The boundary test still fails on a colour literal anywhere outside the exempt files, and the exempt list gets shorter for `globals.css`.

## Acceptance criteria

The spec's AC-1 to AC-9. Plus: the equivalence script reports zero differences for every kept name, and the `TOKENS_SRGB` hex values are unchanged after decision 1.

## Automated checks

- After each commit: `pnpm typecheck` and the affected package's `pnpm test`.
- At the end: `pnpm typecheck`, `pnpm lint`, `pnpm test` (core, web, mobile), `pnpm build`.
- The spec's critical scenarios, run once in a scratch edit and reverted: a stale hex fails the drift test; `frost-control` at `40%` fails `tokens-contrast.test.ts`; `#ff0000` in `globals.css` fails the boundary test; a colour added to `tokens.ts` without a `global.css` line fails `token-vars.test.ts`, and so does a removed one.
- The equivalence script (scratchpad only) against the `v0.0.107` snapshot.

## Manual test steps

You may run these, or skip any you don't need.

1. Before the change (task 1), I take screenshots of `/`, `/privacy`, `/terms`, a 404 and `/opengraph-image` on `pnpm dev:docker`, and of Home, a show page, a game page, Library, Account, a toast and the score sheet on the iOS simulator.
2. After the change, run `pnpm dev:docker` and open the same five web addresses. Expect them to match the before shots: background, glass pills, text greys, focus ring (press Tab on the home page) and the share card colours.
3. Run `pnpm --filter @bestats/mobile exec expo start --clear`, open the app on the simulator, and visit the same seven screens. Expect them to match the before shots, including the cyan selected tab, the score badge rim and the frosted plates.
4. In `packages/core/src/tokens.ts`, change one hex and run `pnpm test --filter @bestats/core`. Expect the drift test to fail. Run `pnpm tokens`, and it passes. Revert both.
