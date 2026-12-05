import { ScreenshotsScreen } from "@/features/titles/screenshots-screen";

/**
 * `/games/{id}/screenshots?index=n`, a game's screenshots full screen,
 * presented over the tab as a full screen modal
 * (prompts/mobile-native-controls-part-3.md at v0.0.105, decision 19).
 */
export default function ScreenshotsRoute() {
  return <ScreenshotsScreen />;
}
