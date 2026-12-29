# Verify: Blocking · spec 0047 · updated 2026-12-25
_Steps derived from spec 0047 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

You need the local stack (`pnpm dev:docker`), the app on both platforms, and five accounts: **me** (private), **anna** (public, you follow each other), **tom** (his request waits on me), **zoe** (she follows me, then blocks me while my Followers list is open) and **none** (no username).

## UI / manual

### Block
- [x] As me, open anna's profile, a private stranger's, and your own → the first two have "..." with Report username and Block, yours has none → AC-1
- [x] Look at the rows in Followers, Follow requests and Following → the first two have "..." after their buttons, Following has none → AC-2
- [x] Tap Block, then Cancel → nothing changes and no request is sent → AC-3
- [x] Block anna from her profile → her username, "You blocked this person" and Unblock show in place, the "..." holds Report alone, and the server log shows no new `GET /profiles/anna` → AC-1, AC-4
- [x] Go back to Account → both follow counts dropped by one, and anna left Followers and Following → AC-5
- [x] Block tom from Follow requests → the row leaves, and the tab badge and the Account row drop by one → AC-2, AC-5
- [x] With more than 50 requests waiting, block a stranger from their profile → the badge does not drop → AC-5
- [x] As none, block anna → it works, and no visibility sheet opens → AC-6
- [x] As me, block zoe from the old Followers row → "We couldn't find that person." shows and the list reloads without her → AC-7
- [x] Do the same from zoe's profile, already open → the page changes to not found, with no toast → AC-7

### Unblock and the Blocked list
- [x] Unblock anna from her profile → it asks first, then her profile comes back with Follow, never Following → AC-8, AC-9
- [x] Unblock tom (private) → the limited view with Follow, never Requested → AC-9
- [x] Open Account as me, then as none → Blocked sits after Following with no number; none sees Blocked alone → AC-10
- [x] Block two people and open Blocked → the newest is first, a name opens the blocked view, and Unblock asks, then takes the row away → AC-8, AC-9, AC-11
- [x] Open Blocked with nobody in it, offline with nothing loaded, and pull to refresh → empty, error with Retry, and a reload → AC-11
- [x] Search the exact username of someone you blocked → the row says "Blocked" → AC-12

### Report
- [x] Tap Report username with a mail app set up → a new email to `CONTACT_EMAIL` with the username, the account ID and a line asking what is wrong; the app never says a report was sent → AC-13
- [x] Do it on an iOS simulator, which has no mail app → a dialog gives the address, the username and `USERNAME_REPORT_DAYS` days → AC-14
- [ ] Do it on a real iPhone with Mail removed → the same dialog, or an iOS prompt of its own; note here which one → AC-14

### Failure and accessibility
- [x] In airplane mode, unblock someone → the page stays as it was, with the offline message and Retry → AC-15
- [x] Turn the network on and tap Retry → the unblock goes through once → AC-15
- [x] On a slow connection, block someone and open "..." again → Block is off, Report still works → AC-15
- [x] With VoiceOver, then TalkBack → "More actions for {name}" and "Unblock {name}" are read, and a confirmed block or unblock is spoken → AC-19
- [x] At the largest text size on both platforms, open Follow requests, Blocked and a blocked profile → nothing is cut off, and every target is at least 44pt → AC-19
- [ ] Open `/terms` and `/privacy` → Usernames mentions Report username, Messages you send us and 12 months show, and the date is the merge day, the same as in `docs/store-privacy-labels.md` → AC-18

## Commands
- [x] `pnpm api:local blocks` → 7 pass: blocking needs no username, follows and requests end both ways, a blocked person gets a missing account's answers, nobody else can read or end a block, unblocking restores nothing, no token is 401 → AC-6, AC-16, AC-17
- [x] `pnpm --filter @bestats/server test` → passes, with 400 for a badly formed ID or page, `private, no-store`, and the legal pages → AC-16, AC-18
- [x] `pnpm --filter @bestats/mobile test` → passes, with the menus, cache rules, failures and Report → AC-1 to AC-15
