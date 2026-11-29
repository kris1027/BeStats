import type { LibraryType } from "@bestats/core/catalog/media-type";

import { useMediaType } from "@/lib/media-type";

import { MediaSegments } from "./media-segments";

/**
 * The Shows, Movies, Games switch Home and Search share
 * (prompts/mobile-app-shell-catalog.md, decision 3), reading their shared
 * choice from `useMediaType()`.
 */
export function MediaSwitch() {
  const { mediaType, setMediaType } = useMediaType();
  return <MediaSwitchView value={mediaType} onChange={setMediaType} />;
}

/**
 * The switch itself, the platform's own segmented control
 * (prompts/mobile-native-segmented-switch.md): SwiftUI's segmented picker on
 * iOS (`media-segments.tsx`), Material segmented buttons on Android
 * (`media-segments.android.tsx`). The system announces each segment and its
 * selected state. The Library tab drives it with its own type, which is not
 * Home's (prompts/mobile-library-tabs.md, decision 3).
 */
export function MediaSwitchView({
  value,
  onChange,
}: {
  value: LibraryType;
  onChange: (next: LibraryType) => void;
}) {
  return <MediaSegments value={value} onChange={onChange} />;
}
