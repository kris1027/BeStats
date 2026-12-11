import type { V1Show } from "@bestats/core/api/v1/show";
import type {
  V1ShowPlace,
  V1ShowTitleState,
} from "@bestats/core/api/v1/titles";
import { formatAirDate } from "@bestats/core/format";
import {
  DETAIL_PAGE_COPY,
  EPISODE_MARK_MESSAGES,
  EPISODE_TRACKING_MESSAGES,
  episodeCode,
  SHOW_PROGRESS_MESSAGES,
} from "@bestats/core/tracking/messages";
import { useQuery } from "@tanstack/react-query";
import { Pressable, View } from "react-native";
import {
  catalogKeys,
  fetchSeason,
  findEpisode,
} from "@/features/catalog/catalog";
import { episodeName } from "@/features/titles/season-episode";
import { SeasonPoster } from "@/features/titles/season-poster";
import { putEpisodeWatched, restoreEpisode } from "@/features/tracking/shows";
import {
  trackingKeys,
  useTrackingWrite,
  useUndoToast,
} from "@/features/tracking/tracking";
import { GroupedSurface } from "@/ui/grouped-surface";
import { CheckIcon } from "@/ui/icons";
import { Text } from "@/ui/text";
import { tokenColor } from "@/ui/theme/token-vars";

const POSTER_WIDTH = 56;
const MARK_SIZE = 48;

type EpisodePlace = { season: number; episode: number };

/**
 * Marks the Up next episode watched, the write a season screen row sends,
 * with its Undo (prompts/media-detail-redesign.md, decision 8). The card
 * knows the episode only by its season and number, as the Library does, so
 * it reads the public season the Library's Mark watched reads too
 * (`catalogKeys.season`, one cached request) for its id and name. Nothing
 * moves before the server answers, then the title state and that season's
 * rows reload, so the card never shows a false success (AGENTS.md
 * section 11).
 */
function useMarkNext(show: V1Show, next: EpisodePlace | null) {
  const season = useQuery({
    queryKey: catalogKeys.season(show.id, next?.season ?? 0),
    queryFn: () => fetchSeason(show.id, next?.season ?? 0),
    enabled: next !== null,
  });
  const episode = next && season.data ? findEpisode(season.data, next) : null;
  const stateKey = trackingKeys.title("tv", show.id);
  const control = `up-next-${show.id}`;
  const offerUndo = useUndoToast();
  const alsoInvalidate = next
    ? [trackingKeys.season(show.id, next.season)]
    : [];

  const restore = useTrackingWrite({
    stateKey,
    control: `${control}-undo`,
    alsoInvalidate,
    apply: (current: V1ShowTitleState) => current,
    write: (mark: { episodeId: number; markedAt: string }) =>
      restoreEpisode({ kind: "episode", showId: show.id, ...mark }),
    failure: EPISODE_TRACKING_MESSAGES.write_failed,
    expired: EPISODE_TRACKING_MESSAGES.undo_expired,
  });
  const mark = useTrackingWrite({
    stateKey,
    control,
    alsoInvalidate,
    apply: (current: V1ShowTitleState) => current,
    write: (target: { episodeId: number; season: number; name: string }) =>
      putEpisodeWatched(target.episodeId, {
        showId: show.id,
        season: target.season,
        watched: true,
      }),
    failure: EPISODE_TRACKING_MESSAGES.write_failed,
    onSuccess: (result, target) => {
      const markedAt = result.markedAt;
      if (!result.newlyMarked || markedAt === null) return;
      offerUndo(EPISODE_MARK_MESSAGES.marked(target.name), control, (done) =>
        restore.mutate(
          { episodeId: target.episodeId, markedAt },
          { onSettled: done },
        ),
      );
    },
  });

  return {
    ready: episode !== null && episode !== undefined,
    busy: mark.isPending || season.isPending,
    onPress: () => {
      if (!episode || !next) return;
      mark.mutate({
        episodeId: episode.id,
        season: next.season,
        name: episodeName(episode),
      });
    },
  };
}

