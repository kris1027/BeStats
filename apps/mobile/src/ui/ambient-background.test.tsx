import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react-native";

import {
  AmbientBackground,
  GRAIN_TILE,
  grainTiles,
} from "./ambient-background";

/**
 * covers: prompts/ambient-background.md, R1 to R3 and R5: every screen gets
 * the base, vignette and grain; a title page washes its artwork behind the
 * page and an artless screen draws the glows instead; the layer is hidden
 * from screen readers.
 */

test("the grain tile constant matches the PNG's size", () => {
  const png = readFileSync(
    new URL("../../assets/images/grain.png", import.meta.url),
  );
  // A PNG's IHDR chunk holds the width and height at bytes 16 and 20.
  expect(png.readUInt32BE(16)).toBe(GRAIN_TILE);
  expect(png.readUInt32BE(20)).toBe(GRAIN_TILE);
});

test("grain tiles cover the window with no gap", () => {
  const tiles = grainTiles(400, 500);
  expect(tiles).toHaveLength(3 * 3);
  expect(tiles.at(-1)).toEqual({ x: 2 * GRAIN_TILE, y: 2 * GRAIN_TILE });
});

test("an artless screen draws the glows and no artwork", async () => {
  await render(<AmbientBackground />);
  const layer = screen.getByTestId("ambient-background", {
    includeHiddenElements: true,
  });
  expect(layer.props.accessibilityElementsHidden).toBe(true);
  expect(layer.props.pointerEvents).toBe("none");
  expect(
    screen.getAllByTestId("ambient-grain", { includeHiddenElements: true })
      .length,
  ).toBeGreaterThan(0);
  expect(
    screen.queryByTestId("ambient-wash", { includeHiddenElements: true }),
  ).toBeNull();
  expect(
    screen.getAllByTestId("ambient-glow", { includeHiddenElements: true }),
  ).toHaveLength(2);
});

test("a title page washes its artwork instead of the glows", async () => {
  await render(
    <AmbientBackground artworkUrl="https://image.tmdb.org/t/p/w780/a.jpg" />,
  );
  expect(
    screen.getByTestId("ambient-wash", { includeHiddenElements: true }),
  ).toBeTruthy();
  expect(
    screen.queryAllByTestId("ambient-glow", { includeHiddenElements: true }),
  ).toHaveLength(0);
});
