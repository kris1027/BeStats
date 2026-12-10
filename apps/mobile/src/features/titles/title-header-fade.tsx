import { StyleSheet, View } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
} from "react-native-reanimated";
import { Text } from "@/ui/text";
import { HEADER_BACKGROUND } from "@/ui/theme/stack-options";

/** The scroll distance over which the header turns solid. */
const FADE_DISTANCE = 48;

/** What every fading header part reads: the scroll offset and where solid starts. */
export type FadeProps = {
  scrollY: SharedValue<number>;
  solidAt: number;
  reduceMotion: boolean;
};

/**
 * 0 while the artwork fills the bar, 1 once it has scrolled under it. Under
 * Reduce Motion it switches at once instead of fading (decision 4,
 * requirement 6; AGENTS.md section 3, accessibility).
 */
export function solidness(
  y: number,
  solidAt: number,
  reduceMotion: boolean,
): number {
  "worklet";
  if (reduceMotion) return y >= solidAt ? 1 : 0;
  return interpolate(
    y,
    [solidAt - FADE_DISTANCE, solidAt],
    [0, 1],
    Extrapolation.CLAMP,
  );
}

/**
 * The header's colour with nothing under the bar to show through to: no
 * backdrop, or Reduce Transparency (AGENTS.md section 3, accessibility).
 */
export function HeaderSolid() {
  return (
    <View
      style={[StyleSheet.absoluteFill, { backgroundColor: HEADER_BACKGROUND }]}
    />
  );
}

/**
 * The header's own colour, faded in over the artwork, or switched at once
 * under Reduce Motion (AGENTS.md section 3, accessibility).
 */
export function HeaderFade({ scrollY, solidAt, reduceMotion }: FadeProps) {
  const style = useAnimatedStyle(() => ({
    opacity: solidness(scrollY.value, solidAt, reduceMotion),
  }));
  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: HEADER_BACKGROUND },
        style,
      ]}
    />
  );
}

/**
 * The title, shown with the solid header only: over the artwork the hero
 * already carries it. Inter through the app's `Text`, faded by its parent
 * (AGENTS.md section 3).
 */
export function HeaderTitle({
  title,
  scrollY,
  solidAt,
  reduceMotion,
}: FadeProps & { title: string }) {
  const style = useAnimatedStyle(() => ({
    opacity: solidness(scrollY.value, solidAt, reduceMotion),
  }));
  return (
    <Animated.View style={style}>
      <Text
        numberOfLines={1}
        accessibilityRole="header"
        className="text-[17px] font-semibold text-foreground"
      >
        {title}
      </Text>
    </Animated.View>
  );
}
