import { TOKENS } from "@bestats/core/tokens";
import { ImageResponse } from "next/og";

import { APP_PITCH, SITE_NAME } from "@/lib/seo/metadata";

export const alt = `${SITE_NAME}. ${APP_PITCH}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * The site card: the share image of every page (spec 0016, AC-19, AC-20), with
 * the home page's pitch as its tagline (spec 0038, AC-12).
 *
 * Its colours come from `@bestats/core/tokens`, the one token source
 * (spec 0039, AC-8), so the card follows the theme and this file holds no
 * colour value (`design-tokens-boundary.test.ts`). It reads no request data,
 * no file and calls no TMDB endpoint, so the build renders it once. The
 * default `ImageResponse` font is used, so the build fetches no font.
 */
export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "0 96px",
        gap: 24,
        background: TOKENS["color-background"],
      }}
    >
      <div
        style={{
          fontSize: 128,
          fontWeight: 700,
          letterSpacing: "-0.04em",
          color: TOKENS["color-foreground"],
        }}
      >
        {SITE_NAME}
      </div>
      <div style={{ fontSize: 44, color: TOKENS["color-muted-foreground"] }}>
        {APP_PITCH}
      </div>
    </div>,
    size,
  );
}
