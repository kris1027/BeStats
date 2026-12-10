# 0041. Native Android sheets: rationale

The decision record behind [index.md](index.md).

## Context

> ⚠️ Premise note: M8 asks to move Android off React Native's `Modal`, but that move already happened in commits `82a8e4e9` (score sheet) and `0007fb2b` (filters sheet) on 2026-11-29, and no `Modal` is left in `apps/mobile/src/`. What was never done is the Android check: the original plan reported Android as blocked (no Android SDK on this machine), so the Compose sheets are covered only by Jest stand ins. The right framing is "prove the shipped Android sheets on a device", not "build them".

The app has two sheets. The score sheet (1 to 10 grid, Clear rating, the release gate line) opens from the movie, game and season screens. The filters sheet opens from Search's header and holds genres, year, minimum rating and, for games, a drill in view for platforms with a name search and a maximum selection. Each sheet is split the same way: a shared props or model file holds the rules (`features/titles/native/score-sheet-props.ts`, `features/search/native/filters-model.ts` built by `features/search/filters-sheet.tsx`), and one file per platform draws it (`score-sheet.tsx` and `score-sheet.android.tsx`, `filters-sheet.tsx` and `filters-sheet.android.tsx`).

Workspace: `apps/mobile` (app specific decision). Platform: Android, with iOS as the behaviour reference. Stack inferred from `apps/mobile/AGENTS.md`: Expo SDK 58, `@expo/ui` 58.0.30, NativeWind tokens read through `tokenColor`, Jest with `@expo/ui` stand ins in `jest.setup.ts`.

The rationale below comes from the plan that built the sheets (`git show v0.0.105:prompts/mobile-native-segmented-switch.md`, part 2, decisions 2, 8 and 9, and the commit 3 and 4 build notes), not from a new interview.

## Options considered

The alternatives were not written down at decision time beyond what the plan names:

- **Keep React Native's `Modal`** with a hand drawn sheet in glass plates (what both platforms had before 2026-11-29). Rejected by plan decision 2: use a native control wherever one exists.
- **A JavaScript bottom sheet library** (for example `@gorhom/bottom-sheet`). Not considered in the plan; it would add a dependency and still not be the system's sheet.
- **Material 3 `ModalBottomSheet` from `@expo/ui/jetpack-compose`** (chosen), the Android twin of SwiftUI's `BottomSheet` from the same package.

## Rationale

The app's design rule (AGENTS.md section 3, plan decision 2) is the web's glass look with native controls and layouts. A sheet is a control people already know from their phone: the drag handle, the scrim (the dimmed layer behind), the back gesture and TalkBack's focus trap all come for free from the system sheet and have to be faked in a hand drawn `Modal`. `@expo/ui` was already installed and already drew the iOS twin, so the Android sheet added no dependency and no native rebuild.

Splitting rules from drawing (`FiltersModel`, `ScoreSheetProps`) is what keeps the two platforms honest: the copy, caps, gate line and Clear behaviour live once, and each platform file only lays them out. The cost is that the Android file has never run on a device, which is exactly the gap this spec closes.

`skipPartiallyExpanded` matches iOS's `fitToContents`: both sheets are short enough to show whole, and a half height stop would hide the grid's second row or the Clear filters button.
