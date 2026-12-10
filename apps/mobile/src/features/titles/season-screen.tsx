import { V1_ERROR_MESSAGES } from "@bestats/core/api/v1/errors";
import {
  seasonNumberParamSchema,
  showIdParamSchema,
  type V1Season,
} from "@bestats/core/api/v1/show";
import { adjacentSeasons, orderSeasons } from "@bestats/core/catalog/seasons";
import { seasonMetaParts } from "@bestats/core/format";
import { SEASON_PAGE_COPY } from "@bestats/core/tracking/messages";
import { todayUtc } from "@bestats/core/tv/air-status";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { Stack, useLocalSearchParams } from "expo-router";
import { ScrollView, View } from "react-native";
import {
  catalogKeys,
  fetchSeason,
  fetchShow,
} from "@/features/catalog/catalog";
import { EpisodeRow, SeasonSkeleton } from "@/features/titles/episode-row";
import {
  EpisodeList,
  EpisodeListSkeleton,
  NATIVE_EPISODE_LIST,
} from "@/features/titles/native/episode-list";
import {
  listRow,
  TrackedEpisode,
  upcomingNoteFor,
} from "@/features/titles/season-episode";
import { SeasonHeader } from "@/features/titles/season-header";
import { SeasonNav } from "@/features/titles/season-nav";
import { useSeasonTracking } from "@/features/titles/season-tracking";
import { TrackingGate } from "@/features/titles/tracking-gate";
import {
  fetchSeasonState,
  type SeasonState,
  trackingKeys,
} from "@/features/tracking/tracking";
import { useSession } from "@/lib/session";
import { StatePanel } from "@/ui/centered-state";
import { Text } from "@/ui/text";

import { TitleReadError } from "./title-states";

/**
 * A season's page, the web's `/shows/{id}/season/{number}`
 * (prompts/mobile-title-tracking.md at v0.0.105, decision 7): the header with Mark season
 * watched and the user's season rating, then every episode with its Watched
 * mark and score, and Previous and Next season.
 *
 * On iOS the page is one native list (prompts/mobile-native-controls-part-3.md at v0.0.105,
 * decisions 13 to 15), each episode a system row with swipe actions and a
 * long press menu; Android keeps the React Native list with its swipe and
 * adds Material's menu on a long press (decision 16). Both draw the same
 * bound writes from `useSeasonTracking` (`season-tracking.tsx`); the rows
 * are `season-episode.tsx`'s and the header `season-header.tsx`'s.
 *
 * Every rule is core's or the server's: the aired set and the summary come
 * from `seasonWatchSummary` and `airedEpisodesForMarking` with today as a UTC
 * day, each row's gate from `episodeRowView`, the optimistic rows from
 * `applyEpisodeIntent`, and the season rating from `listedSeasonRating` over
 * the rows shown, the same call the web's season header makes (AGENTS.md
 * sections 7 and 9).
 */
export function SeasonScreen() {
  const params = useLocalSearchParams<{ id: string; number: string }>();
  const parsedId = showIdParamSchema.safeParse(params.id);
  const parsedNumber = seasonNumberParamSchema.safeParse(params.number);
  const valid = parsedId.success && parsedNumber.success;
  const showId = parsedId.success ? parsedId.data : 0;
  const seasonNumber = parsedNumber.success ? parsedNumber.data : 0;
  const { session } = useSession();

  const season = useQuery({
    queryKey: catalogKeys.season(showId, seasonNumber),
    queryFn: () => fetchSeason(showId, seasonNumber),
    enabled: valid,
  });
  // The show read feeds Previous and Next; it is usually cached already.
  const show = useQuery({
    queryKey: catalogKeys.show(showId),
    queryFn: () => fetchShow(showId),
    enabled: valid,
  });
  const state = useQuery({
    queryKey: trackingKeys.season(showId, seasonNumber),
    queryFn: () => fetchSeasonState(showId, seasonNumber),
    enabled: valid && session !== null,
  });

  if (!valid) {
    return <StatePanel tone="error" title={V1_ERROR_MESSAGES.not_found} />;
  }
  if (season.isPending) {
    return NATIVE_EPISODE_LIST ? (
      <EpisodeListSkeleton label="Loading the season" />
    ) : (
      <SeasonSkeleton label="Loading the season" />
    );
  }
  if (season.isError) {
    return (
      <TitleReadError error={season.error} retry={() => season.refetch()} />
    );
  }

  const neighbours = show.data
    ? adjacentSeasons(orderSeasons(show.data.seasons), seasonNumber)
    : { previous: null, next: null };
  const refresh = async () => {
    await Promise.all([
      season.refetch(),
      show.refetch(),
      ...(session !== null ? [state.refetch()] : []),
    ]);
  };

  return (
    <SeasonBody
      season={season.data}
      state={state}
      signedIn={session !== null}
      neighbours={neighbours}
      onRefresh={refresh}
    />
  );
}

function SeasonBody({
  season,
  state,
  signedIn,
  neighbours,
  onRefresh,
}: {
  season: V1Season;
  state: UseQueryResult<SeasonState>;
  signedIn: boolean;
  neighbours: {
    previous: { seasonNumber: number; name: string } | null;
    next: { seasonNumber: number; name: string } | null;
  };
  onRefresh: () => Promise<void>;
}) {
  const today = todayUtc(new Date());
  const tracking = useSeasonTracking(season, state.data ?? null, today);
  const loaded = signedIn && state.isSuccess;
  const meta = seasonMetaParts(season.airDate, season.episodes.length);

  const header = (
    <View collapsable={false} className="gap-5 px-4 py-4">
      <SeasonHeader
        showName={season.show.name}
        name={season.name}
        seasonNumber={season.seasonNumber}
        posterUrl={season.posterUrl}
        meta={meta}
      />
      {season.overview ? (
        <Text className="text-base leading-6 text-text-secondary">
          {season.overview}
        </Text>
      ) : null}
      {season.episodes.length > 0 ? (
        <TrackingGate signedIn={signedIn} state={state}>
          {() => tracking.controls}
        </TrackingGate>
      ) : null}
    </View>
  );
  const empty = (
    <View collapsable={false}>
      <StatePanel
        title={SEASON_PAGE_COPY.noEpisodes}
        description={SEASON_PAGE_COPY.noEpisodesDescription}
      />
    </View>
  );
  const nav = (
    <SeasonNav
      showId={season.show.id}
      previous={neighbours.previous}
      next={neighbours.next}
    />
  );

  if (NATIVE_EPISODE_LIST) {
    return (
      <>
        <Stack.Screen options={{ title: season.name }} />
        {nav}
        <EpisodeList
          header={header}
          rows={season.episodes.map((episode) =>
            listRow(
              episode,
              today,
              loaded ? tracking.actionsFor(episode) : null,
            ),
          )}
          empty={empty}
          onRefresh={onRefresh}
        />
        {tracking.sheet}
      </>
    );
  }

  return (
    <ScrollView className="flex-1" contentContainerClassName="gap-5 pb-24">
      <Stack.Screen options={{ title: season.name }} />
      {header}
      <View className="gap-5 px-4">
        {season.episodes.length === 0 ? empty : null}
        {season.episodes.map((episode) => {
          const actions = loaded ? tracking.actionsFor(episode) : null;
          return actions ? (
            <TrackedEpisode
              key={episode.id}
              episode={episode}
              actions={actions}
              upcomingNote={upcomingNoteFor(episode, today)}
            />
          ) : (
            <EpisodeRow key={episode.id} episode={episode} />
          );
        })}
        {nav}
      </View>
      {tracking.sheet}
    </ScrollView>
  );
}
