import type { V1ProfileLibraryEntry } from "@bestats/core/api/v1/people";
import type { LibraryPageKey } from "@bestats/core/catalog/library-list";
import { screen, userEvent, within } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";

import { ProfileLibraryCard } from "@/features/people/profile-library-card";
import { ANNA_MOVIE } from "@/test-utils/people-fixtures";

/** covers: spec 0044, AC-7, what a card on a profile opens and says. */
async function draw(
  entry: V1ProfileLibraryEntry,
  page: LibraryPageKey = "watched",
) {
  await renderRouter(
    {
      index: () => (
        <ProfileLibraryCard entry={entry} page={page} own={false} width={110} />
      ),
      "movies/[id]": () => null,
    },
    { initialUrl: "/" },
  );
}

it("offers no action of its own on someone else's title", async () => {
  await draw(ANNA_MOVIE);
  const card = screen.getByRole("link", { name: "The Matrix, Their score 9" });
  expect(card.props.accessibilityActions).toEqual([]);
  expect(screen.queryAllByRole("button")).toEqual([]);
});

it("keeps a failed card's score and still opens the title", async () => {
  await draw({ ...ANNA_MOVIE, card: null });
  const card = screen.getByRole("link", {
    name: "Couldn't load this title, Their score 9",
  });
  await userEvent.press(
    within(card).getAllByText("Couldn't load this title")[0],
  );
  expect(screen).toHavePathname("/movies/603");
});

it("opens nothing for a title the catalog no longer has", async () => {
  await draw({ ...ANNA_MOVIE, card: { kind: "missing" } });
  const card = screen.getByLabelText("Title unavailable");
  expect(screen.queryByRole("link")).toBeNull();
  await userEvent.press(within(card).getAllByText("Title unavailable")[0]);
  expect(screen).toHavePathname("/");
});

it("puts an Upcoming show's episode under its name", async () => {
  await draw(
    {
      type: "tv",
      id: 1399,
      path: "/shows/1399",
      rating: 7.25,
      card: {
        kind: "title",
        name: "Dark",
        posterUrl: null,
        place: {
          page: "upcoming",
          airDate: "2999-01-02",
          next: { season: 2, episode: 5 },
        },
      },
    },
    "upcoming",
  );
  expect(screen.getByText("S02E05")).toBeOnTheScreen();
  expect(
    screen.getByRole("link", { name: /^Dark, .*Their show rating 7\.3/ }),
  ).toBeOnTheScreen();
});
