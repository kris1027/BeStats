import type { CatalogRef } from "@bestats/core/search/params";
import { filterByName, isPickerFull } from "@bestats/core/search/picker";

/**
 * The platforms view's rows for a filter text: about 220 of IGDB's
 * platforms narrowed by name; a ticked platform the filter hides stays
 * ticked; once `max` are ticked the others are disabled
 * (prompts/mobile-look-search.md at v0.0.105, decision 3; spec 0029, AC-10).
 *
 * Governed by apps/mobile/AGENTS.md, Styling.
 */
export function platformRows(
  list: readonly CatalogRef[],
  selected: readonly number[],
  max: number,
  filter: string,
) {
  const full = isPickerFull(selected, max);
  return {
    full,
    rows: filterByName(list, filter).map((platform) => {
      const checked = selected.includes(platform.id);
      return { ...platform, checked, disabled: full && !checked };
    }),
  };
}
