import type { CatalogRef } from "@bestats/core/search/params";
import { render, screen, userEvent } from "@testing-library/react-native";
import { useState } from "react";

import { ANY, type FiltersModel } from "./filters-model";
import { NativeFiltersSheet } from "./filters-sheet";

/**
 * covers: prompts/mobile-look-search.md at v0.0.105, decision 3 and AC-4 (the web's
 * platforms list: the filter box, hidden ticks kept, the cap, and the
 * `No platforms match` and `Platforms unavailable` copy), drawn by the
 * native sheet's platforms view
 * (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 9)
 */
const PLATFORMS = [
  { id: 6, name: "PC (Microsoft Windows)" },
  { id: 130, name: "Nintendo Switch" },
  { id: 167, name: "PlayStation 5" },
];

function platformsModel(
  list: readonly CatalogRef[] | null,
  selected: readonly number[],
  max: number,
  onToggle: (id: number) => void,
  filter = "",
  onFilter: (next: string) => void = () => {},
): FiltersModel {
  return {
    visible: true,
    onClose: () => {},
    view: "platforms",
    onOpenPlatforms: () => {},
    onBack: () => {},
    genres: { state: "loading" },
    onToggleGenre: () => {},
    platforms: {
      summary: "Any platform",
      failedMessage: list === null ? "Platforms unavailable" : null,
      list,
      selected,
      max,
      onToggle,
      filter,
      onFilter,
    },
    year: ANY,
    years: [],
    onYear: () => {},
    rating: ANY,
    ratings: [],
    onRating: () => {},
    ratingNote: null,
    canClear: false,
    onClear: () => {},
  };
}

function Harness({ max = 20 }: { max?: number }) {
  const [selected, setSelected] = useState<number[]>([]);
  const [filter, setFilter] = useState("");
  return (
    <NativeFiltersSheet
      model={platformsModel(
        PLATFORMS,
        selected,
        max,
        (id) =>
          setSelected((current) =>
            current.includes(id)
              ? current.filter((value) => value !== id)
              : [...current, id],
          ),
        filter,
        setFilter,
      )}
    />
  );
}

test("the filter narrows by name and a hidden tick stays ticked", async () => {
  const user = userEvent.setup();
  await render(<Harness />);
  await user.press(screen.getByRole("checkbox", { name: "Nintendo Switch" }));
  await user.type(screen.getByLabelText("Filter platforms"), "play");
  expect(
    screen.queryByRole("checkbox", { name: "Nintendo Switch" }),
  ).toBeNull();
  expect(
    screen.getByRole("checkbox", { name: "PlayStation 5" }),
  ).toBeOnTheScreen();
  await user.clear(screen.getByLabelText("Filter platforms"));
  expect(
    screen.getByRole("checkbox", { name: "Nintendo Switch" }),
  ).toBeChecked();
});

test("says so when the filter keeps none", async () => {
  const user = userEvent.setup();
  await render(<Harness />);
  await user.type(screen.getByLabelText("Filter platforms"), "amiga");
  expect(screen.getByText("No platforms match")).toBeOnTheScreen();
});

test("at the cap the unticked rows are disabled and Up to N says why", async () => {
  const user = userEvent.setup();
  await render(<Harness max={1} />);
  await user.press(screen.getByRole("checkbox", { name: "PlayStation 5" }));
  expect(screen.getByText("Up to 1")).toBeOnTheScreen();
  expect(
    screen.getByRole("checkbox", { name: "Nintendo Switch" }),
  ).toBeDisabled();
  expect(
    screen.getByRole("checkbox", { name: "PlayStation 5" }),
  ).not.toBeDisabled();
});

test("a failed list reads Platforms unavailable, never an empty list", async () => {
  await render(
    <NativeFiltersSheet model={platformsModel(null, [], 20, () => {})} />,
  );
  expect(screen.getByText("Platforms unavailable")).toBeOnTheScreen();
  expect(screen.queryByText("No platforms match")).toBeNull();
});
