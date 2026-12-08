import { TMDB_ATTRIBUTION } from "@bestats/core/legal/attribution";
import {
  COPYRIGHT_LINE,
  CREDIT_PREFIX,
  IGDB_ATTRIBUTION,
  IGDB_HOME_URL,
  OPERATOR_GITHUB_URL,
  OPERATOR_HANDLE,
} from "@bestats/core/legal/operator";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { APP_PITCH, SITE_NAME } from "@/lib/seo/metadata";

const { SiteFooter } = await import("./site-footer");

/**
 * covers: spec 0017, AC-2, AC-3, AC-4, AC-5; spec 0032, AC-8, AC-10;
 * prompts/web-footer-refresh.md, R1, R2's 44px heights, R3, R4's no year and
 * no email, R5
 *
 * The footer is TMDB's attribution on every route, so the exact notice, the
 * logo link and its attributes are pinned here. The row and stack swap at `md`
 * in CSS, which jsdom cannot show; the touch heights and surfaces are asserted
 * as classes, and the look stays a browser step.
 */
describe("SiteFooter", () => {
  it("renders TMDB's current notice from the one constant (AC-3)", () => {
    render(<SiteFooter />);
    expect(screen.getByText(TMDB_ATTRIBUTION)).toBeInTheDocument();
  });

  it("links the official logo to TMDB in a new tab (AC-2)", () => {
    render(<SiteFooter />);

    const logo = screen.getByRole("img", { name: "TMDB" });
    expect(logo).toHaveAttribute("src", "/tmdb-logo.svg");
    expect(logo).toHaveClass("h-3", "md:h-3.5", "w-auto");

    const link = logo.closest("a");
    expect(link).toHaveAttribute("href", "https://www.themoviedb.org");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("credits IGDB with its logo and the one constant, linked in a new tab at touch height (spec 0032, AC-8, AC-10)", () => {
    render(<SiteFooter />);

    const logo = screen.getByRole("img", { name: "IGDB" });
    expect(logo).toHaveAttribute("src", "/igdb-logo.svg");
    // Its letters fill ~43% of the box, so h-7 and md:h-8 set them at the
    // height of TMDB's h-3 and md:h-3.5 wordmark: visually the same size.
    expect(logo).toHaveClass("h-7", "md:h-8", "w-auto");

    const link = logo.closest("a");
    expect(link).toHaveTextContent(IGDB_ATTRIBUTION);
    expect(link).toHaveAttribute("href", IGDB_HOME_URL);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).toHaveClass("min-h-11");
  });

  it("puts IGDB's credit after TMDB's notice (spec 0032, AC-8)", () => {
    render(<SiteFooter />);

    const tmdb = screen.getByText(TMDB_ATTRIBUTION);
    const igdb = screen.getByText(IGDB_ATTRIBUTION);
    expect(
      tmdb.compareDocumentPosition(igdb) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("keeps the R1 order: brand, legal nav, TMDB, IGDB, divider, copyright, credit", () => {
    render(<SiteFooter />);

    const copyright = screen.getByText(COPYRIGHT_LINE);
    const inOrder = [
      screen.getByText(SITE_NAME),
      screen.getByRole("navigation", { name: "Legal" }),
      screen.getByText(TMDB_ATTRIBUTION),
      screen.getByText(IGDB_ATTRIBUTION),
      copyright,
      screen.getByRole("link", { name: OPERATOR_HANDLE }),
    ];
    for (let i = 1; i < inOrder.length; i++) {
      expect(
        inOrder[i - 1].compareDocumentPosition(inOrder[i]) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }

    // The hairline is the bottom bar's top border, after both cards.
    const bar = copyright.parentElement;
    expect(bar).toHaveClass("border-t", "border-border");
    expect(bar).toContainElement(
      screen.getByRole("link", { name: OPERATOR_HANDLE }),
    );
  });

  it("opens with the brand: the name and the pitch", () => {
    render(<SiteFooter />);
    expect(screen.getByText(SITE_NAME)).toBeInTheDocument();
    expect(screen.getByText(APP_PITCH)).toBeInTheDocument();
  });

  it("links both legal pages as glass pills at touch height (AC-4, AC-5)", () => {
    render(<SiteFooter />);
    const nav = screen.getByRole("navigation", { name: "Legal" });

    const privacy = within(nav).getByRole("link", { name: "Privacy Policy" });
    const terms = within(nav).getByRole("link", { name: "Terms of Service" });
    expect(privacy).toHaveAttribute("href", "/privacy");
    expect(terms).toHaveAttribute("href", "/terms");
    for (const link of [privacy, terms]) {
      // Controls keep the plate rule through `GlassPill`, the one glass
      // surface, never the bare stack on the link itself.
      expect(link).toHaveClass("min-h-11");
      expect(link).not.toHaveClass("glass");
      const pill = link.querySelector("[data-slot=glass-pill]");
      expect(pill).toHaveClass(
        "h-11",
        "glass",
        "glass-shadow",
        "glass-rim",
        "glass-plate",
      );
      expect(pill).not.toHaveClass("h-7");
    }
  });

  it("shows the copyright and the credit with no year and no email (AC-4)", () => {
    const { container } = render(<SiteFooter />);

    expect(screen.getByText(COPYRIGHT_LINE)).toBeInTheDocument();
    expect(container.textContent).toContain(
      `${CREDIT_PREFIX} ${OPERATOR_HANDLE}`,
    );
    const credit = screen.getByRole("link", { name: OPERATOR_HANDLE });
    expect(credit).toHaveAttribute("href", OPERATOR_GITHUB_URL);
    expect(credit).toHaveAttribute("target", "_blank");
    expect(credit).toHaveAttribute("rel", "noopener noreferrer");
    expect(credit).toHaveClass("min-h-11", "text-text-link", "hover:underline");
    expect(container.textContent).not.toMatch(/\b(19|20)\d{2}\b/);
    expect(container.textContent).not.toContain("@");
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
  });

  it("gives every link a 44px touch height at every width", () => {
    render(<SiteFooter />);
    for (const link of screen.getAllByRole("link")) {
      expect(link).toHaveClass("min-h-11");
      expect(link.className).not.toMatch(/md:min-h-(?!11)/);
    }
  });

  it("draws the two credits as flat grouped cards: no border, rim, blur or shadow", () => {
    render(<SiteFooter />);
    const sources = screen.getByRole("list", { name: "Data sources" });
    const cards = within(sources).getAllByRole("listitem");
    expect(cards).toHaveLength(2);
    for (const card of cards) {
      expect(card).toHaveClass("bg-grouped", "rounded-2xl");
      expect(card.outerHTML).not.toMatch(
        /glass|backdrop-blur|shadow|\bborder(-[trblxy])?\b/,
      );
    }
  });
});
