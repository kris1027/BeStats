import {
  Button,
  ConfirmationDialog,
  Form,
  Host,
  HStack,
  Label,
  Picker,
  ProgressView,
  Section,
  SecureField,
  Text,
  TextField,
  Toggle,
  useNativeState,
  VStack,
} from "@expo/ui/swift-ui";
import {
  accessibilityAddTraits,
  accessibilityHint,
  accessibilityLabel,
  autocorrectionDisabled,
  buttonStyle,
  controlSize,
  disabled,
  dynamicTypeSize,
  font,
  foregroundStyle,
  frame,
  keyboardType,
  listRowBackground,
  listRowInsets,
  onSubmit,
  padding,
  pickerStyle,
  scrollContentBackground,
  submitLabel,
  tag,
  textContentType,
  textInputAutocapitalization,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { type ReactNode, useEffect, useState } from "react";

import { tokenColor, tokenColorAlpha } from "@/ui/theme/token-vars";
import { NATIVE_COPY } from "./native-copy";
import {
  isPasswordField,
  isTextField,
  type NativeFormModel,
  type NativeSegmentField,
  type NativeTextField,
} from "./native-form-model";
import { buttonLook } from "./system-glass";

const SECONDARY = { type: "hierarchical", style: "secondary" } as const;
const DESTRUCTIVE = tokenColor("color-destructive");
/** No row card: the heading and the button sit on the page, as headers do. */
const BARE_ROW = [
  listRowBackground(tokenColorAlpha("color-background", 0)),
  listRowInsets({ top: 0, leading: 0, bottom: 0, trailing: 0 }),
];
/**
 * The heading and line sit on the page like the bare button, but text kept
 * at the row's edge is cut by the section's rounded clip (the heading's
 * first letter, a wrapped line's first word), so it keeps the standard row
 * inset and lines up with the fields' titles and text.
 */
const INTRO_ROW = [padding({ horizontal: 20 }), ...BARE_ROW];
/** SwiftUI's button roles, which are not ARIA roles. */
const BUTTON_ROLE = { destructive: "destructive", cancel: "cancel" } as const;

/**
 * Every auth and account form on iOS as SwiftUI's own inset grouped `Form`
 * (prompts/mobile-native-controls-part-3.md at v0.0.105, decisions 4 to 10): the
 * heading and line, the form's refusal as its own first section, one
 * section per field with its hint and error in the footer, Show password,
 * then the prominent button and the plain links. The page background shows
 * through, as on Account. A destructive button asks once more in the
 * system's confirmation dialog before it writes.
 *
 * Governed by apps/mobile/AGENTS.md, Files.
 */
export function NativeForm({ model }: { model: NativeFormModel }) {
  const [revealed, setRevealed] = useState(false);
  const [asking, setAsking] = useState(false);
  const hasPassword = model.fields.some(isPasswordField);
  const submit = model.submit;
  const last = model.fields.filter(isTextField).at(-1);

  return (
    <Host colorScheme="dark" style={{ flex: 1 }}>
      <Form
        modifiers={[
          tint(tokenColor("color-primary")),
          scrollContentBackground("hidden"),
        ]}
      >
        {model.intro ? (
          <Section>
            <VStack alignment="leading" spacing={6} modifiers={INTRO_ROW}>
              {model.intro.title ? (
                <Text
                  modifiers={[
                    font({ textStyle: "title", weight: "bold" }),
                    accessibilityAddTraits(["isHeader"]),
                    ...(model.intro.tone === "destructive"
                      ? [foregroundStyle(DESTRUCTIVE)]
                      : []),
                  ]}
                >
                  {model.intro.title}
                </Text>
              ) : null}
              <Text modifiers={[foregroundStyle(SECONDARY)]}>
                {model.intro.description}
              </Text>
            </VStack>
          </Section>
        ) : null}
        {model.alert ? (
          <Section>
            <Label
              title={model.alert}
              systemImage="exclamationmark.triangle.fill"
              modifiers={[foregroundStyle(DESTRUCTIVE)]}
            />
          </Section>
        ) : null}
        {model.notices.map((notice) => (
          <Section key={notice}>
            <Label title={notice} systemImage="info.circle" />
          </Section>
        ))}
        {model.fields.map((field) =>
          !isTextField(field) ? (
            <SegmentSection
              key={field.id}
              field={field}
              locked={model.locked}
            />
          ) : (
            <FieldSection
              key={field.id}
              field={field}
              locked={model.locked}
              revealed={revealed}
              onSubmit={
                field.submits && submit && !submit.confirm
                  ? submit.onPress
                  : undefined
              }
              footerToggle={
                hasPassword && field === last ? (
                  <Toggle
                    label={NATIVE_COPY.showPassword}
                    isOn={revealed}
                    onIsOnChange={setRevealed}
                  />
                ) : null
              }
            />
          ),
        )}
        {model.done ? (
          <Section>
            <Label title={model.done} systemImage="checkmark.circle" />
          </Section>
        ) : null}
        {submit ? (
          <Section>
            <ConfirmationDialog
              title={submit.confirm?.title ?? submit.label}
              isPresented={asking}
              onIsPresentedChange={setAsking}
              titleVisibility="visible"
              modifiers={BARE_ROW}
            >
              <ConfirmationDialog.Trigger>
                <Button
                  role={
                    submit.destructive ? BUTTON_ROLE.destructive : undefined
                  }
                  onPress={() =>
                    submit.confirm ? setAsking(true) : submit.onPress()
                  }
                  modifiers={[
                    buttonStyle(buttonLook(true)),
                    controlSize("large"),
                    tint(
                      submit.destructive
                        ? DESTRUCTIVE
                        : tokenColor("color-secondary"),
                    ),
                    disabled(Boolean(submit.disabled || submit.busy)),
                    accessibilityLabel(submit.label),
                  ]}
                >
                  <HStack spacing={8} modifiers={[frame({ maxWidth: 10000 })]}>
                    {submit.busy ? <ProgressView /> : null}
                    <Text modifiers={[font({ weight: "semibold" })]}>
                      {submit.label}
                    </Text>
                  </HStack>
                </Button>
              </ConfirmationDialog.Trigger>
              <ConfirmationDialog.Actions>
                <Button
                  role={BUTTON_ROLE.destructive}
                  label={submit.confirm?.action ?? submit.label}
                  onPress={() => {
                    setAsking(false);
                    submit.onPress();
                  }}
                />
                <Button role={BUTTON_ROLE.cancel} label={NATIVE_COPY.cancel} />
              </ConfirmationDialog.Actions>
              {submit.confirm ? (
                <ConfirmationDialog.Message>
                  <Text>{submit.confirm.message}</Text>
                </ConfirmationDialog.Message>
              ) : null}
            </ConfirmationDialog>
          </Section>
        ) : null}
        {model.links.length > 0 ? (
          <Section>
            {model.links.map((link) => (
              <Button
                key={link.label}
                label={link.label}
                onPress={link.onPress}
                modifiers={[disabled(model.locked)]}
              />
            ))}
          </Section>
        ) : null}
      </Form>
    </Host>
  );
}

/**
 * A choice field as SwiftUI's segmented picker in its own section, named by
 * its label for VoiceOver, with its hint as the footer (spec 0043, AC-1).
 */
function SegmentSection({
  field,
  locked,
}: {
  field: NativeSegmentField;
  locked: boolean;
}) {
  return (
    <Section
      title={field.label}
      footer={field.hint ? <Text>{field.hint}</Text> : undefined}
    >
      <Picker<string>
        label={field.label}
        selection={field.value}
        onSelectionChange={field.onChange}
        modifiers={[
          pickerStyle("segmented"),
          controlSize("extraLarge"),
          dynamicTypeSize({ max: "accessibility1" }),
          disabled(locked),
        ]}
      >
        {field.options.map((option) => (
          <Text key={option.value} modifiers={[tag(option.value)]}>
            {option.label}
          </Text>
        ))}
      </Picker>
    </Section>
  );
}

function FieldSection({
  field,
  locked,
  revealed,
  onSubmit: submit,
  footerToggle,
}: {
  field: NativeTextField;
  locked: boolean;
  revealed: boolean;
  onSubmit?: () => void;
  footerToggle: ReactNode;
}) {
  // One native state for both the hidden and the shown field, so Show
  // password keeps the text; a value the screen resets (a saved password
  // cleared) is written back into it.
  const text = useNativeState(field.value);
  useEffect(() => {
    if (text.get() !== field.value) text.set(field.value);
  }, [text, field.value]);
  // Show password swaps the SwiftUI view, which drops its focus, so the
  // field that replaces a focused one focuses itself as it mounts
  // (prompts/mobile-native-controls-part-3.md at v0.0.105, decision 6).
  const [focused, setFocused] = useState(false);

  const secret = isPasswordField(field);
  const spoken = [field.error, field.hint]
    .filter((part): part is string => Boolean(part))
    .map((part) => (/[.!?]$/.test(part) ? part : `${part}.`))
    .join(" ");
  const modifiers = [
    accessibilityLabel(field.label),
    ...(spoken ? [accessibilityHint(spoken)] : []),
    disabled(locked),
    textInputAutocapitalization(
      field.kind === "confirm-word" ? "characters" : "never",
    ),
    autocorrectionDisabled(true),
    ...contentModifiers(field),
    ...(submit ? [submitLabel("go" as const), onSubmit(submit)] : []),
    ...(field.error ? [foregroundStyle(DESTRUCTIVE)] : []),
  ];
  const props = {
    text,
    placeholder: field.placeholder ?? field.label,
    maxLength: field.maxLength,
    onTextChange: field.onChange,
    onFocusChange: setFocused,
    autoFocus: focused,
    modifiers,
  };

  return (
    <Section
      title={field.label}
      footer={
        field.error || field.hint ? (
          <VStack alignment="leading" spacing={4}>
            {field.error ? (
              <Text modifiers={[foregroundStyle(DESTRUCTIVE)]}>
                {field.error}
              </Text>
            ) : null}
            {field.hint ? <Text>{field.hint}</Text> : null}
          </VStack>
        ) : undefined
      }
    >
      {secret && !revealed ? (
        <SecureField {...props} />
      ) : (
        <TextField {...props} />
      )}
      {footerToggle}
    </Section>
  );
}

/** The keyboard and AutoFill hint for a field, so Password AutoFill works. */
function contentModifiers(field: NativeTextField) {
  switch (field.kind) {
    case "email":
      return [keyboardType("email-address"), textContentType("username")];
    case "username":
      return [textContentType("nickname")];
    case "current-password":
      return [textContentType("password")];
    case "new-password":
      return [textContentType("newPassword")];
    case "confirm-word":
      return [];
  }
}
