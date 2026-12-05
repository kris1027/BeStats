import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import NotFound, { metadata } from "./not-found";

/**
 * covers: spec 0038, AC-1, AC-4
 *
 * Every old page now lands here, so the 404 is what a stale bookmark or
 * search result shows. It must say plainly that the page is gone and offer
 * exactly one way back, the home page. The real 404 status is a runtime fact
 * of Next, checked by the verify step, not here.
 */
describe("the 404 page (spec 0038)", () => {
  it("says the page was not found in its only heading (AC-4)", () => {
    render(<NotFound />);

    expect(screen.getAllByRole("heading")).toHaveLength(1);
    expect(
      screen.getByRole("heading", { level: 1, name: "Page not found" }),
    ).toBeInTheDocument();
  });

  it("offers exactly one link, back to the home page (AC-1, AC-4)", () => {
    render(<NotFound />);

    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(
      screen.getByRole("link", { name: "Go to the home page" }),
    ).toHaveAttribute("href", "/");
  });

  it("titles the tab Page not found, so the layout template adds the app name", () => {
    expect(metadata.title).toBe("Page not found");
  });
});
