import type { V1Game } from "@bestats/core/api/v1/game";
import type { V1GameTitleState } from "@bestats/core/api/v1/titles";
import {
  gameReleaseNote,
  isGameReleased,
} from "@bestats/core/catalog/game-page";
import {
  canHoldScore,
  isGameStatusHeldBack,
  opensScoreSheet,
} from "@bestats/core/tracking/game-intent";
import {
  DETAIL_PAGE_COPY,
  GAME_STATUS_LABELS,
} from "@bestats/core/tracking/messages";
import { GAME_STATUSES, type GameStatus } from "@bestats/core/tracking/types";
import { todayUtc } from "@bestats/core/tv/air-status";
import { useState } from "react";
import { View } from "react-native";
import type { PersonalCellView } from "@/features/titles/stat-strip";
import {
  lockedCell,
  ReleaseNote,
  StatusButtons,
  TitleScoreSheet,
  type TitleTrackingProps,
  TrackingBlock,
} from "@/features/titles/tracking-block";
import { useGameWrite } from "@/features/tracking/title-writes";
import { PlatformButton } from "@/ui/native/platform-button";

/**
 * A game's stat strip and status control (prompts/media-detail-redesign.md,
 * decisions 6 and 7) with the web's `GameStatusControl` rules (spec 0026,
 * AC-2 to AC-8): three statuses in one group; tapping an unpressed one sets
 * it and tapping the pressed one removes the game, with Undo. The score
 * opens only on Playing or Finished; a move into Finished with no score
 * opens the sheet, a move into Playing never does. Before release, Playing
 * and Finished are off unless pressed (the pressed one can still remove),
 * and the sheet can clear but not score (`lib/tracking/AGENTS.md`, Games);
 * the server checks it again.
 */
export function GameTracking({
  game,
  ...block
}: { game: V1Game } & TitleTrackingProps<V1GameTitleState>) {
  const { state } = block;
  const [sheetOpen, setSheetOpen] = useState(false);
  const write = useGameWrite(game.id, () => setSheetOpen(false));
  const released = isGameReleased(game.releaseDate, todayUtc(new Date()));
  const releaseNote = released ? null : gameReleaseNote(game.releaseDate);
  const canScore = state.data ? canHoldScore(state.data.status) : false;

  const personal = (data: V1GameTitleState): PersonalCellView =>
    canHoldScore(data.status)
      ? {
          kind: "score",
          value: data.rating,
          name: game.name,
          onPress: () => setSheetOpen(true),
        }
      : lockedCell(released, DETAIL_PAGE_COPY.playToRate);

  const controls = (data: V1GameTitleState) => {
    const heldBack = (status: GameStatus) =>
      isGameStatusHeldBack(released, data.status, status);
    const choose = (status: GameStatus) => {
      if (heldBack(status)) return;
      if (data.status === status) {
        write.mutate({ kind: "status", value: null });
        return;
      }
      if (opensScoreSheet(data, status)) setSheetOpen(true);
      write.mutate({ kind: "status", value: status });
    };
    return (
      <View className="gap-2">
        <StatusButtons label={`Status for ${game.name}`}>
          {GAME_STATUSES.map((status) => (
            <PlatformButton
              key={status}
              label={GAME_STATUS_LABELS[status]}
              accessibilityLabel={`${GAME_STATUS_LABELS[status]}: ${game.name}`}
              pressed={data.status === status}
              disabled={heldBack(status)}
              onPress={() => choose(status)}
            />
          ))}
        </StatusButtons>
        <ReleaseNote note={releaseNote} />
      </View>
    );
  };

  return (
    <TrackingBlock {...block} personal={personal} controls={controls}>
      <TitleScoreSheet
        visible={sheetOpen && canScore}
        title={game.name}
        rating={state.data?.rating ?? null}
        note={releaseNote}
        onClose={() => setSheetOpen(false)}
        onRate={(value) => write.mutate({ kind: "rating", value })}
      />
    </TrackingBlock>
  );
}
