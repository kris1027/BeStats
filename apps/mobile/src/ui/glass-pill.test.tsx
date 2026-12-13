import { render, screen } from "@testing-library/react-native";

import { GlassPill } from "./glass-pill";

/** covers: prompts/mobile-date-pill-visible.md at v0.0.105, decision 3 */
test("only a date pill shrinks its text to fit", async () => {
  await render(
    <>
      <GlassPill fitDate>Feb 23, 2027</GlassPill>
      <GlassPill>Playing</GlassPill>
    </>,
  );
  const date = screen.getByText("Feb 23, 2027").props;
  expect(date.adjustsFontSizeToFit).toBe(true);
  // A floor would cut a long date at large text, so there is none.
  expect(date.minimumFontScale).toBeUndefined();
  expect(screen.getByText("Playing").props.adjustsFontSizeToFit).toBe(false);
});
