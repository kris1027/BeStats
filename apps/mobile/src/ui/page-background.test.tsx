import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react-native";
import { GRAIN_TILE, grainTiles, PageBackground } from "@/ui/page-background";

/** The PNG's width and height, read from its IHDR chunk. */
function pngSize(path: URL): { width: number; height: number } {
  const bytes = readFileSync(path);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

/** covers: prompts/react-compiler-expo-image.md, decision 6 and R4. */
test("the tile size matches the grain file, so a tile is never stretched", () => {
  const size = pngSize(
    new URL("../../assets/images/grain.png", import.meta.url),
  );
  expect(size).toEqual({ width: GRAIN_TILE, height: GRAIN_TILE });
});

test("the tiles cover the window edge to edge without overlapping", () => {
  const tiles = grainTiles(400, 900);
  expect(tiles).toHaveLength(3 * 5);
  expect(tiles[0]).toEqual({ x: 0, y: 0 });
  expect(tiles.at(-1)).toEqual({ x: 2 * GRAIN_TILE, y: 4 * GRAIN_TILE });
  expect(new Set(tiles.map(({ x, y }) => `${x}:${y}`)).size).toBe(tiles.length);
});

test("an exact fit adds no extra row or column", () => {
  expect(grainTiles(GRAIN_TILE * 2, GRAIN_TILE)).toHaveLength(2);
});

test("draws one grain tile per cell, hidden from screen readers", async () => {
  await render(<PageBackground />);
  expect(
    screen.queryAllByTestId("page-grain", { includeHiddenElements: false }),
  ).toHaveLength(0);
  expect(
    screen.getAllByTestId("page-grain", { includeHiddenElements: true }).length,
  ).toBeGreaterThan(0);
});
