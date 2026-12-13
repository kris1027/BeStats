import { View } from "react-native";
import type { CardFace } from "@/features/cards/card-face";
import { GlassPill } from "@/ui/glass-pill";
import { CalendarIcon, NextEpisodeIcon } from "@/ui/icons";
import { ScoreRing } from "@/ui/score-ring";

/** The icon size inside a card's compact pills. */
const CARD_ICON_SIZE = 11;

/**
 * The inset of every badge, pill and button from a poster's edge, the web's
 * 10px card corners. Every card reads
 * it, so the catalog and library cards place their corners alike.
 */
export const CARD_INSET = 10;

/**
 * What every card draws over its poster (prompts/mobile-card-parity.md,
 * decision 2): the badge at the top left, the app's one `ScoreRing` at its
 * 30pt card size on an opaque plate (prompts/score-ring-everywhere.md,
 * decisions 1 and 2), cyan for the user's own value and the red to
 * green scale for a community rating (prompts/community-rating-scale.md),
 * never the same tone (AGENTS.md section 9), and the
 * pill at the foot, led by the icon key's
 * mark (the TV for the next episode, the calendar for a date). The catalog
 * cards and the library cards both draw it from a `CardFace`, so a title
 * looks the same on Home as on its library page.
 *
 * Place it inside `PosterFrame`, whose plate keeps the pills opaque over the
 * artwork; the ring brings its own opaque plate (the plate rule).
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
  return (
    <>
      {badge ? (
        <View
          accessible
          accessibilityLabel={badge.label}
          style={{ position: "absolute", top: CARD_INSET, left: CARD_INSET }}
        >
          <ScoreRing
            value={badge.value}
            tone={badge.tone}
            text={badge.text}
            size="card"
            plate
          />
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
