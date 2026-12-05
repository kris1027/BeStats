import type { EpisodeListProps } from "./episode-list-props";

/**
 * Android keeps the season's React Native list, whose full swipe Compose has
 * no twin for (prompts/mobile-native-controls-part-3.md at v0.0.105, decision 16).
 */
export const NATIVE_EPISODE_LIST = false;

/**
 * Never drawn: `NATIVE_EPISODE_LIST` is false on Android.
 * Governed by apps/mobile/AGENTS.md, Files.
 */
export function EpisodeList(_props: EpisodeListProps) {
  return null;
}

/**
 * See `EpisodeList`: Android keeps the React Native skeleton.
 * Governed by apps/mobile/AGENTS.md, Files.
 */
export function EpisodeListSkeleton(_props: { label: string }) {
  return null;
}
