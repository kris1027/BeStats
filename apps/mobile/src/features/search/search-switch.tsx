import type { LibraryType } from "@bestats/core/catalog/media-type";
import { PEOPLE_SEARCH_COPY } from "@bestats/core/people/profile-page";
import { MEDIA_OPTIONS } from "@/features/catalog/media-options";
import type { SegmentOption } from "@/ui/native/segment-options";
import { Segments } from "@/ui/native/segments";

/**
 * What Search looks through. People is Search's alone, never a media type, so
 * Home and Library cannot be switched to it (spec 0044, AC-1).
 */
export type SearchSegment = LibraryType | "people";

const SEARCH_OPTIONS: readonly SegmentOption<SearchSegment>[] = [
  ...MEDIA_OPTIONS,
  { value: "people", label: PEOPLE_SEARCH_COPY.segment },
];

/** `MediaSwitch`'s control with People after Games (spec 0044, AC-1). */
export function SearchSwitch({
  value,
  onChange,
}: {
  value: SearchSegment;
  onChange: (next: SearchSegment) => void;
}) {
  return (
    <Segments
      label={PEOPLE_SEARCH_COPY.switchLabel}
      options={SEARCH_OPTIONS}
      value={value}
      onChange={onChange}
      size="extraLarge"
    />
  );
}
