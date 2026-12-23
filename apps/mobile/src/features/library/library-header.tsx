import type { V1Library } from "@bestats/core/api/v1/library";
import {
  LIBRARY_CLASSIFY_LIMIT,
  type LibraryPageKey,
  libraryPageName,
  libraryPages,
} from "@bestats/core/catalog/library-list";
import type { LibraryType } from "@bestats/core/catalog/media-type";
import {
  LIBRARY_NOTES,
  RETRY_ACTION_LABEL,
} from "@bestats/core/tracking/messages";
import { View } from "react-native";
import { GRID } from "@/ui/grid-layout";
import { PlatformButton } from "@/ui/native/platform-button";
import { Segments } from "@/ui/native/segments";
import { Text } from "@/ui/text";

/**
 * The type's pages as the platform's segmented control, core's pages by
 * core's names (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision
 * 6), at the default `regular` size (about 31pt) so it reads as a quiet
 * level below the `extraLarge` media switch: the owner's written exception
 * to the 44pt rule (AGENTS.md section 3) for this one control, 2026-11-29.
 */
function PageSegments({
  type,
  page,
  onSelect,
}: {
  type: LibraryType;
  page: LibraryPageKey;
  onSelect: (next: LibraryPageKey) => void;
}) {
  const options = libraryPages(type).map((key) => ({
    value: key,
    label: libraryPageName(key, type),
  }));
  return (
    <View style={{ paddingHorizontal: GRID.gutter }}>
      <Segments
        label="Library page"
        options={options}
        value={page}
        onChange={onSelect}
      />
    </View>
  );
}

/**
 * The list's header: the page segments, then the web's notes on the first
 * page, the classify cap and the titles the catalog failed to place, with
 * Retry (AGENTS.md section 9: placement is the server's; section 11: a
 * failure shows visibly).
 *
 * A profile page draws it too, so the pages and notes cannot drift apart
 * (spec 0044, AC-5, AC-6); it passes its own `checked`, since the Library's
 * says "your".
 */
export function LibraryHeader({
  type,
  page,
  first,
  onSelect,
  onRetry,
  checked = LIBRARY_NOTES.checked,
}: {
  type: LibraryType;
  page: LibraryPageKey;
  first: Pick<V1Library, "capped" | "failedCount"> | undefined;
  onSelect: (next: LibraryPageKey) => void;
  onRetry: () => void;
  checked?: (limit: number, type: LibraryType) => string;
}) {
  return (
    <View className="gap-3 pb-2">
      <PageSegments type={type} page={page} onSelect={onSelect} />
      {first?.capped ? (
        <Text className="px-4 text-sm text-text-secondary">
          {checked(LIBRARY_CLASSIFY_LIMIT, type)}
        </Text>
      ) : null}
      {first && first.failedCount > 0 ? (
        <View
          accessibilityRole="alert"
          className="flex-row flex-wrap items-center gap-3 px-4"
        >
          <Text className="text-sm text-text-secondary">
            {LIBRARY_NOTES.failed(first.failedCount, type)}
          </Text>
          <PlatformButton label={RETRY_ACTION_LABEL} onPress={onRetry} />
        </View>
      ) : null}
    </View>
  );
}
