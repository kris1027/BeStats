import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SiteHeader } from "./site-header";

/**
 * covers: spec 0038, AC-4
 *
 * The slim header over every page: the icon and the wordmark as one link
 * home, and nothing else. The old navbar's catalog links, search and account
 * slot must not come back, since none of those pages exist any more.
 */
describe("SiteHeader (spec 0038, AC-4)", () => {
  it("renders a banner holding a single link home named BeStats", () => {
    render(<SiteHeader />);

    const banner = screen.getByRole("banner");
    const links = within(banner).getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAccessibleName("BeStats");
    expect(links[0]).toHaveAttribute("href", "/");
  });

  it("puts the app icon inside the link as decoration, so the name is read once", () => {
    const { container } = render(<SiteHeader />);

    const link = screen.getByRole("link", { name: "BeStats" });
    const icon = container.querySelector("img");
    expect(icon).not.toBeNull();
    expect(link).toContainElement(icon);
    expect(icon).toHaveAttribute("src", "/app-icon.png");
    expect(icon).toHaveAttribute("alt", "");
  });

  it("carries no navigation, search or account controls", () => {
    render(<SiteHeader />);

    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });
});
