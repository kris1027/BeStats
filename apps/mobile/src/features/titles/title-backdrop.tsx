import { Image } from "expo-image";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  type SharedValue,
  useAnimatedStyle,
} from "react-native-reanimated";
import { AmbientBackground } from "@/ui/ambient-background";
import { fractionToken, tokenColorAlpha } from "@/ui/theme/token-vars";

/**
 * The title page's ambient background, with its artwork washed behind the
 * page (prompts/ambient-background.md, decisions 2 and 8). It sits inside
 * the scroll view, moved with the offset so it stays still on screen: it is
 * the pushed screen's opaque backing, and it cannot sit beside the scroll
 * view, since any view before that one hides it from iOS
 * (prompts/mobile-backdrop-clear-top.md at v0.0.105; AGENTS.md section 3).
 */
export function StillAmbient({
  artworkUrl,
  scrollY,
  dimAt,
}: {
  artworkUrl: string | null;
  scrollY: SharedValue<number>;
  dimAt: number;
}) {
  const { height } = useWindowDimensions();
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: scrollY.value }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: "absolute", top: 0, left: 0, right: 0, height },
        style,
      ]}
    >
      <AmbientBackground
        artworkUrl={artworkUrl}
        scrollY={scrollY}
        dimAt={dimAt}
      />
    </Animated.View>
  );
}

/**
 * The backdrop's transform for a scroll offset: pulled past the top, it
 * grows from its bottom edge; otherwise, and always under Reduce Motion, it
 * stays put (feature 29, slice 2, decision 4, requirement 6; AGENTS.md
 * section 3, accessibility).
 */
export function stretchTransform(
  y: number,
  height: number,
  stretch: boolean,
): Array<{ translateY: number } | { scale: number }> {
  "worklet";
  const pull = Math.min(y, 0);
  if (!stretch || pull === 0) return [];
  return [{ translateY: pull / 2 }, { scale: 1 - pull / height }];
}

/** Where the hero's text may start: the fade is at full strength below it. */
export const HERO_TEXT_FROM = 0.62;

/**
 * The fade under the hero's title, meta line and chips
 * (prompts/media-detail-redesign.md, decision 5): clear at the top, then
 * the background at `hero-fade-alpha` from `HERO_TEXT_FROM` down, the
 * strength `tokens-contrast.test.ts` holds every text colour at 4.5:1 over.
 * `TitleSkeleton` lays it over its artwork block, so the wait fades the same.
 */
export const HERO_FADE = `linear-gradient(to bottom, ${tokenColorAlpha("color-ambient-base", 0)} 30%, ${tokenColorAlpha("color-ambient-base", fractionToken("hero-fade-alpha"))} ${HERO_TEXT_FROM * 100}%, ${tokenColorAlpha("color-ambient-base", 1)} 100%)`;

/** How far below the artwork the fade runs on, down to clear. */
const HERO_TAIL = 200;

/**
 * The hero ends in the solid base, and this carries it on past the
 * artwork's bottom edge down to clear, so neither the sharp artwork nor the
 * dimmer blurred wash below it shows a line where they meet.
 */
const HERO_TAIL_FADE = `linear-gradient(to bottom, ${tokenColorAlpha("color-ambient-base", 1)} 0%, ${tokenColorAlpha("color-ambient-base", 0)} 100%)`;

/**
 * The full bleed artwork, faded into the page under the hero's text and left clear
 * at its top (prompts/mobile-backdrop-clear-top.md at v0.0.105). Pulled down past the top
 * (iOS bounce), it grows from its bottom edge so its top stays at the
 * screen's top; it never moves at another speed than the content. It is
 * decoration, hidden from screen readers (AGENTS.md section 3).
 */
export function Backdrop({
  uri,
  height,
  scrollY,
  stretch,
}: {
  uri: string;
  height: number;
  scrollY: SharedValue<number>;
  stretch: boolean;
}) {
  const style = useAnimatedStyle(() => ({
    transform: stretchTransform(scrollY.value, height, stretch),
  }));
  return (
    <Animated.View
      testID="title-backdrop"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ height }, style]}
    >
      <Image
        source={{ uri }}
        accessibilityIgnoresInvertColors
        contentFit="cover"
        style={StyleSheet.absoluteFill}
      />
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundImage: HERO_FADE,
          },
        ]}
      />
      <View
        pointerEvents="none"
        style={[styles.tail, { top: height, backgroundImage: HERO_TAIL_FADE }]}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tail: { position: "absolute", left: 0, right: 0, height: HERO_TAIL },
});
