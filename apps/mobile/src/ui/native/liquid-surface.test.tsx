import { render, screen } from "@testing-library/react-native";
import {
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from "expo-glass-effect";
import { SURFACES } from "@/ui/glass/plate";
import { Text } from "@/ui/text";
import { tokenColor } from "@/ui/theme/token-vars";
import { LiquidSurface } from "./liquid-surface";

/**
 * covers: prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 13:
 * floating surfaces draw real Liquid Glass where the phone has it and the
 * app's plate everywhere else, with the same children either way.
 */
afterEach(() => {
  jest.mocked(isLiquidGlassAvailable).mockReturnValue(false);
  jest.mocked(isGlassEffectAPIAvailable).mockReturnValue(false);
});

test("draws the plate where Liquid Glass is missing", async () => {
  await render(
    <LiquidSurface plate="float">
      <Text>Saved</Text>
    </LiquidSurface>,
  );
  expect(screen.getByText("Saved")).toBeOnTheScreen();
  expect(screen.queryByTestId("liquid-glass")).toBeNull();
});

test("draws Liquid Glass behind the children where the phone has it", async () => {
  jest.mocked(isLiquidGlassAvailable).mockReturnValue(true);
  jest.mocked(isGlassEffectAPIAvailable).mockReturnValue(true);
  await render(
    <LiquidSurface plate="float" tint={tokenColor("color-score-personal")}>
      <Text>Saved</Text>
    </LiquidSurface>,
  );
  expect(screen.getByText("Saved")).toBeOnTheScreen();
  expect(screen.getByTestId("liquid-glass").props.tintColor).toBe(
    tokenColor("color-score-personal"),
  );
});

test("the score surface's glass is dark with the cyan rim", async () => {
  jest.mocked(isLiquidGlassAvailable).mockReturnValue(true);
  jest.mocked(isGlassEffectAPIAvailable).mockReturnValue(true);
  await render(
    <LiquidSurface
      {...SURFACES.score}
      tint={tokenColor("color-glass-plate-score")}
    >
      <Text>8</Text>
    </LiquidSurface>,
  );
  expect(screen.getByTestId("liquid-glass").props.tintColor).toBe(
    tokenColor("color-glass-plate-score"),
  );
  const surface = screen.getByTestId("liquid-glass").parent;
  expect(surface).toHaveStyle({
    borderColor: tokenColor("color-score-personal"),
  });
});
