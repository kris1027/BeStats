import { gameIdParamSchema, type V1Game } from "@bestats/core/api/v1/game";
import { formatAirDate, formatGameReleaseDate } from "@bestats/core/format";
import { GAME_STATUS_LABELS } from "@bestats/core/tracking/messages";
import { GAME_STATUSES } from "@bestats/core/tracking/types";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import {
  catalogKeys,
  fetchGame,
  fetchSimilarGames,
} from "@/features/catalog/catalog";
import { GameTracking } from "@/features/titles/game-tracking";
import { ScreenshotRow } from "@/features/titles/screenshot-row";
import { SectionHeading } from "@/features/titles/section-heading";
import { SectionBar, TitleSection } from "@/features/titles/section-nav";
import { CommunityCell, SizeCell } from "@/features/titles/stat-strip";
import {
  CrewLines,
  FactsPanel,
  hasFacts,
  Overview,
  textFact,
} from "@/features/titles/title-details";
import { MoreLikeThis, WhereToPlay } from "@/features/titles/title-extras";
import { TitleScroll } from "@/features/titles/title-header";
import { TitleHero } from "@/features/titles/title-hero";
import { TitleSkeleton } from "@/features/titles/title-skeleton";
import {
  Trailers,
  titleTrailers,
  trailerHeading,
} from "@/features/titles/trailer-card";
import { fetchTitleState, trackingKeys } from "@/features/tracking/tracking";
import { useSession } from "@/lib/session";

import { TitleRead } from "./title-states";

/**
 * A game's page in the Immersive layout (prompts/media-detail-redesign.md):
 * the public detail from `/api/v1/games/{id}` as a hero over the artwork,
 * the stat strip (IGDB, the user's score, platforms) and the status
 * control, then the section bar over Overview (summary with the story
 * behind More, crew, Where to play), Media (trailer and screenshots),
 * Similar and Details. Every part IGDB has no value for is left out rather
 * than invented (spec 0031, AC-11), and IGDB's community rating stays
 * labelled IGDB, apart from the user's score (AGENTS.md section 9). The
 * trailer opens YouTube and Similar reads `/api/v1/games/{id}/similar`
 * (prompts/mobile-look-title-extras.md at v0.0.105).
 */
export function GameScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const parsed = gameIdParamSchema.safeParse(params.id);
  const id = parsed.success ? parsed.data : 0;
  const { session } = useSession();
  const game = useQuery({
    queryKey: catalogKeys.game(id),
    queryFn: () => fetchGame(id),
    enabled: parsed.success,
  });
  const state = useQuery({
    queryKey: trackingKeys.title("game", id),
    queryFn: () => fetchTitleState("game", id),
    enabled: parsed.success && session !== null,
  });
  // Its own query, so slow or failed cards never hold up the game
  // (prompts/mobile-look-title-extras.md at v0.0.105, decisions 3 and 5).
  const similar = useQuery({
    queryKey: catalogKeys.similarGames(id),
    queryFn: () => fetchSimilarGames(id),
    // A game with no similar ids makes no request at all, as the web's.
    enabled: parsed.success && (game.data?.similarGameIds.length ?? 0) > 0,
  });

  return (
    <TitleRead
      valid={parsed.success}
      read={game}
      loadingLabel="Loading the game"
      skeleton={
        <TitleSkeleton
          controls={GAME_STATUSES.map((status) => GAME_STATUS_LABELS[status])}
        />
      }
    >
      {(detail) => {
        const facts = gameFacts(detail);
        const trailers = titleTrailers(detail);
        const platforms = detail.platforms.length;
        return (
          <TitleScroll
            title={detail.name}
            backdropUrl={detail.artUrl}
            posterUrl={detail.coverUrl}
          >
            <TitleHero
              title={detail.name}
              meta={[
                formatAirDate(detail.releaseDate) ??
                  (detail.releaseYear ? String(detail.releaseYear) : null),
              ]}
              chips={detail.genres.map((genre) => genre.name)}
            />
            <GameTracking
              game={detail}
              signedIn={session !== null}
              state={state}
              community={
                <CommunityCell
                  source="IGDB"
                  value={detail.communityRating}
                  votes={detail.communityRatingCount}
                />
              }
              size={
                platforms > 0 ? (
                  <SizeCell
                    value={String(platforms)}
                    label={platforms === 1 ? "platform" : "platforms"}
                  />
                ) : null
              }
            />
            <View className="h-6" />
            <SectionBar />
            <TitleSection id="overview" label="Overview" className="gap-6 pt-6">
              <View className="gap-4 px-4">
                <Overview
                  text={detail.summary}
                  extra={{ heading: "Story", text: detail.storyline }}
                />
                <CrewLines
                  lines={[
                    { label: "Developed by", names: detail.developers },
                    { label: "Published by", names: detail.publishers },
                  ]}
                />
              </View>
              <WhereToPlay platforms={detail.platforms} />
            </TitleSection>
            <TitleSection
              id="media"
              label="Media"
              show={trailers.length > 0 || detail.screenshotUrls.length > 0}
              className="gap-6 pt-9"
            >
              {trailers.length > 0 ? (
                <View className="gap-3">
                  <SectionHeading>
                    {trailerHeading(trailers.length)}
                  </SectionHeading>
                  <Trailers
                    trailers={trailers}
                    title={detail.name}
                    imageUrl={detail.artUrl ?? detail.coverUrl}
                  />
                </View>
              ) : null}
              <ScreenshotRow
                gameId={id}
                name={detail.name}
                urls={detail.screenshotUrls}
              />
            </TitleSection>
            <TitleSection
              id="similar"
              label="Similar"
              show={
                detail.similarGameIds.length > 0 &&
                similar.data?.results.length !== 0
              }
              className="pt-9"
            >
              <MoreLikeThis
                type="game"
                read={{
                  isPending: similar.isPending,
                  isError: similar.isError,
                  error: similar.error,
                  data: similar.data?.results,
                  refetch: similar.refetch,
                }}
              />
            </TitleSection>
            <TitleSection
              id="details"
              label="Details"
              show={hasFacts(facts)}
              className="gap-3 pt-9"
            >
              <SectionHeading>Details</SectionHeading>
              <View className="px-4">
                <FactsPanel facts={facts} />
              </View>
            </TitleSection>
          </TitleScroll>
        );
      }}
    </TitleRead>
  );
}

type Ref = { name: string };

function names(refs: Ref[]): string | null {
  return refs.length === 0 ? null : refs.map((ref) => ref.name).join(", ");
}

/**
 * The web's game Facts (spec 0031, AC-9): each line only when IGDB has a
 * value, singular or plural as the web labels it; `FactsPanel` leaves the
 * panel out when none has one (AC-11).
 */
function gameFacts(game: V1Game) {
  return [
    textFact("Platforms", names(game.platforms)),
    textFact("Game modes", names(game.gameModes)),
    textFact("Player perspectives", names(game.playerPerspectives)),
    textFact("Themes", names(game.themes)),
    textFact(
      game.franchises.length > 1 ? "Franchises" : "Franchise",
      names(game.franchises),
    ),
    textFact("Series", names(game.series)),
    textFact(
      game.gameEngines.length > 1 ? "Game engines" : "Game engine",
      names(game.gameEngines),
    ),
    textFact(
      "Release dates",
      game.platformReleases.length === 0
        ? null
        : game.platformReleases
            .map(
              ({ platform, release }) =>
                `${platform}: ${formatGameReleaseDate(release)}`,
            )
            .join("\n"),
    ),
  ];
}
