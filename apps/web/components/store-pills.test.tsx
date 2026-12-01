import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StorePills } from "./store-pills";

describe("StorePills (spec 0038, AC-3)", () => {
  it("shows two coming soon pills that are not links while STORE_LINKS is null", () => {
    render(<StorePills />);

    expect(screen.getByText("App Store · Coming soon")).toBeInTheDocument();
    expect(screen.getByText("Google Play · Coming soon")).toBeInTheDocument();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it("links each pill to its listing once both URLs are set", () => {
    render(
      <StorePills
        links={{
          appStore: "https://apps.apple.com/app/id1",
          googlePlay: "https://play.google.com/store/apps/details?id=x",
        }}
      />,
    );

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
