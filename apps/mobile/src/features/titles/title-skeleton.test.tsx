import { render, screen } from "@testing-library/react-native";
import { HeaderHeightContext } from "expo-router/react-navigation";
import { Dimensions, StyleSheet } from "react-native";
import { heroArtworkHeight } from "@/lib/images";
import { LoadingState } from "@/ui/centered-state";
import { TitleSkeleton } from "./title-skeleton";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  useCanGoBack: () => false,
}));

/**
 * covers: prompts/title-skeleton.md, AC-3 (the Immersive shape, announced
 * once, hidden from screen readers, one pill per status button)
 */

async function renderSkeleton(controls: number | readonly string[]) {
  await render(
    <HeaderHeightContext value={100}>
      <LoadingState label="Loading the movie">
        <TitleSkeleton controls={controls} />
      </LoadingState>
    </HeaderHeightContext>,
  );
}

test("a title page loads behind its hero shaped skeleton, announced once", async () => {
  await renderSkeleton(2);
  expect(screen.getAllByRole("progressbar")).toHaveLength(1);
  expect(screen.getByLabelText("Loading the movie")).toBeOnTheScreen();
  const skeletons = screen.getAllByTestId("skeleton", {
    includeHiddenElements: true,
  });
  for (const skeleton of skeletons) expect(skeleton).not.toBeVisible();
  // The artwork block is the hero's height, so the loaded hero lands on it.
  expect(
    screen.getByTestId("title-skeleton-artwork", {
      includeHiddenElements: true,
    }),
  ).toHaveStyle({
    height: heroArtworkHeight(Dimensions.get("window").width),
  });
});

test.each([
  [1, "a show"],
  [2, "a movie"],
])("draws %i full width status button pills for %s", async (controls) => {
  await renderSkeleton(controls);
  const row = screen.getByTestId("title-skeleton-controls", {
    includeHiddenElements: true,
  });
  expect(
    screen
      .getAllByTestId("skeleton", { includeHiddenElements: true })
      .filter((node) => row.children.includes(node)),
  ).toHaveLength(controls);
});

test("a game's pills share the row by label length, as its buttons do", async () => {
  await renderSkeleton(["Want to play", "Playing", "Finished"]);
  const row = screen.getByTestId("title-skeleton-controls", {
    includeHiddenElements: true,
  });
  const pills = screen
    .getAllByTestId("skeleton", { includeHiddenElements: true })
    .filter((node) => row.children.includes(node));
  expect(pills).toHaveLength(3);
  const grow = pills.map(
    (pill) => StyleSheet.flatten(pill.props.style).flexGrow,
  );
  expect(grow[0]).toBeGreaterThan(grow[2] ?? 0);
  expect(grow[2]).toBeGreaterThan(grow[1] ?? 0);
});
