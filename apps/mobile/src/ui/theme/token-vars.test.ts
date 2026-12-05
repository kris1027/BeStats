import { readFileSync } from "node:fs";
import { join } from "node:path";

import { TOKENS } from "@bestats/core/tokens";

import {
  fractionToken,
  lengthToken,
  TOKEN_VARS,
  tokenColor,
  tokenColorAlpha,
  tokenColorOver,
} from "./token-vars";

/**
 * covers: spec 0039, AC-4 (the app holds no colour of its own)
 *
 * `global.css` names each colour and radius token and `TOKEN_VARS` supplies
 * its value at runtime from core. Both directions fail: a token added in
 * core with no line here would leave its class unstyled, and a line naming a
 * token core no longer has would point at a variable nobody sets.
 */
const CSS = readFileSync(join(__dirname, "..", "..", "global.css"), "utf8");

/** The token names `global.css` maps onto a `--bs-` variable. */
function named(prefix: string): Set<string> {
  return new Set(
    [...CSS.matchAll(/--([a-z0-9-]+): var\(--bs-\1\);/g)]
      .map((match) => match[1])
      .filter((name) => name.startsWith(prefix)),
  );
}

/** Core's token names that start with `prefix`. */
function core(prefix: string): Set<string> {
  return new Set(Object.keys(TOKENS).filter((name) => name.startsWith(prefix)));
}

test("global.css names exactly core's colour tokens", () => {
  expect(core("color-").size).toBeGreaterThan(0);
  expect(named("color-")).toEqual(core("color-"));
});

test("TOKEN_VARS supplies a variable for every colour global.css names", () => {
  for (const name of named("color-")) {
    expect(TOKEN_VARS[`--bs-${name}`]).toBeDefined();
  }
});

test("no oklch value reaches React Native, which cannot draw it", () => {
  for (const value of Object.values(TOKEN_VARS)) {
    expect(value).not.toContain("oklch");
  }
});

test("global.css names exactly core's radius tokens", () => {
  expect(core("radius").size).toBeGreaterThan(0);
  expect(named("radius")).toEqual(core("radius"));
});

test("the radius scale reads as points", () => {
  expect(lengthToken("radius")).toBe(12);
  expect(lengthToken("radius-xl")).toBeCloseTo(16.8);
  expect(lengthToken("radius-panel")).toBe(24);
  expect(TOKEN_VARS["--bs-radius-panel"]).toBe("24px");
});

test("percentages and alpha colours read from the tokens", () => {
  expect(fractionToken("frost-panel")).toBeCloseTo(0.6);
  expect(tokenColorAlpha("color-page-top", 0.5)).toMatch(/^.{7}80$/);
});

test("a token over another flattens to the mix, ends included", () => {
  expect(tokenColorOver("color-page-top", "color-page-wash", 0)).toBe(
    tokenColor("color-page-top"),
  );
  expect(tokenColorOver("color-page-top", "color-page-wash", 1)).toBe(
    tokenColor("color-page-wash"),
  );
  expect(tokenColorOver("color-page-top", "color-page-wash", 0.6)).toMatch(
    /^#[0-9a-f]{6}$/,
  );
});
