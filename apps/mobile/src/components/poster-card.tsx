import type { V1CatalogItem } from "@bestats/core/api/v1/browse";
import {
  gameHref,
  type LibraryType,
  titleHref,
} from "@bestats/core/catalog/media-type";
import { todayUtc } from "@bestats/core/tv/air-status";
import { Image } from "expo-image";
import type { Href } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";

import { FilmIcon } from "@/components/icons";
import { Text } from "@/components/text";
import {
  type CardFace,
  type CardPill,
  catalogFace,
  EMPTY_FACE,
  faceWords,
} from "@/lib/card-face";
import { type CardStatus, useCardState } from "@/lib/card-states";
import {
  gameCardFace,
  movieCardFace,
  showCardFace,
} from "@/lib/catalog-card-actions";
import { sizedImageUri } from "@/lib/images";
import { CARD_FONT_SCALE_CAP } from "@/theme/font-scale";
import { lengthToken, tokenColor } from "@/theme/token-vars";

import { CardLink, type MenuEntry } from "./card-link";
import {
  useGameCardMenu,
  useMovieCardMenu,
  useShowCardMenu,
} from "./card-menus";
import { CardOverlay } from "./card-overlay";
import { GlassPlate, PlateSolid } from "./glass/plate";

/**
 * The href of a catalog card's own page, from core's builders, keyed by media
 * type plus ID since a TMDB movie and show can share a number (AGENTS.md
 * section 8, catalog identity).
 */
export function cardHref(type: LibraryType, id: number): Href {
  return (type === "game" ? gameHref(id) : titleHref(type, id)) as Href;
}

type Props = {
  item: V1CatalogItem;
  type: LibraryType;
  /** The card width in points; the poster keeps the 2:3 shape. */
  width: number;
  /** A short release date pill (Upcoming, Coming soon), or none. */
  dateLabel?: string | null;
  /**
   * Where the user's state for this card stands, from the screen's
   * `useCardStates` (prompts/mobile-look-card-actions.md, decision 5):
   * `plain` (the default) is the catalog card with no menu (decision 6),
   * `pending` the same card with its badge held back.
   */
  status?: CardStatus;
};

/**
 * The 2:3 poster frame every card shares: the artwork with rounded corners
 * and no rim, as the title screen draws its poster, or the film mark and the
 * name on a flat solid plate at the same footprint, then `children` (badges
 * and pills) on opaque plates, since they sit over artwork (the plate rule,
 * decision 4; prompts/mobile-card-parity.md, decision 1).
 */
export function PosterFrame({
  width,
  imageUrl,
  recyclingKey,
  name,
  children,
}: {
  width: number;
  imageUrl: string | null;
  recyclingKey: string;
  name: string;
  children?: ReactNode;
}) {
  const radius = lengthToken("radius-lg");
  return (
    <View
      style={{ width, aspectRatio: 2 / 3, borderRadius: radius }}
      className="overflow-hidden"
    >
      {imageUrl ? (
        <Image
          source={{ uri: sizedImageUri(imageUrl, width) }}
          contentFit="cover"
          recyclingKey={recyclingKey}
          transition={150}
          style={{ width: "100%", height: "100%" }}
        />
      ) : (
        <PlateSolid>
          <GlassPlate
            sheen="none"
            rim="none"
            radius={radius}
            className="h-full w-full items-center justify-center gap-3 p-3"
          >
            <FilmIcon size={28} color={tokenColor("color-muted-foreground")} />
            <Text
              numberOfLines={3}
              className="text-center text-xs text-muted-foreground"
            >
              {name}
            </Text>
          </GlassPlate>
        </PlateSolid>
      )}
      <PlateSolid>{children}</PlateSolid>
    </View>
  );
}

/**
 * The web's poster card, natively: the 2:3 poster in a rounded frame, then
 * the title and year. A missing poster shows the film mark and the title on
 * a flat solid plate, as the web's placeholder does (AGENTS.md section 3).
 *
 * Over the poster it draws what the title's library card draws
 * (prompts/mobile-card-parity.md): a title on one of the user's library
 * pages shows that page's badge and pill, through the same `CardOverlay`;
 * any other title shows its community rating and the row's date pill.
 * Signed in, the badge waits for the user's state, so a community rating
 * never shows and then gives way to the user's own (decision 9).
 *
 * Once the state is known the card carries the type's actions
 * (prompts/mobile-look-card-actions.md): a native long press menu with the
 * title's preview on iOS, an alert on Android, and screen reader actions on
 * both. A tap always opens the title.
 */
