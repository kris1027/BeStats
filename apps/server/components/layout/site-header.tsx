import Link from "next/link";

import { AppIcon } from "@/components/app-icon";

import { SITE_NAME } from "@/lib/seo/metadata";

/**
 * The slim header over `/`, `/privacy`, `/terms` and the 404 (spec 0038,
 * AC-4): the app icon and the wordmark, linking home. Nothing else, since the
 * site has no other page to reach and no account to show.
 *
 * Flat on the page background like the old navbar (components/AGENTS.md,
 * backdrop blur), and a Server Component that reads no request state, so every
 * page that wears it stays prerendered (AC-5, AC-6). The wordmark beside the
 * icon names the link.
 * The link is 44px tall, the mobile touch height.
 */
export function SiteHeader() {
  return (
    <header className="mx-auto w-full max-w-5xl px-4 py-3">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center gap-2.5 rounded-sm text-xl leading-none font-extrabold tracking-[-0.03em] text-foreground"
      >
        <AppIcon size={28} className="size-7" />
        {SITE_NAME}
      </Link>
    </header>
  );
}
