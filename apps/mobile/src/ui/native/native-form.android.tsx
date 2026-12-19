import {
  AlertDialog,
  Button,
  Card,
  Column,
  Host,
  LazyColumn,
  LoadingIndicator,
  OutlinedTextField,
  Row,
  SegmentedButton,
  SingleChoiceSegmentedButtonRow,
  Switch,
  Text,
  TextButton,
  useNativeState,
} from "@expo/ui/jetpack-compose";
import {
  fillMaxWidth,
  padding,
  semantics,
} from "@expo/ui/jetpack-compose/modifiers";
import { useEffect, useState } from "react";
import { tokenColor } from "@/ui/theme/token-vars";
import { GROUPED_CARD_COLORS } from "./grouped-card";
import { NATIVE_COPY } from "./native-copy";
import {
  isPasswordField,
  isTextField,
  type NativeFormModel,
  type NativeSegmentField,
  type NativeTextField,
} from "./native-form-model";

const DESTRUCTIVE = tokenColor("color-destructive");

/**
 * Every auth and account form on Android as Material cards in a lazy column
 * (prompts/mobile-native-controls-part-3.md at v0.0.105, decision 11): the same sections
 * and words as iOS, outlined text fields with their error or hint as
 * supporting text, Show password as a switch, and Material's alert dialog
 * before a destructive write.
 *
 * Governed by apps/mobile/AGENTS.md, Files.
 */
export function NativeForm({ model }: { model: NativeFormModel }) {
  const [revealed, setRevealed] = useState(false);
  const [asking, setAsking] = useState(false);
  const hasPassword = model.fields.some(isPasswordField);
  const submit = model.submit;
  const textFields = model.fields.filter(isTextField);
  const choices = model.fields.filter((field) => !isTextField(field));

  return (
    <Host colorScheme="dark" style={{ flex: 1 }}>
      <LazyColumn
        verticalArrangement={{ spacedBy: 16 }}
        contentPadding={{ start: 16, top: 16, end: 16, bottom: 32 }}
      >
        {model.intro ? (
          <Column verticalArrangement={{ spacedBy: 8 }}>
            {model.intro.title ? (
              <Text
                style={{ typography: "headlineMedium", fontWeight: "bold" }}
                color={
                  model.intro.tone === "destructive" ? DESTRUCTIVE : undefined
                }
              >
                {model.intro.title}
              </Text>
            ) : null}
            <Text color={tokenColor("color-text-secondary")}>
              {model.intro.description}
            </Text>
          </Column>
        ) : null}
        {model.alert ? (
          <Card colors={GROUPED_CARD_COLORS} modifiers={[fillMaxWidth()]}>
            <Column modifiers={[padding(16, 16, 16, 16)]}>
              <Text color={DESTRUCTIVE}>{model.alert}</Text>
            </Column>
          </Card>
        ) : null}
        {[...model.notices, ...(model.done ? [model.done] : [])].map(
          (notice) => (
            <Card
              key={notice}
              colors={GROUPED_CARD_COLORS}
              modifiers={[fillMaxWidth()]}
            >
              <Column modifiers={[padding(16, 16, 16, 16)]}>
                <Text>{notice}</Text>
              </Column>
            </Card>
          ),
        )}
        {textFields.length > 0 ? (
          <Card colors={GROUPED_CARD_COLORS} modifiers={[fillMaxWidth()]}>
            <Column
              verticalArrangement={{ spacedBy: 12 }}
              modifiers={[padding(20, 20, 20, 20)]}
            >
              {textFields.map((field) => (
                <Field
                  key={field.id}
                  field={field}
                  locked={model.locked}
                  revealed={revealed}
                  onSubmit={
                    field.submits && submit && !submit.confirm
                      ? submit.onPress
                      : undefined
                  }
                />
              ))}
              {hasPassword ? (
                <Row
                  horizontalArrangement="spaceBetween"
                  verticalAlignment="center"
                  modifiers={[fillMaxWidth()]}
                >
                  <Text>{NATIVE_COPY.showPassword}</Text>
                  <Switch value={revealed} onCheckedChange={setRevealed} />
                </Row>
              ) : null}
            </Column>
          </Card>
        ) : null}
        {choices.map((field) => (
          <SegmentCard key={field.id} field={field} locked={model.locked} />
        ))}
        {submit ? (
          <Column verticalArrangement={{ spacedBy: 8 }}>
            {submit.busy ? <LoadingIndicator /> : null}
            <Button
              enabled={!submit.disabled && !submit.busy}
              onClick={() =>
                submit.confirm ? setAsking(true) : submit.onPress()
              }
              colors={{
                containerColor: submit.destructive
                  ? DESTRUCTIVE
                  : tokenColor("color-secondary"),
                contentColor: tokenColor("color-foreground"),
              }}
              modifiers={[fillMaxWidth()]}
            >
              <Text>{submit.label}</Text>
            </Button>
          </Column>
        ) : null}
        {model.links.map((link) => (
          <TextButton
            key={link.label}
            enabled={!model.locked}
            onClick={link.onPress}
            modifiers={[fillMaxWidth()]}
          >
            <Text>{link.label}</Text>
          </TextButton>
        ))}
      </LazyColumn>
      {submit?.confirm && asking ? (
        <AlertDialog onDismissRequest={() => setAsking(false)}>
          <AlertDialog.Title>
            <Text>{submit.confirm.title}</Text>
          </AlertDialog.Title>
          <AlertDialog.Text>
            <Text>{submit.confirm.message}</Text>
          </AlertDialog.Text>
          <AlertDialog.ConfirmButton>
            <TextButton
              onClick={() => {
                setAsking(false);
                submit.onPress();
              }}
            >
              <Text color={DESTRUCTIVE}>{submit.confirm.action}</Text>
            </TextButton>
          </AlertDialog.ConfirmButton>
          <AlertDialog.DismissButton>
            <TextButton onClick={() => setAsking(false)}>
              <Text>{NATIVE_COPY.cancel}</Text>
            </TextButton>
          </AlertDialog.DismissButton>
        </AlertDialog>
      ) : null}
    </Host>
  );
}

