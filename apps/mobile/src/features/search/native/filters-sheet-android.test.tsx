import { render, screen, userEvent } from "@testing-library/react-native";

import { ANY, type FiltersModel } from "./filters-model";
import { NativeFiltersSheet } from "./filters-sheet.android";

/**
 * covers: docs/specs/0041-native-android-sheets/index.md, AC-6 and AC-7 (the
 * Android platforms view: back steps out of it rather than closing the sheet,
 * each platform reads as one named checkbox, the back button reads only its
 * name, and the cap disables the rest)
 */
const PLATFORMS = [
  { id: 6, name: "PC (Microsoft Windows)" },
  { id: 130, name: "Nintendo Switch" },
  { id: 167, name: "PlayStation 5" },
];

function model(overrides: Partial<FiltersModel> = {}): FiltersModel {
  return {
    visible: true,
    onClose: jest.fn(),
    view: "platforms",
    onOpenPlatforms: jest.fn(),
    onBack: jest.fn(),
    genres: { state: "ready", items: [] },
    onToggleGenre: jest.fn(),
    platforms: {
      summary: "Any platform",
      failedMessage: null,
      list: PLATFORMS,
      selected: [130],
      max: 2,
      onToggle: jest.fn(),
      filter: "",
      onFilter: jest.fn(),
    },
    year: ANY,
    years: [{ value: ANY, label: "Any year" }],
    onYear: jest.fn(),
    rating: ANY,
    ratings: [{ value: ANY, label: "Any IGDB rating" }],
    onRating: jest.fn(),
    ratingNote: null,
    canClear: false,
    onClear: jest.fn(),
    ...overrides,
  };
}

test("dismissing the platforms view steps back to the filters, not out of the sheet", async () => {
  const user = userEvent.setup();
  const sheet = model();
  await render(<NativeFiltersSheet model={sheet} />);

  await user.press(screen.getByRole("button", { name: "Dismiss sheet" }));

  expect(sheet.onBack).toHaveBeenCalledTimes(1);
  expect(sheet.onClose).not.toHaveBeenCalled();
});

test("dismissing the filters view closes the sheet", async () => {
  const user = userEvent.setup();
  const sheet = model({ view: "filters" });
  await render(<NativeFiltersSheet model={sheet} />);

  await user.press(screen.getByRole("button", { name: "Dismiss sheet" }));

  expect(sheet.onClose).toHaveBeenCalledTimes(1);
  expect(sheet.onBack).not.toHaveBeenCalled();
});

test("the back button reads only its name", async () => {
  await render(<NativeFiltersSheet model={model()} />);

  expect(
    screen.getByRole("button", { name: "Back to filters" }),
  ).toBeOnTheScreen();
  expect(screen.queryByText("‹")).toBeNull();
});

test("each platform row is one checkbox named by its platform", async () => {
  const user = userEvent.setup();
  const sheet = model();
  await render(<NativeFiltersSheet model={sheet} />);

  expect(
    screen.getByRole("checkbox", { name: "Nintendo Switch", checked: true }),
  ).toBeOnTheScreen();
  await user.press(screen.getByRole("checkbox", { name: "PlayStation 5" }));

  expect(sheet.platforms?.onToggle).toHaveBeenCalledWith(167);
  // The drawn box is not a second, nameless checkbox.
  expect(screen.getAllByRole("checkbox")).toHaveLength(PLATFORMS.length);
});

test("at the cap the unpicked rows disable and the hint shows", async () => {
  const base = model();
  const platforms = base.platforms;
  if (!platforms) throw new Error("a games model has platforms");
  await render(
    <NativeFiltersSheet
      model={{ ...base, platforms: { ...platforms, selected: [6, 130] } }}
    />,
  );

  expect(screen.getByText("Up to 2")).toBeOnTheScreen();
  expect(
    screen.getByRole("checkbox", { name: "PlayStation 5" }),
  ).toBeDisabled();
  expect(
    screen.getByRole("checkbox", { name: "Nintendo Switch" }),
  ).toBeEnabled();
});

test("the Platforms row reads its summary without the › glyph", async () => {
  const user = userEvent.setup();
  const sheet = model({ view: "filters" });
  await render(<NativeFiltersSheet model={sheet} />);

  await user.press(screen.getByRole("button", { name: "Any platform" }));

  expect(sheet.onOpenPlatforms).toHaveBeenCalledTimes(1);
});

