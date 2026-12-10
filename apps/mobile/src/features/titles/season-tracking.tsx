import type { V1Season } from "@bestats/core/api/v1/show";
import { formatPersonalScore } from "@bestats/core/format";
import {
  applyEpisodeIntent,
  type EpisodeIntent,
  episodeRowView,
} from "@bestats/core/tracking/episode-intent";
import {
  EPISODE_MARK_MESSAGES,
  EPISODE_TRACKING_MESSAGES,
  SEASON_MESSAGES,
  SEASON_PAGE_COPY,
} from "@bestats/core/tracking/messages";
import {
  EMPTY_EPISODE_TRACKING,
  type SeasonUndo,
} from "@bestats/core/tracking/types";
import { airStatus } from "@bestats/core/tv/air-status";
import { useState } from "react";
import type { SeasonEpisodeDetail } from "@/features/titles/episode-row";
import type { EpisodeActions } from "@/features/titles/native/episode-list-props";
import { ScoreSheet } from "@/features/titles/native/score-sheet";
import { SeasonControls } from "@/features/titles/season-controls";
import { upcomingNote } from "@/features/titles/season-episode";
import {
  putEpisodeRating,
  putEpisodeWatched,
  putSeasonWatched,
  restoreEpisode,
  restoreSeason,
} from "@/features/tracking/shows";
import {
  type SeasonState,
  trackingKeys,
  useTrackingWrite,
  useUndoToast,
} from "@/features/tracking/tracking";
import { useToast } from "@/ui/toast";

/**
 * The season's tracking, shared by both lists: the season button and rating,
 * each episode's bound actions, and the one score sheet, so only one is ever
 * open. A season write and a new single mark offer Undo; unmarking an
 * episode or changing a score does not, as nothing is lost (AGENTS.md
 * section 7: unmarking keeps the score). Runs whatever the session, so the
 * hooks never change order; with no state it draws no controls.
 */
