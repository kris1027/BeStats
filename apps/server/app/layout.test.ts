import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const LAYOUT = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");

/**
 * covers: spec 0038, AC-4; spec 0017, AC-1, AC-5
 *
 * The shell of every page: the background first, then the slim header, one
 * `<main>` with `flex-1` so a short page pushes the footer down, then the
 * footer, which carries TMDB's and IGDB's attribution and so must render once
 * on every page. Nothing else: no navbar, account slot or toast region.
 */
describe("the root layout", () => {
  it("renders background, header, main and footer, in that order, once each", () => {
    expect(LAYOUT).toMatch(/<body[^>]*>\s*<PageBackground \/>/);
    for (const part of [/<SiteHeader\s*\/>/g, /<SiteFooter\s*\/>/g]) {
      expect(LAYOUT.match(part)).toHaveLength(1);
    }
    const header = LAYOUT.indexOf("<SiteHeader />");
    const main = LAYOUT.indexOf("<main className");
    const footer = LAYOUT.indexOf("<SiteFooter />");
    expect(header).toBeLessThan(main);
    expect(LAYOUT.indexOf("</main>")).toBeLessThan(footer);
  });

  it("keeps flex-1 on <main> so short pages push the footer down", () => {
    expect(LAYOUT).toMatch(/<main className="[^"]*\bflex-1\b[^"]*"/);
  });

  it("carries no navbar, account slot, Suspense or toast region", () => {
    expect(LAYOUT).not.toMatch(/Navbar|AccountSlot|Suspense|Toaster/);
  });

  it("adds no scroll padding, since the header does not stick", () => {
    expect(LAYOUT).not.toMatch(/scroll-pt-|scroll-padding/);
  });
});
