import { communityRatingColor } from "@bestats/core/rating-scale";
import { render, screen } from "@testing-library/react-native";
import { processColor } from "react-native";
import { tokenColor } from "@/ui/theme/token-vars";
import { ringShare, SCORE_RING_SIZES, ScoreRing } from "./score-ring";

/** react-native-svg keeps a colour as its processed ARGB number. */
function svgColor(name: Parameters<typeof tokenColor>[0]) {
  return svgHex(tokenColor(name));
}

function svgHex(color: string) {
  return { type: 0, payload: processColor(color) };
}

/**
 * covers: prompts/score-ring-everywhere.md, decisions 1 to 3 and 6: one ring
 * in four sizes, the red to green scale for a community rating
 * (prompts/community-rating-scale.md) and cyan for the user's own,
 * filled to the full precision share of 10, and an outline for no value.
 */

test("fills to the score's share of 10, clamped", () => {
  expect(ringShare(7.44)).toBeCloseTo(0.744);
  expect(ringShare(null)).toBe(0);
  expect(ringShare(12)).toBe(1);
  expect(ringShare(-1)).toBe(0);
});

test.each(Object.keys(SCORE_RING_SIZES) as (keyof typeof SCORE_RING_SIZES)[])(
  "draws the %s size at its own width",
  async (size) => {
    await render(<ScoreRing value={8} tone="personal" text="8" size={size} />);
    const { ring } = SCORE_RING_SIZES[size];
    expect(screen.getByTestId("score-ring")).toHaveStyle({
      width: ring,
      height: ring,
    });
  },
);

test("a community ring takes the scale's colour and a personal ring is cyan", async () => {
  await render(
    <>
      <ScoreRing value={7.4} tone="community" text="7.4" size="card" />
      <ScoreRing value={8} tone="personal" text="8" size="card" />
    </>,
  );
  const [community, personal] = screen.getAllByTestId("score-ring-arc");
  expect(community?.props.stroke).toEqual(svgHex(communityRatingColor(7.4)));
  expect(personal?.props.stroke).toEqual(svgColor("color-score-personal"));
  expect(screen.getByText("7.4")).toBeOnTheScreen();
});

test("no value draws the outline alone, never a zero arc", async () => {
  await render(<ScoreRing value={null} tone="personal" text="+" />);
  expect(screen.queryByTestId("score-ring-arc")).toBeNull();
  expect(screen.getByText("+")).toBeOnTheScreen();
});

test("only a ring over artwork carries the opaque plate", async () => {
  await render(
    <>
      <ScoreRing value={7} tone="community" text="7.0" size="card" plate />
      <ScoreRing value={7} tone="community" text="7.0" size="inline" />
    </>,
  );
  expect(screen.getAllByTestId("score-ring-plate")).toHaveLength(1);
  expect(screen.getByTestId("score-ring-plate").props.fill).toEqual(
    svgColor("color-glass-plate"),
  );
});

test("the key size prints no number", async () => {
  await render(
    <ScoreRing value={6.7} tone="community" text="6.7" size="key" />,
  );
  expect(screen.queryByText("6.7")).toBeNull();
});

test("a low and a high community rating draw different colours", async () => {
  await render(
    <>
      <ScoreRing value={3} tone="community" text="3.0" size="card" />
      <ScoreRing value={9} tone="community" text="9.0" size="card" />
    </>,
  );
  const [low, high] = screen.getAllByTestId("score-ring-arc");
  expect(low?.props.stroke).toEqual(svgColor("color-rating-low"));
  expect(high?.props.stroke).toEqual(svgColor("color-rating-high"));
});
