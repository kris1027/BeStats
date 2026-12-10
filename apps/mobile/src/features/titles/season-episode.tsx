import { formatAirDate, formatRuntime } from "@bestats/core/format";
import {
  CLEAR_RATING_LABEL,
  SEASON_PAGE_COPY,
} from "@bestats/core/tracking/messages";
import { airStatus } from "@bestats/core/tv/air-status";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { CardMenu } from "@/features/cards/native/card-menu";
import type { CardMenuAction } from "@/features/cards/native/card-menu-props";
import {
  EpisodeRow,
  EpisodeThumb,
  type SeasonEpisodeDetail,
} from "@/features/titles/episode-row";
import type {
  EpisodeActions,
  EpisodeListRow,
} from "@/features/titles/native/episode-list-props";
import { SwipeRow } from "@/features/titles/swipe-row";
import { formatCommunityRating } from "@/lib/community-rating";
import { RatingStar } from "@/ui/glass-pill";
import { WatchedIcon } from "@/ui/icons";
import { NATIVE_COPY } from "@/ui/native/native-copy";
import { PlatformButton } from "@/ui/native/platform-button";
import { Text } from "@/ui/text";

/**
 * One episode as the native list's row: words, thumbnail and actions. The
 * TMDB rating stays labelled TMDB, apart from the user's score (AGENTS.md
 * section 9).
 */
export function listRow(
  episode: SeasonEpisodeDetail,
  today: string,
  actions: EpisodeActions | null,
): EpisodeListRow {
  const airDate = formatAirDate(episode.airDate);
  return {
    id: episode.id,
    title: episodeName(episode),
    meta: [
      `E${episode.episodeNumber}`,
      airDate ?? SEASON_PAGE_COPY.airDateMissing,
      episode.runtimeMinutes !== null
        ? formatRuntime(episode.runtimeMinutes)
        : null,
      episode.tmdbRating !== null
        ? `TMDB ${formatCommunityRating(episode.tmdbRating)}`
        : null,
    ]
      .filter(Boolean)
      .join(" · "),
    overview: episode.overview,
    upcomingNote: upcomingNoteFor(episode, today),
    thumb: <EpisodeThumb episode={episode} />,
    actions,
  };
}

/**
 * A future episode's note, or null once it has aired (or has no date), with
 * today as a UTC day (AGENTS.md section 9).
 */
export function upcomingNoteFor(
  episode: SeasonEpisodeDetail,
  today: string,
): string | null {
  return isUpcoming(episode, today) ? upcomingNote(episode) : null;
}

/**
 * Whether an episode has yet to air, with today as a UTC day; an undated
 * episode is not upcoming (AGENTS.md section 9). The row's note, its actions
 * and the score sheet all ask it, so they never disagree.
 */
export function isUpcoming(
  episode: SeasonEpisodeDetail,
  today: string,
): boolean {
  return airStatus(episode.airDate, today) === "upcoming";
}

/**
 * An episode's name as every season surface says it (the row, its spoken
 * labels, the Undo toast, the score sheet), from core's copy so both apps
 * match (apps/mobile/AGENTS.md, BeStats rules).
 */
export function episodeName(
  episode: Pick<SeasonEpisodeDetail, "name" | "episodeNumber">,
): string {
  return SEASON_PAGE_COPY.episodeName(episode.name, episode.episodeNumber);
}

/**
 * What a future episode says in place of its controls: "Airs Mar 3, 2027",
 * or "Upcoming" should the date not format. The date is TMDB's UTC day, with
 * no local time implied (AGENTS.md section 9).
 */
export function upcomingNote(episode: SeasonEpisodeDetail): string {
  const date = formatAirDate(episode.airDate);
  return date ? SEASON_PAGE_COPY.airs(date) : SEASON_PAGE_COPY.upcoming;
}

/**
 * An episode on Android: the React Native row with its Watched and score
 * buttons, the full swipe for Watched, and Material's menu on a long press
 * with the same three actions as iOS (prompts/mobile-native-controls-part-3.md at v0.0.105,
 * decision 16). Watched and the score stay separate controls (AGENTS.md
 * section 7).
 */
export function TrackedEpisode({
  episode,
  actions,
  upcomingNote: note,
}: {
  episode: SeasonEpisodeDetail;
  actions: EpisodeActions;
  upcomingNote: string | null;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menu: CardMenuAction[] = [
    ...(actions.canMark
      ? [
          {
            id: "watched",
            title: actions.watched
              ? SEASON_PAGE_COPY.markUnwatched
              : SEASON_PAGE_COPY.markWatched,
            onPress: actions.onToggleWatched,
          },
        ]
      : []),
    { id: "rate", title: NATIVE_COPY.rate, onPress: actions.onRate },
    ...(actions.rated
      ? [
          {
            id: "clear",
            title: CLEAR_RATING_LABEL,
            destructive: true,
            onPress: actions.onClearRating,
          },
        ]
      : []),
  ];
  return (
    <SwipeRow
      enabled={actions.canMark && note === null}
      label={
        actions.watched
          ? SEASON_PAGE_COPY.markUnwatched
          : SEASON_PAGE_COPY.markWatched
      }
      icon={<WatchedIcon filled={!actions.watched} size={20} />}
      onAction={actions.onToggleWatched}
    >
      <Pressable
        onLongPress={() => setMenuOpen(true)}
        accessibilityActions={menu.map((action) => ({
          name: action.id,
          label: action.title,
        }))}
        onAccessibilityAction={(event) =>
          menu
            .find((action) => action.id === event.nativeEvent.actionName)
            ?.onPress()
        }
      >
        <EpisodeRow episode={episode}>
          {note ? (
            <Text className="text-sm text-text-secondary">{note}</Text>
          ) : (
            <View className="flex-row flex-wrap gap-2">
              <PlatformButton
                label={
                  actions.watched
                    ? SEASON_PAGE_COPY.watched
                    : SEASON_PAGE_COPY.markWatched
                }
                accessibilityLabel={actions.toggleLabel}
                pressed={actions.watched}
                disabled={!actions.canMark}
                onPress={actions.onToggleWatched}
              />
              <PlatformButton
                label={actions.score}
                score
                icon={<RatingStar tone="personal" />}
                accessibilityLabel={actions.scoreLabel}
                onPress={actions.onRate}
              />
            </View>
          )}
        </EpisodeRow>
        <CardMenu
          actions={menu}
          expanded={menuOpen}
          onDismiss={() => setMenuOpen(false)}
        />
      </Pressable>
    </SwipeRow>
  );
}
