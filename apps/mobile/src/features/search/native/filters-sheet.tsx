import { PICKER_COPY, pickerCapHint } from "@bestats/core/search/messages";
import {
  BottomSheet,
  Button,
  Form,
  Host,
  HStack,
  Image,
  Picker,
  ProgressView,
  Section,
  Spacer,
  Text,
  TextField,
  Toggle,
  VStack,
} from "@expo/ui/swift-ui";
import {
  accessibilityAddTraits,
  accessibilityLabel,
  buttonStyle,
  controlSize,
  disabled,
  font,
  foregroundStyle,
  padding,
  pickerStyle,
  scrollContentBackground,
  tag,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { NATIVE_COPY } from "@/ui/native/native-copy";
import { buttonLook } from "@/ui/native/system-glass";
import { tokenColor } from "@/ui/theme/token-vars";
import type { FiltersModel } from "./filters-model";
import { platformRows } from "./filters-platform-rows";

/** The sheet's own glass shows through the grouped list. */
const FORM = [scrollContentBackground("hidden")];

const SECONDARY = { type: "hierarchical", style: "secondary" } as const;

/**
 * The filters sheet on iOS: the system's sheet holding a grouped `Form`
 * (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 9). Genres
 * are toggles, Year and Rating are menu pickers, Platforms is a drill in
 * row to a second view with a search field and toggles. Every rule comes
 * from the `FiltersModel` `features/search/filters-sheet.tsx` builds.
 *
 * Governed by apps/mobile/AGENTS.md, Styling.
 */
export function NativeFiltersSheet({ model }: { model: FiltersModel }) {
  const platformsView = model.view === "platforms";

  return (
    <Host
      colorScheme="dark"
      style={{ position: "absolute", width: 0, height: 0 }}
    >
      <BottomSheet
        isPresented={model.visible}
        onIsPresentedChange={(presented) => {
          if (!presented) model.onClose();
        }}
      >
        <VStack spacing={0} modifiers={[tint(tokenColor("color-primary"))]}>
          <HStack modifiers={[padding({ horizontal: 20, top: 20, bottom: 8 })]}>
            {platformsView ? (
              <Button
                onPress={model.onBack}
                modifiers={[
                  buttonStyle(buttonLook(false)),
                  controlSize("large"),
                  accessibilityLabel(NATIVE_COPY.backToFilters),
                ]}
              >
                <Image systemName="chevron.left" />
              </Button>
            ) : null}
            <Text
              modifiers={[
                font({ textStyle: "title2", weight: "bold" }),
                accessibilityAddTraits(["isHeader"]),
              ]}
            >
              {platformsView ? NATIVE_COPY.platforms : NATIVE_COPY.filters}
            </Text>
            <Spacer />
            <Button
              label={NATIVE_COPY.done}
              onPress={model.onClose}
              modifiers={[buttonStyle(buttonLook(false)), controlSize("large")]}
            />
          </HStack>
          {platformsView && model.platforms ? (
            <PlatformsForm platforms={model.platforms} />
          ) : (
            <FiltersForm model={model} />
          )}
        </VStack>
      </BottomSheet>
    </Host>
  );
}

function FiltersForm({ model }: { model: FiltersModel }) {
  const { genres, platforms } = model;
  return (
    <Form modifiers={FORM}>
      <Section title={NATIVE_COPY.genres}>
        {genres.state === "loading" ? (
          <ProgressView modifiers={[accessibilityLabel("Loading genres")]} />
        ) : genres.state === "failed" ? (
          <Text modifiers={[foregroundStyle(SECONDARY)]}>{genres.message}</Text>
        ) : (
          genres.items.map((genre) => (
            <Toggle
              key={genre.id}
              label={genre.name}
              isOn={genre.selected}
              onIsOnChange={() => model.onToggleGenre(genre.id)}
              modifiers={[disabled(genre.disabled)]}
            />
          ))
        )}
      </Section>
      {platforms ? (
        <Section title={NATIVE_COPY.platforms}>
          {platforms.failedMessage ? (
            <Text modifiers={[foregroundStyle(SECONDARY)]}>
              {platforms.failedMessage}
            </Text>
          ) : (
            <Button
              onPress={model.onOpenPlatforms}
              modifiers={[accessibilityLabel(platforms.summary)]}
            >
              <HStack>
                <Text>{platforms.summary}</Text>
                <Spacer />
                <Image systemName="chevron.right" />
              </HStack>
            </Button>
          )}
        </Section>
      ) : null}
      <Section>
        <Picker<string>
          label={NATIVE_COPY.year}
          selection={model.year}
          onSelectionChange={model.onYear}
          modifiers={[pickerStyle("menu")]}
        >
          {model.years.map((option) => (
            <Text key={option.value} modifiers={[tag(option.value)]}>
              {option.label}
            </Text>
          ))}
        </Picker>
      </Section>
      <Section
        footer={model.ratingNote ? <Text>{model.ratingNote}</Text> : undefined}
      >
        <Picker<string>
          label={NATIVE_COPY.rating}
          selection={model.rating}
          onSelectionChange={model.onRating}
          modifiers={[pickerStyle("menu")]}
        >
          {model.ratings.map((option) => (
            <Text
              key={option.value}
              modifiers={[
                tag(option.value),
                ...(option.a11y ? [accessibilityLabel(option.a11y)] : []),
              ]}
            >
              {option.label}
            </Text>
          ))}
        </Picker>
      </Section>
      <Section>
        <Button
          label={NATIVE_COPY.clearFilters}
          onPress={model.onClear}
          modifiers={[disabled(!model.canClear)]}
        />
      </Section>
    </Form>
  );
}

function PlatformsForm({
  platforms,
}: {
  platforms: NonNullable<FiltersModel["platforms"]>;
}) {
  if (platforms.list === undefined) {
    return (
      <ProgressView modifiers={[accessibilityLabel("Loading platforms")]} />
    );
  }
  if (platforms.list === null) {
    return (
      <Form modifiers={FORM}>
        <Text modifiers={[foregroundStyle(SECONDARY)]}>
          {platforms.failedMessage}
        </Text>
      </Form>
    );
  }
  const { full, rows } = platformRows(
    platforms.list,
    platforms.selected,
    platforms.max,
    platforms.filter,
  );
  return (
    <Form modifiers={FORM}>
      <Section
        title={PICKER_COPY.platformsLegend}
        footer={full ? <Text>{pickerCapHint(platforms.max)}</Text> : undefined}
      >
        <TextField
          placeholder={PICKER_COPY.filterPlatforms}
          onTextChange={platforms.onFilter}
          modifiers={[accessibilityLabel(PICKER_COPY.filterPlatforms)]}
        />
      </Section>
      <Section>
        {rows.length === 0 ? (
          <Text modifiers={[foregroundStyle(SECONDARY)]}>
            {PICKER_COPY.noPlatformsMatch}
          </Text>
        ) : (
          rows.map((row) => (
            <Toggle
              key={row.id}
              label={row.name}
              isOn={row.checked}
              onIsOnChange={() => platforms.onToggle(row.id)}
              modifiers={[disabled(row.disabled)]}
            />
          ))
        )}
      </Section>
    </Form>
  );
}
