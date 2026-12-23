# packages/core

`@bestats/core`: the pure rules, Zod schemas, shared types and constants that the mobile app and its server both run, so the two can never disagree (spec [0033](../../docs/specs/0033-mobile-app-expo/index.md), child [0034](../../docs/specs/0033-mobile-app-expo/0034-monorepo-shared-core.md)). It ships TypeScript source with no build step; `apps/server` lists it in `transpilePackages`.

## Rules

- **Pure only.** No file under `src/` imports `server-only`, `next`, `react`, `react-native`, `expo*` or `@supabase/*`, or reads `process.env`; the only dependency is `zod`. `src/purity.test.ts` fails otherwise. A rule that needs a session, a catalog read or a framework stays in `apps/server`, and only its pure half comes here.
- **A rule lives in one package.** Move a file here (with `git mv` and its test) when both apps need it; never copy it, and leave no re-export behind in the web.
- **Layout mirrors the web's old `lib/`**: `src/tracking/schemas.ts` is imported as `@bestats/core/tracking/schemas` (the `"./*"` export). There is no barrel. Inside core, files import each other by relative path; the `@/*` alias is the web's.
- Tests sit beside their files and run in core's own Vitest (`pnpm test` runs every package). A test that reads a repo file resolves it from its own file.

`src/search/` holds search's shared rules and copy: params, catalogs and caps, counts, `messages.ts` (empty states and the filter pickers' words) and `picker.ts` (`filterByName`, `isPickerFull`), which the web's filter bar and the phone's filters sheet both run.

`src/people/profile-card.ts` holds a profile's words and rules (`PROFILE_CARD_COPY`, `profileBadge`, `ProfileCountsState`, `hasTrackedNothing`, `profileCardSummary`), shared by Account's card and, later, a profile page (spec 0045).

`src/brand/mark.ts` holds the BeStats mark's geometry and launch timeline as plain numbers (no colours; those are the `color-background` and `color-brand-mark` tokens), so the mobile icon PNGs and the app's launch animation never drift apart.

`src/catalog/icon-key.ts` holds the card marks' key: `ICON_KEY_ENTRIES` (each mark's id and label) and `ICON_KEY_LABEL`. Only the app's About reads it since the web footer's key went (spec 0038); the app maps each id to its icon (`apps/mobile/src/features/account/icon-key.tsx`), so a new card mark adds its entry here and its icon there.

