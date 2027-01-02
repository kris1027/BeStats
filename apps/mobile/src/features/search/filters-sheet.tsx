import { CATALOG_SOURCES } from "@bestats/core/catalog/media-type";
import { SEARCH_CATALOGS } from "@bestats/core/search/catalogs";
import {
  GAME_MIN_RATING_COUNT,
  MIN_VOTE_COUNT,
  RATING_STEPS,
  type RatingStep,
} from "@bestats/core/search/constants";
import { pickerUnavailable } from "@bestats/core/search/messages";
import { minYear, type SearchParams } from "@bestats/core/search/params";
import { isPickerFull } from "@bestats/core/search/picker";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import {
  catalogKeys,
  fetchGenres,
  fetchPlatforms,
} from "@/features/catalog/catalog";

import { ANY, type FiltersModel } from "@/features/search/native/filters-model";
import { NativeFiltersSheet } from "@/features/search/native/filters-sheet";
import { updateMessage } from "@/lib/api";

type Filters = Pick<
  SearchParams,
  "genreIds" | "platformIds" | "year" | "rating"
>;

/**
 * No filter beyond the title query: what the sheet's Clear filters sets.
 * Counts and clearing include platforms (AGENTS.md section 10;
 * prompts/mobile-look-search.md at v0.0.105, decision 6).
 */
const NO_FILTERS: Filters = {
  genreIds: [],
  platformIds: [],
  year: null,
  rating: null,
};

type Props = {
  visible: boolean;
  params: SearchParams;
  /** The current UTC year, so the year range moves on New Year's Day. */
  currentYear: number;
  onChange: (next: Filters) => void;
  onClose: () => void;
};

/**
 * The web filter bar's Genres, Platforms (games only), Year and minimum
 * rating as the system's sheet (AGENTS.md section 10;
 * prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 9): a native
 * grouped list on iOS, Material on Android. This component owns the rules
 * (choices from core, `/api/v1/genres` and `/api/v1/platforms`, the caps,
 * Clear filters) and hands `native/filters-sheet` a `FiltersModel` to draw.
 * Platforms opens a second view inside the same sheet. A failed genre or
 * platform list leaves its picker unavailable and the rest working, as the
 * web does (spec 0029, AC-11).
 */
export function FiltersSheet({
  visible,
  params,
  currentYear,
  onChange,
  onClose,
}: Props) {
  const source = CATALOG_SOURCES[params.type];
  const genres = useQuery({
    queryKey: catalogKeys.genres(params.type),
    queryFn: () => fetchGenres(params.type),
    enabled: visible,
    staleTime: 24 * 60 * 60 * 1000,
  });
  const games = params.type === "game";
  const platforms = useQuery({
    queryKey: catalogKeys.platforms(),
    queryFn: fetchPlatforms,
    enabled: visible && games,
    staleTime: 24 * 60 * 60 * 1000,
  });
  const [view, setView] = useState<"filters" | "platforms">("filters");
  const [platformFilter, setPlatformFilter] = useState("");
  // A sheet opens on its filters with an empty platform filter, whatever it
  // was closed on. Reset during render, never in an effect, which would
  // commit a frame of the old view (apps/mobile/AGENTS.md, `src/lib`).
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (!visible) {
      setView("filters");
      setPlatformFilter("");
    }
  }
  function showView(next: "filters" | "platforms") {
    setView(next);
    setPlatformFilter("");
  }
  const cap = SEARCH_CATALOGS[params.type].maxFilterIds;

  const current: Filters = {
    genreIds: params.genreIds,
    platformIds: params.platformIds,
    year: params.year,
    rating: params.rating,
  };

  function toggled(list: readonly number[], id: number): number[] {
    return list.includes(id)
      ? list.filter((value) => value !== id)
      : [...list, id].sort((a, b) => a - b);
  }

  const years: FiltersModel["years"] = [{ value: ANY, label: "Any year" }];
  for (let year = currentYear + 1; year >= minYear(params.type); year--) {
    years.push({ value: String(year), label: String(year) });
  }
  const ratings: FiltersModel["ratings"] = [
    { value: ANY, label: `Any ${source} rating` },
    ...RATING_STEPS.map((rating) => ({
      value: String(rating),
      label: `${rating}+`,
      a11y: `${source} rating ${rating} or more`,
    })),
  ];

  const model: FiltersModel = {
    visible,
    onClose,
    view,
    onOpenPlatforms: () => showView("platforms"),
    onBack: () => showView("filters"),
    genres: genres.isPending
      ? { state: "loading" }
      : genres.isError
        ? {
            state: "failed",
            message: updateMessage(genres.error) ?? pickerUnavailable("Genres"),
          }
        : {
            state: "ready",
            items: genres.data.genres.map((genre) => {
              const selected = current.genreIds.includes(genre.id);
              return {
                id: genre.id,
                name: genre.name,
                selected,
                disabled: !selected && isPickerFull(current.genreIds, cap),
              };
            }),
          },
    onToggleGenre: (id) =>
      onChange({ ...current, genreIds: toggled(current.genreIds, id) }),
    platforms: games
      ? {
          summary:
            current.platformIds.length > 0
              ? `Platforms (${current.platformIds.length})`
              : "Any platform",
          failedMessage: platforms.isError
            ? (updateMessage(platforms.error) ?? pickerUnavailable("Platforms"))
            : null,
          list: platforms.isError ? null : platforms.data?.platforms,
          selected: current.platformIds,
          max: SEARCH_CATALOGS.game.maxFilterIds ?? Infinity,
          filter: platformFilter,
          onFilter: setPlatformFilter,
          onToggle: (id) =>
            onChange({
              ...current,
              platformIds: toggled(current.platformIds, id),
            }),
        }
      : null,
    year: current.year === null ? ANY : String(current.year),
    years,
    onYear: (value) =>
      onChange({ ...current, year: value === ANY ? null : Number(value) }),
    rating: current.rating === null ? ANY : String(current.rating),
    ratings,
    onRating: (value) =>
      onChange({
        ...current,
        rating: value === ANY ? null : (Number(value) as RatingStep),
      }),
    ratingNote:
      current.rating === null
        ? null
        : games
          ? `Only games with at least ${GAME_MIN_RATING_COUNT} IGDB ratings`
          : `Only titles with at least ${MIN_VOTE_COUNT} TMDB votes`,
    canClear:
      current.genreIds.length > 0 ||
      current.platformIds.length > 0 ||
      current.year !== null ||
      current.rating !== null,
    onClear: () => onChange(NO_FILTERS),
  };

  return <NativeFiltersSheet model={model} />;
}
