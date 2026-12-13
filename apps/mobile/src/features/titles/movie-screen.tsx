import { movieIdParamSchema } from "@bestats/core/api/v1/movie";
import { formatAirDate, formatRuntime } from "@bestats/core/format";
import { MOVIE_OVERVIEW_MISSING } from "@bestats/core/tracking/messages";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { catalogKeys, fetchTitleExtras } from "@/features/catalog/catalog";
import { CastRow } from "@/features/titles/cast-row";
import { MovieTracking } from "@/features/titles/movie-tracking";
import { SectionHeading } from "@/features/titles/section-heading";
import { SectionBar, TitleSection } from "@/features/titles/section-nav";
import { CommunityCell, SizeCell } from "@/features/titles/stat-strip";
import {
  CrewLines,
  FactsPanel,
  hasFacts,
  movieFacts,
  Overview,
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
import { fetchMovie } from "@/features/tracking/movies";
import { fetchTitleState, trackingKeys } from "@/features/tracking/tracking";
import { useSession } from "@/lib/session";

import { TitleRead } from "./title-states";

/**
 * A movie's page in the Immersive layout (prompts/media-detail-redesign.md):
 * the catalog detail from `/api/v1/movies/{id}` as a hero over the artwork,
 * the stat strip and status control, then the section bar over Overview
 * (tagline, overview, crew, Where to watch), Trailer, Cast, Similar and
 * Details. The trailer, age chip, Where to watch and Similar come from the
 * extras read, its own query, so slow or failed extras never hold up the
 * movie (prompts/mobile-look-title-extras.md at v0.0.105, decision 5).
 * TMDB's score is a ring on the community scale named TMDB, apart from the user's own cyan
 * (AGENTS.md section 9).
 */
export function MovieScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const parsedId = movieIdParamSchema.safeParse(params.id);
  const id = parsedId.success ? parsedId.data : 0;
  const { session } = useSession();

  const movie = useQuery({
    queryKey: catalogKeys.movie(id),
    queryFn: () => fetchMovie(id),
    enabled: parsedId.success,
  });
  const state = useQuery({
    queryKey: trackingKeys.title("movie", id),
    queryFn: () => fetchTitleState("movie", id),
    enabled: parsedId.success && session !== null,
  });
  const extras = useQuery({
    queryKey: catalogKeys.extras("movie", id),
    queryFn: () => fetchTitleExtras("movie", id),
    enabled: parsedId.success,
  });

  return (
    <TitleRead
      valid={parsedId.success}
      read={movie}
      loadingLabel="Loading the movie"
      skeleton={<TitleSkeleton controls={2} />}
    >
      {(detail) => {
        const facts = movieFacts(detail);
        const trailers = titleTrailers(extras.data);
        return (
          <TitleScroll
            title={detail.title}
            backdropUrl={detail.backdropUrl}
            posterUrl={detail.posterUrl}
          >
            <TitleHero
              title={detail.title}
              meta={[
                formatAirDate(detail.releaseDate) ??
                  (detail.releaseYear ? String(detail.releaseYear) : null),
                detail.runtimeMinutes
                  ? formatRuntime(detail.runtimeMinutes)
                  : null,
              ]}
              chips={detail.genres.map((genre) => genre.name)}
              ageRating={ageRatingOf(extras.data)}
            />
            <MovieTracking
              movie={detail}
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
                detail.runtimeMinutes ? (
                  <SizeCell
                    value={formatRuntime(detail.runtimeMinutes)}
                    label="runtime"
                  />
                ) : null
              }
            />
            <View className="h-6" />
            <SectionBar />
            <TitleSection id="overview" label="Overview" className="gap-6 pt-6">
              <View className="gap-4 px-4">
                <Tagline text={detail.tagline} />
                <Overview
                  text={detail.overview}
                  missing={MOVIE_OVERVIEW_MISSING}
                />
                <CrewLines
                  lines={[
                    { label: "Directed by", names: detail.directors },
                    { label: "Written by", names: detail.writers },
                  ]}
                />
              </View>
              <WhereToWatch read={extras} />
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
                title={detail.title}
                imageUrl={detail.backdropUrl ?? detail.posterUrl}
              />
            </TitleSection>
            <TitleSection id="cast" label="Cast" className="pt-9">
              <CastRow
                cast={detail.cast}
                emptyMessage="TMDB lists no cast for this movie."
              />
            </TitleSection>
            <TitleSection
              id="similar"
              label="Similar"
              show={extras.data?.recommendations.length !== 0}
              className="pt-9"
            >
              <MoreLikeThisSlot read={extras} type="movie" />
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
