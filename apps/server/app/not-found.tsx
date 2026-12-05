import { cn } from "cn";
import type { Metadata } from "next";
import Link from "next/link";

import { TEXT_LINK_CLASS } from "@/components/text-link";

export const metadata: Metadata = {
  title: "Page not found",
};

/**
 * The 404 for every URL no route matches, the old website's pages included
 * (spec 0038, AC-1, AC-4). Inside the shared shell, with one way back: the
 * home page. A Server Component with no request state, so it prerenders
 * (`app/AGENTS.md`, Routing).
 */
export default function NotFound() {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-4 py-12 text-center">
      <h1 className="text-3xl leading-tight font-bold tracking-[-0.03em] text-foreground">
        Page not found
      </h1>
      <p className="max-w-[40ch] text-muted-foreground">
        There&rsquo;s nothing at this address.
      </p>
      <Link
        href="/"
        className={cn(TEXT_LINK_CLASS, "inline-flex min-h-11 items-center")}
      >
        Go to the home page
      </Link>
    </section>
  );
}