An episode code is always `episodeCode` (`src/tracking/messages.ts`, `S01E06`, padded to two digits; a season alone is `seasonCode`, `S01` or `SP`) and a card pill's date always `formatShortDate` (`src/format.ts`, `DD.MM.YYYY` with the year), so both apps print them the same; never write `S${s}E${e}` or `S${s}` by hand. `formatShortDate` builds its string by hand rather than through `Intl`, whose output differs between CI's Node 22 and local Node 24 (owner's choice, 2026-11-30).

## API contracts

`src/api/v1/` holds the `/api/v1` contracts both apps parse with: `version.ts` (`MIN_APP_VERSION`, `checkAppVersion`, the header name), `errors.ts` (every v1 error code, its status and English copy), and one file per resource (`movie.ts`, `show.ts`, `game.ts`, `profile.ts`, `people.ts` for the six counts of a profile (`v1ProfileCountsSchema`), `titles.ts`, `browse.ts` for genres, platforms, search and lists, `library.ts`, `config.ts`, `account.ts` for the delete body, `extras.ts` for a title's extras and a game's similar games; `V1_PAGE_SIZE` in `browse.ts` equals the web grid's 24, so app page N is web page N), plus `cleared.ts`, the one `ClearedState` union every restore route takes (`restoreBodySchema(kind)` refuses other kinds; its `season` member adds `seasonNumber` so the route can bind it to `{n}`). Each write's success body has an `…OkSchema` beside its error table, the `ok` half of the action's result. A body that is a union of objects uses `z.strictObject` members, since a plain member strips the other member's keys and turns a combined request into a silent partial success. Image sizing for both apps is `src/images/image-url.ts` (`sizeImageUrl`, `imageUrlForWidth`), with `TMDB_IMAGE_BASE` and its width ladder in `src/tmdb/images.ts`. `/api/v1` is frozen once the first store build ships, so a breaking change goes to a new `api/v2/` folder, never into these files (spec 0035, Versioning).

`src/catalog/trailer.ts` (`YOUTUBE_VIDEO_KEY`, `youtubeWatchUrl`, `TRAILER_LIMIT`) and `src/catalog/where-to-watch.ts` (the Where to watch copy and `TMDB_WATCH_LINK`) are the only rules for a URL either app opens from catalog data: the web's normalizers drop a value that fails them, and `api/v1/extras.ts` (`v1TrailerSchema`, which the game answer shares) refuses it again (AGENTS.md section 11).

## Generated files

- `src/supabase/database.types.ts`: written by `pnpm db:types` from the local schema and checked by `pnpm db:types:check`. Never edit it; Biome skips it.
- `apps/server/app/tokens.generated.css`: written by `pnpm tokens` (`scripts/tokens.ts`, `renderTokensCss`) from `src/tokens.ts`, the one hand written home of every design token (spec 0039). `tokens.ts` holds `TOKENS` (typed by kind: `ColorTokenName`, `LengthTokenName`, `FractionTokenName`), `TOKENS_SRGB` (each oklch token as sRGB hex, computed, since React Native cannot draw oklch), `GLASS` (gradients and shadow; the two cyan gradients are mixed from `color-score-personal`), `gradientCss` (the one gradient writer both apps use) and `PLATE_ROLES`. The colour maths is `src/color/oklch.ts` and `src/color/contrast.ts`. Run `pnpm tokens` after changing a token; `src/tokens.test.ts` fails while the CSS is stale, and `src/tokens-contrast.test.ts` fails when a change costs text its 4.5:1. Biome skips the CSS, and the colour boundary test exempts it plus `src/tokens.ts`, `src/tokens-contrast.test.ts` and `src/color/`.
- `apps/server/public/.well-known/apple-app-site-association` and `assetlinks.json`: written by `pnpm app-links --apple-team-id <id> --android-sha256 <fp>` (`scripts/app-links.ts`) from the builders in `src/links/app-links.ts`, whose `isAppLinkPath` is also the app's incoming link rule, whose `APP_LINK_FILE_PATHS` names the two files for both the script and the web's `next.config.ts` headers, and whose `APP_BUNDLE_ID` must equal `app.json`. `src/links/app-links.test.ts` fails when a committed file drifts from the builders. The script imports `.ts` paths, hence `allowImportingTsExtensions`.

## Product version

`scripts/version.ts` (`pnpm version:bump [patch|minor|major]`, `pnpm version:check`) owns the one product version and its five files (`VERSION_FILES`); `src/version.test.ts` fails when they drift. Rules: root AGENTS.md, Code conventions.

## Legal text

`src/legal/operator.ts` (operator facts, `IGDB_ATTRIBUTION`, the legal page paths and labels the web footer and the app's About share, `SERVICE_NAME`, the footer's `COPYRIGHT_LINE` and `CREDIT_PREFIX`, and the app's credit line `CREDIT_LINE_PREFIX` built from them, `PROCESSORS`, `USERNAME_REPORT_DAYS` (the days a username report takes, which `/terms` states), `LEGAL_LAST_UPDATED`) and `src/legal/attribution.ts` (`TMDB_ATTRIBUTION` for the web, `TMDB_APP_ATTRIBUTION` for the app, both from one template sentence) are the only homes of those strings; `apps/server/lib/legal/boundary.test.ts` checks it, and checks that `docs/store-privacy-labels.md` names every processor and records the current `LEGAL_LAST_UPDATED`.

## Design rules

These hold in both apps; the values come from `src/tokens.ts` (spec 0039), first set by spec [0004](../../docs/specs/0004-design-system-and-ui-foundation/index.md).

- **The plate rule: plate first, then glass, then rim.** A glass surface alone is close to invisible over artwork (near white text on the bare glass gradient over a light poster measures 1.59:1). Off artwork a plate is frosted and always blurred; over artwork it is opaque (the app's `PlateSolid`). The component that owns a glass surface enforces it, never the bare glass style. The roles (control, panel, float) come from `PLATE_ROLES`; `src/tokens-contrast.test.ts` holds every text colour at 4.5:1 over each plate's worst background, and reduced transparency or higher contrast gets an opaque plate with no blur.
- **Content panels are flat, controls stay glass** (owner's choice, 2026-12-07; `prompts/mobile-grouped-surfaces.md`). A panel that holds content (Facts, a notice, a skeleton, the iOS 16 state panel) and every native grouped list is the opaque `color-grouped` fill with no rim, sheen, blur or shadow, the app's `GroupedSurface`; controls, floating surfaces and anything over artwork keep the plate rule above. `color-card` stays for the bordered placeholder tiles.
- **Three colours carry meaning and nothing else borrows them**: the community rating scale (`rating-low` red, `rating-tmdb` amber, `rating-high` green (from 7), blended in OKLab by value in `communityRatingColor`, `src/rating-scale.ts`; owner's choice, 2026-12-13, replacing the amber only rule) is always a community rating (TMDB's or, on a game, IGDB's), `score-personal` cyan is always the user's own score, `status-planned` green is always Planned. One deliberate exception, chosen by the owner on 2026-10-11: the selected tab is lit in the personal cyan. The page background tokens (`page-*` for the web's pages, `color-ambient-*` and the `ambient-*-alpha` fractions for the app's ambient background) are for the background only, and the focus ring uses none of the three.
- **No colour literal outside `src/tokens.ts`** and the files it generates; `apps/server/design-tokens-boundary.test.ts` walks the workspace and fails otherwise.
- The rim is a two layer background (plate gradient on the padding box, rim gradient on the border box, over a transparent 1.5px border), never `border-image`, which ignores the radius.
