import type { CatalogRef } from "@bestats/core/search/params";

/** A choice in the sheet: its value, its words and its screen reader name. */
export type FilterOption<T> = { value: T; label: string; a11y?: string };

/**
 * Everything the native filters sheet draws, worked out once in
 * `features/search/filters-sheet.tsx` so the iOS and Android views only lay it
 * out (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 9).
 */
export type FiltersModel = {
  visible: boolean;
  onClose: () => void;
  view: "filters" | "platforms";
  onOpenPlatforms: () => void;
  onBack: () => void;
  genres:
    | { state: "loading" }
    | { state: "failed"; message: string }
    | {
        state: "ready";
        items: {
          id: number;
          name: string;
          selected: boolean;
          disabled: boolean;
        }[];
      };
  onToggleGenre: (id: number) => void;
  /** Present on a games search only. */
  platforms: {
    /** "Platforms (2)" or "Any platform". */
    summary: string;
    failedMessage: string | null;
    /** IGDB's platforms, `undefined` while they load, `null` when they failed. */
    list: readonly CatalogRef[] | null | undefined;
    selected: readonly number[];
    max: number;
    onToggle: (id: number) => void;
    /** The platforms view's name filter, empty each time the view opens. */
    filter: string;
    onFilter: (next: string) => void;
  } | null;
  year: string;
  years: FilterOption<string>[];
  onYear: (value: string) => void;
  rating: string;
  ratings: FilterOption<string>[];
  onRating: (value: string) => void;
  /** The vote floor line under a chosen minimum rating. */
  ratingNote: string | null;
  canClear: boolean;
  onClear: () => void;
};

/** The Any choice's value in the year and rating pickers. */
export const ANY = "any";