export function PosterCard(props: Props) {
  const datePill = rowPill(props.dateLabel);
  if (props.status !== "known") {
    const face =
      props.status === "pending"
        ? { ...EMPTY_FACE, pill: datePill }
        : catalogFace(props.type, props.item.communityRating, datePill);
    return <PosterCardView {...props} face={face} />;
  }
  switch (props.type) {
    case "movie":
      return <MovieCard {...props} />;
    case "tv":
      return <ShowCard {...props} />;
    case "game":
      return <GameCard {...props} />;
  }
}

/** The row's own date pill (Upcoming, Coming soon), or none. */
function rowPill(dateLabel: string | null | undefined): CardPill | null {
  return dateLabel ? { text: dateLabel, label: dateLabel, isDate: true } : null;
}

/**
 * The face of a card whose state is known: its library page's, or the
 * catalog card's when the title is on no page.
 */
function knownFace(props: Props, placed: CardFace | null): CardFace {
  return (
    placed ??
    catalogFace(
      props.type,
      props.item.communityRating,
      rowPill(props.dateLabel),
    )
  );
}

/**
 * Each typed card reads its state and menu hook unconditionally, then draws
 * the card with its badge held back until the state arrives (decision 6).
 */
function MovieCard(props: Props) {
  const { item } = props;
  const today = todayUtc(new Date());
  const state = useCardState("movie", item.id);
  const menu = useMovieCardMenu(item.id, state, item.releaseDate, today);
  if (!state) return <PosterCardView {...props} face={EMPTY_FACE} />;
  return (
    <PosterCardView
      {...props}
      face={knownFace(props, movieCardFace(state, item, today))}
      menu={menu}
    />
  );
}

function ShowCard(props: Props) {
  const { item } = props;
  const state = useCardState("tv", item.id);
  const menu = useShowCardMenu(item.id, item.title, state);
  if (!state) return <PosterCardView {...props} face={EMPTY_FACE} />;
  return (
    <PosterCardView
      {...props}
      face={knownFace(props, showCardFace(state))}
      menu={menu}
    />
  );
}

function GameCard(props: Props) {
  const { item } = props;
  const today = todayUtc(new Date());
  const state = useCardState("game", item.id);
  const menu = useGameCardMenu(item.id, state, item.releaseDate, today);
  if (!state) return <PosterCardView {...props} face={EMPTY_FACE} />;
  return (
    <PosterCardView
      {...props}
      face={knownFace(props, gameCardFace(state, item, today))}
      menu={menu}
    />
  );
}

/** The card as drawn, with its face and, once known, its menu. */
function PosterCardView({
  item,
  type,
  width,
  face,
  menu,
}: Props & { face: CardFace; menu?: MenuEntry[] }) {
  const label = [item.title, item.year, ...faceWords(face)]
    .filter(Boolean)
    .join(", ");
  return (
    <CardLink
      href={cardHref(type, item.id)}
      title={item.title}
      label={label}
      width={width}
      menu={menu}
    >
      <PosterFrame
        width={width}
        imageUrl={item.posterUrl}
        recyclingKey={`${type}:${item.id}`}
        name={item.title}
      >
        {/* A show's pill spans the poster, as on its library card, since
            show cards carry no button (owner's choice, 2026-11-30). */}
        <CardOverlay face={face} width={width} fill={type === "tv"} />
      </PosterFrame>
      {/* Its own width too: inside `Link asChild` the Pressable's function
          style may not reach layout, and a long title then widens the card
          past its grid column (found on Search, slice 5). */}
      <View className="gap-0.5" style={{ width }}>
        <Text
          numberOfLines={2}
          maxFontSizeMultiplier={CARD_FONT_SCALE_CAP}
          className="text-sm font-semibold text-foreground"
        >
          {item.title}
        </Text>
        {item.year !== null ? (
          <Text
            maxFontSizeMultiplier={CARD_FONT_SCALE_CAP}
            className="text-xs text-text-secondary"
          >
            {item.year}
          </Text>
        ) : null}
      </View>
    </CardLink>
  );
}
