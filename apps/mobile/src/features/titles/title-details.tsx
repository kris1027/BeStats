import type { V1Movie } from "@bestats/core/api/v1/movie";
import type { V1Show } from "@bestats/core/api/v1/show";
import {
  formatAirDate,
  formatUsdCompact,
  languageName,
} from "@bestats/core/format";
import { DETAIL_PAGE_COPY } from "@bestats/core/tracking/messages";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { GroupedSurface } from "@/ui/grouped-surface";
import { Text } from "@/ui/text";

/** An overview longer than this gets More / Less (decision 11). */
const CLAMP_CHARACTERS = 320;
const CLAMP_LINES = 6;
/** A fact value longer than this takes the whole row. */
const LONG_FACT = 28;

type CrewLine = { label: string; names: readonly string[] };

/**
 * The key crew under the overview, the web's `CrewLines` (spec 0022,
 * AC-15): each line only when it has a name, nothing when none does, since
 * the app shows only real metadata (AGENTS.md sections 3 and 14). A line
 * reads as one sentence to VoiceOver, "Directed by Denis Villeneuve", and
 * draws as a label and name column (prompts/media-detail-redesign.md,
 * decision 11).
 */
export function CrewLines({ lines }: { lines: readonly CrewLine[] }) {
  const shown = lines.filter((line) => line.names.length > 0);
  if (shown.length === 0) return null;
  return (
    <View className="gap-2">
      {shown.map((line) => (
        <View
          key={line.label}
          accessible
          accessibilityLabel={`${line.label} ${line.names.join(", ")}`}
          className="flex-row gap-3"
        >
          <Text className="w-[104px] text-[15px] text-text-secondary">
            {line.label}
          </Text>
          <Text className="flex-1 text-[15px] font-semibold text-foreground">
            {line.names.join(", ")}
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * A title's overview as body text under the actions, or the `missing` line
 * when the catalog has none and the screen names that, so no title shows an
 * empty block or invented text (AGENTS.md sections 3 and 14). A long one
 * clamps to six lines with More / Less, and a game's story (`extra`) shows
 * under its heading once expanded, or whole when there is no summary
 * (prompts/media-detail-redesign.md, decision 11).
 */
export function Overview({
  text,
  missing,
  extra = null,
}: {
  text: string | null;
  missing?: string;
  extra?: { heading: string; text: string | null } | null;
}) {
  const [expanded, setExpanded] = useState(false);
  const extraText = extra?.text
    ? { heading: extra.heading, text: extra.text }
    : null;
  if (!text) {
    // With no summary, the story is the overview, shown whole.
    if (extraText) {
      return <Body>{extraText.text}</Body>;
    }
    return missing ? (
      <Text className="text-text-secondary">{missing}</Text>
    ) : null;
  }
  const canExpand = text.length > CLAMP_CHARACTERS || extraText !== null;
  return (
    <View className="gap-3">
      <Body lines={canExpand && !expanded ? CLAMP_LINES : undefined}>
        {text}
      </Body>
      {expanded && extraText ? (
        <View className="gap-2">
          <Text
            accessibilityRole="header"
            className="text-[17px] font-bold text-foreground"
          >
            {extraText.heading}
          </Text>
          <Body>{extraText.text}</Body>
        </View>
      ) : null}
      {canExpand ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          accessibilityLabel={
            expanded ? DETAIL_PAGE_COPY.less : DETAIL_PAGE_COPY.more
          }
          onPress={() => setExpanded(!expanded)}
          hitSlop={12}
          className="self-start py-1"
        >
          <Text className="text-[15px] font-bold text-foreground underline">
            {expanded ? DETAIL_PAGE_COPY.less : DETAIL_PAGE_COPY.more}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Body({ children, lines }: { children: string; lines?: number }) {
  return (
    <Text numberOfLines={lines} className="text-base leading-6 text-foreground">
      {children}
    </Text>
  );
}

/**
 * A title's tagline, italic in the secondary colour after the tracking
 * controls, as the web shows it on both movie and show pages; nothing when
 * the catalog has none (AGENTS.md sections 3 and 14). Regular weight only:
 * Inter Italic is embedded at 400 alone (apps/mobile/AGENTS.md, fonts).
 */
export function Tagline({ text }: { text: string | null }) {
  return text ? (
    <Text className="italic text-text-secondary">{text}</Text>
  ) : null;
}

export type Fact = { label: string; value: string };

/**
 * A fact with a text value, or null when there is none, so an empty catalog
 * value is left out rather than shown as blank (AGENTS.md section 14).
 */
export function textFact(label: string, value: string | null): Fact | null {
  return value === null || value === "" ? null : { label, value };
}

/** Company or network names joined, or null when TMDB lists none. */
function namesFact(
  label: string,
  companies: readonly { name: string }[],
): Fact | null {
  return companies.length === 0
    ? null
    : { label, value: companies.map((company) => company.name).join(", ") };
}

/** Whether any fact has a value, so the screen can leave its section out. */
export function hasFacts(facts: ReadonlyArray<Fact | null>): boolean {
  return facts.some((fact) => fact !== null);
}

/**
 * The Details grid at the end of a title screen, the web's `FactsPanel`
 * (spec 0022, AC-16) as two columns of flat grouped tiles, a long value
 * across both (prompts/media-detail-redesign.md, decision 14; the grouped
 * surface is prompts/mobile-grouped-surfaces.md, decision 3): labelled
 * values, each only when the catalog has one, never Unknown or 0, and
 * nothing at all when none has a value (AGENTS.md section 14). The screen's
 * Details section names it.
 */
export function FactsPanel({ facts }: { facts: ReadonlyArray<Fact | null> }) {
  const shown = facts.filter((fact): fact is Fact => fact !== null);
  if (shown.length === 0) return null;
  return (
    <View className="flex-row flex-wrap gap-2">
      {shown.map((fact) => (
        <GroupedSurface
          key={fact.label}
          accessible
          accessibilityLabel={`${fact.label}: ${fact.value}`}
          className="gap-1 px-3.5 py-3"
          // Two tiles a row, a long value across both (decision 14).
          style={{
            flexBasis: isLongFact(fact) ? "100%" : "48%",
            flexGrow: 1,
          }}
        >
          <Text className="text-xs text-text-secondary">{fact.label}</Text>
          <Text className="text-[15px] font-medium leading-5 text-foreground">
            {fact.value}
          </Text>
        </GroupedSurface>
      ))}
    </View>
  );
}

/** A fact whose value would wrap badly in half the width. */
function isLongFact(fact: Fact): boolean {
  return fact.value.length > LONG_FACT || fact.value.includes("\n");
}

/**
 * A movie's facts, as the web's `MovieFacts`, from the v1 movie read, so both
 * apps list the same facts in the same order (AGENTS.md section 3); a value
 * the catalog lacks is dropped, never invented (section 14).
 */
export function movieFacts(movie: V1Movie): Array<Fact | null> {
  return [
    textFact("Status", movie.status),
    movie.originalTitle !== movie.title
      ? textFact("Original title", movie.originalTitle)
      : null,
    textFact("Original language", languageName(movie.originalLanguage)),
    movie.budget === null
      ? null
      : { label: "Budget", value: formatUsdCompact(movie.budget) },
    movie.revenue === null
      ? null
      : { label: "Revenue", value: formatUsdCompact(movie.revenue) },
    namesFact("Production companies", movie.productionCompanies),
  ];
}

/**
 * A show's facts, as the web's `ShowFacts`. Networks are names only: the
 * web's logo tiles are left out (prompts/mobile-look-title-pages.md at v0.0.105,
 * decision 7). Same order as the web (AGENTS.md section 3); air dates are
 * UTC days (section 9).
 */
export function showFacts(show: V1Show): Array<Fact | null> {
  return [
    textFact("Status", show.status),
    textFact("Type", show.type),
    textFact("Original language", languageName(show.originalLanguage)),
    namesFact("Networks", show.networks),
    namesFact("Production companies", show.productionCompanies),
    textFact("First aired", formatAirDate(show.firstAirDate)),
    textFact("Last aired", formatAirDate(show.lastAirDate)),
  ];
}
