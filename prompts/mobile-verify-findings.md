# M9 follow-up: fixes from the verify run

## Goal

Fix what the runtime verification of M9 (large screens split into sections) turned up, on the same branch `feat/mobile-screen-sections`:

1. Poster cards are missing from the iOS accessibility tree, so VoiceOver most likely cannot reach them (Home, Library, Search, More like this).
2. The season header draws nothing when a season has no poster, while the show's season list draws an "S03" plate.
3. `lib/tracking/AGENTS.md` says an episode's mark and rating are "independent", yet scoring an unwatched episode marks it watched (by design, AC-6).
4. Two M9 manual steps were not run: the signed-out season view and the library's next-page footer.

Owner's choices (2026-12-10): fix the cards on this branch; the season header reuses the season list's plate; a failed library refresh keeps today's behaviour (the full error panel, as `library-screen.tsx` documents).

## Inspected

- `features/cards/card-link.tsx`: every poster card is `Link asChild` > `Link.Trigger` > `Pressable accessibilityRole="link"` with a label and `accessibilityActions`, plus `Link.Menu` and `Link.Preview`.
- `expo-router@58.0.32` `build/link/LinkWithPreview.js`: with a trigger, the link renders the native `NativeLinkPreviewView` (`ios/LinkPreview/LinkPreviewNativeView.swift`, an `ExpoView`) styled `display: 'contents'` with `disableForceFlatten`, and mounts the card inside it. The native view adds a `UIContextMenuInteraction` to its child and has no accessibility override.
- Experiment on the simulator: with `Link.Trigger`, `Link.Menu` and `Link.Preview` removed (card still `Link asChild`), the card appears as `[link] "NCIS, Next episode, season 24 episode 2, Clean Slate, Your show rating 8.0"`; with them, neither the card nor anything inside it is in the tree (raw XCUITest snapshot and a flat `find role link` query). Reverted.
- No upstream report found (web search, 2026-12-10).
- `features/titles/season-header.tsx` (`SeasonHeader`, JSDoc: "A missing poster leaves the words alone, never an empty box") and `show-seasons.tsx` (`SeasonPoster`: the `rounded-lg border border-border bg-card` plate with `seasonCode(n)`); `season-screen.tsx:152` renders the header and has `seasonNumber`.
- `apps/server/lib/tracking/commands/show-writes.ts:293`: `rate_episode` also marks an unwatched episode watched (AC-6); clearing touches only `rating`.

## Skills used

`develop`, `vercel-react-native-skills` and `react-native-best-practices` (accessibility of native wrappers), `react-native-testing` (the card and header tests), `expo-router` (Link preview API).

## Decisions and assumptions

1. **Card accessibility, find the cause first, then the smallest fix.** Working hypothesis: the `display: contents` native view has a zero frame, and UIKit's accessibility walk drops the subtree under it. Tried in this order, each checked in the simulator by the card showing up as a `link` with its label and actions, and its long press menu and peek still working:
   a. **JS only:** a prop or wrapper the app controls (for example an accessible outer `View` that carries the role, label and actions, with the `Pressable` inside it hidden from accessibility, or the trigger's documented props if any expose it).
   b. **A pnpm patch of `expo-router`** (same mechanism as the existing `react-native-css` patch in `pnpm-workspace.yaml`): make `NativeLinkPreviewView` expose its child to accessibility (for example `accessibilityElements = [directChild]`). This needs a native dev-client rebuild (`expo run:ios`); I will ask before rebuilding.
   If neither works, I stop and report rather than drop the peek and menu.
2. **Season plate.** Move the plate into one shared `SeasonPlate` (`features/titles/season-plate.tsx`, width as a prop) used by `SeasonPoster` (row size) and `SeasonHeader` (`SEASON_HEADER_POSTER_WIDTH`). `SeasonHeader` gains a `seasonNumber` prop; its JSDoc changes to say the plate stands in for a missing poster. Specials read "S00" as `seasonCode` already does on the season list. The plate is decorative (`accessibilityElementsHidden`), since the header text already names the season.
3. **Docs line.** `apps/server/lib/tracking/AGENTS.md`, Episodes and seasons: "Watched mark and rating are independent; unmarking an episode keeps its rating" gains "; scoring an unwatched episode marks it watched in the same write (`rate_episode`)". The root `AGENTS.md` section 7 bullet stays as is (it states the unmark rule only).
4. **Failed refresh:** no change (owner's choice).
5. **Verification gaps:** run on the simulator against the local stack with a new local account made through the app's sign-up (seed `.test` emails fail the app's email check). Enough shows for a second library page are tracked through the app's own API (`/api/v1`) as that account, on the local stack only.

## Expected files

- `apps/mobile/src/features/cards/card-link.tsx` (and `card-link.test.tsx` if the tree changes), or `patches/expo-router@58.0.32.patch` and `pnpm-workspace.yaml` if 1b is needed.
- New `apps/mobile/src/features/titles/season-plate.tsx`; changed `season-header.tsx`, `show-seasons.tsx`, `season-screen.tsx`; a test for the header with no poster.
- `apps/server/lib/tracking/AGENTS.md`; `apps/mobile/src/features/cards/AGENTS.md` (one line on why the card is shaped as it is); `features/titles/AGENTS.md` if it names the plate.

## Requirements

AGENTS.md section 3: every card reachable by screen reader with one label and its actions; missing-image states show a placeholder, not a gap. Section 14: never invent data (the plate shows only the season code).

## Security considerations

None. No request, query key, cache rule, token or write changes. A patch to `expo-router` touches only view accessibility.

## Acceptance criteria

- AC-1: on the iOS simulator, every poster card on Home, Library and Search shows in the accessibility tree as a `link` with its full label, and its menu actions are listed (`snapshot --actions`).
- AC-2: tap still opens the title; long press still shows the peek and the card menu.
- AC-3: a season with no poster shows the "S0n" plate in its header at the header poster size; a season with a poster is unchanged.
- AC-4: the tracking doc line matches `rate_episode`.
- AC-5: signed out, a season page shows no controls and "Sign in to track shows"; the library's second page loads at the end of the list.
- AC-6: `pnpm typecheck`, `pnpm lint`, `pnpm test` pass.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test` from the repo root. No server code changes, so no `pnpm build`.

## Manual test steps

1. Library and Home: open the accessibility tree (Accessibility Inspector or the device panel snapshot); each card reads its title and state, and lists its actions.
2. Tap a card (opens the title); long press (peek and menu).
3. Severance, Season 3: the "S03" plate in the header; Season 1: its poster as before.
4. Sign out, open Severance Season 1: no controls, "Sign in to track shows".
5. Signed in with enough tracked shows: scroll to the end of Library, the next page loads.
