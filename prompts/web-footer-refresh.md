# Web footer refresh

## Goal

Rebuild the footer on the server's three web pages and the 404 (`components/layout/site-footer.tsx`) from the owner's mockup (desktop 1440, mobile 390), using current footer UX practice: a clear brand block, primary legal actions as real touch targets, the attributions grouped as content, and a quiet bottom bar.

## Inspected code

- `apps/server/components/layout/site-footer.tsx` and `site-footer.test.tsx`: the current single flat row (TMDB logo + notice + IGDB credit, legal text links, the combined credit line).
- `apps/server/app/layout.tsx` (header, `<main>`, footer), `components/layout/site-header.tsx`, `app/page.tsx`.
- `apps/server/components/glass-pill.tsx`, `components/text-link.ts`, `app/globals.css` (`glass*` utilities, focus ring).
- `packages/core/src/legal/operator.ts` (`CREDIT_LINE_PREFIX`, also used by the mobile About screen), `legal/attribution.ts`.
- `packages/core/src/tokens.ts`, `tokens-contrast.test.ts` (text already held at 4.5:1 on `color-grouped`).
- `apps/server/app/AGENTS.md`, The three pages; `packages/core/AGENTS.md`, Design rules.

## Skills and docs

- Context7: Tailwind CSS docs (responsive breakpoint variants, `sm` 40rem / `md` 48rem; grid columns). No new library API beyond utilities already in use.

## Decisions (owner, 2026-12-07)

1. **No year**: bottom bar reads `© BeStats` (left) and `Crafted with love by kris1027` (right). The page stays prerendered with no clock read; spec 0017's no-year rule holds.
2. **Credit cards use the flat grouped fill**: two rounded `bg-grouped` cards with no border, rim, blur or shadow (Design rules: content panels are flat). This replaces the "footer is flat, no background" rule in `app/AGENTS.md`.
3. **Logos visually the same size** (owner, 2026-12-07, during PR #138): IGDB's letters fill about 43% of its framed box, so the box is `h-7 md:h-8` to set them at the height of TMDB's `h-3 md:h-3.5` wordmark. This replaces spec 0032 AC-10's "no taller than TMDB's logo".
4. **Brand block kept**: `SITE_NAME` and `APP_PITCH` on the left, the legal links on the right.

## Assumptions

- The legal links become pill controls, so they follow "controls stay glass": each is a plain `next/link` (Server Components only) around `GlassPill`, the web's one glass surface, raised to the 44px touch height on every width, as the store pills do. The footer never paints the bare glass stack itself.
- One hairline (`border-t border-border`) separates the cards from the bottom bar, as mocked. This is a divider, not a surface.
- The brand name is a `<p>` styled as a heading rather than an `<h2>`, so the page outline keeps its one `h1` and the legal pages' headings. Spacing and type follow the mockup: name `text-lg font-bold`, pitch `text-sm text-muted-foreground`, card text `text-xs`/`text-sm`.
- Layout: mobile stacks brand, pills (two equal columns), TMDB card, IGDB card, divider, then the bottom bar stacked. From `md`, brand and pills share a row, the two cards sit side by side in a 2-column grid, and the bottom bar is one row with space between. The footer keeps the `max-w-5xl` column and `px-4` gutter of the header and `<main>`, plus bottom safe-area padding (`pb-[max(2rem,env(safe-area-inset-bottom))]`).
- The credit link gets a full 44px tap area. The bottom bar now has room, so the 36px exception in `app/AGENTS.md` goes away.
- Logos stay byte for byte, with the same files and alt text. TMDB stays at `h-3 md:h-3.5` (TMDB's terms: smaller than the wordmark); IGDB follows decision 3. The TMDB card links its logo to TMDB. The IGDB card links its logo and "IGDB.com" to IGDB, as one link.
- Core: `CREDIT_LINE_PREFIX` stays unchanged for the mobile About screen. Two new constants in `operator.ts`, `COPYRIGHT_LINE = "© BeStats"` and `CREDIT_PREFIX = "Crafted with love by"`, with `CREDIT_LINE_PREFIX` built from them so the wording cannot drift.

## Expected files

- `apps/server/components/layout/site-footer.tsx`: rewritten.
- `apps/server/components/layout/site-footer.test.tsx`: updated.
- `packages/core/src/legal/operator.ts`: two constants, `CREDIT_LINE_PREFIX` derived.
- `apps/server/app/AGENTS.md`: The three pages bullets (footer shape, no 36px exception).

## Requirements

- R1. The footer shows, in order: brand (name, pitch), legal nav (`aria-label="Legal"`, Privacy, Terms), TMDB card (logo link + `TMDB_ATTRIBUTION`), IGDB card (logo + `IGDB_ATTRIBUTION` link), divider, `© BeStats`, credit with the handle linking to GitHub.
- R2. Every link is at least 44px tall at every width, with the 2px `:focus-visible` ring.
- R3. External links open in a new tab with `rel="noopener noreferrer"`.
- R4. No year, no email, no `mailto:`, no request state, no Client Component.
- R5. Cards are `bg-grouped` with no border, rim, blur or shadow. Pills carry the glass plate (plate rule).
- R6. No colour literal (tokens only).

## Security considerations

Static Server Component; no request state, cookies or headers; no email address on the crawled pages; external links keep `noopener noreferrer`. No change to the API or the data.

## Acceptance criteria

- AC-1. Desktop (1440) matches the mockup's layout: brand left, pills right; two cards side by side; hairline; bottom bar split left/right.
- AC-2. Mobile (390) matches the mockup: everything stacked, the pills in two equal columns, no horizontal scroll.
- AC-3. R1 to R6 hold. `site-footer.test.tsx` asserts R1, R2's 44px heights, R3, R4's no year and no email, and R5; `no-client-components.test.ts` covers R4's Server Component rule, `design-tokens-boundary.test.ts` covers R6, and R2's focus ring comes from the base layer in `app/globals.css`, checked by eye in manual step 3 (jsdom computes no styles).
- AC-4. The mobile About credit text is unchanged.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test` (site-footer, layout, no-client-components, design-tokens-boundary, legal boundary, mobile about-screen), `pnpm build`.

## Manual test steps

1. `pnpm dev:server`, open `http://localhost:3000/` at 1440px wide: compare with the mockup.
2. Resize to 390px: stacked layout, two equal pills, no horizontal scroll.
3. Tab through the footer: Privacy, Terms, TMDB, IGDB, kris1027. Each shows the ring, and the external links open new tabs.
4. Open `/privacy`, `/terms` and `/nope` (404): the same footer on each.
