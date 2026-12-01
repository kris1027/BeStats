import type { Metadata } from "next";
import { Inter } from "next/font/google";

import { PageBackground } from "@/components/layout/page-background";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { APP_PITCH, SITE_NAME, shareMetadata } from "@/lib/seo/metadata";
import { siteUrl } from "@/lib/seo/site";
import "./globals.css";

/**
 * Inter, the typeface every one of the original designs set (spec 0004,
 * AC-2). Loaded as the variable font, so weights 400 through 800 arrive in one
 * file rather than five requests, and `display: "swap"` so text is readable
 * while it loads instead of invisible.
 *
 * The two typefaces the Next.js starter installed are gone: nothing in the
 * UI uses either of them.
 */
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const origin = siteUrl();

/**
 * The defaults every page starts from (spec 0016, AC-3, AC-20).
 *
 * `metadataBase` is set only when the site URL is valid, so a missing value
 * never fails the build. The description is the pitch the home page shows
 * (spec 0038, AC-12). The legal pages set their own share fields through
 * `catalogMetadata()`, because the merge is shallow and nested fields are
 * replaced, not combined.
 */
export const metadata: Metadata = {
  metadataBase: origin === null ? undefined : new URL(origin),
  title: {
    default: SITE_NAME,
    template: `%s · ${SITE_NAME}`,
  },
  description: APP_PITCH,
  ...shareMetadata({}),
};

/**
 * The shell of the three pages and the 404 (spec 0038, AC-4, AC-5): the slim
 * header, one main region and the footer, over the still page background.
 *
 * Everything here is a Server Component that reads no cookie, header or
 * session, so every page prerenders whole and ships no client code of its own
 * (`app/no-client-components.test.ts`). `SiteFooter` carries TMDB's and
 * IGDB's attribution on every page (spec 0017, AC-1; AGENTS.md section 12),
 * and `<main>` keeps `flex-1` so a short page pushes it to the bottom.
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full`}>
      <body className="flex min-h-full flex-col antialiased">
        <PageBackground />
        <SiteHeader />
        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-8 md:py-12">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