describe("the filters view", () => {
  const filters = (overrides: Partial<FiltersModel> = {}) =>
    model({
      view: "filters",
      genres: {
        state: "ready",
        items: [
          { id: 28, name: "Action", selected: true, disabled: false },
          { id: 35, name: "Comedy", selected: false, disabled: false },
          { id: 99, name: "Documentary", selected: false, disabled: true },
        ],
      },
      year: "2024",
      years: [
        { value: ANY, label: "Any year" },
        { value: "2024", label: "2024" },
      ],
      rating: ANY,
      ratings: [
        { value: ANY, label: "Any rating" },
        { value: "7", label: "7+", a11y: "TMDB rating 7 or more" },
      ],
      ...overrides,
    });

  test("a closed sheet draws nothing", async () => {
    await render(<NativeFiltersSheet model={filters({ visible: false })} />);

    expect(screen.queryByText("Filters")).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  test("genre chips read their name and picked state, and a tap toggles one", async () => {
    const user = userEvent.setup();
    const sheet = filters();
    await render(<NativeFiltersSheet model={sheet} />);

    expect(
      screen.getByRole("checkbox", { name: "Action", checked: true }),
    ).toBeOnTheScreen();
    await user.press(
      screen.getByRole("checkbox", { name: "Comedy", checked: false }),
    );

    expect(sheet.onToggleGenre).toHaveBeenCalledWith(35);
  });

  test("a disabled genre chip refuses a tap", async () => {
    const user = userEvent.setup();
    const sheet = filters();
    await render(<NativeFiltersSheet model={sheet} />);

    const chip = screen.getByRole("checkbox", { name: "Documentary" });
    expect(chip).toBeDisabled();
    await user.press(chip);

    expect(sheet.onToggleGenre).not.toHaveBeenCalled();
  });

  test("genres show a loading state, then a failure message", async () => {
    const { rerender } = await render(
      <NativeFiltersSheet model={filters({ genres: { state: "loading" } })} />,
    );
    expect(screen.getByLabelText("Loading")).toBeOnTheScreen();

    await rerender(
      <NativeFiltersSheet
        model={filters({
          genres: { state: "failed", message: "Genres unavailable" },
        })}
      />,
    );
    expect(screen.getByText("Genres unavailable")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Loading")).toBeNull();
  });

  test("the year chip for the current value is checked and a tap picks another", async () => {
    const user = userEvent.setup();
    const sheet = filters();
    await render(<NativeFiltersSheet model={sheet} />);

    expect(
      screen.getByRole("checkbox", { name: "2024", checked: true }),
    ).toBeOnTheScreen();
    await user.press(screen.getByRole("checkbox", { name: "Any year" }));

    expect(sheet.onYear).toHaveBeenCalledWith(ANY);
  });

  test("a rating chip reads its spoken name once and picks its value", async () => {
    const user = userEvent.setup();
    const sheet = filters();
    await render(<NativeFiltersSheet model={sheet} />);

    // AC-7: "TMDB rating 7 or more", not that and then "7+".
    await user.press(
      screen.getByRole("checkbox", {
        name: "TMDB rating 7 or more",
        checked: false,
      }),
    );

    expect(sheet.onRating).toHaveBeenCalledWith("7");
  });

  test("the rating note shows only when the model has one", async () => {
    const { rerender } = await render(<NativeFiltersSheet model={filters()} />);
    expect(screen.queryByText(/votes/)).toBeNull();

    await rerender(
      <NativeFiltersSheet
        model={filters({ ratingNote: "Titles with at least 200 votes" })}
      />,
    );
    expect(
      screen.getByText("Titles with at least 200 votes"),
    ).toBeOnTheScreen();
  });

  test("Clear filters is disabled with nothing to clear", async () => {
    await render(<NativeFiltersSheet model={filters({ canClear: false })} />);

    expect(
      screen.getByRole("button", { name: "Clear filters" }),
    ).toBeDisabled();
  });

  test("Clear filters resets when there is something to clear", async () => {
    const user = userEvent.setup();
    const sheet = filters({ canClear: true });
    await render(<NativeFiltersSheet model={sheet} />);

    await user.press(screen.getByRole("button", { name: "Clear filters" }));

    expect(sheet.onClear).toHaveBeenCalledTimes(1);
  });

  test("Done closes the sheet", async () => {
    const user = userEvent.setup();
    const sheet = filters();
    await render(<NativeFiltersSheet model={sheet} />);

    await user.press(screen.getByRole("button", { name: "Done" }));

    expect(sheet.onClose).toHaveBeenCalledTimes(1);
  });

  test("a movie or show search has no Platforms section", async () => {
    await render(<NativeFiltersSheet model={filters({ platforms: null })} />);

    expect(screen.getByText("Filters")).toBeOnTheScreen();
    expect(screen.queryByText("Platforms")).toBeNull();
    expect(screen.queryByRole("button", { name: "Any platform" })).toBeNull();
  });

  test("when platforms failed, the section says so and offers no row", async () => {
    const base = filters();
    const platforms = base.platforms;
    if (!platforms) throw new Error("a games model has platforms");
    await render(
      <NativeFiltersSheet
        model={{
          ...base,
          platforms: { ...platforms, failedMessage: "Platforms unavailable" },
        }}
      />,
    );

    expect(screen.getByText("Platforms unavailable")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Any platform" })).toBeNull();
  });
});

describe("the platforms view", () => {
  const withPlatforms = (
    changes: Partial<NonNullable<FiltersModel["platforms"]>>,
  ) => {
    const base = model();
    const platforms = base.platforms;
    if (!platforms) throw new Error("a games model has platforms");
    return { ...base, platforms: { ...platforms, ...changes } };
  };

  test("the title reads Platforms and the back button steps back", async () => {
    const user = userEvent.setup();
    const sheet = model();
    await render(<NativeFiltersSheet model={sheet} />);

    expect(screen.getByText("Platforms")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Back to filters" }));

    expect(sheet.onBack).toHaveBeenCalledTimes(1);
    expect(sheet.onClose).not.toHaveBeenCalled();
  });

  test("Done closes the whole sheet from the platforms view", async () => {
    const user = userEvent.setup();
    const sheet = model();
    await render(<NativeFiltersSheet model={sheet} />);

    await user.press(screen.getByRole("button", { name: "Done" }));

    expect(sheet.onClose).toHaveBeenCalledTimes(1);
    expect(sheet.onBack).not.toHaveBeenCalled();
  });

  test("shows a loading state while the platforms load", async () => {
    await render(
      <NativeFiltersSheet model={withPlatforms({ list: undefined })} />,
    );

    expect(screen.getByLabelText("Loading")).toBeOnTheScreen();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  test("shows the failure message when the platforms failed", async () => {
    await render(
      <NativeFiltersSheet
        model={withPlatforms({
          list: null,
          failedMessage: "Platforms unavailable",
        })}
      />,
    );

    expect(screen.getByText("Platforms unavailable")).toBeOnTheScreen();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  test("typing in the name search reports the text", async () => {
    const user = userEvent.setup();
    const sheet = model();
    await render(<NativeFiltersSheet model={sheet} />);

    await user.type(screen.getByLabelText("Filter platforms"), "switch");

    expect(sheet.platforms?.onFilter).toHaveBeenLastCalledWith("switch");
  });

  test("the name search narrows the rows", async () => {
    await render(
      <NativeFiltersSheet model={withPlatforms({ filter: "switch" })} />,
    );

    expect(
      screen.getByRole("checkbox", { name: "Nintendo Switch" }),
    ).toBeOnTheScreen();
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
  });

  test("a search with no match says so", async () => {
    await render(
      <NativeFiltersSheet model={withPlatforms({ filter: "zzz" })} />,
    );

    expect(screen.getByText("No platforms match")).toBeOnTheScreen();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  test("below the cap no hint shows and every row is enabled", async () => {
    await render(<NativeFiltersSheet model={model()} />);

    expect(screen.queryByText("Up to 2")).toBeNull();
    for (const row of screen.getAllByRole("checkbox")) {
      expect(row).toBeEnabled();
    }
  });

  test("a row past the cap refuses a tap", async () => {
    const user = userEvent.setup();
    const sheet = withPlatforms({ selected: [6, 130] });
    await render(<NativeFiltersSheet model={sheet} />);

    await user.press(screen.getByRole("checkbox", { name: "PlayStation 5" }));

    expect(sheet.platforms.onToggle).not.toHaveBeenCalled();
  });
});
