import { View } from "react-native";

import { CalendarIcon, NextEpisodeIcon } from "@/components/icons";
import type { CardFace } from "@/lib/card-face";

import { GlassPill, RatingStar } from "./glass-pill";

/** The icon size inside a card's compact pills. */
const CARD_ICON_SIZE = 11;

/**
 * The inset of every badge, pill and button from a poster's edge, the web's
 * 10px card corners (components/AGENTS.md, Card corners). Every card reads
 * it, so the catalog and library cards place their corners alike.
 */
export const CARD_INSET = 10;

/**
 * What every card draws over its poster (prompts/mobile-card-parity.md,
 * decision 2): the badge at the top left, cyan on the score plate for the
 * user's own value and amber for a community rating, never the same tone
 * (AGENTS.md section 9), and the pill at the foot, led by the icon key's
 * mark (the TV for the next episode, the calendar for a date). The catalog
 * cards and the library cards both draw it from a `CardFace`, so a title
 * looks the same on Home as on its library page.
 *
 * Place it inside `PosterFrame`, whose plate keeps the pills opaque over the
 * artwork (the plate rule).
 *
 * @param width The poster's width, which bounds the pill.
 * @param fill Stretch the pill across the poster, as a show card does, since
 * show cards carry no button (owner's choice, 2026-11-30).
 * @param reserveRight Room kept clear at the pill's right for a button
 * beside it (a library card's quick action).
 */
export function CardOverlay({
  face,
  width,
  fill = false,
  reserveRight = 0,
}: {
  face: CardFace;
  width: number;
  fill?: boolean;
  reserveRight?: number;
}) {
  const { badge, pill } = face;
  const personal = badge?.tone === "personal";
  return (
    <>
      {badge ? (
        <View
          style={{ position: "absolute", top: CARD_INSET, left: CARD_INSET }}
        >
          <GlassPill
            tone={personal ? "score" : "neutral"}
            icon={
              <RatingStar
                tone={personal ? "personal" : "community"}
                size={CARD_ICON_SIZE}
              />
            }
            accessibilityLabel={badge.label}
            compact
          >
            {badge.text}
          </GlassPill>
        </View>
      ) : null}
      {pill ? (
        <View
          style={{
            position: "absolute",
            bottom: CARD_INSET,
            left: CARD_INSET,
            ...(fill
              ? { right: CARD_INSET }
              : { maxWidth: width - CARD_INSET * 2 - reserveRight }),
          }}
        >
          <GlassPill
            icon={
              pill.nextEpisode ? (
                <NextEpisodeIcon size={CARD_ICON_SIZE} />
              ) : pill.isDate ? (
                <CalendarIcon size={CARD_ICON_SIZE} />
              ) : null
            }
            fitDate={pill.isDate}
            fill={fill}
            accessibilityLabel={pill.label}
            compact
          >
            {pill.text}
          </GlassPill>
        </View>
      ) : null}
    </>
  );
}
