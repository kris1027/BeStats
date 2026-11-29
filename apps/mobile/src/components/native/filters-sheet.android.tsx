import { PICKER_COPY, pickerCapHint } from "@bestats/core/search/messages";
import {
  Button,
  Checkbox,
  Column,
  FilterChip,
  FlowRow,
  Host,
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
  weight,
} from "@expo/ui/jetpack-compose/modifiers";
import { useEffect, useState } from "react";

import { tokenColor } from "@/theme/token-vars";

import type { FilterOption, FiltersModel } from "./filters-model";
import { platformRows } from "./filters-platform-rows";

const CHIP_COLORS = {
  labelColor: tokenColor("color-foreground"),
  selectedContainerColor: tokenColor("color-secondary"),
  selectedLabelColor: tokenColor("color-foreground"),
};

/**
 * The filters sheet on Android, Material 3's modal bottom sheet
 * (prompts/mobile-native-segmented-switch.md, part 2, decision 9): filter
 * chips for genres, year and rating, a drill in row to the platforms list
 * of checkboxes with a search field, in the app's neutral tokens. Compose
 * mounts the sheet while it is in the tree, so it renders only while
 * visible. Every rule comes from the `FiltersModel`.
 */
export function NativeFiltersSheet({ model }: { model: FiltersModel }) {
  const [filter, setFilter] = useState("");
  const platformsView = model.view === "platforms";
  useEffect(() => {
    if (!platformsView) setFilter("");
  }, [platformsView]);
  if (!model.visible) return null;

  return (
    <Host
      colorScheme="dark"
      style={{ position: "absolute", width: 0, height: 0 }}
    >
      <ModalBottomSheet
        onDismissRequest={model.onClose}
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
                  semantics({ contentDescription: "Back to filters" }),
                ]}
              >
                <Text>‹</Text>
              </IconButton>
            ) : null}
            <Text style={{ typography: "titleLarge", fontWeight: "bold" }}>
              {platformsView ? "Platforms" : "Filters"}
            </Text>
            <Spacer modifiers={[weight(1)]} />
            <TextButton onClick={model.onClose}>
              <Text>Done</Text>
            </TextButton>
          </Row>
          {platformsView && model.platforms ? (
            <PlatformsList
              platforms={model.platforms}
              filter={filter}
              onFilter={setFilter}
            />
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
          modifiers={
            option.a11y ? [semantics({ contentDescription: option.a11y })] : []
          }
        >
          <FilterChip.Label>
            <Text>{option.label}</Text>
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
      <Heading>Genres</Heading>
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
      {platforms ? <Heading>Platforms</Heading> : null}
      {platforms ? (
        platforms.failedMessage ? (
          <Text color={tokenColor("color-muted-foreground")}>
            {platforms.failedMessage}
          </Text>
        ) : (
          <TextButton onClick={model.onOpenPlatforms}>
            <Text>{`${platforms.summary} ›`}</Text>
          </TextButton>
        )
      ) : null}
      <Heading>Year</Heading>
      <Chips options={model.years} value={model.year} onPick={model.onYear} />
      <Heading>Rating</Heading>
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
        <Text>Clear filters</Text>
      </Button>
    </LazyColumn>
  );
}

function PlatformsList({
  platforms,
  filter,
  onFilter,
}: {
  platforms: NonNullable<FiltersModel["platforms"]>;
  filter: string;
  onFilter: (next: string) => void;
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
    filter,
  );
  return (
    <LazyColumn>
      <Heading>{PICKER_COPY.platformsLegend}</Heading>
      <OutlinedTextField
        singleLine
        onValueChange={onFilter}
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
          <ListItem key={row.id}>
            <ListItem.LeadingContent>
              <Checkbox
                value={row.checked}
                enabled={!row.disabled}
                onCheckedChange={() => platforms.onToggle(row.id)}
              />
            </ListItem.LeadingContent>
            <ListItem.HeadlineContent>
              <Text>{row.name}</Text>
            </ListItem.HeadlineContent>
          </ListItem>
        ))
      )}
    </LazyColumn>
  );
}
