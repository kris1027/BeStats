import {
  ACCOUNT_COPY,
  VISIBILITY_COPY,
  VISIBILITY_OPTIONS,
} from "@bestats/core/auth/messages";
import { SIGN_IN_ACTION_LABEL } from "@bestats/core/tracking/messages";
import {
  Button,
  Form,
  Host,
  HStack,
  Picker,
  ProgressView,
  RNHostView,
  Section,
  Text,
  TextField,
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
  onSubmit,
  pickerStyle,
  scrollContentBackground,
  tag,
  textInputAutocapitalization,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { useEffect } from "react";
import { ProfileCard } from "@/features/account/profile-card";
import { NATIVE_COPY } from "@/ui/native/native-copy";
import { buttonLook } from "@/ui/native/system-glass";
import { tokenColor } from "@/ui/theme/token-vars";
import type {
  AccountFormModel,
  UsernameSection,
  VisibilitySection,
} from "./account-form-model";
import { Rows } from "./grouped-rows";

const SECONDARY = { type: "hierarchical", style: "secondary" } as const;

/**
 * Account on iOS as SwiftUI's own inset grouped `Form`, filling the screen
 * under the large title (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2,
 * decision 11): your profile card (spec 0045, React Native, so a profile page
 * can draw the same pieces) with Sign out, the username field with its
 * hint, error and Save, Profile visibility (spec 0043, AC-7), and the rows to Change password, Delete account and
 * About. Signed out, Sign in, Create an account and About.
 *
 * Governed by apps/mobile/AGENTS.md, Styling.
 */
export function AccountForm({ model }: { model: AccountFormModel }) {
  return (
    <Host colorScheme="dark" style={{ flex: 1 }}>
      <Form
        modifiers={[
          tint(tokenColor("color-primary")),
          // The stack's page background shows through, as on every screen.
          scrollContentBackground("hidden"),
        ]}
      >
        {model.kind === "signed-out" ? (
          <Section>
            <Text
              modifiers={[
                font({ textStyle: "title3", weight: "bold" }),
                accessibilityAddTraits(["isHeader"]),
              ]}
            >
              {ACCOUNT_COPY.signedOutTitle}
            </Text>
            <Text modifiers={[foregroundStyle(SECONDARY)]}>
              {ACCOUNT_COPY.signedOutTrack}
            </Text>
            <Button label={SIGN_IN_ACTION_LABEL} onPress={model.onSignIn} />
            <Button
              label={ACCOUNT_COPY.createAccount}
              onPress={model.onCreate}
            />
          </Section>
        ) : model.usernameFirst ? (
          <>
            <UsernameForm section={model.username} />
            <Who model={model} />
            <Rows rows={model.people} />
          </>
        ) : (
          <>
            <Who model={model} />
            <Rows rows={model.people} />
            <UsernameForm section={model.username} />
            {model.visibility?.notice ? (
              <Section>
                <Text>{model.visibility.notice}</Text>
              </Section>
            ) : null}
            {model.visibility ? (
              <VisibilityForm section={model.visibility} />
            ) : null}
          </>
        )}
        <Rows rows={model.rows} />
      </Form>
    </Host>
  );
}

function Who({
  model,
}: {
  model: Extract<AccountFormModel, { kind: "signed-in" }>;
}) {
  return (
    <Section>
      {model.card ? (
        <RNHostView matchContents={{ vertical: true }}>
          <ProfileCard card={model.card} />
        </RNHostView>
      ) : (
        <Text modifiers={[font({ textStyle: "headline", weight: "bold" })]}>
          {model.email}
        </Text>
      )}
      <Button label={NATIVE_COPY.signOut} onPress={model.onSignOut} />
    </Section>
  );
}

function UsernameForm({ section }: { section: UsernameSection }) {
  // The field is the system's, bound to a native state the saved name is
  // written into when it loads or changes, as the old field's value
  // followed it; writing through a ref raced the view's first mount.
  const text = useNativeState(section.initial);
  useEffect(() => {
    text.set(section.initial);
  }, [text, section.initial]);
  return (
    <Section
      title={NATIVE_COPY.username}
      footer={
        <VStack alignment="leading" spacing={4}>
          {section.error ? (
            <Text
              modifiers={[foregroundStyle(tokenColor("color-destructive"))]}
            >
              {section.error}
            </Text>
          ) : null}
          <Text>{section.hint}</Text>
        </VStack>
      }
    >
      <Text modifiers={[foregroundStyle(SECONDARY)]}>
        {section.description}
      </Text>
      {section.notice ? <Text>{section.notice}</Text> : null}
      <TextField
        text={text}
        placeholder={NATIVE_COPY.username}
        maxLength={section.maxLength}
        onTextChange={section.onChange}
        modifiers={[
          accessibilityLabel(NATIVE_COPY.username),
          accessibilityHint(section.hint),
          disabled(section.locked),
          textInputAutocapitalization("never"),
          autocorrectionDisabled(true),
          onSubmit(section.onSubmit),
        ]}
      />
      {section.info ? <Text>{section.info}</Text> : null}
      <Button
        onPress={section.onSubmit}
        modifiers={[
          disabled(section.locked || section.saving),
          accessibilityLabel(section.saveLabel),
        ]}
      >
        <HStack spacing={8}>
          <Text>{section.saveLabel}</Text>
          {section.saving ? <ProgressView /> : null}
        </HStack>
      </Button>
    </Section>
  );
}

/**
 * Profile visibility (spec 0043, AC-7, AC-8): SwiftUI's segmented picker once
 * a choice is saved, showing only the server's value and disabled while a
 * change saves (AC-8); before that the not chosen
 * line and two equal glass buttons, neither one prominent, so Public is never
 * the nudged answer. The footer always explains both choices, and an error is
 * added under it, never in its place. Sign up's notice is its own section
 * above this one (AC-2). Governed by apps/mobile/AGENTS.md, Styling.
 */
function VisibilityForm({ section }: { section: VisibilitySection }) {
  const busy = section.pending !== null;
  return (
    <Section
      title={VISIBILITY_COPY.sectionTitle}
      footer={
        <VStack alignment="leading" spacing={4}>
          {VISIBILITY_OPTIONS.map((option) => (
            <Text key={option.value}>{option.hint}</Text>
          ))}
          <Text>{VISIBILITY_COPY.never}</Text>
          <Text>{VISIBILITY_COPY.switchRules}</Text>
          {section.error ? (
            <Text
              modifiers={[foregroundStyle(tokenColor("color-destructive"))]}
            >
              {section.error}
            </Text>
          ) : null}
        </VStack>
      }
    >
      {section.value ? (
        <Picker<"public" | "private">
          label={VISIBILITY_COPY.sectionTitle}
          selection={section.value}
          onSelectionChange={section.onChoose}
          modifiers={[
            pickerStyle("segmented"),
            controlSize("extraLarge"),
            dynamicTypeSize({ max: "accessibility1" }),
            disabled(busy),
          ]}
        >
          {VISIBILITY_OPTIONS.map((option) => (
            <Text key={option.value} modifiers={[tag(option.value)]}>
              {option.label}
            </Text>
          ))}
        </Picker>
      ) : (
        <>
          <Text modifiers={[foregroundStyle(SECONDARY)]}>
            {VISIBILITY_COPY.notChosen}
          </Text>
          {VISIBILITY_OPTIONS.map((option) => (
            <ChoiceButton
              key={option.value}
              label={option.choose}
              busy={section.pending === option.value}
              off={busy}
              onPress={() => section.onChoose(option.value)}
            />
          ))}
        </>
      )}
    </Section>
  );
}

/** One of the two equal choice buttons, full width and at least 44pt tall. */
function ChoiceButton({
  label,
  busy,
  off,
  onPress,
}: {
  label: string;
  busy: boolean;
  off: boolean;
  onPress: () => void;
}) {
  return (
    <Button
      onPress={onPress}
      modifiers={[
        buttonStyle(buttonLook(false)),
        controlSize("large"),
        dynamicTypeSize({ max: "accessibility1" }),
        disabled(off),
        accessibilityLabel(busy ? VISIBILITY_COPY.saving : label),
      ]}
    >
      <HStack spacing={8} modifiers={[frame({ maxWidth: 10000 })]}>
        {busy ? <ProgressView /> : null}
        <Text modifiers={[font({ weight: "semibold" })]}>
          {busy ? VISIBILITY_COPY.saving : label}
        </Text>
      </HStack>
    </Button>
  );
}
