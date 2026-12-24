import {
  ACCOUNT_COPY,
  VISIBILITY_COPY,
  VISIBILITY_OPTIONS,
} from "@bestats/core/auth/messages";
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
  RNHostView,
  SegmentedButton,
  SingleChoiceSegmentedButtonRow,
  Text,
  useNativeState,
} from "@expo/ui/jetpack-compose";
import {
  fillMaxWidth,
  padding,
  semantics,
} from "@expo/ui/jetpack-compose/modifiers";
import { useEffect } from "react";
import { ProfileCard } from "@/features/account/profile-card";
import { GROUPED_CARD_COLORS } from "@/ui/native/grouped-card";
import { NATIVE_COPY } from "@/ui/native/native-copy";
import { tokenColor } from "@/ui/theme/token-vars";
import type {
  AccountFormModel,
  UsernameSection,
  VisibilitySection,
} from "./account-form-model";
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
            model.people.length > 0 ? (
              <Rows key="people" rows={model.people} />
            ) : null,
            <UsernameCard key="username" section={model.username} />,
            model.visibility?.notice ? (
              <Card
                key="visibility-notice"
                colors={GROUPED_CARD_COLORS}
                modifiers={[fillMaxWidth()]}
              >
                <Text modifiers={[padding(20, 20, 20, 20)]}>
                  {model.visibility.notice}
                </Text>
              </Card>
            ) : null,
            model.visibility ? (
              <VisibilityCard key="visibility" section={model.visibility} />
            ) : null,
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
        {model.card ? (
          <RNHostView matchContents={{ vertical: true }}>
            <ProfileCard card={model.card} />
          </RNHostView>
        ) : (
          <Text style={{ typography: "titleMedium", fontWeight: "bold" }}>
            {model.email}
          </Text>
        )}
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

/**
 * Profile visibility on Android (spec 0043, AC-7, AC-8): Material's single
 * choice segmented buttons once a choice is saved, the not chosen line and two
 * equal outlined buttons before that, the same words as iOS. The segments
 * show only the server's value, disabled while a change saves (AC-8). The
 * explanation always shows, with any error added under it; sign up's notice is
 * its own card above this one (AC-2). Governed by apps/mobile/AGENTS.md,
 * Styling.
 */
function VisibilityCard({ section }: { section: VisibilitySection }) {
  const busy = section.pending !== null;
  const colors = {
    activeContainerColor: tokenColor("color-secondary"),
    activeContentColor: tokenColor("color-foreground"),
    inactiveContainerColor: tokenColor("color-background"),
    inactiveContentColor: tokenColor("color-foreground"),
    activeBorderColor: tokenColor("color-border"),
    inactiveBorderColor: tokenColor("color-border"),
  };
  return (
    <Card colors={GROUPED_CARD_COLORS} modifiers={[fillMaxWidth()]}>
      <Column
        verticalArrangement={{ spacedBy: 12 }}
        modifiers={[padding(20, 20, 20, 20)]}
      >
        <Text style={{ typography: "titleLarge", fontWeight: "bold" }}>
          {VISIBILITY_COPY.sectionTitle}
        </Text>
        {section.value ? (
          <SingleChoiceSegmentedButtonRow
            modifiers={[
              fillMaxWidth(),
              semantics({ contentDescription: VISIBILITY_COPY.sectionTitle }),
            ]}
          >
            {VISIBILITY_OPTIONS.map((option) => (
              <SegmentedButton
                key={option.value}
                selected={option.value === section.value}
                enabled={!busy}
                onClick={() => {
                  if (option.value !== section.value) {
                    section.onChoose(option.value);
                  }
                }}
                colors={colors}
              >
                <SegmentedButton.Label>
                  <Text>{option.label}</Text>
                </SegmentedButton.Label>
              </SegmentedButton>
            ))}
          </SingleChoiceSegmentedButtonRow>
        ) : (
          [
            <Text key="line" color={tokenColor("color-text-secondary")}>
              {VISIBILITY_COPY.notChosen}
            </Text>,
            ...VISIBILITY_OPTIONS.map((option) => (
              <OutlinedButton
                key={option.value}
                enabled={!busy}
                onClick={() => section.onChoose(option.value)}
                modifiers={[fillMaxWidth()]}
              >
                <Text>
                  {section.pending === option.value
                    ? VISIBILITY_COPY.saving
                    : option.choose}
                </Text>
              </OutlinedButton>
            )),
          ]
        )}
        {busy ? <LoadingIndicator /> : null}
        {VISIBILITY_OPTIONS.map((option) => (
          <Text key={option.value} color={tokenColor("color-text-secondary")}>
            {option.hint}
          </Text>
        ))}
        <Text color={tokenColor("color-text-secondary")}>
          {VISIBILITY_COPY.never}
        </Text>
        <Text color={tokenColor("color-text-secondary")}>
          {VISIBILITY_COPY.switchRules}
        </Text>
        {section.error ? (
          <Text color={tokenColor("color-destructive")}>{section.error}</Text>
        ) : null}
      </Column>
    </Card>
  );
}
