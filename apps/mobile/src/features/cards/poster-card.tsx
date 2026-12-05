import type { V1CatalogItem } from "@bestats/core/api/v1/browse";
import { isGameReleased } from "@bestats/core/catalog/game-page";
import {
  gameHref,
  type LibraryType,
  titleHref,
} from "@bestats/core/catalog/media-type";
import { isMovieReleased } from "@bestats/core/catalog/movie-page";
import { CATALOG_CARD_ACTION_LABELS } from "@bestats/core/tracking/messages";
import { airStatus, todayUtc } from "@bestats/core/tv/air-status";
import { Image } from "expo-image";
import type { Href } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";
import {
  type CardFace,
  type CardPill,
  catalogFace,
  EMPTY_FACE,
  faceWords,
} from "@/features/cards/card-face";
import { type CardStatus, useCardState } from "@/features/cards/card-states";
import {
  type CardPlace,
  gameCardFace,
  movieCardFace,
  showCardFace,
} from "@/features/cards/catalog-card-actions";
import {
  type CardAction,
  type CardActionKind,
  type CardActionLook,
  gameCardAction,
  movieCardAction,
} from "@/features/cards/library-actions";
import { sizedImageUri } from "@/lib/images";
import { GlassPlate, PlateSolid } from "@/ui/glass/plate";
import { FilmIcon } from "@/ui/icons";
import { Text } from "@/ui/text";
import { CARD_FONT_SCALE_CAP } from "@/ui/theme/font-scale";
import { lengthToken, tokenColor } from "@/ui/theme/token-vars";
import { CARD_ACTION_SIZE, CardActionButton } from "./card-action-button";
import { CardLink, type MenuEntry } from "./card-link";
import {
  useGameCardMenu,
  useMovieCardMenu,
  useShowCardMenu,
} from "./card-menus";
import { CARD_INSET, CardOverlay } from "./card-overlay";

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
   * `useCardStates` (prompts/mobile-look-card-actions.md at v0.0.105, decision 5):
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
 * (prompts/mobile-look-card-actions.md at v0.0.105): a native long press menu with the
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
 * A card's quick action: how its button looks, what it says, and the card
 * menu entry it runs, so the button and the long press do the same write
 * with the same Undo.
 */
type QuickAction = { look: CardActionLook; label: string; menuId: string };

/** The menu entry each library quick action runs. */
const ACTION_MENU_ID: Partial<Record<CardActionKind, string>> = {
  unplan_movie: "plan",
  unmark_movie: "watched",
  remove_game: "status",
};

/**
 * The add button of a released title on no library page: Plan, Track or
 * Want to play, the web cards' words (owner's choice, 2026-12-03). An
 * unreleased title keeps the long press menu alone. Dates are UTC days
 * (AGENTS.md section 9).
 */
function addAction(props: Props, today: string): QuickAction | null {
  const { item, type } = props;
  switch (type) {
    case "movie":
      return isMovieReleased(item.releaseDate, today)
        ? {
            look: "plan",
            label: CATALOG_CARD_ACTION_LABELS.plan(item.title),
            menuId: "plan",
          }
        : null;
    case "tv":
      return airStatus(item.releaseDate, today) === "aired"
        ? {
            look: "plan",
            label: CATALOG_CARD_ACTION_LABELS.track(item.title),
            menuId: "tracking",
          }
        : null;
    case "game":
      return isGameReleased(item.releaseDate, today)
        ? {
            look: "plan",
            label: CATALOG_CARD_ACTION_LABELS.wantToPlay(item.title),
            menuId: "status",
          }
        : null;
  }
}

/**
 * What a card whose state is known draws: its library page's face and quick
 * action, or the catalog card's face and the add button when the title is
 * on no page (prompts/mobile-card-parity.md).
 *
 * @param pageAction The type's quick action on a page; a show has none.
 */
function placedView(
  props: Props,
  place: CardPlace | null,
  today: string,
  pageAction?: (page: CardPlace["page"]) => CardAction | null,
): { face: CardFace; action: QuickAction | null } {
  if (place === null) {
    return {
      face: catalogFace(
        props.type,
        props.item.communityRating,
        rowPill(props.dateLabel),
      ),
      action: addAction(props, today),
    };
  }
  const action = pageAction?.(place.page) ?? null;
  const menuId = action ? ACTION_MENU_ID[action.kind] : undefined;
  return {
    face: place.face,
    action:
      action && menuId
        ? { look: action.look, label: action.label, menuId }
        : null,
  };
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
      {...placedView(props, movieCardFace(state, item, today), today, (page) =>
        movieCardAction(page, item.title),
      )}
      menu={menu}
    />
  );
}

function ShowCard(props: Props) {
  const { item } = props;
  const today = todayUtc(new Date());
  const state = useCardState("tv", item.id);
  const menu = useShowCardMenu(item.id, item.title, state);
  if (!state) return <PosterCardView {...props} face={EMPTY_FACE} />;
  return (
    <PosterCardView
      {...props}
      {...placedView(props, showCardFace(state, item.communityRating), today)}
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
      {...placedView(props, gameCardFace(state, item, today), today, (page) =>
        gameCardAction(
          page,
          item.title,
          state.status === "playing" || state.status === "finished",
        ),
      )}
      menu={menu}
    />
  );
}

/**
 * The card as drawn, with its face and, once known, its menu and the quick
 * action its library card carries, laid beside the link rather than inside
 * it, as on `LibraryCard` (prompts/mobile-card-quick-actions.md at v0.0.105).
 */
function PosterCardView({
  item,
  type,
  width,
  face,
  action = null,
  menu,
}: Props & {
  face: CardFace;
  action?: QuickAction | null;
  menu?: MenuEntry[];
}) {
  const label = [item.title, item.year, ...faceWords(face)]
    .filter(Boolean)
    .join(", ");
  const entry = action && menu?.find((item) => item.id === action.menuId);
  // An add button runs only an add: a tracked show the catalog could not
  // place still has Stop tracking under the same menu id.
  const quick =
    action && entry && !(action.look === "plan" && entry.destructive)
      ? { action, entry }
      : null;
  const card = (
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
        {/* With no button beside it, the pill spans the poster with its
            text centred, as on the library card (owner's choice,
            2026-12-03). */}
        <CardOverlay
          face={face}
          width={width}
          fill={!quick}
          reserveRight={quick ? CARD_INSET + CARD_ACTION_SIZE : 0}
        />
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
  if (!quick) return card;

  const posterHeight = (width * 3) / 2;
  return (
    <View style={{ width }}>
      {card}
      <View
        style={{
          position: "absolute",
          right: CARD_INSET,
          top: posterHeight - CARD_INSET - CARD_ACTION_SIZE,
        }}
      >
        <PlateSolid>
          <CardActionButton
            look={quick.action.look}
            label={quick.action.label}
            disabled={quick.entry.disabled}
            onPress={quick.entry.onPress}
          />
        </PlateSolid>
      </View>
    </View>
  );
}
