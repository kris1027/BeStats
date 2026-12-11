import { activeSectionIndex, centredTabOffset, pinOffset } from "./section-nav";

/**
 * covers: prompts/media-detail-redesign.md, decision 9 and AC-3 (the bar
 * pins under the header and lights the section in view, the last one at
 * the page's end)
 */
test("the bar stays in place, then pins exactly under the header", () => {
  expect(pinOffset(0, 100, 600)).toBe(0);
  expect(pinOffset(-40, 100, 600)).toBe(0);
  expect(pinOffset(500, 100, 600)).toBe(0);
  expect(pinOffset(650, 100, 600)).toBe(150);
});

test("the lit section is the last one whose top passed the line", () => {
  const tops = [700, 1200, 1800];
  expect(activeSectionIndex(tops, 650, false)).toBe(0);
  expect(activeSectionIndex(tops, 1250, false)).toBe(1);
  expect(activeSectionIndex(tops, 1900, false)).toBe(2);
});

test("the end of the page lights the last section, and none lights nothing", () => {
  expect(activeSectionIndex([700, 1200, 1800], 900, true)).toBe(2);
  expect(activeSectionIndex([], 900, false)).toBe(-1);
});

test("the bar centres the lit tab, never scrolling before its start", () => {
  expect(centredTabOffset({ x: 500, width: 60 }, 400)).toBe(330);
  expect(centredTabOffset({ x: 16, width: 80 }, 400)).toBe(0);
});
