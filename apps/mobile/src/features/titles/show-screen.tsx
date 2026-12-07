import { showIdParamSchema, type V1Show } from "@bestats/core/api/v1/show";
import type { V1ShowTitleState } from "@bestats/core/api/v1/titles";
import { orderSeasons } from "@bestats/core/catalog/seasons";
import {
  formatAirSpan,
  formatCalculatedRating,
  formatEpisodeCount,
  seasonMetaParts,
} from "@bestats/core/format";
import {
  LIBRARY_CARD_MESSAGES,
  NEXT_EPISODE_MESSAGES,
  SHOW_PROGRESS_MESSAGES,
  SHOW_TRACKING_COPY,
  seasonCode,
} from "@bestats/core/tracking/messages";
import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";
import {
  catalogKeys,
  fetchShow,
  fetchTitleExtras,
} from "@/features/catalog/catalog";
import { CastRow } from "@/features/titles/cast-row";
import { DetailHeader } from "@/features/titles/detail-header";
import { SeasonRows } from "@/features/titles/native/season-rows";
import { RatingLine, ratedCount } from "@/features/titles/rating-line";
import {
  CrewLines,
  FactsPanel,
  Overview,
  showFacts,
  Tagline,
} from "@/features/titles/title-details";
import {
  ageRatingOf,
  MoreLikeThisSlot,
  TrailerButton,
  WhereToWatch,
} from "@/features/titles/title-extras";
import { TitleScroll } from "@/features/titles/title-header";
import { TrackingGate } from "@/features/titles/tracking-gate";
import { useShowTrackingWrite } from "@/features/tracking/title-writes";
import { fetchTitleState, trackingKeys } from "@/features/tracking/tracking";
import { SEASON_ROW_POSTER_WIDTH, sizedImageUri } from "@/lib/images";
import { useSession } from "@/lib/session";
import { PlatformButton } from "@/ui/native/platform-button";
import { Text } from "@/ui/text";

import { TitleRead } from "./title-states";

/**
 * A show's page (prompts/mobile-title-tracking.md at v0.0.105, decision 6): the public
 * detail from `/api/v1/shows/{id}`, the Plan to watch / Tracking toggle, the
 * progress line and the user's show rating, then the seasons, each with its
 * calculated rating and a link to its season screen. TMDB's rating stays
 * labelled TMDB, apart from every personal one (AGENTS.md section 9). Then
 * the cast row and Facts (prompts/mobile-look-title-pages.md at v0.0.105), and the
 * trailer, age pill, Where to watch and More like this from the extras read
 * (prompts/mobile-look-title-extras.md at v0.0.105).
 */
export function ShowScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const parsed = showIdParamSchema.safeParse(params.id);
  const id = parsed.success ? parsed.data : 0;
  const { session } = useSession();
  const show = useQuery({
    queryKey: catalogKeys.show(id),
    queryFn: () => fetchShow(id),
    enabled: parsed.success,
  });
  const state = useQuery({
    queryKey: trackingKeys.title("tv", id),
    queryFn: () => fetchTitleState("tv", id),
    enabled: parsed.success && session !== null,
  });
  // Its own query, so slow or failed extras never hold up the show
  // (prompts/mobile-look-title-extras.md at v0.0.105, decision 5).
  const extras = useQuery({
    queryKey: catalogKeys.extras("show", id),
    queryFn: () => fetchTitleExtras("show", id),
    enabled: parsed.success,
  });

  return (
    <TitleRead
      valid={parsed.success}
      read={show}
      loadingLabel="Loading the show"
    >
      {(detail) => {
        const regularSeasons = detail.seasons.filter(
          (season) => !season.isSpecials,
        );

        return (
          <TitleScroll title={detail.name} backdropUrl={detail.backdropUrl}>
            <DetailHeader
              title={detail.name}
              posterUrl={detail.posterUrl}
              type="tv"
              communityRating={detail.tmdbRating}
              voteCount={detail.tmdbVoteCount}
              genres={detail.genres}
              status={detail.status}
              ageRating={ageRatingOf(extras.data)}
              meta={[
                formatAirSpan({
                  firstAirYear: detail.firstAirYear,
                  lastAirYear: detail.lastAirDate
                    ? Number(detail.lastAirDate.slice(0, 4))
                    : null,
                  status: detail.status,
                }),
                regularSeasons.length > 0
                  ? `${regularSeasons.length} ${regularSeasons.length === 1 ? "season" : "seasons"}`
                  : null,
                detail.numberOfEpisodes > 0
                  ? formatEpisodeCount(detail.numberOfEpisodes)
                  : null,
              ]}
            />
            <View className="gap-5 px-4 pt-5">
              <TrailerButton
                trailer={extras.data?.trailer}
                title={detail.name}
              />
              <TrackingGate signedIn={session !== null} state={state}>
                {(data) => <ShowTracking show={detail} state={data} />}
              </TrackingGate>
              <Tagline text={detail.tagline} />
              <Overview text={detail.overview} />
              <CrewLines
                lines={[{ label: "Created by", names: detail.createdBy }]}
              />
              <Seasons
                show={detail}
                state={session !== null ? (state.data ?? null) : null}
              />
            </View>
            <View className="pt-6">
              <WhereToWatch read={extras} />
            </View>
            <View className="pt-6">
              <CastRow
                cast={detail.cast}
                emptyMessage="TMDB lists no cast for this show."
              />
            </View>
            <MoreLikeThisSlot read={extras} type="tv" />
            <View className="pt-6">
              <FactsPanel facts={showFacts(detail)} />
            </View>
          </TitleScroll>
        );
      }}
    </TitleRead>
  );
}

