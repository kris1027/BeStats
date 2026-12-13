import type { V1Movie } from "@bestats/core/api/v1/movie";
import type { V1MovieTitleState } from "@bestats/core/api/v1/titles";
import {
  isMovieReleased,
  movieReleaseNote,
} from "@bestats/core/catalog/movie-page";
import { movieTrackingAvailability } from "@bestats/core/tracking/intent";
import {
  DETAIL_PAGE_COPY,
  MOVIE_TRACKING_LABELS,
} from "@bestats/core/tracking/messages";
import { todayUtc } from "@bestats/core/tv/air-status";
import type { UseQueryResult } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { View } from "react-native";
import { ScoreSheet } from "@/features/titles/native/score-sheet";
import type { PersonalCellView } from "@/features/titles/stat-strip";
import { SegmentFrame, TrackingBlock } from "@/features/titles/status-control";
import { useMovieWrite } from "@/features/tracking/title-writes";
import { PlatformButton } from "@/ui/native/platform-button";
import { Text } from "@/ui/text";

/**
 * A movie's stat strip and status control (prompts/media-detail-redesign.md,
 * decisions 6 and 7), with the web's `MovieTrackingControls` rules (spec
 * 0007, AC-1): a movie is planned or watched, never both, and a score needs
 * a watch mark, so the "Rate it" cell opens the sheet only on a watched
 * movie and Watched opens it at once. A write that removed a watch mark
 * offers Undo, which brings the mark back with its score
 * (prompts/movie-plan-watched-exclusive.md at v0.0.105).
 *
 * Before release only Plan works unless a mark or score is stored, which can
 * then be removed but not added (prompts/movie-release-gate.md at v0.0.105);
 * the server's gate stays the authority (spec 0033, AC-6). Every toggle reads
 * its target from the cached state, which already holds any pending tap, so
 * a double tap sends true then false.
 */
export function MovieTracking({
  movie,
  signedIn,
  state,
  community,
  size,
}: {
  movie: V1Movie;
  signedIn: boolean;
  state: UseQueryResult<V1MovieTitleState>;
  community: ReactNode;
  size: ReactNode;
}) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const write = useMovieWrite(movie.id, () => setSheetOpen(false));
  const released = isMovieReleased(movie.releaseDate, todayUtc(new Date()));
  const releaseNote = released ? null : movieReleaseNote(movie.releaseDate);
  const watched = state.data ? state.data.watchedAt !== null : false;

  const personal = (data: V1MovieTitleState): PersonalCellView => {
    if (data.watchedAt !== null) {
      return {
        kind: "score",
        value: data.rating,
        name: movie.title,
        onPress: () => setSheetOpen(true),
      };
    }
    return {
      kind: "locked",
      reason: released
        ? DETAIL_PAGE_COPY.watchToRate
        : DETAIL_PAGE_COPY.notReleased,
    };
  };

  const controls = (data: V1MovieTitleState) => {
    const isWatched = data.watchedAt !== null;
    const { canMark, planOnly } = movieTrackingAvailability(released, {
      watched: isWatched,
      rating: data.rating,
    });
    return (
      <View className="gap-2">
        <SegmentFrame label={`Status for ${movie.title}`}>
          <PlatformButton
            fill
            label={
              data.planned
                ? MOVIE_TRACKING_LABELS.planned
                : MOVIE_TRACKING_LABELS.plan
            }
            accessibilityLabel={`Plan ${movie.title}`}
            pressed={data.planned}
            onPress={() =>
              write.mutate({
                kind: "watchlist",
                value: !data.planned,
                clears: "planned",
              })
            }
          />
          {planOnly ? null : (
            <PlatformButton
              fill
              label={
                isWatched
                  ? MOVIE_TRACKING_LABELS.watched
                  : MOVIE_TRACKING_LABELS.markWatched
              }
              accessibilityLabel={`Mark ${movie.title} watched`}
              pressed={isWatched}
              disabled={!canMark}
              onPress={() => {
                const value = !isWatched;
                if (value) setSheetOpen(true);
                write.mutate({
                  kind: "watched",
                  value,
                  clears: value ? undefined : "unwatched",
                });
              }}
            />
          )}
        </SegmentFrame>
        {releaseNote ? (
          <Text className="text-center text-sm text-text-secondary">
            {releaseNote}
          </Text>
        ) : null}
      </View>
    );
  };

  return (
    <TrackingBlock
      signedIn={signedIn}
      state={state}
      community={community}
      size={size}
      personal={personal}
      controls={controls}
    >
      <ScoreSheet
        visible={sheetOpen && watched}
        title={movie.title}
        rating={state.data?.rating ?? null}
        unavailableNote={releaseNote}
        onClose={() => setSheetOpen(false)}
        onPick={(value) => {
          setSheetOpen(false);
          write.mutate({ kind: "rating", value });
        }}
        onClear={() => {
          setSheetOpen(false);
          write.mutate({ kind: "rating", value: null });
        }}
      />
    </TrackingBlock>
  );
}
