import { TMDB_ATTRIBUTION } from "@bestats/core/legal/attribution";
import {
  COMPLAINT_RESPONSE_DAYS,
  CONTACT_EMAIL,
  DELETION_DAYS,
  IGDB_ATTRIBUTION,
  LEGAL_LAST_UPDATED,
  MINIMUM_AGE,
  OPERATOR_COUNTRY,
  OPERATOR_HANDLE,
  USERNAME_REPORT_DAYS,
} from "@bestats/core/legal/operator";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { sectionId } from "@/components/legal/legal-document";
import { expectOperatorLinks } from "@/components/legal/test-helpers";

const { default: TermsPage, metadata } = await import("./page");

/**
 * covers: spec 0017, AC-3, AC-7, AC-9, AC-10, AC-12; spec 0032, AC-9
 */
const SECTIONS = [
  "About BeStats",
  "Your account",
  "Technical requirements",
  "Acceptable use",
  "Usernames",
  "Catalog data, TMDB and IGDB",
  "Availability and changes to the service",
  "Ending your account",
  "Liability",
  "Complaints",
  "Governing law",
  "Changes to these terms",
  "Contact",
];

describe("/terms", () => {
  /** covers: spec 0043, AC-14 */
  it("explains profiles and the username rules, with how to report one", () => {
    const { container } = render(<TermsPage />);
    const text = (container.textContent ?? "").replace(/\s+/g, " ");

    expect(text).not.toContain("BeStats publishes nothing you enter");
    expect(text).toContain("You choose Public or Private");
    expect(text).toContain("pretend to be another person, a brand or BeStats");
    expect(text).toContain("offensive, hateful, sexual or unlawful");
    expect(text).toContain("We may reset a username that breaks these rules");
    expect(text).toContain(
      `To report a username, email ${CONTACT_EMAIL} with the username and what is wrong with it. In the app, Report username in the menu on a profile opens that email for you. We look at every report within ${USERNAME_REPORT_DAYS} days.`,
    );
    expect(text).toContain("follow people in bulk");
  });

  it("has the title and the fixed Last updated date (AC-7)", () => {
    render(<TermsPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Terms of Service" }),
    ).toBeInTheDocument();
    expect(document.querySelector("time")).toHaveAttribute(
      "datetime",
      LEGAL_LAST_UPDATED,
    );
  });

  it("lists every section in order, each with a kebab-case id (AC-9)", () => {
    render(<TermsPage />);

    const headings = screen.getAllByRole("heading", { level: 2 });
    expect(headings.map((h) => h.textContent)).toEqual(SECTIONS);
    expect(headings.map((h) => h.id)).toEqual(SECTIONS.map(sectionId));
  });

  it("links the Privacy Policy from Your account (AC-9)", () => {
    render(<TermsPage />);

    const section = document.getElementById("your-account")?.closest("section");
    const link = section?.querySelector('a[href="/privacy"]');
    expect(link?.textContent).toBe("Privacy Policy");
  });

  it("repeats TMDB's notice from the one constant (AC-3)", () => {
    render(<TermsPage />);
    expect(screen.getByText(TMDB_ATTRIBUTION)).toBeInTheDocument();
  });

  it("credits IGDB after TMDB in the catalog section, in the spec's order (spec 0032, AC-9)", () => {
    render(<TermsPage />);

    const section = screen
      .getByRole("heading", { level: 2, name: "Catalog data, TMDB and IGDB" })
      .closest("section");
    const paragraphs = [...(section?.querySelectorAll("p") ?? [])].map(
      (p) => p.textContent,
    );
    expect(paragraphs.slice(-3)).toEqual([
      "Game details and images come from IGDB. We can’t guarantee that they are accurate or complete.",
      IGDB_ATTRIBUTION,
      "IGDB community ratings belong to IGDB. Your own ratings are yours.",
    ]);
    expect(paragraphs.indexOf(TMDB_ATTRIBUTION)).toBeLessThan(
      paragraphs.indexOf(IGDB_ATTRIBUTION),
    );
  });

  it("states the operator facts from the one module (AC-10)", () => {
    const { container } = render(<TermsPage />);
    const text = container.textContent ?? "";

    for (const fact of [
      OPERATOR_HANDLE,
      OPERATOR_COUNTRY,
      CONTACT_EMAIL,
      `at least ${MINIMUM_AGE}`,
      `within ${DELETION_DAYS} days`,
      `within ${COMPLAINT_RESPONSE_DAYS} days`,
    ]) {
      expect(text).toContain(fact);
    }
    expect(
      container.querySelector(`a[href="mailto:${CONTACT_EMAIL}"]`),
    ).not.toBeNull();
    expectOperatorLinks(container);
  });

  it("describes self serve deletion and the app (spec 0033, AC-12, AC-15)", () => {
    const { container } = render(<TermsPage />);
    const text = (container.textContent ?? "").replace(/\s+/g, " ");

    expect(text).toContain(
      "delete your account yourself under Account in the app",
    );
    expect(text).toContain("Deletion is immediate and cannot be undone");
    expect(text).toContain("The BeStats app for iPhone and Android");
    expect(text).toContain("It may download updates to itself automatically");
  });

  it("opens with the app, the information website and games (spec 0038, AC-10)", () => {
    const { container } = render(<TermsPage />);
    const text = (container.textContent ?? "").replace(/\s+/g, " ");

    expect(text).toContain(
      "BeStats is a free app for iPhone and Android, with an information website, for tracking the movies, TV shows and games you watch and play, run by",
    );
    expect(text).toContain("You can’t sign in or manage an account there.");
    expect(text).not.toMatch(
      /JavaScript|cookies enabled|web browser|on the website or in the app/i,
    );
  });

  it("builds its metadata through pageMetadata (AC-12)", () => {
    expect(metadata.title).toBe("Terms of Service");
    expect(metadata.description).toBe(
      "The rules for using BeStats, a free app and website for tracking movies, TV shows and games.",
    );
    expect(metadata.robots).toBeUndefined();
    expect(metadata.openGraph).toMatchObject({ type: "website" });
  });
});
