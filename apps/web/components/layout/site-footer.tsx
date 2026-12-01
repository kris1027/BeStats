import { TMDB_ATTRIBUTION } from "@bestats/core/legal/attribution";
import {
  CREDIT_LINE_PREFIX,
  IGDB_ATTRIBUTION,
  IGDB_HOME_URL,
  OPERATOR_GITHUB_URL,
  OPERATOR_HANDLE,
  PRIVACY_LABEL,
  TERMS_LABEL,
  TMDB_HOME_URL,
} from "@bestats/core/legal/operator";
import { cn } from "cn";
import Link from "next/link";
import type * as React from "react";

/**
 * The quiet footer under every page (spec 0038, AC-4): TMDB's logo and the notice its API terms require, then
 * IGDB's logo and credit (spec 0032, AC-8, AC-10), then the two legal pages
 * and the credit line (spec 0017, AC-1 to AC-5). The
 * credit names the operator by handle, linked to their GitHub profile, the
 * same way the legal pages do.
 *
 * A Server Component that reads no cookie, header or session, so it sits in
 * every page's prerendered HTML (`app/no-client-components.test.ts` holds it
 * to no client code). It carries no email address on purpose: the contact address lives
 * only on `/privacy` and `/terms`, off the pages scrapers crawl most.
 *
 * Flat, with no glass, blur, background or border: it sits straight on the
 * page background (`components/AGENTS.md`, backdrop blur). The logos are
 * plain `<img>` tags, since the site has no image optimizer to route them
 * through.
 */
export function SiteFooter() {
  return (
    <footer className="w-full">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-between md:gap-6">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
          <a
            href={TMDB_HOME_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 w-fit items-center rounded-sm md:min-h-9"
          >
            {/*
             * The official file, byte for byte (`./tmdb-logo.test.ts`).
             * The size attributes are the file's viewBox (273.42 × 35.52)
             * rounded, to reserve its shape; CSS sets only the height,
             * smaller than the 20px BeStats wordmark, as TMDB's terms ask.
             */}
            {/* biome-ignore lint/performance/noImgElement: a static local SVG, see the JSDoc above */}
            <img
              src="/tmdb-logo.svg"
              alt="TMDB"
              width={273}
              height={36}
              className="h-3 w-auto md:h-3.5"
            />
          </a>
          <p className="max-w-[60ch] text-xs text-muted-foreground">
            {TMDB_ATTRIBUTION}
          </p>
          <a
            href={IGDB_HOME_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 w-fit items-center gap-2 rounded-sm text-xs text-muted-foreground hover:text-foreground md:min-h-9"
          >
            {/*
             * IGDB's press kit SVG, byte for byte (`./igdb-logo.test.ts`),
             * white on transparent for the one dark palette. Sized like
             * TMDB's logo, never taller; the size attributes are its viewBox
             * (114 × 55).
             */}
            {/* biome-ignore lint/performance/noImgElement: a static local SVG, see the JSDoc above */}
            <img
              src="/igdb-logo.svg"
              alt="IGDB"
              width={114}
              height={55}
              className="h-3 w-auto md:h-3.5"
            />
            <span>{IGDB_ATTRIBUTION}</span>
          </a>
        </div>

        {/*
         * `gap-1` (4px) on mobile keeps the credit line tucked under the
         * legal links; the credit link's tap area below reaches up into
         * exactly that gap.
         */}
        <div className="flex flex-col gap-1 md:flex-row md:items-center md:gap-6">
          <nav aria-label="Legal" className="flex flex-wrap gap-x-6">
            <FooterLink href="/privacy">{PRIVACY_LABEL}</FooterLink>
            <FooterLink href="/terms">{TERMS_LABEL}</FooterLink>
          </nav>
          {/*
           * The credit link is drawn as 16px of `text-xs` line, so its tap
           * area is a pseudo element rather than a taller line box.
           * `inline-block` makes the link's box the full 16px line, so the
           * insets measure from a known edge.
           *
           * 36px, not the 44px mobile target (`components/AGENTS.md`, touch
           * targets): a deliberate exception that keeps the credit line where
           * it sits. Mobile: 4px up fills the `gap-1` to the bottom edge of
           * the 44px Privacy and Terms links without overlapping them, and
           * 16px down fills the footer's `py-4` to its bottom edge without
           * overflowing the page: 4 + 16 + 16 = 36px. A 44px box would have
           * to take taps from the legal links or grow the page. From `md`
           * the line is centred beside the 36px links, so the same box
           * overlaps nothing: it runs 6px inside that row's top and 6px
           * below it, within the footer's `py-4`. 8px each side stays inside
           * the `px-4` gutter.
           */}
          <p className="text-xs text-muted-foreground">
            {CREDIT_LINE_PREFIX}{" "}
            <a
              href={OPERATOR_GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                FOOTER_LINK_CLASS,
                "relative inline-block after:absolute after:-inset-x-2 after:-top-1 after:-bottom-4 after:content-['']",
              )}
            >
              {OPERATOR_HANDLE}
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}

// The `link` button variant's colours and underline, shared by the legal links
// and the credit so the two kinds of footer link cannot drift apart.
const FOOTER_LINK_CLASS =
  "rounded-sm text-text-link underline-offset-4 hover:text-foreground hover:underline";

/**
 * A footer link in the `link` button variant's colours, at the 44px mobile and
 * 36px desktop touch heights (`components/AGENTS.md`, touch targets). A plain
 * `next/link`, not `ButtonLink`, because the button base adds padding and
 * weight a line of small print should not carry.
 */
function FooterLink({
  href,
  children,
}: {
  href: "/privacy" | "/terms";
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        FOOTER_LINK_CLASS,
        "inline-flex min-h-11 items-center text-sm md:min-h-9",
      )}
    >
      {children}
    </Link>
  );
}
