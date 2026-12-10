import type { V1Show } from "@bestats/core/api/v1/show";
import type { V1ShowTitleState } from "@bestats/core/api/v1/titles";
import { orderSeasons } from "@bestats/core/catalog/seasons";
import { formatCalculatedRating, seasonMetaParts } from "@bestats/core/format";
import {
  LIBRARY_CARD_MESSAGES,
  seasonCode,
} from "@bestats/core/tracking/messages";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { View } from "react-native";
import { SeasonRows } from "@/features/titles/native/season-rows";
import { RatingLine, ratedCount } from "@/features/titles/rating-line";
import { SEASON_ROW_POSTER_WIDTH, sizedImageUri } from "@/lib/images";
import { Text } from "@/ui/text";

/**
 * The Seasons list, ordered as the web orders it (regular seasons, then
 * Specials). Signed in, the heading carries the show rating and each row its
 * calculated season rating; Specials never feed the show rating (AGENTS.md
 * section 9).
 */
export function Seasons({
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
                  <SeasonPoster season={season} />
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

/**
 * A season's poster thumbnail, or its "S01" or "SP" plate when TMDB has no
 * poster, so a row never shows an empty box (AGENTS.md section 3).
 */
function SeasonPoster({ season }: { season: V1Show["seasons"][number] }) {
  const size = { width: SEASON_ROW_POSTER_WIDTH, aspectRatio: 2 / 3 };
  if (season.posterUrl) {
    return (
      <Image
        source={{
          uri: sizedImageUri(season.posterUrl, SEASON_ROW_POSTER_WIDTH),
        }}
        contentFit="cover"
        style={{ ...size, borderRadius: 8 }}
      />
    );
  }
  return (
    <View
      className="items-center justify-center rounded-lg border border-border bg-card"
      style={size}
    >
      <Text className="text-xs text-muted-foreground">
        {seasonCode(season.seasonNumber)}
      </Text>
    </View>
  );
}
