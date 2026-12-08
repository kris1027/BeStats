import { TMDB_ATTRIBUTION } from "@bestats/core/legal/attribution";
import {
  COPYRIGHT_LINE,
  CREDIT_PREFIX,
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

import { GlassPill } from "@/components/glass-pill";
import { TEXT_LINK_CLASS } from "@/components/text-link";
import { APP_PITCH, SITE_NAME } from "@/lib/seo/metadata";

/**
 * The footer under every page (prompts/web-footer-refresh.md; spec 0038,
 * AC-4): the brand and the two legal pages, TMDB's logo and the notice its
 * API terms require beside IGDB's logo and credit (spec 0032, AC-8, AC-10),
 * then a bottom bar with the copyright and the credit line (spec 0017, AC-1 to
 * AC-5), which names the operator by handle, linked to their GitHub profile.
 *
 * The legal links are controls, so they wear the glass plate; the two credits
 * are content, so they sit on the flat `bg-grouped` fill with no border, rim,
 * blur or shadow (packages/core/AGENTS.md, Design rules). Every link is 44px
 * tall at every width (`app/AGENTS.md`, The three pages).
 *
 * A Server Component that reads no cookie, header, session or clock, so it sits
 * in every page's prerendered HTML (`app/no-client-components.test.ts`); hence
 * no year in the copyright. It carries no email address on purpose: the
 * contact address lives only on `/privacy` and `/terms`. The logos are plain
 * `<img>` tags, since the site has no image optimizer to route them through.
 */
export function SiteFooter() {
  return (
    <footer className="w-full">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pt-8 pb-[max(2rem,env(safe-area-inset-bottom))] md:pt-12">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between md:gap-8">
          <div className="flex flex-col gap-1">
            <p className="text-lg leading-tight font-bold tracking-[-0.02em] text-foreground">
              {SITE_NAME}
            </p>
            <p className="text-sm text-muted-foreground">{APP_PITCH}</p>
          </div>
          <nav
            aria-label="Legal"
            className="grid grid-cols-2 gap-2 md:flex md:shrink-0"
          >
            <FooterPill href="/privacy">{PRIVACY_LABEL}</FooterPill>
            <FooterPill href="/terms">{TERMS_LABEL}</FooterPill>
          </nav>
        </div>

        <ul aria-label="Data sources" className="grid gap-2 md:grid-cols-2">
          <li className="flex flex-col gap-1 rounded-2xl bg-grouped px-4 py-3 md:flex-row md:items-center md:gap-4 md:px-5">
            <a
              href={TMDB_HOME_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 w-fit shrink-0 items-center rounded-sm"
            >
              {/*
               * The official file, byte for byte (`./tmdb-logo.test.ts`).
               * The size attributes are the file's viewBox (273.42 × 35.52)
               * rounded, to reserve its shape; CSS sets only the height,
               * smaller than the BeStats wordmark, as TMDB's terms ask.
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
            <p className="pb-1 text-xs leading-relaxed text-muted-foreground md:pb-0">
              {TMDB_ATTRIBUTION}
            </p>
          </li>
          <li className="flex rounded-2xl bg-grouped px-4 py-3 md:px-5">
            <a
              href={IGDB_HOME_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 w-fit items-center gap-3 rounded-sm text-xs text-muted-foreground hover:text-foreground"
            >
              {/*
               * IGDB's press kit SVG, byte for byte (`./igdb-logo.test.ts`),
               * white on transparent for the one dark palette. Its letters
               * fill about 43% of the framed box, so the box is sized to set
               * them at TMDB's wordmark height (12px, then 14px from `md`):
               * the two logos read as the same size, the owner's choice that
               * replaces spec 0032 AC-10's "no taller" (prompts/web-footer-refresh.md).
               * The size attributes are its viewBox (114 × 55).
               */}
              {/* biome-ignore lint/performance/noImgElement: a static local SVG, see the JSDoc above */}
              <img
                src="/igdb-logo.svg"
                alt="IGDB"
                width={114}
                height={55}
                className="h-7 w-auto md:h-8"
              />
              <span>{IGDB_ATTRIBUTION}</span>
            </a>
          </li>
        </ul>

        <div className="flex flex-col border-t border-border pt-3 text-xs text-muted-foreground md:flex-row md:items-center md:justify-between">
          <p className="pt-3 md:pt-0">{COPYRIGHT_LINE}</p>
          <p className="flex items-center whitespace-pre">
            {CREDIT_PREFIX}{" "}
            <a
              href={OPERATOR_GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                TEXT_LINK_CLASS,
                "inline-flex min-h-11 items-center font-medium",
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

/**
 * A legal link drawn as a pill: a `next/link` around `GlassPill`, the web's
 * one glass surface, raised to the 44px touch height, as the store pills do
 * (`app/AGENTS.md`, The three pages). The pill keeps owning its plate, so the
 * footer never paints the bare glass stack itself (packages/core/AGENTS.md,
 * Design rules). The hover filter sits on the pill, not the link, since a
 * filter on an ancestor would cut the pill's backdrop blur off from the page.
 */
function FooterPill({
  href,
  children,
}: {
  href: "/privacy" | "/terms";
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className="group inline-flex min-h-11 rounded-full">
      <GlassPill className="h-11 w-full justify-center px-5 text-sm font-medium whitespace-nowrap transition-[filter] group-hover:brightness-125">
        {children}
      </GlassPill>
    </Link>
  );
}
