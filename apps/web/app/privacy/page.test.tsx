import {
  CONTACT_EMAIL,
  DELETION_DAYS,
  LEGAL_LAST_UPDATED,
  MINIMUM_AGE,
  OPERATOR_COUNTRY,
  OPERATOR_HANDLE,
  PROCESSORS,
  RIGHTS_RESPONSE,
  SUPABASE_REGION,
  SUPERVISORY_AUTHORITY,
} from "@bestats/core/legal/operator";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { sectionId } from "@/components/legal/legal-document";
import { expectOperatorLinks } from "@/components/legal/test-helpers";
import PrivacyPage, { metadata } from "./page";

/**
 * covers: spec 0017, AC-7, AC-8, AC-10, AC-11, AC-12
 *
 * The section order is the contract with AC-8, and the ids are what a link to
 * `/privacy#cookies` depends on. Operator facts are checked against the module
 * they come from, so a page that hardcoded a stale copy would fail here.
 */
const SECTIONS = [
  "Who runs BeStats",
  "What we collect",
  "Why we use it",
  "Cookies",
  "Who processes your data",
  "Transfers outside the EEA",
  "How long we keep it",
  "Your rights",
  "Complaints",
  "Children",
  "Security",
  "Changes to this policy",
  "Contact",
];

describe("/privacy", () => {
  it("has the title and the fixed Last updated date (AC-7)", () => {
    render(<PrivacyPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Privacy Policy" }),
    ).toBeInTheDocument();
    const time = document.querySelector("time");
    expect(time).toHaveAttribute("datetime", LEGAL_LAST_UPDATED);
    expect(time?.textContent).toMatch(/^\d{1,2} [A-Z][a-z]+ \d{4}$/);
  });

  it("lists every section in order, each with a kebab-case id (AC-7, AC-8)", () => {
    render(<PrivacyPage />);

    const headings = screen.getAllByRole("heading", { level: 2 });
    expect(headings.map((h) => h.textContent)).toEqual(SECTIONS);
    expect(headings.map((h) => h.id)).toEqual(SECTIONS.map(sectionId));
    expect(sectionId("Transfers outside the EEA")).toBe(
      "transfers-outside-the-eea",
    );
  });

  it("states the operator facts from the one module (AC-10)", () => {
    const { container } = render(<PrivacyPage />);
    const text = container.textContent ?? "";

    for (const fact of [
      OPERATOR_HANDLE,
      OPERATOR_COUNTRY,
      CONTACT_EMAIL,
      SUPERVISORY_AUTHORITY.name,
      SUPERVISORY_AUTHORITY.address,
      `under ${MINIMUM_AGE}`,
      `within ${DELETION_DAYS} days`,
      `within ${RIGHTS_RESPONSE}`,
      ...PROCESSORS.map((processor) => processor.name),
    ]) {
      expect(text).toContain(fact);
    }
    expect(
      container.querySelector(`a[href="mailto:${CONTACT_EMAIL}"]`),
    ).not.toBeNull();
    expectOperatorLinks(container);
  });

  it("names YouTube and says the region country is not stored (spec 0022, AC-19)", () => {
    const { container } = render(<PrivacyPage />);
    const text = container.textContent ?? "";

    expect(text).toContain("YouTube");
    expect(text).toContain("only after you press Trailer");
    expect(text).toMatch(
      /approximate country our hosting provider derives\s+from your connection picks the region for where to watch and the age\s+rating\. It is not stored\./,
    );
  });

  /** covers: prompts/netlify-mirror.md, decision 9 */
  it("says where functions run on each host, Netlify's outside the EEA", () => {
    const { container } = render(<PrivacyPage />);
    const text = container.textContent ?? "";

    expect(text).toMatch(
      /server functions run in the\s+matching Vercel region or, when Netlify serves the app, in\s+Ohio, United States\./,
    );
    expect(text).toContain("Netlify is a United States company.");
    expect(text).toContain("Ohio, United States");
    expect(text).not.toContain("stored and processed in the EU");
  });

  /** covers: prompts/tmdb-image-loader.md, AC-6 */
  it("says images load from TMDB, not from the host", () => {
    const { container } = render(<PrivacyPage />);
    const text = container.textContent ?? "";

    expect(text).toContain("The app loads the images from");
    expect(text).not.toContain("our host delivers the images");
    expect(
      PROCESSORS.find((processor) => processor.name === "Vercel")?.purpose,
    ).not.toMatch(/image/i);
  });

  it("opens external links in a new tab, safely (AC-7)", () => {
    const { container } = render(<PrivacyPage />);

    const external = container.querySelectorAll('a[href^="http"]');
    expect(external.length).toBeGreaterThan(0);
    for (const link of external) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
    expect(
      container.querySelector(`a[href="${SUPERVISORY_AUTHORITY.url}"]`),
    ).not.toBeNull();
  });

  it("mentions analytics, ads or selling data only to deny them (AC-11)", () => {
    const { container } = render(<PrivacyPage />);
    const sentences = (container.textContent ?? "").split(/(?<=\.)\s*/);

    for (const sentence of sentences) {
      if (
        /analytics|advertis|\bads\b|sell|profiling|newsletter/i.test(sentence)
      ) {
        expect(sentence).toMatch(/\bno\b|\bnever\b|n't|\bnot\b/i);
      }
    }
    expect(container.textContent).not.toMatch(/download my data/i);
  });

  /** covers: spec 0038, AC-10 */
  it("describes an app with an information website, no web sign in or cookies", () => {
    const { container } = render(<PrivacyPage />);
    const text = (container.textContent ?? "").replace(/\s+/g, " ");

    expect(text).toContain("you can’t sign in here, and it sets no cookies");
    expect(text).not.toMatch(
      /session cookies|HttpOnly|on the website or in the app/i,
    );
  });

  it("describes self serve deletion and the app (spec 0033, AC-12, AC-15)", () => {
    const { container } = render(<PrivacyPage />);
    const text = (container.textContent ?? "").replace(/\s+/g, " ");

    expect(text).toContain("delete your account yourself under Account");
    expect(text).not.toMatch(/deletion works by email request/i);
    expect(text).toContain("The BeStats app for iPhone and Android");
    expect(text).toMatch(/loads images straight from TMDB.s and IGDB.s/);
    expect(text).toContain("it asks Expo’s update service");
    expect(
      PROCESSORS.find((processor) => processor.name === "Expo")?.transfer,
    ).toMatch(/outside the EEA/);
  });

  it("places the data in the EU region the constant names (spec 0018, AC-23)", () => {
    const { container } = render(<PrivacyPage />);
    const text = container.textContent ?? "";

    expect(text).toContain(`the database is in ${SUPABASE_REGION.name}`);
    expect(text).toContain("EU Standard Contractual Clauses");
  });

  it("states each processor's transfer from the one module", () => {
    const { container } = render(<PrivacyPage />);
    const text = container.textContent ?? "";

    for (const processor of PROCESSORS) {
      if (processor.transfer) expect(text).toContain(processor.transfer);
    }
    expect(
      PROCESSORS.find((processor) => processor.name === "TMDB")?.transfer,
    ).toMatch(/outside the EEA/);
  });

  it("promises no account email production can't send (spec 0018, AC-23)", () => {
    const { container } = render(<PrivacyPage />);

    expect(container.textContent).not.toMatch(
      /address confirmation|password recovery|send the emails/i,
    );
  });

  it("builds its metadata through catalogMetadata (AC-12)", () => {
    expect(metadata.title).toBe("Privacy Policy");
    expect(metadata.description).toBe(
      "How BeStats collects, uses and protects your data, and the rights you have over it.",
    );
    expect(metadata.robots).toBeUndefined();
    expect(metadata.openGraph).toMatchObject({ type: "website" });
  });
});
