import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";

/**
 * covers: prompts/android-tab-icons.md, R3 and AC-2. NativeWind's Metro
 * resolver sends every `react-native` import outside React Native itself to
 * the `react-native-css/components` shim, which lists React Native's exports
 * one getter at a time. An export the shim lacks reads `undefined` in the
 * app (RN 0.88's `AssetRegistry` did, and broke the Android tab icons through
 * `expo-asset`), so the shim must declare every getter React Native's index
 * declares. Both files are read as text: Jest does not run Metro's resolver.
 */
function packageFile(name: string, file: string): string {
  const root = dirname(require.resolve(`${name}/package.json`));
  return readFileSync(join(root, file), "utf8");
}

function getterNames(text: string): Set<string> {
  return new Set(
    [...text.matchAll(/^ {2}get (\w+)\(\)/gm)].map((match) => match[1]),
  );
}

// Metro loads the module build; the patch also fixes the CommonJS build
// and the source, so a later rebuild of either keeps the export.
const SHIM_COPIES = [
  "dist/module/components/index.cjs",
  "dist/commonjs/components/index.cjs",
  "src/components/index.cts",
];

test.each(SHIM_COPIES)(
  "the react-native-css shim (%s) re-exports every React Native export",
  (copy) => {
    const reactNative = getterNames(packageFile("react-native", "index.js"));
    const shim = getterNames(packageFile("react-native-css", copy));
    expect(reactNative.size).toBeGreaterThan(50);
    expect([...reactNative].filter((name) => !shim.has(name))).toEqual([]);
  },
);
