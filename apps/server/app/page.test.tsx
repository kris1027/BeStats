import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * covers: spec 0038, AC-2, AC-3, AC-12
 *
 * The home page is the contract AC-2 spells out word for word: icon, name,
 * pitch, two store pills, and nothing else. "Nothing else" is what keeps the
 * page from growing invented screenshots, ratings or counts (AGENTS.md
 * section 14), so the tests count headings and links rather than only finding
 * the expected ones.
 *
 * The page reads `NEXT_PUBLIC_SITE_URL` when its module loads (for the
 * canonical), so each test imports it fresh after stubbing the env.
 */
async function loadPage(siteUrl?: string) {
  vi.resetModules();
  if (siteUrl === undefined) {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
  } else {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", siteUrl);
  }
  return import("./page");
}

const PITCH = "Track the movies, shows and games you watch and play.";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("the home page (spec 0038)", () => {
  it("names the app in the only heading, a level one heading (AC-2)", async () => {
    const { default: HomePage } = await loadPage();
    render(<HomePage />);

    const headings = screen.getAllByRole("heading");
    expect(headings).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      /^BeStats$/,
    );
  });

  it("shows the exact pitch the spec fixes (AC-2)", async () => {
    const { default: HomePage } = await loadPage();
    render(<HomePage />);

    expect(screen.getByText(PITCH)).toBeInTheDocument();
  });

  it("shows the app icon as a decorative image, since the heading names the app (AC-2)", async () => {
    const { default: HomePage } = await loadPage();
    const { container } = render(<HomePage />);

    const icons = container.querySelectorAll("img");
    expect(icons).toHaveLength(1);
    expect(icons[0]).toHaveAttribute("src", "/app-icon.png");
    expect(icons[0]).toHaveAttribute("alt", "");
    // An empty alt takes the icon out of the accessibility tree.
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("puts icon, name, pitch and pills in that order (AC-2)", async () => {
    const { default: HomePage } = await loadPage();
    const { container } = render(<HomePage />);

    const icon = container.querySelector("img");
    const heading = screen.getByRole("heading", { level: 1 });
    const pitch = screen.getByText(PITCH);
    const pills = screen.getByRole("list");
    const ordered = [icon, heading, pitch, pills];
    for (let i = 1; i < ordered.length; i++) {
      const previous = ordered[i - 1] as Node;
      const next = ordered[i] as Node;
      expect(
        previous.compareDocumentPosition(next) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
  });

  it("shows two coming soon store pills and no link while the stores are not live (AC-2, AC-3)", async () => {
    const { default: HomePage } = await loadPage();
    render(<HomePage />);

    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "App Store · Coming soon",
      "Google Play · Coming soon",
    ]);
    // Nothing on the page takes keyboard focus: the header and footer links
    // live in the layout, not here.
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("uses the bare app name as the title and the pitch as the description (AC-2, AC-12)", async () => {
    const { metadata } = await loadPage();

    expect(metadata.title).toEqual({ absolute: "BeStats" });
    expect(metadata.description).toBe(PITCH);
  });

  it("sets the canonical to the site root when the site URL is set", async () => {
    const { metadata } = await loadPage("https://bestats.example");

    expect(metadata.alternates).toEqual({
      canonical: "https://bestats.example/",
    });
  });

  it("leaves the canonical out instead of failing when the site URL is missing", async () => {
    const { metadata } = await loadPage();

    expect(metadata.alternates).toBeUndefined();
  });
});
