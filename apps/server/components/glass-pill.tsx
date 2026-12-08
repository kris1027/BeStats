import { cn } from "cn";
import type * as React from "react";

/**
 * The pill shell: plate, then glass, then rim, fully rounded, bold 13px text
 * (spec 0004, AC-10; `app/AGENTS.md`, The three pages).
 *
 * The opaque plate is applied here rather than left to the caller, so a
 * caller class can extend the pill but never drop the plate that keeps its
 * text at 4.5:1 over the page background (AC-5). The store pills and the
 * footer's legal links are its users on the web, each raised to 44px; the mobile app draws its own `GlassPill`, which keeps the
 * personal score tone.
 */
export function GlassPill({
  className,
  children,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="glass-pill"
      className={cn(
        "glass glass-shadow glass-rim glass-plate inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[13px] leading-none font-bold text-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
