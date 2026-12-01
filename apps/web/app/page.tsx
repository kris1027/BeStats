import type { Metadata } from "next";

import { StorePills } from "@/components/store-pills";
import { APP_PITCH, SITE_NAME } from "@/lib/seo/metadata";
import { absoluteUrl } from "@/lib/seo/site";

const canonical = absoluteUrl("/") ?? undefined;

export const metadata: Metadata = {
  title: { absolute: SITE_NAME },
  description: APP_PITCH,
  alternates: canonical === undefined ? undefined : { canonical },
};

/**
 * `/`, the page about the app (spec 0038, AC-2, AC-3, AC-6).
 *
 * Exactly the facts that exist today: the icon, the name, the pitch and the
 * store pills, which read "Coming soon" until `STORE_LINKS` holds the two
 * listings. No screenshots, ratings or counts, since none are real yet
 * (AGENTS.md section 14). A Server Component that reads no request state, so
 * the build prerenders it whole.
 *
 * The icon is a plain `<img>`: `next/image` would route it through the custom
 * catalog loader, and a 9KB PNG gains nothing from an optimizer. `alt` is
 * empty because the heading beside it names the app.
 */
export default function HomePage() {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-8 py-12 text-center">
      <div className="flex flex-col items-center gap-5">
        {/* biome-ignore lint/performance/noImgElement: a static local icon, see the JSDoc above */}
        <img
          src="/app-icon.png"
          alt=""
          width={96}
          height={96}
          className="size-24 rounded-[22%]"
        />
        <h1 className="text-4xl leading-none font-extrabold tracking-[-0.03em] text-foreground md:text-5xl">
          {SITE_NAME}
        </h1>
        <p className="max-w-[32ch] text-lg text-muted-foreground md:text-xl">
          {APP_PITCH}
        </p>
      </div>
      <StorePills />
    </section>
  );
}
