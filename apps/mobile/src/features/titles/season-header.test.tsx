import { render, screen } from "@testing-library/react-native";
import { SeasonHeader } from "@/features/titles/season-header";

/**
 * covers: prompts/mobile-verify-findings.md AC-3. A season with no poster
 * shows the season list's plate with its code, hidden from screen readers
 * since the heading already names the season; one with a poster keeps it.
 */
test("a season with no poster shows its code plate", async () => {
  await render(
    <SeasonHeader
      showName="Severance"
      name="Season 3"
      seasonNumber={3}
      posterUrl={null}
      meta={[]}
    />,
  );

  expect(screen.getByRole("header", { name: "Season 3" })).toBeOnTheScreen();
  expect(screen.queryByText("S03")).toBeNull();
  expect(screen.getByText("S03", { includeHiddenElements: true })).toBeTruthy();
  expect(screen.queryByLabelText("Season 3 poster")).toBeNull();
});

test("a season with a poster shows the poster, not the plate", async () => {
  await render(
    <SeasonHeader
      showName="Severance"
      name="Season 1"
      seasonNumber={1}
      posterUrl="https://image.tmdb.org/t/p/original/season1.jpg"
      meta={["2022", "9 episodes"]}
    />,
  );

  expect(screen.getByLabelText("Season 1 poster")).toBeOnTheScreen();
  expect(screen.queryByText("S01", { includeHiddenElements: true })).toBeNull();
});
