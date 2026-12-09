import { PICKER_COPY, pickerCapHint } from "@bestats/core/search/messages";
import {
  Button,
  Checkbox,
  Column,
  FilterChip,
  FlowRow,
  Host,
  Icon,
  IconButton,
  LazyColumn,
  ListItem,
  LoadingIndicator,
  ModalBottomSheet,
  OutlinedTextField,
  Row,
  Spacer,
  Text,
  TextButton,
} from "@expo/ui/jetpack-compose";
import {
  fillMaxWidth,
  padding,
  semantics,
  toggleable,
  weight,
} from "@expo/ui/jetpack-compose/modifiers";
import { NATIVE_COPY } from "@/ui/native/native-copy";
import { tokenColor } from "@/ui/theme/token-vars";
import type { FilterOption, FiltersModel } from "./filters-model";
import { platformRows } from "./filters-platform-rows";

/** Material Symbols' arrow_back, mirrored for right to left. */
const BACK_ICON = require("../../../../assets/icons/arrow_back.xml");
/** Material Symbols' chevron_right, mirrored for right to left. */
const CHEVRON_ICON = require("../../../../assets/icons/chevron_right.xml");

const CHIP_COLORS = {
  labelColor: tokenColor("color-foreground"),
  selectedContainerColor: tokenColor("color-secondary"),
  selectedLabelColor: tokenColor("color-foreground"),
};

/**
 * The filters sheet on Android, Material 3's modal bottom sheet
 * (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 9): filter
 * chips for genres, year and rating, a drill in row to the platforms list
 * of checkboxes with a search field, in the app's neutral tokens. Compose
 * mounts the sheet while it is in the tree, so it renders only while
 * visible. Every rule comes from the `FiltersModel`.
 *
 * Governed by apps/mobile/AGENTS.md, Styling.
 */
export function NativeFiltersSheet({ model }: { model: FiltersModel }) {
  const platformsView = model.view === "platforms";
  if (!model.visible) return null;

  return (
    <Host
      colorScheme="dark"
      style={{ position: "absolute", width: 0, height: 0 }}
    >
      {/* The sheet's window keeps the back key from React Native, so
          dismissing the platforms view (back, drag or a tap outside) steps
          back to the filters; the key gives that view a fresh sheet, since
          Compose has already hidden the old one (spec 0041, AC-6). */}
      <ModalBottomSheet
        key={model.view}
        onDismissRequest={platformsView ? model.onBack : model.onClose}
        skipPartiallyExpanded
        showDragHandle
        containerColor={tokenColor("color-popover")}
        contentColor={tokenColor("color-popover-foreground")}
      >
        <Column modifiers={[padding(16, 0, 16, 24)]}>
          <Row verticalAlignment="center" modifiers={[fillMaxWidth()]}>
            {platformsView ? (
              <IconButton
                onClick={model.onBack}
                modifiers={[
                  semantics({ contentDescription: NATIVE_COPY.backToFilters }),
                ]}
              >
                {/* An icon, not the ‹ glyph, so TalkBack reads only
                    "Back to filters" (spec 0041, AC-7). */}
                <Icon source={BACK_ICON} size={24} />
              </IconButton>
            ) : null}
            <Text style={{ typography: "titleLarge", fontWeight: "bold" }}>
              {platformsView ? NATIVE_COPY.platforms : NATIVE_COPY.filters}
            </Text>
            <Spacer modifiers={[weight(1)]} />
            <TextButton onClick={model.onClose}>
              <Text>{NATIVE_COPY.done}</Text>
            </TextButton>
          </Row>
          {platformsView && model.platforms ? (
            <PlatformsList platforms={model.platforms} />
          ) : (
            <FiltersList model={model} />
          )}
        </Column>
      </ModalBottomSheet>
    </Host>
  );
}

function Heading({ children }: { children: string }) {
  return (
    <Text
      color={tokenColor("color-text-label")}
      style={{ typography: "titleSmall" }}
      modifiers={[padding(0, 16, 0, 8)]}
    >
      {children}
    </Text>
  );
}

function Chips({
  options,
  value,
  onPick,
}: {
  options: FilterOption<string>[];
  value: string;
  onPick: (value: string) => void;
}) {
  return (
    <FlowRow horizontalArrangement={{ spacedBy: 8 }}>
      {options.map((option) => (
        <FilterChip
          key={option.value}
          selected={option.value === value}
          onClick={() => onPick(option.value)}
          colors={CHIP_COLORS}
        >
          <FilterChip.Label>
            {/* The spoken name rides on the text, so TalkBack reads
                "TMDB rating 7 or more" once, not that and then "7+". */}
            <Text
              modifiers={
                option.a11y
                  ? [semantics({ contentDescription: option.a11y })]
                  : []
              }
            >
              {option.label}
            </Text>
          </FilterChip.Label>
        </FilterChip>
      ))}
    </FlowRow>
  );
}

