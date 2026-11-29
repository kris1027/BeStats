import { NativeGlassButton } from "./native/glass-button";
import type { GlassButtonProps } from "./native/glass-button-props";

/**
 * Every button in the app (42 call sites), now the platform's own
 * (prompts/mobile-native-segmented-switch.md, part 2, decision 12). Its
 * props stayed the same, so no call site changed; the drawing lives in
 * `components/native/glass-button.tsx` and its Android twin.
 */
export function GlassButton(props: GlassButtonProps) {
  return <NativeGlassButton {...props} />;
}
