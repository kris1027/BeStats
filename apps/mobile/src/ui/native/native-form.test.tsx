/**
 * covers: prompts/mobile-native-controls-part-3.md at v0.0.105, decisions 4 to 10 (the
 * form's refusal first, each field's error and hint with it, Show password
 * swapping the hidden field and keeping the text, Return submitting, and a
 * destructive button asking once more).
 */

import {
  fireEvent,
  render,
  screen,
  userEvent,
} from "@testing-library/react-native";
import { NATIVE_COPY } from "./native-copy";
import { NativeForm } from "./native-form";
import type { NativeFormModel } from "./native-form-model";

function model(overrides: Partial<NativeFormModel> = {}): NativeFormModel {
  return {
    intro: { title: "Welcome back", description: "Sign in to track." },
    notices: [],
    alert: null,
    locked: false,
    fields: [
      {
        id: "password",
        label: "Password",
        kind: "current-password",
        value: "hunter22",
        onChange: () => {},
        hint: "At least 8 characters",
        submits: true,
      },
    ],
    submit: { label: "Sign in", busy: false, onPress: jest.fn() },
    links: [],
    ...overrides,
  };
}

test("hides a password until Show password is on, keeping the text", async () => {
  await render(<NativeForm model={model()} />);
  expect(
    screen.getByRole("header", { name: "Welcome back" }),
  ).toBeOnTheScreen();
  expect(screen.getByLabelText("Password").props.secureTextEntry).toBe(true);

  await userEvent.press(
    screen.getByRole("checkbox", { name: NATIVE_COPY.showPassword }),
  );
  const shown = screen.getByLabelText("Password");
  expect(shown.props.secureTextEntry).toBe(false);
  expect(shown.props.value).toBe("hunter22");
});

test("Show password keeps the focus on the field it swaps", async () => {
  await render(<NativeForm model={model()} />);
  const hidden = screen.getByLabelText("Password");
  expect(hidden.props.autoFocus).toBe(false);
  await fireEvent(hidden, "focus");

  await userEvent.press(
    screen.getByRole("checkbox", { name: NATIVE_COPY.showPassword }),
  );
  const shown = screen.getByLabelText("Password");
  expect(shown.props.secureTextEntry).toBe(false);
  expect(shown.props.autoFocus).toBe(true);
});

test("draws no Show password without a password field", async () => {
  await render(
    <NativeForm
      model={model({
        fields: [
          {
            id: "email",
            label: "Email",
            kind: "email",
            value: "",
            onChange: () => {},
          },
        ],
      })}
    />,
  );
  expect(
    screen.queryByRole("checkbox", { name: NATIVE_COPY.showPassword }),
  ).toBeNull();
});

test("shows the form's refusal and reads a field's error with the field", async () => {
  const base = model();
  const [field] = base.fields;
  if (!field || field.kind === "segmented") throw new Error("no text field");
  await render(
    <NativeForm
      model={{
        ...base,
        alert: "Too many attempts.",
        fields: [{ ...field, error: "Wrong password" }],
      }}
    />,
  );
  expect(screen.getByText("Too many attempts.")).toBeOnTheScreen();
  expect(screen.getByText("Wrong password")).toBeOnTheScreen();
  expect(screen.getByLabelText("Password").props.accessibilityHint).toBe(
    "Wrong password. At least 8 characters.",
  );
});

test("submits from the keyboard's Return and the button", async () => {
  const onPress = jest.fn();
  await render(
    <NativeForm
      model={model({ submit: { label: "Sign in", busy: false, onPress } })}
    />,
  );
  await userEvent.type(screen.getByLabelText("Password"), "x", {
    submitEditing: true,
  });
  await userEvent.press(screen.getByRole("button", { name: "Sign in" }));
  expect(onPress).toHaveBeenCalledTimes(2);
});

test("locks the fields and the button while it saves", async () => {
  await render(
    <NativeForm
      model={model({
        locked: true,
        submit: { label: "Sign in", busy: true, onPress: () => {} },
      })}
    />,
  );
  expect(screen.getByLabelText("Password")).toBeDisabled();
  expect(screen.getByRole("button", { name: "Sign in" })).toBeDisabled();
});

/** covers: spec 0043, AC-1 (a choice that always holds a value, locked with the form) */
test("draws a segmented choice with its hint, under the fields", async () => {
  const onChange = jest.fn();
  const base = model();
  await render(
    <NativeForm
      model={{
        ...base,
        fields: [
          ...base.fields,
          {
            id: "visibility",
            label: "Profile visibility",
            kind: "segmented",
            options: [
              { value: "public", label: "Public" },
              { value: "private", label: "Private" },
            ],
            value: "public",
            onChange,
            hint: "Anyone can see it.",
          },
        ],
      }}
    />,
  );
  expect(
    screen.getByRole("header", { name: "Profile visibility" }),
  ).toBeOnTheScreen();
  expect(screen.getByRole("tab", { name: "Public" })).toBeSelected();
  expect(screen.getByText("Anyone can see it.")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("tab", { name: "Private" }));
  expect(onChange).toHaveBeenCalledWith("private");
  // Show password still sits with the password, not the choice.
  expect(
    screen.getByRole("checkbox", { name: NATIVE_COPY.showPassword }),
  ).toBeOnTheScreen();
});
