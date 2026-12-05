import type { LibraryType } from "@bestats/core/catalog/media-type";

import type { SegmentOption } from "@/ui/native/segment-options";

/** The web's media tabs, in their order and with their names. */
export const MEDIA_OPTIONS: readonly SegmentOption<LibraryType>[] = [
  { value: "tv", label: "Shows" },
  { value: "movie", label: "Movies" },
  { value: "game", label: "Games" },
];
