import { STORE_LINKS, type StoreLinks } from "@bestats/core/store-links";
import { cn } from "cn";

import { GlassPill } from "@/components/glass-pill";

const STORES = [
  { key: "appStore", name: "App Store" },
  { key: "googlePlay", name: "Google Play" },
] as const;

// The 44px touch height (components/AGENTS.md, touch targets), taller than the
// 28px badge `GlassPill` draws by default.
const STORE_PILL = "h-11 px-4 text-sm";

/**
 * The two store pills on the home page (spec 0038, AC-3).
 *
 * While `links` is null each pill is a plain `<span>` reading "Coming soon":
 * not a link and not focusable, so a keyboard never lands on something that
 * goes nowhere, while a screen reader still reads its text. Once both listings
 * exist each pill is a real link in the same tab. Own text pills, not the
 * official badge art, which the stores allow only beside a live listing.
 *
 * @param links Defaults to `STORE_LINKS`; the test passes its own.
 */
export function StorePills({
  links = STORE_LINKS,
}: {
  links?: StoreLinks | null;
}) {
  return (
    <ul className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
      {STORES.map((store) => (
        <li key={store.key}>
          {links === null ? (
            <GlassPill
              aria-disabled="true"
              className={cn(STORE_PILL, "text-muted-foreground")}
            >
              {store.name} · Coming soon
            </GlassPill>
          ) : (
            <a
              href={links[store.key]}
              rel="noopener"
              className="inline-flex rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <GlassPill className={STORE_PILL}>{store.name}</GlassPill>
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}
