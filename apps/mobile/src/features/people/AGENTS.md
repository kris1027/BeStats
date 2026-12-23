# features/people

The pieces of a profile that Account's own card and another person's page both draw (spec 0045; spec 0044 adds the People search and the profile page here): `profile-header.tsx` (username, an optional line under it, the visibility badge, the follow counts) and `profile-stat-strip.tsx` (Movies, Episodes, Shows, Games). Read `apps/mobile/AGENTS.md` first; its app wide rules apply here. Paths are under `apps/mobile/src/`.

## Rules

- These components fetch nothing: they take plain values and core's `ProfileCountsState` (`loading`, `error`, `ready`), so the caller decides where the counts come from.
- Never pass them a time or a date: a profile shows none (root AGENTS.md section 7).
- A refused read is `error`, never zeros. The strip shows the line; the caller draws Retry beside the accessible element, never inside it.
- Counts print through core's `formatCount` and are spoken through `profileCardSummary` (whole numbers, singular or plural). The words live in core's `PROFILE_CARD_COPY` (`people/profile-card.ts`).
- `ProfileStatStrip` takes `surface` on a page of its own; inside a native grouped section it draws none, since the section is the plate. Its cells come from `ui/stat-cell.tsx`, shared with the title page's strip.
