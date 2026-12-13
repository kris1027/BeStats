import { ageRatingLabel } from "@bestats/core/catalog/where-to-watch";
import { use } from "react";
import { View } from "react-native";
import { TitleScrollContext } from "@/features/titles/section-nav";
import { HERO_TEXT_FROM } from "@/features/titles/title-backdrop";
import { PlateSolid } from "@/ui/glass/plate";
import { GlassPill } from "@/ui/glass-pill";
import { Text } from "@/ui/text";

/** The hero title's Dynamic Type cap: it sits in the artwork's fixed fade. */
const TITLE_FONT_SCALE_CAP = 1.3;

type Props = {
  title: string;
  /** The meta line parts (dates, runtime, seasons); empty parts drop out. */
  meta: readonly (string | null)[];
  /** Genres and the show's status, drawn as labels (not controls). */
  chips: readonly string[];
  /**
   * The age rating for the connection's country, from the extras read; null
   * while it loads, after it failed and when the country has none.
   */
  ageRating?: { rating: string; regionName: string } | null;
};

/**
 * The title page hero (prompts/media-detail-redesign.md, decision 5): the
 * title, meta line and chips set over the artwork's lower part, where the
 * backdrop's fade (`HERO_FADE`) keeps every text colour at 4.5:1. The block
 * starts no higher than `HERO_TEXT_FROM`; longer text at large sizes grows
 * down onto the page, never up into the clearer artwork. The chips are
 * opaque plates, since they sit over artwork (packages/core/AGENTS.md,
 * Design rules). With no artwork it is a plain block on the page.
 */
export function TitleHero({ title, meta, chips, ageRating = null }: Props) {
  const heroHeight = use(TitleScrollContext)?.heroHeight ?? null;
  const textArea =
    heroHeight === null ? 0 : Math.round(heroHeight * (1 - HERO_TEXT_FROM));
  const line = meta.filter(Boolean).join(" · ");
  // The age pill leads with the rating alone; VoiceOver hears which country
  // it is for, as the web's `AgeRatingChip` says it.
  const spoken = [
    ...(ageRating
      ? [`${ageRatingLabel(ageRating.regionName)}: ${ageRating.rating}`]
      : []),
    ...chips,
  ];

  return (
    <View
      testID="title-hero"
      className="justify-end gap-2.5 px-5 pb-4"
      style={
        heroHeight === null
          ? { paddingTop: 16 }
          : { marginTop: -textArea, minHeight: textArea }
      }
    >
      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={TITLE_FONT_SCALE_CAP}
        className="text-[34px] font-extrabold leading-[36px] tracking-tight text-foreground"
      >
        {title}
      </Text>
      {line ? (
        <Text className="text-[15px] text-text-secondary">{line}</Text>
      ) : null}
      {spoken.length > 0 ? (
        <PlateSolid>
          <View
            accessible
            accessibilityLabel={spoken.join(", ")}
            className="flex-row flex-wrap gap-1.5"
          >
            {ageRating ? <GlassPill>{ageRating.rating}</GlassPill> : null}
            {chips.map((chip) => (
              <GlassPill key={chip}>{chip}</GlassPill>
            ))}
          </View>
        </PlateSolid>
      ) : null}
    </View>
  );
}
