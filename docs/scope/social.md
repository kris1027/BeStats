# Scope: BeStats Social

Public and private profiles, follows and blocking for BeStats users, built on top of the private tracking app in [scope.md](scope.md). People can see what friends watch, play and rate, and every user decides who sees theirs.

**Build approach:** Tracer Bullet (each feature lands end to end and leaves the app working).
**Workflow:** Beta (after `/develop`, run `/check verify` on the simulator, then `/test`). Features that expose one user's data to another or set the rules for it carry a `· GA` tag, which adds a fresh model `/check review` and `/document` after `/test`. `/architect` is the recommended first stop for a feature with a real decision, but skippable when you already know the build.

_These are recommendations to keep your build orderly, not requirements. Skip anything that does not fit. You decide when a feature is `done`._

_2026-12-11: the decisions came from a grilling session on this date (plan `prompts/social-scope.md`). Until S1 lands, `AGENTS.md` (sections 1, 7, 8 and 11) and `supabase/AGENTS.md` still forbid public profiles; S1 rewrites them, so no slice here starts before it._

## Decisions every slice keeps

- **Public by default, chosen by the user.** Sign up asks Public (preselected) or Private; S2's legal review checks the preselection against GDPR Art. 25 (data protection by default). Accounts made before Social cannot be found by anyone until a one time prompt asks them the same, and cannot follow until they answer. A switch in Account changes it any time.
- **What a profile shows:** the username (the public handle, still changeable once a week), counts, personal ratings and library pages. Never a timestamp or a watch date. A private profile a viewer may not see shows only the username, follower and following counts and a "This profile is private" notice.
- **Who sees it:** signed in users only, inside the app only. No web route, no SEO, the server keeps its three pages.
- **Finding people:** exact username lookup only, never prefix or fuzzy search.
- **Following:** one way. A public profile is followed at once; a private one gets a request the owner approves or declines (a decline is silent). The sender can cancel. Going private keeps current followers; going public approves every pending request. The owner can remove a follower. Follower and following lists are visible to their owner only. At most 100 new follows per user in any rolling 24 hours, to public and private profiles together, capped in Postgres (spec 0042).
- **Blocking:** removes follows both ways, silently refuses new requests, and hides the profile as if it did not exist. The person who blocked still sees the username with a blocked mark, so they can unblock.
- **Data access:** tracking tables stay owner only. Narrow `security definer` functions return the full projection (public profile, approved follower or owner) or the limited one, and make every follow, block and visibility write, which enforces approval, the daily cap and blocks. Each is a named exception in the security sweep, and no client can read or write the follow and block tables (spec 0042). Deleting an account cascades its follows and blocks. Counts are worked out per request, never stored.
- **Legal:** no new processor. `/privacy`, `/terms`, the store answers in `docs/store-privacy-labels.md` and `LEGAL_LAST_UPDATED` change before any user's data reaches another user.

## At a glance

| # | Feature | Phase | Status |
|---|---------|-------|--------|
| S1 | Visibility, follow and block model | Foundation | done |
| S2 | Visibility choice and legal update | Foundation | done |
| S3 | Your own profile card | Profiles | done |
| S4 | People search and profile pages | Profiles | done |
| S5 | Following and follow requests | Connections | done |
| S6 | Blocking | Connections | in-progress |

## Foundation

The data model and the user's consent come first, so no slice can show one user's data to another before the database enforces it and the user has chosen it.

### S1. Visibility, follow and block model · done · GA
spec [0042](../specs/0042-profile-visibility-follow-block/index.md) · code in `supabase/`

The profile visibility setting, the follows (pending or approved) and blocks tables, and the function that returns a full or limited profile, all enforced in Postgres. Rewrites the `AGENTS.md` rules that rule out public profiles.
**Done when:** pgTAP proves a stranger, a pending follower, a removed follower and a blocked user each see only what they may, through direct requests too; a request to a public profile is approved by the database, never the client; the 100 a day request cap and account deletion cascade hold; tracking tables stay owner only; `AGENTS.md` sections 1, 7, 8, 11 and `supabase/AGENTS.md` describe the new rules.
- [x] Design it (spec): `/architect visibility, follow and block model`
- [x] Build it: `/develop visibility, follow and block model`
  - [x] Visibility and the profile read: columns, grants, access helper, `get_profile`, `set_profile_visibility` (AC-1 to AC-7)
  - [x] Follows: tables, cap, locks and the five follow actions (AC-9 to AC-13, AC-17 to AC-19)
  - [x] Blocks (AC-14, AC-15, AC-19)
  - [x] Library reads and the owner's five lists (AC-5 to AC-8, AC-10, AC-16)
  - [x] pgTAP suites, race check, types, `AGENTS.md` rules and the production migration (AC-1 to AC-20)
