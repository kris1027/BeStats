import type { V1Show } from "@bestats/core/api/v1/show";
import type { V1ShowTitleState } from "@bestats/core/api/v1/titles";
import { orderSeasons } from "@bestats/core/catalog/seasons";
import { formatCalculatedRating, seasonMetaParts } from "@bestats/core/format";
import { DETAIL_PAGE_COPY } from "@bestats/core/tracking/messages";
import { useRouter } from "expo-router";
import { View } from "react-native";
import { SeasonRows } from "@/features/titles/native/season-rows";
import { SeasonPoster } from "@/features/titles/season-poster";
import { SEASON_ROW_POSTER_WIDTH } from "@/lib/images";
import { Text } from "@/ui/text";
import { SectionHeading } from "./section-heading";

/**
 * The Seasons list, ordered as the web orders it (regular seasons, then
 * Specials). Signed in, each row carries its progress and calculated season
 * rating, while the show rating moved to the stat strip
 * (prompts/media-detail-redesign.md, decisions 6 and 12); Specials never
 * feed progress or the show rating (AGENTS.md section 9). A season with no
 * poster shows its plate (`SeasonPoster`).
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
  return (
    <View className="gap-3">
      <SectionHeading>Seasons</SectionHeading>
      <View className="px-4">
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
              const progress = state?.seasonProgress.find(
                (row) => row.seasonNumber === season.seasonNumber,
              );
              return {
                key: season.seasonNumber,
                name: season.name,
                progress: progress ? seasonProgressView(progress) : null,
                meta: meta.length > 0 ? meta.join(" · ") : null,
                rating: rating
                  ? {
                      value: rating.mean,
                      text: formatCalculatedRating(rating.mean),
                    }
                  : null,
                spokenLabel: [
                  season.name,
                  meta.join(", "),
                  progress ? seasonProgressView(progress).spoken : null,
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
    </View>
  );
}

/**
 * A season row's progress (prompts/media-detail-redesign.md, decision 12):
 * a regular season as "watched/aired" with its bar, the specials as a
 * watched count alone, since they count toward no progress (AGENTS.md
 * section 7).
 */
export function seasonProgressView(progress: {
  watched: number;
  aired: number | null;
}): { count: string; share: number | null; spoken: string } {
  if (progress.aired === null) {
    const count = DETAIL_PAGE_COPY.watchedSpecials(progress.watched);
    return { count, share: null, spoken: count };
  }
  return {
    count: `${progress.watched}/${progress.aired}`,
    share: progress.watched / progress.aired,
    spoken: `${progress.watched} of ${progress.aired} watched`,
  };
}
