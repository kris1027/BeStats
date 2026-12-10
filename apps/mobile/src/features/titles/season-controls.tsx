import type { V1Season } from "@bestats/core/api/v1/show";
import type { EpisodeIntent } from "@bestats/core/tracking/episode-intent";
import { SEASON_PAGE_COPY } from "@bestats/core/tracking/messages";
import {
  airedEpisodesForMarking,
  listedSeasonRating,
  seasonWatchSummary,
} from "@bestats/core/tv/season-watch";
import { View } from "react-native";
import { RatingLine, ratedCount } from "@/features/titles/rating-line";
import type { SeasonState } from "@/features/tracking/tracking";
import { PlatformButton } from "@/ui/native/platform-button";
import { Text } from "@/ui/text";

/**
 * The season's header controls: Mark season watched (or "Nothing aired yet"),
 * the aired watched count and the user's season rating. Marking takes only
 * the aired episodes, and the rating is core's mean of the rated episodes
 * shown (AGENTS.md sections 7 and 9).
 */
export function SeasonControls({
  season,
  states,
  today,
  onSeasonWrite,
}: {
  season: V1Season;
  states: SeasonState["states"];
  today: string;
  onSeasonWrite: (intent: EpisodeIntent) => void;
}) {
  const summary = seasonWatchSummary(season.episodes, states, today);
  const rating = listedSeasonRating(season.episodes, states);
  const seasonWatched = summary.state === "season_watched";
  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap items-center gap-3">
        {summary.state === "none_aired" ? (
          <PlatformButton
            label={SEASON_PAGE_COPY.nothingAired}
            accessibilityLabel={`Mark ${season.name} watched: ${SEASON_PAGE_COPY.nothingAired.toLowerCase()}`}
            disabled
            onPress={() => {}}
          />
        ) : (
          <PlatformButton
            label={
              seasonWatched
                ? SEASON_PAGE_COPY.seasonWatched
                : SEASON_PAGE_COPY.markSeason
            }
            accessibilityLabel={`Mark ${season.name} watched`}
            pressed={seasonWatched}
            onPress={() =>
              onSeasonWrite(
                seasonWatched
                  ? {
                      kind: "season_unmark",
                      episodeIds: season.episodes.map((episode) => episode.id),
                    }
                  : {
                      kind: "season_mark",
                      episodeIds: airedEpisodesForMarking(
                        season.episodes,
                        today,
                      ).ids,
                    },
              )
            }
          />
        )}
        {summary.state !== "none_aired" ? (
          <Text className="text-sm text-text-secondary">
            {SEASON_PAGE_COPY.watchedCount(summary.watchedAired, summary.aired)}
          </Text>
        ) : null}
      </View>
      <RatingLine
        label={SEASON_PAGE_COPY.ratingLabel}
        value={rating?.mean ?? null}
        basis={
          rating ? `from ${ratedCount(rating.ratedEpisodes, "episode")}` : null
        }
      />
    </View>
  );
}
