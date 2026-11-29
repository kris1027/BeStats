import type { LibraryType } from "@bestats/core/catalog/media-type";

/** The web's media tabs, in their order and with their names. */
export const MEDIA_OPTIONS: readonly { type: LibraryType; label: string }[] = [
  { type: "tv", label: "Shows" },
  { type: "movie", label: "Movies" },
  { type: "game", label: "Games" },
];

/** What each platform's segmented control takes. */
export type MediaSegmentsProps = {
  value: LibraryType;
  onChange: (next: LibraryType) => void;
};