/**
 * The web's show tracking control and progress line (spec 0013): one toggle
 * between Plan to watch and Tracking. Stop tracking keeps every mark and
 * rating and offers Undo; a show another device already stopped is a quiet
 * success with no Undo (`lib/tracking/AGENTS.md`, Show tracking).
 */
function ShowTracking({
  show,
  state,
}: {
  show: V1Show;
  state: V1ShowTitleState;
}) {
  const toggle = useShowTrackingWrite(show.id, show.name);

  return (
    <View className="gap-3">
      <View className="flex-row">
        <PlatformButton
          label={
            state.tracked
              ? SHOW_TRACKING_COPY.tracking
              : SHOW_TRACKING_COPY.plan
          }
          accessibilityLabel={
            state.tracked
              ? SHOW_TRACKING_COPY.stopLabel(show.name)
              : `${SHOW_TRACKING_COPY.plan}: ${show.name}`
          }
          pressed={state.tracked}
          onPress={() => toggle.mutate(!state.tracked)}
        />
      </View>
      <Progress progress={state.progress} />
    </View>
  );
}

/**
 * The progress line: aired regular episodes only, from the server's
 * `showProgress` (AGENTS.md section 9). A null progress means the catalog was
 * down, so it says so rather than inventing a count.
 */
function Progress({ progress }: { progress: V1ShowTitleState["progress"] }) {
  if (progress === null) {
    return (
      <Text className="text-sm text-text-secondary">
        {SHOW_PROGRESS_MESSAGES.unavailable}
      </Text>
    );
  }
  if (progress.kind === "none_aired") {
    return (
      <Text className="text-sm text-text-secondary">
        {SHOW_PROGRESS_MESSAGES.noneAired}
      </Text>
    );
  }
  const { watched, total, next } = progress;
  return (
    <View className="gap-2">
      <View
        accessible
        accessibilityLabel={SHOW_PROGRESS_MESSAGES.barLabel}
        accessibilityValue={{ min: 0, max: total, now: watched }}
        className="h-1.5 overflow-hidden rounded-full bg-glass-plate"
      >
        <View
          className="h-full rounded-full bg-score-personal"
          style={{ width: `${(watched / total) * 100}%` }}
        />
      </View>
      <View className="flex-row flex-wrap items-center gap-2">
        <Text className="text-sm text-text-secondary">
          {SHOW_PROGRESS_MESSAGES.counted(watched, total)}
        </Text>
        {next ? (
          <Text
            accessibilityLabel={NEXT_EPISODE_MESSAGES.accessible(
              next.seasonNumber,
              next.episodeNumber,
            )}
            className="text-sm font-semibold text-foreground"
          >
            Next{" "}
            {NEXT_EPISODE_MESSAGES.pill(next.seasonNumber, next.episodeNumber)}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/**
 * The Seasons list, ordered as the web orders it (regular seasons, then
 * Specials). Signed in, the heading carries the show rating and each row its
 * calculated season rating; Specials never feed the show rating (AGENTS.md
 * section 9).
 */
function Seasons({
  show,
  state,
}: {
  show: V1Show;
  state: V1ShowTitleState | null;
}) {
  const router = useRouter();
  const seasons = orderSeasons(show.seasons);
  const regularRated =
    state?.seasonRatings.filter((season) => season.seasonNumber > 0).length ??
    0;
  return (
    <View className="gap-3">
      <Text
        accessibilityRole="header"
        className="text-lg font-semibold text-foreground"
      >
        Seasons
      </Text>
      {state ? (
        <RatingLine
          label={LIBRARY_CARD_MESSAGES.yourShowRating}
          value={state.showRating}
          basis={
            state.showRating === null
              ? null
              : `from ${ratedCount(regularRated, "season")}`
          }
        />
      ) : null}
      {seasons.length === 0 ? (
        <Text className="text-muted-foreground">
          TMDB lists no seasons for this show yet.
        </Text>
      ) : (
        <SeasonRows
          rows={seasons.map((season) => {
            const rating = state?.seasonRatings.find(
              (row) => row.seasonNumber === season.seasonNumber,
            );
            const meta = seasonMetaParts(season.airDate, season.episodeCount);
            return {
              key: season.seasonNumber,
              name: season.name,
              meta: meta.length > 0 ? meta.join(" · ") : null,
              rating: rating ? formatCalculatedRating(rating.mean) : null,
              spokenLabel: [
                season.name,
                meta.join(", "),
                rating
                  ? `your season rating ${formatCalculatedRating(rating.mean)}`
                  : null,
              ]
                .filter(Boolean)
                .join(", "),
              poster: (
                <View collapsable={false}>
                  <SeasonPoster season={season} />
                </View>
              ),
              onPress: () =>
                router.push({
                  pathname: "/shows/[id]/season/[number]",
                  params: {
                    id: String(show.id),
                    number: String(season.seasonNumber),
                  },
                }),
            };
          })}
        />
      )}
    </View>
  );
}

/**
 * A season's poster thumbnail, or its "S01" or "SP" plate when TMDB has no
 * poster, so a row never shows an empty box (AGENTS.md section 3).
 */
function SeasonPoster({ season }: { season: V1Show["seasons"][number] }) {
  const size = { width: SEASON_ROW_POSTER_WIDTH, aspectRatio: 2 / 3 };
  if (season.posterUrl) {
    return (
      <Image
        source={{
          uri: sizedImageUri(season.posterUrl, SEASON_ROW_POSTER_WIDTH),
        }}
        contentFit="cover"
        style={{ ...size, borderRadius: 8 }}
      />
    );
  }
  return (
    <View
      className="items-center justify-center rounded-lg border border-border bg-card"
      style={size}
    >
      <Text className="text-xs text-muted-foreground">
        {seasonCode(season.seasonNumber)}
      </Text>
    </View>
  );
}
