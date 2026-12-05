import { ACCOUNT_COPY } from "@bestats/core/auth/messages";
import { SIGN_IN_ACTION_LABEL } from "@bestats/core/tracking/messages";
import {
  Button,
  Form,
  Host,
  HStack,
  ProgressView,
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
  disabled,
  font,
  foregroundStyle,
  onSubmit,
  scrollContentBackground,
  textInputAutocapitalization,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { useEffect } from "react";
import { NATIVE_COPY } from "@/ui/native/native-copy";
import { tokenColor } from "@/ui/theme/token-vars";
import type { AccountFormModel, UsernameSection } from "./account-form-model";
import { Rows } from "./grouped-rows";

const SECONDARY = { type: "hierarchical", style: "secondary" } as const;

/**
 * Account on iOS as SwiftUI's own inset grouped `Form`, filling the screen
 * under the large title (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2,
 * decision 11): who you are with Sign out, the username field with its
 * hint, error and Save, and the rows to Change password, Delete account and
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
          </>
        ) : (
          <>
            <Who model={model} />
            <UsernameForm section={model.username} />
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
      <VStack alignment="leading" spacing={2}>
        <Text modifiers={[font({ textStyle: "headline", weight: "bold" })]}>
          {model.name}
        </Text>
        {model.email ? (
          <Text modifiers={[foregroundStyle(SECONDARY)]}>{model.email}</Text>
        ) : null}
      </VStack>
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
