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
import { SectionHeading } from "@/features/titles/section-heading";
import { SectionBar, TitleSection } from "@/features/titles/section-nav";
import { ShowSeasons } from "@/features/titles/show-seasons";
import { ShowTracking } from "@/features/titles/show-tracking";
import { CommunityCell, SizeCell } from "@/features/titles/stat-strip";
import {
  CrewLines,
  FactsPanel,
  hasFacts,
  Overview,
  showFacts,
  Tagline,
} from "@/features/titles/title-details";
import {
  ageRatingOf,
  MoreLikeThisSlot,
  WhereToWatch,
} from "@/features/titles/title-extras";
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
 * A show's page in the Immersive layout (prompts/media-detail-redesign.md):
 * the public detail from `/api/v1/shows/{id}` as a hero over the artwork,
 * the stat strip (TMDB, the user's calculated show rating, aired episodes),
 * the tracking toggle and the Up next card, then the section bar over
 * Overview, Seasons (each with its progress and calculated rating, linking
 * to its season screen), Trailer, Cast, Similar and Details. TMDB's rating
 * stays labelled TMDB, apart from every personal one (AGENTS.md section 9).
 * The trailer, age chip, Where to watch and Similar come from the extras
 * read (prompts/mobile-look-title-extras.md at v0.0.105).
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
      skeleton={<TitleSkeleton controls={1} />}
    >
      {(detail) => {
        const regularSeasons = detail.seasons.filter(
          (season) => !season.isSpecials,
        );
        // The meta line counts regular seasons' episodes only, never
        // specials (decision 5; AGENTS.md section 7).
        const regularEpisodes = regularSeasons.reduce(
          (sum, season) => sum + season.episodeCount,
          0,
        );
        const facts = showFacts(detail);
        const trailers = titleTrailers(extras.data);
        // Aired regular episodes, the progress total (decision 6); none
        // signed out, before it loads or with nothing aired.
        const progress = session !== null ? state.data?.progress : null;
        const aired = progress?.kind === "counted" ? progress.total : null;

        return (
          <TitleScroll
            title={detail.name}
            backdropUrl={detail.backdropUrl}
            posterUrl={detail.posterUrl}
          >
            <TitleHero
              title={detail.name}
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
                regularEpisodes > 0
                  ? formatEpisodeCount(regularEpisodes)
                  : null,
              ]}
              chips={[
                ...detail.genres.map((genre) => genre.name),
                ...(detail.status ? [detail.status] : []),
              ]}
              ageRating={ageRatingOf(extras.data)}
            />
            <ShowTracking
              show={detail}
              signedIn={session !== null}
              state={state}
              community={
                <CommunityCell
                  source="TMDB"
                  value={detail.tmdbRating}
                  votes={detail.tmdbVoteCount}
                />
              }
              size={
                aired === null ? null : (
                  <SizeCell
                    value={String(aired)}
                    label={aired === 1 ? "episode aired" : "episodes aired"}
                  />
                )
              }
            />
            <View className="h-6" />
            <SectionBar />
            <TitleSection id="overview" label="Overview" className="gap-6 pt-6">
              <View className="gap-4 px-4">
                <Tagline text={detail.tagline} />
                <Overview text={detail.overview} />
                <CrewLines
                  lines={[{ label: "Created by", names: detail.createdBy }]}
                />
              </View>
              <WhereToWatch read={extras} />
            </TitleSection>
            <TitleSection id="seasons" label="Seasons" className="pt-9">
              <ShowSeasons
                show={detail}
                state={session !== null ? (state.data ?? null) : null}
              />
            </TitleSection>
            <TitleSection
              id="media"
              label={trailerHeading(trailers.length)}
              show={trailers.length > 0}
              className="gap-3 pt-9"
            >
              <SectionHeading>{trailerHeading(trailers.length)}</SectionHeading>
              <Trailers
                trailers={trailers}
                title={detail.name}
                imageUrl={detail.backdropUrl ?? detail.posterUrl}
              />
            </TitleSection>
            <TitleSection id="cast" label="Cast" className="pt-9">
              <CastRow
                cast={detail.cast}
                emptyMessage="TMDB lists no cast for this show."
              />
            </TitleSection>
            <TitleSection
              id="similar"
              label="Similar"
              show={extras.data?.recommendations.length !== 0}
              className="pt-9"
            >
              <MoreLikeThisSlot read={extras} type="tv" />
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
