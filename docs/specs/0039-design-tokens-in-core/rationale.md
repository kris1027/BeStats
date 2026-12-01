# 0039. Design tokens live in core: rationale

The decision record behind [index.md](index.md). `/develop` builds from index.md and skips this file, except for the *Token inventory* below, which is the prune list for AC-6.

## Context

BeStats turned mobile first on 2026-12-01 (scope M1 to M11). The web shrank to `/api/v1` plus three static pages (spec 0038), while the Expo app became the product. Its design values still live in the web's `apps/web/app/globals.css`: spec 0004 made that file the only place a colour may be written, and spec 0034 kept it as the source when the mobile app arrived. `pnpm tokens` parses its `@theme`, `:root` and `@utility` blocks with a hand written CSS reader and writes `packages/core/src/tokens.generated.ts`, which the app reads.

That direction no longer fits. The product's look depends on a stylesheet for three pages. That stylesheet still holds tokens and utilities for screens that no longer exist (the navbar, landing glows, sheets, skeletons, rank outlines). And scope M5 will rename `apps/web` to `apps/server`. Every token change goes through CSS parsing, and the glass gradients, which mobile needs as numbers, are read out of `@utility` rules written for browsers.

The forces: the values must be written once (the boundary test and the drift test exist because two copies drifted before); both apps must look identical after any change of source; core must stay pure (`purity.test.ts`); Tailwind v4 on the web needs CSS variables in `@theme` to make its utilities; React Native cannot draw oklch, so mobile needs sRGB; CI runs Node 22 and the owner runs Node 24, so any conversion must avoid `Intl`. Doing nothing leaves the product's design source inside the part of the repo that is being cut down and moved.

## Options considered

### Option 1: Move the CSS blocks into core as a CSS file

Move the `@theme` and `:root` blocks into `packages/core/tokens.css`. The web imports it, and `pnpm tokens` keeps parsing it into a TS copy for mobile.

**Pros**:
- Smallest diff for the web: Tailwind reads the hand written values directly, with no generated web file.
- Comments stay beside the CSS values Tailwind compiles.

**Cons**:
- Mobile still needs the CSS parser and a generated TS copy, so the product reads a second hand copy of a web format.
- The glass gradients would stay in web `@utility` rules or need a new CSS convention to live in core.
- Core would hold a file only the web can consume directly.

### Option 2: A typed TypeScript source in core, CSS generated for the web (chosen)

`packages/core/src/tokens.ts` holds every value as typed constants, including the glass gradients and shadow. Mobile imports it, and `pnpm tokens` writes `apps/web/app/tokens.generated.css`, guarded by a drift test.

**Pros**:
- The product reads its source directly with typed keys. One generated file instead of one plus a parser.
- Glass gradients become data (angle and stops), which is what mobile draws from, and the web renders them back to `linear-gradient`.
- Contrast checks and colour maths sit beside the values, in pure core code.
- Survives scope M5 with a one line path change.

**Cons**:
- The web compiles a generated file, so Tailwind never sees the hand written source, and a stale copy fails CI until someone runs `pnpm tokens`.
- Reasoning comments live in TS, one step away from the CSS that uses them.

### Option 3: A JSON source with a token build tool

`tokens.json` in a design token format, with a build tool (Style Dictionary style) writing CSS for the web and TS for mobile.

**Pros**:
- Tool neutral format, ready for a design tool sync.
- The build tool handles platform outputs.

**Cons**:
- JSON holds no comments, and the per value reasoning (contrast measurements, why focus is not cyan) is the most valuable part of these tokens.
- A new dependency and config for about 60 values, and two generated outputs.
- TS consumers need a cast or a generated type.

## Rationale

The product is now the mobile app, so the source should be in the format the product reads natively, inside the one package both apps share. Option 2 is the only option where mobile reads hand written values directly, with no parser and no generated copy. The web, the smaller consumer, gets the one generated file. A committed file plus a drift test is the pattern this repo already runs (`tokens.generated.ts`, `database.types.ts`, the app link files), so it adds no new kind of machinery. A build time generator was rejected because every dev, CI and Netlify run would depend on it.

Option 1 keeps the web's comfort but leaves the product parsing CSS, which is the dependency M3 exists to remove. Option 3 loses the comments, the reasoning behind the contrast limits that `components/AGENTS.md` and the contrast suites depend on, and adds a tool for a small set of values.