function Field({
  field,
  locked,
  revealed,
  onSubmit,
}: {
  field: NativeTextField;
  locked: boolean;
  revealed: boolean;
  onSubmit?: () => void;
}) {
  // The screen's value is written back when it resets (a saved password
  // cleared), as the iOS field does.
  const text = useNativeState(field.value);
  useEffect(() => {
    if (text.get() !== field.value) text.set(field.value);
  }, [text, field.value]);
  const secret = isPasswordField(field);
  return (
    <OutlinedTextField
      value={text}
      singleLine
      enabled={!locked}
      maxLength={field.maxLength}
      isError={Boolean(field.error)}
      onValueChange={field.onChange}
      visualTransformation={secret && !revealed ? "password" : "none"}
      keyboardOptions={{
        capitalization: field.kind === "confirm-word" ? "characters" : "none",
        autoCorrectEnabled: false,
        keyboardType:
          field.kind === "email" ? "email" : secret ? "password" : "text",
        imeAction: onSubmit ? "go" : "next",
      }}
      keyboardActions={onSubmit ? { onGo: () => onSubmit() } : undefined}
      modifiers={[fillMaxWidth()]}
    >
      <OutlinedTextField.Label>
        <Text>{field.label}</Text>
      </OutlinedTextField.Label>
      {field.placeholder ? (
        <OutlinedTextField.Placeholder>
          <Text>{field.placeholder}</Text>
        </OutlinedTextField.Placeholder>
      ) : null}
      {field.error || field.hint ? (
        <OutlinedTextField.SupportingText>
          <Text>{field.error ?? field.hint}</Text>
        </OutlinedTextField.SupportingText>
      ) : null}
    </OutlinedTextField>
  );
}

/**
 * A choice field as Material's single choice segmented buttons in its own
 * card under the text fields, its label as the card's title and the row's
 * spoken name, its hint below (spec 0043, AC-1).
 */
function SegmentCard({
  field,
  locked,
}: {
  field: NativeSegmentField;
  locked: boolean;
}) {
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
        <Text style={{ typography: "titleMedium", fontWeight: "bold" }}>
          {field.label}
        </Text>
        <SingleChoiceSegmentedButtonRow
          modifiers={[
            fillMaxWidth(),
            semantics({ contentDescription: field.label }),
          ]}
        >
          {field.options.map((option) => (
            <SegmentedButton
              key={option.value}
              selected={option.value === field.value}
              enabled={!locked}
              onClick={() => {
                if (option.value !== field.value) field.onChange(option.value);
              }}
              colors={colors}
            >
              <SegmentedButton.Label>
                <Text>{option.label}</Text>
              </SegmentedButton.Label>
            </SegmentedButton>
          ))}
        </SingleChoiceSegmentedButtonRow>
        {field.hint ? (
          <Text color={tokenColor("color-text-secondary")}>{field.hint}</Text>
        ) : null}
      </Column>
    </Card>
  );
}
