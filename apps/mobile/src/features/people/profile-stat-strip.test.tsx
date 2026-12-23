import { render, screen } from "@testing-library/react-native";

import { ProfileHeader } from "./profile-header";
import { ProfileStatStrip } from "./profile-stat-strip";

/** covers: spec 0045, AC-9 and AC-12, the pieces a profile page reuses. */
const ready = {
  kind: "ready",
  counts: {
    followerCount: 10_000,
    followingCount: 0,
    moviesWatched: 12_345,
    episodesWatched: 9999,
    showsTracked: 1,
    gamesFinished: 0,
  },
} as const;

test("draws its own panel only when a page asks for one", async () => {
  const { toJSON, rerender } = await render(<ProfileStatStrip state={ready} />);
  const bare = JSON.stringify(toJSON());
  await rerender(<ProfileStatStrip state={ready} surface />);
  expect(bare).not.toContain("backgroundColor");
  expect(JSON.stringify(toJSON())).toContain("backgroundColor");
  expect(screen.getByText("12.3K")).toBeOnTheScreen();
  expect(screen.getByText("9,999")).toBeOnTheScreen();
});

test("numbers and labels stop growing at the same cap", async () => {
  await render(<ProfileStatStrip state={ready} />);
  const cap = (text: string) =>
    screen.getByText(text).props.maxFontSizeMultiplier;
  expect(cap("Movies")).toBe(1.4);
  expect(cap("12.3K")).toBe(1.4);
  expect(screen.getByText("12.3K").props.numberOfLines).toBe(1);
});

test("the header leaves out a missing line, and counts it could not read", async () => {
  const { rerender } = await render(
    <ProfileHeader username="kris" badge="Private" state={ready} />,
  );
  expect(screen.getByText("10K")).toBeOnTheScreen();
  await rerender(
    <ProfileHeader username="kris" badge="Private" state={{ kind: "error" }} />,
  );
  expect(screen.getByText("Private")).toBeOnTheScreen();
  expect(screen.queryByText("Followers")).toBeNull();
});
