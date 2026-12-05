import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// A getter, so one test can switch the listings on while the module stays the
// real one: `STORE_LINKS` is the only switch the pills read.
const storeLinks = vi.hoisted(() => ({
  current: null as null | { appStore: string; googlePlay: string },
}));
vi.mock("@bestats/core/store-links", () => ({
  get STORE_LINKS() {
    return storeLinks.current;
  },
}));

import { StorePills } from "./store-pills";

describe("StorePills (spec 0038, AC-3)", () => {
  afterEach(() => {
    storeLinks.current = null;
  });

  it("shows two coming soon pills that are not links while STORE_LINKS is null", () => {
    render(<StorePills />);

    expect(screen.getByText("App Store · Coming soon")).toBeInTheDocument();
    expect(screen.getByText("Google Play · Coming soon")).toBeInTheDocument();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it("links each pill to its listing once both URLs are set", () => {
    storeLinks.current = {
      appStore: "https://apps.apple.com/app/id1",
      googlePlay: "https://play.google.com/store/apps/details?id=x",
    };
    render(<StorePills />);

    const appStore = screen.getByRole("link", { name: "App Store" });
    const googlePlay = screen.getByRole("link", { name: "Google Play" });
    expect(appStore).toHaveAttribute("href", "https://apps.apple.com/app/id1");
    expect(googlePlay).toHaveAttribute(
      "href",
      "https://play.google.com/store/apps/details?id=x",
    );
    expect(appStore).toHaveAttribute("rel", "noopener");
    expect(appStore).not.toHaveAttribute("target");
    expect(screen.queryByText(/Coming soon/)).toBeNull();
  });
});