function FiltersList({ model }: { model: FiltersModel }) {
  const { genres, platforms } = model;
  return (
    <LazyColumn>
      <Heading>{NATIVE_COPY.genres}</Heading>
      {genres.state === "loading" ? (
        <LoadingIndicator />
      ) : genres.state === "failed" ? (
        <Text color={tokenColor("color-muted-foreground")}>
          {genres.message}
        </Text>
      ) : (
        <FlowRow horizontalArrangement={{ spacedBy: 8 }}>
          {genres.items.map((genre) => (
            <FilterChip
              key={genre.id}
              selected={genre.selected}
              enabled={!genre.disabled}
              onClick={() => model.onToggleGenre(genre.id)}
              colors={CHIP_COLORS}
            >
              <FilterChip.Label>
                <Text>{genre.name}</Text>
              </FilterChip.Label>
            </FilterChip>
          ))}
        </FlowRow>
      )}
      {platforms ? <Heading>{NATIVE_COPY.platforms}</Heading> : null}
      {platforms ? (
        platforms.failedMessage ? (
          <Text color={tokenColor("color-muted-foreground")}>
            {platforms.failedMessage}
          </Text>
        ) : (
          // The chevron is a decorative icon, not a › glyph, so TalkBack
          // reads only the summary, as iOS does (spec 0041, AC-7).
          <TextButton onClick={model.onOpenPlatforms}>
            <Row verticalAlignment="center">
              <Text>{platforms.summary}</Text>
              <Icon source={CHEVRON_ICON} size={18} />
            </Row>
          </TextButton>
        )
      ) : null}
      <Heading>{NATIVE_COPY.year}</Heading>
      <Chips options={model.years} value={model.year} onPick={model.onYear} />
      <Heading>{NATIVE_COPY.rating}</Heading>
      <Chips
        options={model.ratings}
        value={model.rating}
        onPick={model.onRating}
      />
      {model.ratingNote ? (
        <Text color={tokenColor("color-muted-foreground")}>
          {model.ratingNote}
        </Text>
      ) : null}
      <Button
        enabled={model.canClear}
        onClick={model.onClear}
        colors={{
          containerColor: tokenColor("color-secondary"),
          contentColor: tokenColor("color-foreground"),
        }}
        modifiers={[fillMaxWidth(), padding(0, 16, 0, 0)]}
      >
        <Text>{NATIVE_COPY.clearFilters}</Text>
      </Button>
    </LazyColumn>
  );
}

function PlatformsList({
  platforms,
}: {
  platforms: NonNullable<FiltersModel["platforms"]>;
}) {
  if (platforms.list === undefined) return <LoadingIndicator />;
  if (platforms.list === null) {
    return (
      <Text color={tokenColor("color-muted-foreground")}>
        {platforms.failedMessage}
      </Text>
    );
  }
  const { full, rows } = platformRows(
    platforms.list,
    platforms.selected,
    platforms.max,
    platforms.filter,
  );
  return (
    <LazyColumn>
      <Heading>{PICKER_COPY.platformsLegend}</Heading>
      <OutlinedTextField
        singleLine
        onValueChange={platforms.onFilter}
        modifiers={[fillMaxWidth()]}
      >
        <OutlinedTextField.Placeholder>
          <Text>{PICKER_COPY.filterPlatforms}</Text>
        </OutlinedTextField.Placeholder>
      </OutlinedTextField>
      {full ? (
        <Text color={tokenColor("color-muted-foreground")}>
          {pickerCapHint(platforms.max)}
        </Text>
      ) : null}
      {rows.length === 0 ? (
        <Text color={tokenColor("color-muted-foreground")}>
          {PICKER_COPY.noPlatformsMatch}
        </Text>
      ) : (
        rows.map((row) => (
          // The whole row toggles, so TalkBack reads the name and state as
          // one checkbox and the row is the touch target (spec 0041, AC-7).
          <ListItem
            key={row.id}
            modifiers={[
              toggleable(row.checked, () => platforms.onToggle(row.id), {
                role: "checkbox",
                enabled: !row.disabled,
              }),
            ]}
          >
            <ListItem.LeadingContent>
              <Checkbox value={row.checked} enabled={!row.disabled} />
            </ListItem.LeadingContent>
            <ListItem.HeadlineContent>
              {/* A row past the cap dims its name with its checkbox, as a
                  disabled SwiftUI toggle does (spec 0041, AC-6). */}
              <Text
                color={
                  row.disabled
                    ? tokenColor("color-muted-foreground")
                    : undefined
                }
              >
                {row.name}
              </Text>
            </ListItem.HeadlineContent>
          </ListItem>
        ))
      )}
    </LazyColumn>
  );
}
