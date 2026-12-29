# features/people

People search and the profile page (spec 0044), and the pieces of a profile that Account's own card draws too (spec 0045): `profile-header.tsx` (username, an optional line under it, the visibility badge, the follow counts) and `profile-stat-strip.tsx` (Movies, Episodes, Shows, Games). `people.ts` holds the keys and reads, `people-results.tsx` what Search shows for People, `profile-screen.tsx` the page, `profile-library.tsx` its library, `profile-library-card.tsx` the card, drawn from `profile-card-view.ts`. Read `apps/mobile/AGENTS.md` first; its app wide rules apply here. Paths are under `apps/mobile/src/`.

## Rules

- `profile-header.tsx` and `profile-stat-strip.tsx` fetch nothing: they take plain values and core's `ProfileCountsState` (`loading`, `error`, `ready`), so the caller decides where the counts come from.
- Never pass them a time or a date: a profile shows none (root AGENTS.md section 7).
- A refused read is `error`, never zeros. The strip shows the line; the caller draws Retry beside the accessible element, never inside it.
- Counts print through core's `formatCount` and are spoken through `profileCardSummary` (whole numbers, singular or plural). The words live in core's `PROFILE_CARD_COPY` (`people/profile-card.ts`).
- `ProfileStatStrip` takes `surface` on a page of its own; inside a native grouped section it draws none, since the section is the plate. Its cells come from `ui/stat-cell.tsx`, shared with the title page's strip.
- A lookup is one exact username, never a partial match, and each one counts toward an hourly cap in the database. So the search row and the page share one key (`peopleKeys.profile`, lower cased), and coming back online never repeats a lookup. The page passes `keep`, so a cached answer never goes stale there: only a pull, Retry or lost access asks again.
- Your own profile stays right after your own writes without spending a lookup: `useTrackingWrite` calls `invalidateOwnProfileLibrary` for the pages, and the header takes the counts of `useProfileSummary` when they are newer than the lookup's. A visibility change writes the confirmed value into the cached lookup through `setOwnProfileVisibility`.
- A library page paused offline with nothing cached is a failure with Retry, never a skeleton with no end.
- Every key sits under `PRIVATE_QUERY_ROOT` and `PEOPLE_QUERY_KIND`: sign out wipes it, and it is never saved to disk, so a library does not stay readable after its owner goes private.
- A missing person, someone who blocked you and an owner who has not chosen all read the same not found text. Never word them apart.
- A library read answered `not_found` means access was lost: the page drops that person's library and looks the profile up again, and never shows an empty library.
- A card shows the owner's score in the personal cyan, spoken as theirs ("Their score"), never a community rating, your own state, a quick action or a time. On your own profile the words say "Your".

## Following (spec 0046)

- `follows.ts` holds the list reads, the one write hook (`useFollowWrite`) and the busy lock, which belongs to the person, not the button. `follow-cache.ts` says what a confirmed write does to cached profiles and lists; everything that differs between the actions is its one `FOLLOW_ACTIONS` table. `follow-actions.ts` defines Approve and Decline once, for the panel and the list. `follow-button.tsx` and `follow-request-panel.tsx` sit on the profile, outside `ProfileTop`; `people-list.tsx` draws the lists of `follow-lists.tsx`.
- Nothing moves before the server answers, and the state shown is the one it named, never worked out from a visibility. A failure keeps the last confirmed state; only a write that never reached the server offers Retry. A new write about a person closes their earlier toast, so an old Retry never undoes it.
- A list whose reload fails keeps its rows, with Retry under them; the error panel is only for a list with nobody to show.
- A confirmed action whose control goes away passes `said`, which the hook speaks.
- A settled write updates cached profiles in place, so it spends no lookup, except where access may have changed (`profileAfter` returns null).
- The badge, the Account row and the requests list read one query (`useWaitingRequests`), so they never disagree. Do not add a second count.
- A follow refused because its sender has not chosen a visibility waits in `waiting-follow.ts` while the sheet is up. It is in memory, for one user, and sent at most once. A follow whose user signed out stops before its next request, since each request takes whatever token is current.
- Never tell a sender about a decline: Requested covers waiting and declined alike.
- Decline, Remove, Unfollow in the list and Unfollow of a private person ask first (`ask-first.ts`).

## Blocking and Report (spec 0047)

- `block` and `unblock` are two more rows of `FOLLOW_ACTIONS`, sent by `useFollowWrite`, so they share its lock, toasts and session checks. They change the whole view, so their rows `settle` a cached profile where the others `change` it. Never write a second hook for them.
- `usePersonMenuItems` decides what the "..." menu holds, for the header (`person-toolbar.tsx`, `Stack.Toolbar.Menu`) and for a row (`native/person-menu`). A running write turns Block off, never Report. Someone already blocked has Report alone, with `unblock-button.tsx` on the page.
- A confirmed block writes the blocked view into the cached profile and drops their library, so it costs no lookup. An unblock looks them up again, since only the database knows what is visible now.
- A block refused with 404 reads as someone who is gone: a list says so and reloads, the page looks them up. Never hint that they blocked first.
- Report opens an email built by core's `reportUsernameUrl` and sends nothing itself. Never ask first whether the phone can open it: iOS answers that only for addresses the app lists. A failed open shows the address instead.
- `useFollowBusy` hears the mutation cache through `notifyManager.batchCalls`: `useMutation` tells the cache while it renders, and React refuses an update to another component there.
