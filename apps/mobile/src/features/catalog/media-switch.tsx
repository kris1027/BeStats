import type { LibraryType } from "@bestats/core/catalog/media-type";

import { useMediaType } from "@/features/catalog/media-type";
import { Segments } from "@/ui/native/segments";
import { MEDIA_OPTIONS } from "./media-options";

/**
 * The Shows, Movies, Games switch Home and Search share
 * (prompts/mobile-app-shell-catalog.md at v0.0.105, decision 3), reading their shared
 * choice from `useMediaType()`.
 */
export function MediaSwitch() {
  const { mediaType, setMediaType } = useMediaType();
  return <MediaSwitchView value={mediaType} onChange={setMediaType} />;
}

/**
 * The switch itself, the platform's own segmented control
 * (prompts/mobile-native-segmented-switch.md at v0.0.105): SwiftUI's segmented picker on
 * iOS, Material segmented buttons on Android (`native/segments.tsx` and its
 * `.android.tsx` twin), at the largest size. The system announces each segment and its
 * selected state. The Library tab drives it with its own type, which is not
 * Home's (prompts/mobile-library-tabs.md at v0.0.105, decision 3).
 */
export function MediaSwitchView({
  value,
  onChange,
}: {
  value: LibraryType;
  onChange: (next: LibraryType) => void;
}) {
  return (
    <Segments
      label="Media type"
      options={MEDIA_OPTIONS}
      value={value}
      onChange={onChange}
      size="extraLarge"
    />
  );
}
