import { ACCOUNT_COPY } from "@bestats/core/auth/messages";
import { SIGN_IN_ACTION_LABEL } from "@bestats/core/tracking/messages";
import {
  Button,
  Card,
  Column,
  Host,
  LazyColumn,
  LoadingIndicator,
  OutlinedButton,
  OutlinedTextField,
  Text,
  useNativeState,
} from "@expo/ui/jetpack-compose";
import { fillMaxWidth, padding } from "@expo/ui/jetpack-compose/modifiers";
import { useEffect } from "react";
import { GROUPED_CARD_COLORS } from "@/ui/native/grouped-card";
import { NATIVE_COPY } from "@/ui/native/native-copy";
import { tokenColor } from "@/ui/theme/token-vars";
import type { AccountFormModel, UsernameSection } from "./account-form-model";
import { Rows } from "./grouped-rows";

/**
 * Account on Android as Material cards in a lazy column
 * (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 11): the same
 * sections and words as iOS, in the app's neutral tokens.
 *
 * Governed by apps/mobile/AGENTS.md, Styling.
 */
export function AccountForm({ model }: { model: AccountFormModel }) {
  return (
    <Host colorScheme="dark" style={{ flex: 1 }}>
      <LazyColumn
        verticalArrangement={{ spacedBy: 16 }}
        contentPadding={{ start: 16, top: 16, end: 16, bottom: 32 }}
      >
        {model.kind === "signed-out" ? (
          <Card colors={GROUPED_CARD_COLORS} modifiers={[fillMaxWidth()]}>
            <Column
              verticalArrangement={{ spacedBy: 12 }}
              modifiers={[padding(20, 20, 20, 20)]}
            >
              <Text style={{ typography: "titleLarge", fontWeight: "bold" }}>
                {ACCOUNT_COPY.signedOutTitle}
              </Text>
              <Text color={tokenColor("color-text-secondary")}>
                {ACCOUNT_COPY.signedOutTrack}
              </Text>
              <Button onClick={model.onSignIn} modifiers={[fillMaxWidth()]}>
                <Text>{SIGN_IN_ACTION_LABEL}</Text>
              </Button>
              <OutlinedButton
                onClick={model.onCreate}
                modifiers={[fillMaxWidth()]}
              >
                <Text>{ACCOUNT_COPY.createAccount}</Text>
              </OutlinedButton>
            </Column>
          </Card>
        ) : model.usernameFirst ? (
          [
            <UsernameCard key="username" section={model.username} />,
            <Who key="who" model={model} />,
          ]
        ) : (
          [
            <Who key="who" model={model} />,
            <UsernameCard key="username" section={model.username} />,
          ]
        )}
        <Rows rows={model.rows} />
      </LazyColumn>
    </Host>
  );
}

function Who({
  model,
}: {
  model: Extract<AccountFormModel, { kind: "signed-in" }>;
}) {
  return (
    <Card colors={GROUPED_CARD_COLORS} modifiers={[fillMaxWidth()]}>
      <Column
        verticalArrangement={{ spacedBy: 12 }}
        modifiers={[padding(20, 20, 20, 20)]}
      >
        <Text style={{ typography: "titleMedium", fontWeight: "bold" }}>
          {model.name}
        </Text>
        {model.email ? (
          <Text color={tokenColor("color-text-secondary")}>{model.email}</Text>
        ) : null}
        <OutlinedButton onClick={model.onSignOut} modifiers={[fillMaxWidth()]}>
          <Text>{NATIVE_COPY.signOut}</Text>
        </OutlinedButton>
      </Column>
    </Card>
  );
}

function UsernameCard({ section }: { section: UsernameSection }) {
  // The field is the system's, bound to a native state the saved name is
  // written into when it loads or changes, as the old field's value
  // followed it; writing through a ref raced the view's first mount.
  const text = useNativeState(section.initial);
  useEffect(() => {
    text.set(section.initial);
  }, [text, section.initial]);
  return (
    <Card colors={GROUPED_CARD_COLORS} modifiers={[fillMaxWidth()]}>
      <Column
        verticalArrangement={{ spacedBy: 12 }}
        modifiers={[padding(20, 20, 20, 20)]}
      >
        <Text style={{ typography: "titleLarge", fontWeight: "bold" }}>
          {NATIVE_COPY.username}
        </Text>
        <Text color={tokenColor("color-text-secondary")}>
          {section.description}
        </Text>
        {section.notice ? <Text>{section.notice}</Text> : null}
        <OutlinedTextField
          value={text}
          singleLine
          enabled={!section.locked}
          maxLength={section.maxLength}
          isError={section.error !== null}
          onValueChange={section.onChange}
          modifiers={[fillMaxWidth()]}
        >
          <OutlinedTextField.Label>
            <Text>{NATIVE_COPY.username}</Text>
          </OutlinedTextField.Label>
          <OutlinedTextField.SupportingText>
            <Text>{section.error ?? section.hint}</Text>
          </OutlinedTextField.SupportingText>
        </OutlinedTextField>
        {section.info ? <Text>{section.info}</Text> : null}
        {section.saving ? <LoadingIndicator /> : null}
        <Button
          enabled={!section.locked && !section.saving}
          onClick={section.onSubmit}
          modifiers={[fillMaxWidth()]}
        >
          <Text>{section.saveLabel}</Text>
        </Button>
      </Column>
    </Card>
  );
}