- [x] Verify it: `/check verify visibility, follow and block model`
- [x] Test it: `/test visibility, follow and block model`
- [x] Review it (fresh model): `/check review visibility, follow and block model`
- [x] Document it: `/document visibility, follow and block model`

### S2. Visibility choice and legal update · done · GA
spec [0043](../specs/0043-visibility-choice-legal-update/index.md) · code in `apps/mobile/`, `apps/server/`, `packages/core/`, `supabase/`

Sign up gains a Public (preselected) or Private step, existing accounts get the same choice once, and Account gets a visibility switch. The privacy policy, terms and store answers say what is public and why.
**Done when:** a new account cannot finish sign up without the step; an existing account stays private until it answers the prompt; the switch updates visibility and shows a failure visibly; `/privacy`, `/terms`, `docs/store-privacy-labels.md` and `LEGAL_LAST_UPDATED` change in the same PR; the Public preselection is checked against GDPR Art. 25 and the result recorded.
- [x] Design it (spec): `/architect visibility choice and legal update`
- [x] Build it: `/develop visibility choice and legal update`
  - [x] The dismiss column, core contracts and the server routes (AC-9 to AC-12)
  - [x] The Account switch, end to end on the simulator (AC-7, AC-8)
  - [x] The sign up step and the one time sheet (AC-1 to AC-6)
  - [x] The legal update, store answers, checks and the release in order (AC-13 to AC-16)
- [x] Verify it: `/check verify visibility choice and legal update`
- [x] Test it: `/test visibility choice and legal update`
- [x] Review it (fresh model): `/check review visibility choice and legal update`
- [x] Document it: `/document visibility choice and legal update`

## Profiles

### S3. Your own profile card · done
spec [0045](../specs/0045-own-profile-card/index.md) · code in `apps/mobile/src/features/people/` and `features/account/profile-card.tsx` · built before S4, which reuses its header and stat strip
The top of the Account tab shows your profile as others see it: handle, counts, follower and following counts, and your visibility. Your ratings and library pages stay in the Library tab, which already shows them.
**Done when:** the card shows real counts by the section 9 rules (specials and unaired episodes excluded); loading, empty, error and signed out states render; the layout is approved in its plan.
- [x] Design it (spec): `/architect your own profile card`
- [x] Build it: `/develop your own profile card`
  - [x] `my_profile()`, pgTAP suite 260 and types (AC-2, AC-11)
  - [x] Core contract and formatters, `GET /api/v1/me/profile/summary` and route tests (AC-2, AC-10)
  - [x] The RNHostView spike, then the card end to end in Account with the shared header and stat strip (AC-1, AC-3, AC-4, AC-7, AC-12)
  - [x] States, accessibility, formatting and freshness (AC-5, AC-6, AC-8, AC-9)
  - [x] `AGENTS.md` files, checks and the production migration (AC-11, AC-12)
- [x] Verify it: `/check verify your own profile card`
- [x] Test it: `/test your own profile card`

### S4. People search and profile pages · done · GA
spec [0044](../specs/0044-people-search-profile-pages/index.md) · code in `apps/mobile/src/features/people/` and `apps/server/app/api/v1/profiles/`
Search gains a People option for an exact username lookup that opens another user's profile: the full view (counts, ratings, library pages, titles open their title page) or the limited private view.
**Done when:** an exact username opens the profile and a partial one finds nothing; the full and limited views match S1's function; personal ratings stay visibly distinct from TMDB and IGDB ratings; responses stay out of shared caches; no timestamp appears anywhere.
- [x] Design it (spec): `/architect people search and profile pages`
- [x] Build it: `/develop people search and profile pages`
  - [x] The lookup cap: `profile_lookup_log`, `find_profile`, the `get_profile` revoke, pgTAP and types (AC-14, AC-16, AC-20)
  - [x] Lookup end to end: core contracts, `GET /api/v1/profiles/{username}`, the People segment and its states (AC-1 to AC-4, AC-15, AC-17, AC-18)
  - [x] The profile screen: header, stat strip, limited, blocked and not found views (AC-5, AC-9 to AC-12)
  - [x] The profile library: the row source seam, the library route, cards and access lost (AC-5 to AC-8, AC-12, AC-13, AC-17)
  - [x] Legal, `AGENTS.md` files, checks and the production migration (AC-19, AC-20)
