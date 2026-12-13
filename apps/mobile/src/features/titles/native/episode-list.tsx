import {
  CLEAR_RATING_LABEL,
  SEASON_PAGE_COPY,
} from "@bestats/core/tracking/messages";
import {
  Button,
  ContextMenu,
  Host,
  HStack,
  Image,
  List,
  RNHostView,
  Section,
  Spacer,
  SwipeActions,
  Text,
  VStack,
} from "@expo/ui/swift-ui";
import {
  accessibilityElement,
  accessibilityHidden,
  accessibilityLabel,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  listRowBackground,
  listRowInsets,
  listStyle,
  redacted,
  refreshable,
  scrollContentBackground,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { NATIVE_COPY } from "@/ui/native/native-copy";
import { ScoreRing } from "@/ui/score-ring";
import { tokenColor, tokenColorAlpha } from "@/ui/theme/token-vars";
import type {
  EpisodeActions,
  EpisodeListProps,
  EpisodeListRow,
} from "./episode-list-props";

const SECONDARY = { type: "hierarchical", style: "secondary" } as const;
const PERSONAL = tokenColor("color-score-personal");
/**
 * The trailing marks share one column as wide as the inline score ring, so
 * the watched check and the ring stack on one centre line in every row.
 */
const MARK_COLUMN = frame({ width: 32 });
const CLEAR_ROW = listRowBackground(tokenColorAlpha("color-background", 0));
/** The header and the empty panel sit on the page, not in a row card. */
const BARE_ROW = [
  CLEAR_ROW,
  listRowInsets({ top: 0, leading: 0, bottom: 0, trailing: 0 }),
];
/** SwiftUI's button role, which is not an ARIA role. */
const DESTRUCTIVE_ROLE = "destructive" as const;

/**
 * Whether this platform draws the season as the native list. The file
 * suffix makes the choice (`.android.tsx` says false), so the season screen
 * reads it here instead of checking `Platform.OS` a second time
 * (prompts/mobile-native-controls-part-3.md at v0.0.105, decision 16).
 */
export const NATIVE_EPISODE_LIST = true;

/**
 * A season on iOS as one SwiftUI `List` (prompts/mobile-native-controls-part-3.md at v0.0.105,
 * decisions 13 to 15): the header (React Native, so the poster, rating line
 * and Mark season watched stay the app's), then one native row per episode
 * with its still as a thumbnail. Signed in, a full
 * trailing swipe toggles Watched (only on an episode core lets you mark), a
 * leading swipe opens Rate, and a long press offers Watched or Unwatch,
 * Rate and Clear rating; each calls the same bound write as before, so its
 * toast and Undo are unchanged. Pull to refresh is the list's own.
 *
 * Governed by apps/mobile/AGENTS.md, Files.
 */
export function EpisodeList({
  header,
  rows,
  empty,
  onRefresh,
}: EpisodeListProps) {
  return (
    <Host colorScheme="dark" style={{ flex: 1 }}>
      <List
        modifiers={[
          listStyle("insetGrouped"),
          scrollContentBackground("hidden"),
          tint(tokenColor("color-primary")),
          refreshable(onRefresh),
        ]}
      >
        <Section>
          <VStack modifiers={BARE_ROW}>
            <RNHostView matchContents={{ vertical: true }}>{header}</RNHostView>
          </VStack>
        </Section>
        {rows.length === 0 ? (
          <Section>
            <VStack modifiers={BARE_ROW}>
              <RNHostView matchContents={{ vertical: true }}>
                {empty}
              </RNHostView>
            </VStack>
          </Section>
        ) : (
          <Section>
            {rows.map((row) => (
              <Row key={row.id} row={row} />
            ))}
          </Section>
        )}
      </List>
    </Host>
  );
}

function Row({ row }: { row: EpisodeListRow }) {
  const actions = row.actions;
  const content = <RowContent row={row} />;
  if (!actions) return content;
  return (
    <SwipeActions>
      <ContextMenu>
        <ContextMenu.Trigger>{content}</ContextMenu.Trigger>
        <ContextMenu.Items>
          <MenuItems actions={actions} />
        </ContextMenu.Items>
      </ContextMenu>
      {actions.canMark ? (
        <SwipeActions.Actions edge="trailing" allowsFullSwipe>
          <Button
            label={watchedWord(actions)}
            systemImage={
              actions.watched
                ? "checkmark.circle.badge.xmark"
                : "checkmark.circle"
            }
            onPress={actions.onToggleWatched}
            modifiers={[
              tint(tokenColor("color-secondary")),
              accessibilityLabel(actions.toggleLabel),
            ]}
          />
        </SwipeActions.Actions>
      ) : null}
      <SwipeActions.Actions edge="leading" allowsFullSwipe={false}>
        <Button
          label={NATIVE_COPY.rate}
          systemImage="star"
          onPress={actions.onRate}
          modifiers={[tint(PERSONAL), accessibilityLabel(actions.scoreLabel)]}
        />
      </SwipeActions.Actions>
    </SwipeActions>
  );
}

function MenuItems({ actions }: { actions: EpisodeActions }) {
  return (
    <>
      {actions.canMark ? (
        <Button
          label={watchedWord(actions)}
          systemImage={actions.watched ? "xmark.circle" : "checkmark.circle"}
          onPress={actions.onToggleWatched}
        />
      ) : null}
      <Button
        label={NATIVE_COPY.rate}
        systemImage="star"
        onPress={actions.onRate}
      />
      {actions.rated ? (
        <Button
          role={DESTRUCTIVE_ROLE}
          label={CLEAR_RATING_LABEL}
          systemImage="star.slash"
          onPress={actions.onClearRating}
        />
      ) : null}
    </>
  );
}

function watchedWord(actions: EpisodeActions): string {
  return actions.watched
    ? SEASON_PAGE_COPY.markUnwatched
    : SEASON_PAGE_COPY.markWatched;
}

function RowContent({ row }: { row: EpisodeListRow }) {
  const actions = row.actions;
  const spoken = [
    row.title,
    row.meta,
    actions?.watched ? SEASON_PAGE_COPY.watched : null,
    actions ? actions.scoreLabel : null,
    row.upcomingNote,
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <HStack
      spacing={12}
      modifiers={[accessibilityElement("combine"), accessibilityLabel(spoken)]}
    >
      <RNHostView matchContents>{row.thumb}</RNHostView>
      <VStack alignment="leading" spacing={3}>
        <Text modifiers={[font({ textStyle: "headline" }), lineLimit(2)]}>
          {row.title}
        </Text>
        <Text
          modifiers={[
            font({ textStyle: "subheadline" }),
            foregroundStyle(SECONDARY),
          ]}
        >
          {row.meta}
        </Text>
        {row.upcomingNote ? (
          <Text
            modifiers={[
              font({ textStyle: "subheadline" }),
              foregroundStyle(SECONDARY),
            ]}
          >
            {row.upcomingNote}
          </Text>
        ) : row.overview ? (
          <Text
            modifiers={[
              font({ textStyle: "footnote" }),
              foregroundStyle(SECONDARY),
              lineLimit(2),
            ]}
          >
            {row.overview}
          </Text>
        ) : null}
      </VStack>
      <Spacer />
      {actions ? (
        <VStack alignment="center" spacing={6} modifiers={[MARK_COLUMN]}>
          {actions.watched ? (
            <Image
              systemName="checkmark.circle.fill"
              size={18}
              color={tokenColor("color-foreground")}
            />
          ) : null}
          {actions.rating !== null ? (
            // The app's one score mark, hosted from React Native
            // (prompts/score-ring-everywhere.md, decision 5).
            <RNHostView matchContents>
              <ScoreRing
                value={actions.rating}
                tone="personal"
                text={actions.score}
                size="inline"
              />
            </RNHostView>
          ) : null}
        </VStack>
      ) : null}
    </HStack>
  );
}

/**
 * The season's loading state on iOS: the same list with placeholder rows
 * drawn by the system's `redacted(.placeholder)` (decision 23), hidden from
 * VoiceOver, which hears the one wait label instead (AGENTS.md section 3).
 */
export function EpisodeListSkeleton({ label }: { label: string }) {
  return (
    <Host colorScheme="dark" style={{ flex: 1 }}>
      <List
        modifiers={[
          listStyle("insetGrouped"),
          scrollContentBackground("hidden"),
          accessibilityLabel(label),
        ]}
      >
        <Section>
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <HStack
              key={row}
              spacing={12}
              modifiers={[
                redacted("placeholder"),
                accessibilityHidden(true),
                CLEAR_ROW,
              ]}
            >
              <Image systemName="photo" size={54} />
              <VStack alignment="leading" spacing={3}>
                <Text modifiers={[font({ textStyle: "headline" })]}>
                  Episode title here
                </Text>
                <Text modifiers={[font({ textStyle: "subheadline" })]}>
                  Jan 1, 2000 · 45m
                </Text>
              </VStack>
            </HStack>
          ))}
        </Section>
      </List>
    </Host>
  );
}
