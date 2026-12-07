import { sourceFiles } from "@/test-utils/source-files";

/**
 * covers: prompts/mobile-web-parity-foundation.md at v0.0.105, requirement 2 (every
 * glass surface goes through `GlassPlate`) and decision 8 (every text in
 * Inter). React Native has no style inheritance, so a screen that imports
 * `Text` straight from react-native draws in the system font, and one that
 * imports `BlurView` itself skips the Android and Reduce Transparency
 * fallback. Test files may do either.
 */
const FILES = sourceFiles();

test("only ui/glass imports expo-blur", () => {
  const offenders = FILES.filter(
    ({ path, text }) =>
      !path.startsWith("ui/glass/") && /from "expo-blur"/.test(text),
  ).map(({ path }) => path);
  expect(offenders).toEqual([]);
});

/**
 * The SwiftUI and Compose wrappers live in `ui/native/` (shared) and in a
 * feature's own `native/` folder (spec 0040, AC-5).
 */
const NATIVE = /^(ui|features\/[^/]+)\/native\//;

/**
 * covers: prompts/mobile-media-switch-glass.md at v0.0.105, decision 8, and
 * prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 5. Liquid
 * Glass enters only through a `native/` folder, which keeps the
 * `GlassPlate` fallback for Android, older iOS and Reduce Transparency.
 */
test("only native folders import expo-glass-effect", () => {
  const offenders = FILES.filter(
    ({ path, text }) =>
      !NATIVE.test(path) && /from "expo-glass-effect"/.test(text),
  ).map(({ path }) => path);
  expect(offenders).toEqual([]);
});

test("only ui/text.tsx imports Text or TextInput from react-native", () => {
  const offenders = FILES.filter(({ path, text }) => {
    if (path === "ui/text.tsx") return false;
    return [...text.matchAll(/import\s*\{([^}]*)\}\s*from\s*"react-native"/g)]
      .flatMap((match) => match[1].split(","))
      .map((name) => name.trim())
      .some((name) => name === "Text" || name === "TextInput");
  }).map(({ path }) => path);
  expect(offenders).toEqual([]);
});

/**
 * covers: decision 10. A screen that buzzes on its own would buzz on the
 * optimistic step or twice for one write; `features/tracking/haptics.ts`, fired from
 * `useTrackingWrite`, is the one caller.
 */
test("only features/tracking/haptics.ts imports expo-haptics", () => {
  const offenders = FILES.filter(
    ({ path, text }) =>
      path !== "features/tracking/haptics.ts" &&
      /from "expo-haptics"/.test(text),
  ).map(({ path }) => path);
  expect(offenders).toEqual([]);
});

/**
 * covers: decision 9. The app draws the web's icon set; `ui/icons`
 * is the one place an icon enters, so a stray lucide import is caught here.
 */
test("only ui/icons imports lucide-react-native", () => {
  const offenders = FILES.filter(
    ({ path, text }) =>
      !path.startsWith("ui/icons/") && /from "lucide-react-native"/.test(text),
  ).map(({ path }) => path);
  expect(offenders).toEqual([]);
});

/**
 * covers: prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 5.
 * The system controls from `@expo/ui` enter only through
 * a `native/` folder, so screens never import SwiftUI or Compose views
 * and every native control is one reviewed wrapper.
 */
test("only native folders import @expo/ui", () => {
  const offenders = FILES.filter(
    ({ path, text }) => !NATIVE.test(path) && /from "@expo\/ui/.test(text),
  ).map(({ path }) => path);
  expect(offenders).toEqual([]);
});

/**
 * covers: scope M7. Every list and grid is a FlashList: React Native's
 * virtualized lists mount a new cell per row while FlashList recycles them,
 * so a long library or search scrolls smoothly.
 */
test("no FlatList, SectionList or VirtualizedList is left in the app", () => {
  const offenders = FILES.filter(({ text }) =>
    /\b(FlatList|SectionList|VirtualizedList)\b/.test(text),
  ).map(({ path }) => path);
  expect(offenders).toEqual([]);
});
