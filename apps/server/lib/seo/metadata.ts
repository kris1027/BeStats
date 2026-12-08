import { SERVICE_NAME } from "@bestats/core/legal/operator";
import type { Metadata } from "next";

import { absoluteUrl } from "./site";

/**
 * The site's name: the tab title suffix and every share card's `og:site_name`.
 * It is core's `SERVICE_NAME`, the one the footer's copyright prints too, so
 * the two never drift (packages/core/AGENTS.md, Legal text).
 */
export const SITE_NAME = SERVICE_NAME;

/**
 * The one line pitch the home page, the root description and the share card
 * all show, so the three never drift apart (spec 0038, AC-2, AC-12).
 */
export const APP_PITCH =
  "Track the movies, shows and games you watch and play.";

/**
 * The path Next.js serves the root `app/opengraph-image.tsx` at, the share
 * card of every page (spec 0016, AC-10).
 */
export const SITE_CARD_PATH = "/opengraph-image";

/** What `pageMetadata()` needs to describe one page. */
export type PageMetadataInput = {
  /** The raw title; the root template adds ` · BeStats` in the tab only. */
  title: string;
  description: string;
  /** The page path, with no query string. */
  path: string;
};

/**
 * The absolute site card URL, or null without a site URL, so a page with no
 * site URL simply carries no `og:image` (spec 0016, AC-11;
 * `app/AGENTS.md`, SEO).
 */
export function siteCardUrl(): string | null {
  return absoluteUrl(SITE_CARD_PATH);
}

/**
 * The Open Graph and X card fields every page shares as, so the site name,
 * locale, card size and image fallback are written once (spec 0016, AC-10,
 * AC-11).
 *
 * `images` is always set to the site card, because Next merges metadata
 * shallowly and a page that sets `openGraph` would otherwise lose the root
 * layout's site card (`app/AGENTS.md`, SEO). Without a site URL it is
 * undefined, so no `og:image` is emitted rather than a relative one (AC-3).
 * Every page is a plain `website`: the catalog pages and their artwork went
 * with spec 0038.
 */
export function shareMetadata({
  title,
  description,
  url,
}: {
  title?: string;
  description?: string;
  /** The absolute canonical; omitted on pages that have none. */
  url?: string;
}): Pick<Metadata, "openGraph" | "twitter"> {
  const shareImage = siteCardUrl();
  const images = shareImage === null ? undefined : [shareImage];

  return {
    openGraph: {
      title,
      description,
      url,
      siteName: SITE_NAME,
      locale: "en_US",
      type: "website",
      images,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images,
    },
  };
}

/**
 * The metadata of `/privacy` and `/terms`: title, canonical, Open Graph and X
 * card, built in one place (spec 0016, AC-10; spec 0038, AC-12;
 * `app/AGENTS.md`, SEO). The home page sets only its own title, since
 * the root layout's share fields already describe it.
 *
 * Every URL is written out absolute here rather than left relative for
 * `metadataBase` to resolve, so a missing site URL drops those fields instead
 * of failing the build (AC-3).
 */
export function pageMetadata({
  title,
  description,
  path,
}: PageMetadataInput): Metadata {
  const url = absoluteUrl(path) ?? undefined;

  return {
    title,
    description,
    alternates: url === undefined ? undefined : { canonical: url },
    ...shareMetadata({ title, description, url }),
  };
}
