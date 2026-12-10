import type { V1Show } from "@bestats/core/api/v1/show";
import type { V1ShowTitleState } from "@bestats/core/api/v1/titles";
import { orderSeasons } from "@bestats/core/catalog/seasons";
import { formatCalculatedRating, seasonMetaParts } from "@bestats/core/format";
import { LIBRARY_CARD_MESSAGES } from "@bestats/core/tracking/messages";
import { useRouter } from "expo-router";
import { View } from "react-native";
import { SeasonRows } from "@/features/titles/native/season-rows";
import { RatingLine, ratedCount } from "@/features/titles/rating-line";
import { SeasonPoster } from "@/features/titles/season-poster";
import { SEASON_ROW_POSTER_WIDTH } from "@/lib/images";
import { Text } from "@/ui/text";

/**
 * The Seasons list, ordered as the web orders it (regular seasons, then
 * Specials). Signed in, the heading carries the show rating and each row its
 * calculated season rating; Specials never feed the show rating (AGENTS.md
 * section 9). A season with no poster shows its plate (`SeasonPoster`).
 */
export function ShowSeasons({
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
                  <SeasonPoster
                    posterUrl={season.posterUrl}
                    seasonNumber={season.seasonNumber}
                    width={SEASON_ROW_POSTER_WIDTH}
                  />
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
