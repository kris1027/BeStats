import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { GlassPill } from "@/components/glass-pill";

/**
 * covers: AC-10, AC-5
 *
 * The opaque plate is owned by the component rather than left to the caller.
 * That ownership is the whole point of AC-5, and it is exactly the kind of
 * thing a later refactor drops without anyone noticing: the text still
 * renders, it is just harder to read over the bright part of the page.
 *
 * These tests assert on the utility class names, which the guide normally
 * warns against. Here the class *is* the behaviour under test: `glass-plate`
 * and `glass-rim` are the contract between this component and
 * `globals.css`, and jsdom computes no styles from a Tailwind build, so there
 * is nothing else to look at. The user visible half of the rule (the text
 * actually reading over the page background) stays a `/check verify` step.
 */
describe("GlassPill", () => {
  const pill = () => screen.getByText("8.2").closest("[data-slot=glass-pill]");

  it("renders its children", () => {
    render(<GlassPill>8.2</GlassPill>);
    expect(screen.getByText("8.2")).toBeVisible();
  });

  it("carries an opaque plate under the glass, whatever the caller passes", () => {
    render(<GlassPill className="mt-4">8.2</GlassPill>);
    expect(pill()).toHaveClass("glass-plate");
  });

  it("keeps the plate when the caller adds its own classes", () => {
    render(<GlassPill className="absolute top-0">8.2</GlassPill>);

    // A caller class must extend the pill, never displace the plate rule.
    expect(pill()).toHaveClass("glass-plate", "absolute", "top-0");
  });

  it("draws the plain rim, never the personal score's cyan one", () => {
    render(<GlassPill>8.2</GlassPill>);

    expect(pill()).toHaveClass("glass-rim");
    expect(pill()).not.toHaveClass("glass-rim-score");
  });

  it("is fully rounded, so the rim follows the corner rather than squaring off", () => {
    render(<GlassPill>8.2</GlassPill>);
    expect(pill()).toHaveClass("rounded-full");
  });
});