function cardText(place: V1ShowPlace): { kicker: string; headline: string } {
  switch (place.page) {
    case "watchlist":
      return {
        kicker: DETAIL_PAGE_COPY.upNext,
        headline: episodeCode(place.next.season, place.next.episode),
      };
    case "upcoming": {
      const date = formatAirDate(place.airDate) ?? DETAIL_PAGE_COPY.dateTba;
      return {
        kicker: DETAIL_PAGE_COPY.upcoming,
        headline: place.next
          ? `${episodeCode(place.next.season, place.next.episode)} · ${date}`
          : date,
      };
    }
    case "watched":
      return {
        kicker: DETAIL_PAGE_COPY.upNext,
        headline:
          place.label === "finished"
            ? DETAIL_PAGE_COPY.finished
            : DETAIL_PAGE_COPY.caughtUp,
      };
  }
}

function ProgressLine({
  progress,
}: {
  progress: V1ShowTitleState["progress"];
}) {
  if (progress === null) {
    return (
      <Text className="text-[13px] text-text-secondary">
        {SHOW_PROGRESS_MESSAGES.unavailable}
      </Text>
    );
  }
  if (progress.kind === "none_aired") {
    return (
      <Text className="text-[13px] text-text-secondary">
        {SHOW_PROGRESS_MESSAGES.noneAired}
      </Text>
    );
  }
  const { watched, total } = progress;
  return (
    <View className="gap-1.5">
      <View
        accessible
        accessibilityLabel={SHOW_PROGRESS_MESSAGES.barLabel}
        accessibilityValue={{ min: 0, max: total, now: watched }}
        className="h-1 overflow-hidden rounded-full bg-glass-plate"
      >
        <View
          className="h-full rounded-full bg-foreground"
          style={{ width: `${(watched / total) * 100}%` }}
        />
      </View>
      <Text className="text-[13px] text-text-secondary">
        {DETAIL_PAGE_COPY.episodesOf(watched, total)}
      </Text>
    </View>
  );
}

/**
 * The show's Up next card (prompts/media-detail-redesign.md, decision 8),
 * driven by the server's `place`, the Library's own rule, so the card and
 * the Library never offer different episodes: Up next offers the first
 * aired episode after the furthest one watched with a ✓ that marks it,
 * Upcoming names the next air date (a UTC day, or Date TBA), and Watched
 * says Finished or Caught up. Only a tracked show the server could place
 * gets a card.
 */
export function UpNextCard({
  show,
  state,
}: {
  show: V1Show;
  state: V1ShowTitleState;
}) {
  const place = state.tracked ? state.place : null;
  const next =
    place?.page === "watchlist"
      ? place.next
      : place?.page === "upcoming"
        ? place.next
        : null;
  const markNext = useMarkNext(
    show,
    place?.page === "watchlist" ? place.next : null,
  );
  if (place === null) return null;

  const { kicker, headline } = cardText(place);
  const seasonNumber = next?.season ?? null;
  const season =
    seasonNumber === null
      ? null
      : (show.seasons.find((item) => item.seasonNumber === seasonNumber) ??
        null);

  return (
    <GroupedSurface className="flex-row items-center gap-3.5 p-4">
      {seasonNumber !== null ? (
        <SeasonPoster
          posterUrl={season?.posterUrl ?? null}
          seasonNumber={seasonNumber}
          width={POSTER_WIDTH}
        />
      ) : null}
      <View className="min-w-0 flex-1 gap-1.5">
        <Text className="text-xs font-semibold uppercase tracking-widest text-text-secondary">
          {kicker}
        </Text>
        <Text className="text-xl font-bold text-foreground">{headline}</Text>
        <ProgressLine progress={state.progress} />
      </View>
      {place.page === "watchlist" ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={DETAIL_PAGE_COPY.markNextLabel(
            episodeCode(place.next.season, place.next.episode),
            show.name,
          )}
          accessibilityState={{
            disabled: !markNext.ready,
            busy: markNext.busy,
          }}
          disabled={!markNext.ready || markNext.busy}
          onPress={markNext.onPress}
          className={`items-center justify-center rounded-full bg-foreground ${markNext.ready && !markNext.busy ? "" : "opacity-50"}`}
          style={{ width: MARK_SIZE, height: MARK_SIZE }}
        >
          <CheckIcon size={22} color={tokenColor("color-background")} />
        </Pressable>
      ) : null}
    </GroupedSurface>
  );
}