export function useSeasonTracking(
  season: V1Season,
  state: SeasonState | null,
  today: string,
) {
  const showId = season.show.id;
  const seasonNumber = season.seasonNumber;
  const key = trackingKeys.season(showId, seasonNumber);
  const alsoInvalidate = [trackingKeys.title("tv", showId)];
  const control = `season-${showId}-${seasonNumber}`;
  const offerUndo = useUndoToast();
  const toast = useToast();
  const [scoring, setScoring] = useState<SeasonEpisodeDetail | null>(null);

  const apply = (current: SeasonState, intent: EpisodeIntent) => ({
    ...current,
    states: applyEpisodeIntent(current.states, intent),
  });

  const restore = useTrackingWrite({
    stateKey: key,
    control: `${control}-undo`,
    alsoInvalidate,
    apply: (current: SeasonState, undo: SeasonUndo) =>
      apply(current, undoIntent(undo)),
    write: (undo: SeasonUndo) =>
      restoreSeason({ kind: "season", showId, seasonNumber, undo }),
    failure: EPISODE_TRACKING_MESSAGES.write_failed,
    expired: EPISODE_TRACKING_MESSAGES.undo_expired,
  });

  const seasonWrite = useTrackingWrite({
    stateKey: key,
    control,
    alsoInvalidate,
    apply,
    write: (intent: EpisodeIntent) =>
      intent.kind === "season_unmark"
        ? putSeasonWatched(showId, seasonNumber, {
            watched: false,
            episodeIds: [...intent.episodeIds],
          })
        : putSeasonWatched(showId, seasonNumber, { watched: true }),
    failure: EPISODE_TRACKING_MESSAGES.write_failed,
    onSuccess: (result, intent) => {
      const undo = result.undo;
      if (undo === null) {
        if (intent.kind === "season_mark") {
          toast.show({ id: control, message: SEASON_MESSAGES.nothingToMark });
        }
        return;
      }
      const count =
        undo.kind === "unmark" ? undo.episodeIds.length : undo.entries.length;
      const message =
        intent.kind === "season_mark"
          ? SEASON_MESSAGES.marked(count)
          : SEASON_MESSAGES.unmarked(count);
      offerUndo(message, control, (done) =>
        restore.mutate(undo, { onSettled: done }),
      );
    },
  });

  const unmarkEpisode = useTrackingWrite({
    stateKey: key,
    control: (mark: { episodeId: number }) =>
      `${control}-episode-${mark.episodeId}-undo`,
    alsoInvalidate,
    apply: (current: SeasonState, mark: { episodeId: number }) =>
      apply(current, {
        kind: "watched",
        episodeId: mark.episodeId,
        value: false,
      }),
    write: (mark: { episodeId: number; markedAt: string }) =>
      restoreEpisode({ kind: "episode", showId, ...mark }),
    failure: EPISODE_TRACKING_MESSAGES.write_failed,
    expired: EPISODE_TRACKING_MESSAGES.undo_expired,
  });

  const markEpisode = useTrackingWrite({
    stateKey: key,
    control: (intent: WatchedIntent) =>
      `${control}-episode-${intent.episodeId}-watched`,
    alsoInvalidate,
    apply,
    write: (intent: WatchedIntent) =>
      putEpisodeWatched(intent.episodeId, {
        showId,
        season: seasonNumber,
        watched: intent.value,
      }),
    failure: EPISODE_TRACKING_MESSAGES.write_failed,
    onSuccess: (result, intent) => {
      const markedAt = result.markedAt;
      if (!result.newlyMarked || markedAt === null) return;
      const episode = season.episodes.find(({ id }) => id === intent.episodeId);
      const name = episode
        ? SEASON_PAGE_COPY.episodeName(episode.name, episode.episodeNumber)
        : null;
      if (name === null) return;
      offerUndo(
        EPISODE_MARK_MESSAGES.marked(name),
        `${control}-episode-${intent.episodeId}-watched`,
        (done) =>
          unmarkEpisode.mutate(
            { episodeId: intent.episodeId, markedAt },
            { onSettled: done },
          ),
      );
    },
  });

  const rateEpisode = useTrackingWrite({
    stateKey: key,
    control: (intent: RatingIntent) =>
      `${control}-episode-${intent.episodeId}-rating`,
    alsoInvalidate,
    apply,
    write: (intent: RatingIntent) =>
      putEpisodeRating(intent.episodeId, {
        showId,
        season: seasonNumber,
        rating: intent.value,
      }),
    failure: EPISODE_TRACKING_MESSAGES.write_failed,
  });

  const scoringState =
    scoring && state
      ? (state.states[scoring.id] ?? EMPTY_EPISODE_TRACKING)
      : null;
  const scoringUpcoming =
    scoring !== null && airStatus(scoring.airDate, today) === "upcoming";
  const scoreEpisode = (value: number | null) => {
    if (scoring) {
      rateEpisode.mutate({ kind: "rating", episodeId: scoring.id, value });
    }
    setScoring(null);
  };

  const actionsFor = (episode: SeasonEpisodeDetail): EpisodeActions | null => {
    if (!state) return null;
    const stored = state.states[episode.id];
    const shown = stored ?? EMPTY_EPISODE_TRACKING;
    const view = episodeRowView(
      airStatus(episode.airDate, today) === "upcoming",
      stored,
    );
    const label = SEASON_PAGE_COPY.episodeName(
      episode.name,
      episode.episodeNumber,
    );
    const score = formatPersonalScore(shown.rating);
    return {
      watched: shown.watched,
      canMark: view.kind !== "upcoming" && view.canMark,
      score,
      rated: shown.rating !== null,
      toggleLabel: SEASON_PAGE_COPY.toggleWatchedLabel(label, shown.watched),
      scoreLabel: `Your score for ${label}: ${score}`,
      onToggleWatched: () =>
        markEpisode.mutate({
          kind: "watched",
          episodeId: episode.id,
          value: !shown.watched,
        }),
      onRate: () => setScoring(episode),
      onClearRating: () =>
        rateEpisode.mutate({
          kind: "rating",
          episodeId: episode.id,
          value: null,
        }),
    };
  };

  const sheet = (
    <ScoreSheet
      visible={scoring !== null}
      title={
        scoring
          ? SEASON_PAGE_COPY.episodeName(scoring.name, scoring.episodeNumber)
          : ""
      }
      rating={scoringState?.rating ?? null}
      unavailableNote={
        scoringUpcoming && scoring ? upcomingNote(scoring) : null
      }
      onClose={() => setScoring(null)}
      onPick={scoreEpisode}
      onClear={() => scoreEpisode(null)}
    />
  );

  if (!state) return { controls: null, actionsFor, sheet };

  const controls = (
    <SeasonControls
      season={season}
      states={state.states}
      today={today}
      onSeasonWrite={(intent) => seasonWrite.mutate(intent)}
    />
  );
  return { controls, actionsFor, sheet };
}

type WatchedIntent = Extract<EpisodeIntent, { kind: "watched" }>;
type RatingIntent = Extract<EpisodeIntent, { kind: "rating" }>;

/** The optimistic guess for an Undo: the reverse of the write it takes back. */
function undoIntent(undo: SeasonUndo): EpisodeIntent {
  return undo.kind === "unmark"
    ? { kind: "season_unmark", episodeIds: undo.episodeIds }
    : {
        kind: "season_mark",
        episodeIds: undo.entries.map((entry) => entry.episodeId),
      };
}
