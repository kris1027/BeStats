import { showIdParamSchema } from "@bestats/core/api/v1/show";
import { formatAirSpan, formatEpisodeCount } from "@bestats/core/format";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import {
  catalogKeys,
  fetchShow,
  fetchTitleExtras,
} from "@/features/catalog/catalog";
import { CastRow } from "@/features/titles/cast-row";
import { DetailHeader } from "@/features/titles/detail-header";
import { ShowSeasons } from "@/features/titles/show-seasons";
import { ShowTracking } from "@/features/titles/show-tracking";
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
import { fetchTitleState, trackingKeys } from "@/features/tracking/tracking";
import { useSession } from "@/lib/session";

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
              <ShowSeasons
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
