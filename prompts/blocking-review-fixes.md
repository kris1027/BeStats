# Fixes from the two axis review of blocking (spec 0047)

## Goal

Settle the seven findings of the standards and spec review of `feat/blocking` on this branch, before PR #151 merges. The only change a user can notice is what a screen reader says on a busy button.

## Inspected code

- `apps/mobile/src/features/people/`: `follow-cache.ts` (`FOLLOW_ACTIONS`, `profileAfter`, `settleProfiles`, `leaveLists`), `follows.ts` (`send`, `putFollow`), `people.ts` (`FollowList`), `follow-button.tsx`, `unblock-button.tsx`, `person-menu-items.ts`, `native/person-menu*`, and their tests.
- `apps/mobile/src/features/cards/native/card-menu*`, `features/titles/season-episode.tsx`, `ui/native/`.
- `packages/core/src/people/follow.ts`, `packages/core/src/legal/operator.ts`, `docs/store-privacy-labels.md`.
- `apps/server/lib/api/v1/follows.ts`.
- Spec 0046 (Copy table: "Button while busy, spoken: Saving") and spec 0047 (AC-14, AC-18, AC-19, `verify.md`).

## Skills used

`mattpocock-skills:code-review` (the findings). `react-native-testing` and `tanstack-query` when building.

## Decisions and assumptions

1. **Standards 1 and 2, the action table.** Every difference between the actions moves into its `FOLLOW_ACTIONS` row, so no code outside the table names `block` or `unblock`:
   - `change` becomes optional. Block and unblock drop their unused one.
   - `settle`, optional: what a row does to cached profiles in place of `change`. Block writes the blocked view when done, or else looks the person up again; unblock always looks them up again. `settleProfiles` calls it when the row has one.
   - `provesRequest`, on approve and decline only: the confirmed action proves a request waited, so an unloaded total falls too. It replaces `action !== "block"` in `leaveLists`.
   - `hiddenBy`: the refusals that mean the person cannot be found. Follow has `not_found` and `blocked_by_you`, block has `not_found`. `putFollow` and `send` read it through one helper.
   - Behaviour does not change. `sendFollow` stays a function of its own, since it is a flow and not a difference in data.
2. **Standards 3, the menus.** `PersonMenuItem` and `CardMenuAction` become one `MenuItem` type in `ui/native/menu-item.ts`. The Compose rows become one component in `ui/native/compose-menu-items.tsx`, used by both Android menus. Each menu keeps its own trigger and open state. Only `.android.tsx` files import the component, so iOS never loads Compose.
3. **Standards 4, the name.** The type `FollowList` becomes `PeopleListName` in the app and on the server. `FOLLOW_LISTS` keeps its name, since it does hold the four follow lists. Functions and hooks keep theirs.
4. **Spec 3, the busy button (AC-19).** Follow and Unblock on a profile are both spoken "Saving, {name}" while a write runs. `FOLLOW_COPY.saving` becomes `savingSpoken(name)`. This amends one row of spec 0046's Copy table and adds one to spec 0047's. The visible label does not change.
5. **Spec 2, the legal date (AC-18).** Both dates already say 2026-12-29, so nothing changes if the merge is today. On a later merge day, both dates change in the last commit before it. The `verify.md` tick waits until then.
6. **Spec 1, the iPhone check (AC-14).** It needs a real iPhone with Mail removed, so I cannot do it. `verify.md` gets a line of its own for it, unticked, and the simulator line keeps its tick. If iOS turns out to show its own prompt, that is the accepted outcome the spec describes, and no code changes.

## Expected files

- `apps/mobile/src/features/people/`: `follow-cache.ts`, `follow-cache.test.ts`, `follows.ts`, `people.ts`, `people-list.tsx`, `follow-button.tsx`, `follow-button.test.tsx`, `unblock-button.tsx`, `blocking.test.tsx`, `person-menu-items.ts`, `native/person-menu-props.ts`, `native/person-menu.android.tsx`, `AGENTS.md`
- `apps/mobile/src/ui/native/menu-item.ts` and `compose-menu-items.tsx` (new)
- `apps/mobile/src/features/cards/native/card-menu-props.ts`, `card-menu.android.tsx`, `apps/mobile/src/features/titles/season-episode.tsx`
- `packages/core/src/people/follow.ts`, `apps/server/lib/api/v1/follows.ts`
- `docs/specs/0046-following-follow-requests/index.md`, `docs/specs/0047-blocking/index.md` and `verify.md`

## Requirements

- No change to requests, cache results, toasts, menus or visible text.
- Small conventional commits, each of which builds.

## Security considerations

None new. No route, query, grant or migration changes, and a refused block still reads like a missing account.

## Acceptance criteria

- `follow-cache.ts` and `follows.ts` compare an action with `"block"` or `"unblock"` nowhere.
- The Compose menu rows and the menu item type each exist once.
- No type named `FollowList` is left.
- A busy Follow or Unblock button's spoken name includes the username.
- `verify.md` lists the real iPhone check, unticked.

## Automated checks

`pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` (server code changes). `pnpm test:db` is not needed, since the database does not change.

## Manual test steps

1. Android emulator: long press a poster card, then open "..." on a row in Followers. Both menus look and work as before, and picking an item closes the menu.
2. Block someone from their profile. The blocked view appears in place. Unblock them, and the profile comes back.
3. With VoiceOver, tap Follow or Unblock on a slow connection. The button reads "Saving, {name}".
4. Real iPhone with Mail removed (yours): tap Report username and note whether the app's dialog or an iOS prompt appears.
