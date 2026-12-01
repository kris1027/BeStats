import { describe, expect, it } from "vitest";

import { STORE_LINKS } from "./store-links";

describe("STORE_LINKS (spec 0038, AC-3)", () => {
  it("stays null until both store listings exist", () => {
    // Flip this test in the same change that fills in the two listing URLs.
    expect(STORE_LINKS).toBeNull();
  });
});