- [x] Verify it: `/check verify people search and profile pages`
- [x] Test it: `/test people search and profile pages`
- [x] Review it (fresh model): `/check review people search and profile pages`
- [x] Document it: `/document people search and profile pages`

## Connections

### S5. Following and follow requests · done · GA
spec [0046](../specs/0046-following-follow-requests/index.md) · code in `apps/mobile/`, `apps/server/`, `packages/core/`

Follow, Requested and Unfollow on a profile; a Follow requests list with a count in Account to approve or decline; your followers and following lists; removing a follower.
**Done when:** following a public profile is instant and a private one shows Requested until approved; cancel, decline and remove work and a decline is never shown to the sender; switching visibility applies the keep and auto approve rules; the daily cap shows a clear error; only the owner sees their lists.
- [x] Design it (spec): `/architect following and follow requests`
- [x] Build it: `/develop following and follow requests`
  - [x] Follow and unfollow end to end: contracts, `PUT` and `DELETE /me/following/{userId}`, the button and the cached profile (AC-1 to AC-4, AC-6, AC-17)
  - [x] Following before a visibility choice, through the existing sheet (AC-5)
  - [x] The list, approve, decline and remove routes, the three screens and the Account rows (AC-8 to AC-13, AC-18)
  - [x] "Follows you" and the request panel on the profile, the tab badge and its refresh (AC-7, AC-14 to AC-16)
  - [x] The access matrix on the local database, accessibility on both platforms, `AGENTS.md` files and checks (AC-19, AC-20)
- [x] Verify it: `/check verify following and follow requests`
- [x] Test it: `/test following and follow requests`
- [x] Review it (fresh model): `/check review following and follow requests`
- [x] Document it: `/document following and follow requests`

### S6. Blocking · in-progress · GA
spec [0047](../specs/0047-blocking/index.md) · code in `apps/mobile/`, `apps/server/`, `packages/core/`

Block from a profile or a follower row; a Blocked list in Account to unblock.
**Done when:** a block removes follows both ways, a blocked user's requests are refused without notice and the blocker's profile looks absent to them; unblocking restores nothing automatically.
- [x] Design it (spec): `/architect blocking`
- [ ] Build it: `/develop blocking`
  - [x] Block and unblock from the profile end to end: contracts, `PUT` and `DELETE /me/blocked/{userId}`, the header menu, the blocked view (AC-1, AC-3 to AC-9, AC-15, AC-16)
  - [x] The Blocked list: its route, screen and Account row, with or without a username (AC-8 to AC-11)
  - [x] The row menu in Followers and Follow requests, Report, and the Blocked badge in Search (AC-2, AC-12 to AC-14)
  - [x] The local database suite, the legal pages and the store answers (AC-16 to AC-18)
  - [ ] Accessibility on both platforms, `AGENTS.md` files and checks (AC-16, AC-19)
- [ ] Verify it: `/check verify blocking`
- [ ] Test it: `/test blocking`
- [ ] Review it (fresh model): `/check review blocking`
- [ ] Document it: `/document blocking`

## Deferred
Out of scope for this pass, kept so the plan stays honest.
- **Activity feed**: what the people you follow watched or rated.
- **User written content** (reviews, comments, likes): needs moderation, reporting and the App Store's user content rules (guideline 1.2).
- **Stored username reports**: a report form with a way to work through them, if emails become frequent (from spec 0047).
- **Follow back from the follower list**: rows would need your own follow state, so a migration (from spec 0046).
- **Push for follow requests**: waits for push notifications (Deferred in [scope.md](scope.md)).
- **Profile pages on the web**: a shareable link would add a fourth page, signed out access and SEO.
- **Display names and avatars**: an avatar needs file storage and an upload flow.
- **Per section visibility** (for example ratings hidden, library shown).
- **Prefix or fuzzy username search and suggested users.**

## Legend

- **Next step** = the first unticked box.
- **`· GA`** = after `/test`, a fresh model `/check review` and `/document`.
- **needs a decision** = run `/architect` first; otherwise straight to `/develop`. The tag drops once the spec is captured.
- **Status** `planned` → `in-progress` → `done`, plus `existing` and `dropped`.
- Every implementation also follows `AGENTS.md` section 2: a plan in `prompts/<name>.md` that you approve before code changes.
- **Pointer line** (`spec <n> · code in <path>`): the spec link added by `/architect`, the code path by `/develop`.