Pruning in the same change was the owner's call over a pure move. It costs a larger diff, which the equivalence script (exact values for every kept name) and before and after screenshots make checkable. Keeping only the `color-*` names follows from the same cleanup: no shadcn component remains, and both apps' classes already read `color-*`. Fonts stay in the web because `--font-sans` binds next/font and mobile uses system fonts, so they are web wiring, not shared values.

## Token inventory

A token is pruned when no file in either app reads it outside the token plumbing itself (`globals.css` declarations, mobile `global.css` name lines, `token-vars.ts` maps, generated files and tests). A web `@utility` is pruned when no web source file uses it. Searched on 2026-12-01 at `v0.0.107`. Confirm again with a search at build time, since it is a snapshot.

**Kept in core** (read by at least one app):

- Colours: `color-background`, `color-foreground`, `color-card`, `color-popover`, `color-popover-foreground`, `color-primary`, `color-secondary`, `color-muted`, `color-muted-foreground`, `color-destructive`, `color-border`, `color-ring`, `color-rating-tmdb`, `color-score-personal`, `color-status-planned`, `color-status-planned-mark`, `color-text-on-personal`, `color-text-label`, `color-text-link`, `color-text-secondary`, `color-text-legend`, `color-brand-mark`, `color-glass-plate`, `color-glass-plate-panel`, `color-glass-plate-sheet`, `color-glass-plate-score`, `color-page-top`, `color-page-mid`, `color-page-deep`, `color-page-blob-red`, `color-page-blob-amber`, `color-page-blob-deep`, `color-page-stripe`, `color-page-wash`, `color-page-shade`.
- Lengths: `radius`, `radius-sm`, `radius-md`, `radius-lg`, `radius-xl`, `radius-panel`, `blur-control`, `blur-panel`, `blur-overlay`.
- Strengths: `frost-control`, `frost-panel`, `frost-float`, `frost-score`, `page-blob-red-alpha`, `page-blob-amber-alpha`, `page-blob-deep-alpha`, `page-stripe-alpha`, `page-wash-alpha`, `page-shade-alpha`, `page-grain-alpha`.
- Glass: the gradients `glass`, `glass-selected`, `glass-selected-personal`, `glass-rim`, `glass-rim-score`, and the shadow (all read by mobile).

**Pruned tokens**:

- shadcn aliases with no `color-*` reader: `color-accent`, `color-accent-foreground`, `color-card-foreground`, `color-input`, `color-primary-foreground`, `color-secondary-foreground`, plus every bare alias (`--background`, `--foreground`, `--card`, and the rest).
- Landing: `color-page-glow`, `color-page-orb`, `page-glow-alpha`, `page-orb-alpha`.
- Lengths: `radius-2xl` (read only by a test), `radius-3xl`, `radius-4xl`, `blur-glass`, `navbar-height`, `hero-art-height`.
- `frost-sheet` (the web sheet plate is gone, and the mobile `PLATE_ROLES` has no sheet frost).
- Fonts: `font-mono`, `font-heading` (`font-sans` stays in `globals.css`).

**Kept web utilities**: `glass`, `rim`, `glass-rim`, `glass-plate-frost` (used by `glass-plate`), `glass-plate`, `glass-shadow`, `page-gradient`, `page-blob-red`, `page-blob-amber`, `page-blob-deep`, `page-stripes`, `page-wash`, `page-vignette`, `page-grain`.

**Web only names that go from `globals.css`** (core keeps the tokens because mobile reads them): `--frost-panel`, `--frost-float`, `--frost-score`, `--frost-blur-panel` and `--frost-blur-overlay` in `:root` and both override blocks. The web keeps only the control pair, because `glass-plate` is its one plate.

**Pruned web utilities**: `glass-selected`, `glass-selected-personal`, `plate-rim`, `glass-rim-score`, `glass-plate-panel`, `glass-plate-sheet`, `glass-plate-float`, `glass-plate-score`, `plate-solid`, `hit-area`, `hit-area-tab`, `backdrop-scrim`, `landing-blob`, `landing-orb`, `poster-drift`, `rank-outline`, `rank-ghost`, `poster-lift`, `skeleton-pulse`.
