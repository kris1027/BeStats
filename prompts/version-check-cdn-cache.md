# Version check on CDN cached answers (scope M12, spec 0048)

## Goal

An app below `MIN_APP_VERSION` is refused whether the CDN or the function answers, and the app then says "Update BeStats to keep going." instead of blaming TMDB or IGDB. The design is [spec 0048](../docs/specs/0048-version-check-cdn-cache.md); this plan adds the build details. Done when AC-1 to AC-8 hold, AC-1 to AC-3 on the deployed site. No migration, no new dependency, no new environment variable, no new layout.

## Inspected code

- Server: `lib/api/v1/with-v1.ts` and its test, `app/AGENTS.md` (the `/api/v1` section). `docs/deploy.md` sections 8 and 13. Nothing in the repo sets `Netlify-Vary` or `Netlify-Cache-ID` today.
- Core: `api/v1/{version,errors}.ts`, `people/profile-card.ts` with its test.
- App: `lib/api.ts`, `lib/query-client.ts` (a 4xx is never retried, so a 426 shows at once), and every surface in the spec's table.
- Failure paths outside that table, checked one by one:
  - Already show the error's own message: `title-states.tsx` (movie, show, game and screenshots pages), `season-screen.tsx`, `writeErrorMessage` in `tracking.ts` (title and card writes), the follow and block writes, the username and visibility writes. Account's failed profile read keeps its title and shows the message as its description, so the person is told to update.
  - Hidden on purpose, left alone: card states, the Follow requests number, the Up next card's season read, the username claim during sign up (Account asks for it again).
  - Not `/api/v1` failures: the auth forms and Change password, which talk to Supabase.

## Skills used

`develop`, `tanstack-query`, `react-native-testing`, `vitest`.

## Decisions and assumptions

1. The directive is set on a success when `auth` is `public` and the version check ran, read from the one `skipVersion` value that also decides the check, so the two cannot drift. It covers the JSON and the 204 answer.
2. The helper is `updateMessage(error: unknown): string | null` beside `ApiError`. It returns core's copy, not the message the server sent, as the spec says.
3. A panel with a title and a description shows the message as its title and drops the description. A single line is replaced by it. Retry buttons stay.
4. `ProfileCountsState`'s `error` in core gains an optional `message`. `useProfileCard` fills it on a 426; the strip and the card's spoken sentence (`profileCardSummary`) both use it, else `PROFILE_CARD_COPY.failed`. Without the spoken part a screen reader would hear the old line. The spec does not name this type, but it is the only way to carry the message from `account-profile-card.ts` to the strip.
5. `ReadState` in `title-extras.tsx` gains `error`, which its callers pass from their query.
6. Search's "That filter isn't valid" panel (a 400) keeps its own branch.
7. A people list's failed pull shows the message in its toast as well as in its footer.
8. A read that is paused offline has no error, so it keeps its current copy.

## Expected files

- Server: `apps/server/lib/api/v1/with-v1.ts`, `with-v1.test.ts`, `apps/server/app/AGENTS.md`.
- Core: `packages/core/src/people/profile-card.ts`, `profile-card.test.ts`.
- App: `src/lib/api.ts`; `catalog-list-screen.tsx`, `landing-section.tsx`; `search-screen.tsx`, `filters-sheet.tsx`; `title-extras.tsx`, `game-screen.tsx`, `tracking-gate.tsx`; `library-screen.tsx`, and `library-grid.tsx` only if its `failedMessage` is not enough; `profile-screen.tsx`, `profile-library.tsx`, `profile-stat-strip.tsx`, `people-list.tsx`, `people-results.tsx`; `account-profile-card.ts`, `delete-account-screen.tsx`; their tests; `apps/mobile/AGENTS.md`.
- Docs: `docs/deploy.md`, `docs/scope/scope.md` (boxes), the spec's status line and build plan, and the edits to `scope.md` and spec 0035 already in the working tree.

## Steps, each its own commit on `feat/version-check-cdn-cache`

1. `docs(specs)`: spec 0048, the scope row, the spec 0035 amendment and this plan.
2. `feat(api)`: the directive in `withV1`, its JSDoc, unit tests and the header rule in `app/AGENTS.md`.
3. `docs(deploy)`: the live check in section 13, the rollback warning in section 8.
4. `feat(mobile)`: the helper and every surface, one commit per area (catalog and search, titles, library and people, account with core), and the rule in `apps/mobile/AGENTS.md`.
5. After the checks: a pull request, with the question about a version bump before the merge.
6. After the merge, and only once you agree: the production deploy (15 of 300 monthly credits), then the live check and its dated result in `docs/deploy.md`, as a small docs pull request.

## Requirements

- No status, body or `Cache-Control` changes. `/config`, bearer answers, 400 and 426 carry no `Netlify-Vary`.
- The header name in the directive comes from `APP_VERSION_HEADER`.
- No route declares the directive.
- Every error other than a 426 keeps its exact current copy.

## Security considerations

The version is a compatibility check, not access control. The header only splits public answers, and private ones stay `private, no-store`. Invented versions can force extra function runs, bounded by the existing limit of 300 requests a minute per IP. The app shows only core's fixed copy, never server text.

## Acceptance criteria

AC-1 to AC-8 of spec 0048. AC-1 to AC-3 can only be proved by step 6, since a local run has no CDN. M12 stays in progress until then.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`. `pnpm test:db` is not needed, since no database behavior changes.

Tests: public success carries the directive and its usual cache; the 204, `skipVersionCheck`, bearer, 400 and 426 cases; `updateMessage` for a 426, another `ApiError` and a plain error; each surface in the table with a 426 and with a 502.

## Manual test steps

1. Start the local server (`pnpm dev:docker`). `curl -si http://localhost:3000/api/v1/movies/550 -H "X-BeStats-App-Version: 0.2.0"` answers 200 with `netlify-vary: header=X-BeStats-App-Version`. `/api/v1/config` answers 200 without it. Version `0.0.1` answers 426 with `no-store` and without it.
2. Set `version` in `apps/mobile/app.json` to `0.0.1` and start the app on the simulator. Home rows, a See all list, Search, the filters sheet, a title page, Library, Account's card, a people list and a profile all say "Update BeStats to keep going."
3. Put the version back to `0.2.0`, reload, and check that the same screens load as before. `git diff apps/mobile/app.json` is empty.
4. After the deploy, run the live check from spec 0048 within five minutes: 200, a CDN hit, 426, 400, 400, and `/config` 200.
