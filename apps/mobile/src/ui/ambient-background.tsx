import { Image } from "expo-image";
import { useEffect } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, {
  Defs,
  Ellipse,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";
import { sizedImageUri } from "@/lib/images";
import { useReduceMotion } from "@/lib/reduce-motion";
import { fractionToken, tokenColor } from "@/ui/theme/token-vars";

const GRAIN = require("../../assets/images/grain.png");

/**
 * The grain tile's side in points: the PNG's pixel size (`SIZE` in
 * `scripts/grain.mts`), drawn at 1x. `ambient-background.test.tsx` fails
 * when the file and this disagree.
 */
export const GRAIN_TILE = 192;

/** Where one grain tile's top left corner sits, in points. */
type TileOrigin = { x: number; y: number };

/**
 * The top left corner of every grain tile that covers a window, row by row.
 * Every image is `expo-image` (apps/mobile/AGENTS.md, Rules), which cannot
 * tile an image, so the background lays the tile out itself
 * (prompts/ambient-background.md, decision 11).
 */
export function grainTiles(width: number, height: number): TileOrigin[] {
  const tiles: TileOrigin[] = [];
  for (let y = 0; y < height; y += GRAIN_TILE) {
    for (let x = 0; x < width; x += GRAIN_TILE) tiles.push({ x, y });
  }
  return tiles;
}

/**
 * The design's two glows (`amb-drift-a`, `amb-drift-b`): a 120% by 60%
 * ellipse each, its place as fractions of the window, and the drift it
 * makes over one cycle as fractions of its own size, from the first
 * keyframe to the middle one and back.
 */
const GLOWS = [
  {
    id: "a",
    color: "color-ambient-glow-a",
    alpha: "ambient-glow-a-alpha",
    left: -0.3,
    top: -0.1,
    from: { x: -0.08, y: -0.04, scale: 1 },
    to: { x: 0.1, y: 0.06, scale: 1.15 },
    cycle: 26_000,
  },
  {
    id: "b",
    color: "color-ambient-glow-b",
    alpha: "ambient-glow-b-alpha",
    right: -0.4,
    top: 0.45,
    from: { x: 0.06, y: 0, scale: 1.1 },
    to: { x: -0.12, y: -0.08, scale: 0.95 },
    cycle: 32_000,
  },
] as const;

/** The wash's breathing cycle (`amb-breathe`), in milliseconds. */
const BREATHE_CYCLE = 14_000;

/** How much of the window the blurred artwork overhangs on each side. */
const WASH_OVERHANG = 0.2;

/** The wash's blur radius, the design's `blur(60px)`. */
const WASH_BLUR = 60;

/** How long the wash takes to dim once the hero has scrolled away. */
const DIM_DURATION = 600;

/** CSS `ease-in-out`, the design keyframes' timing. */
const EASE = Easing.bezier(0.42, 0, 0.58, 1);

/**
 * A 0 to 1 to 0 loop over `cycle` milliseconds, eased at both ends as the
 * design's `ease-in-out` keyframes are; held at 0 under Reduce Motion.
 */
function useLoop(cycle: number, still: boolean): SharedValue<number> {
  const progress = useSharedValue(0);
  useEffect(() => {
    if (still) {
      cancelAnimation(progress);
      progress.set(0);
      return;
    }
    progress.set(
      withRepeat(
        withTiming(1, { duration: cycle / 2, easing: EASE }),
        -1,
        true,
      ),
    );
    return () => cancelAnimation(progress);
  }, [cycle, still, progress]);
  return progress;
}

function Glow({
  glow,
  width,
  height,
  still,
}: {
  glow: (typeof GLOWS)[number];
  width: number;
  height: number;
  still: boolean;
}) {
  const size = { width: width * 1.2, height: height * 0.6 };
  const progress = useLoop(glow.cycle, still);
  const style = useAnimatedStyle(() => {
    const p = progress.value;
    const mix = (a: number, b: number) => a + (b - a) * p;
    return {
      transform: [
        { translateX: mix(glow.from.x, glow.to.x) * size.width },
        { translateY: mix(glow.from.y, glow.to.y) * size.height },
        { scale: mix(glow.from.scale, glow.to.scale) },
      ],
    };
  });
  const alpha = fractionToken(glow.alpha);
  const place =
    "left" in glow
      ? { left: width * glow.left }
      : { left: width * (1 - glow.right) - size.width };
  return (
    <Animated.View
      testID="ambient-glow"
      style={[
        { position: "absolute", top: height * glow.top, ...size, ...place },
        style,
      ]}
    >
      <Svg width={size.width} height={size.height}>
        <Defs>
          <RadialGradient id={`ambient-glow-${glow.id}`}>
            <Stop
              offset={0}
              stopColor={tokenColor(glow.color)}
              stopOpacity={alpha}
            />
            <Stop
              offset={0.45}
              stopColor={tokenColor(glow.color)}
              stopOpacity={alpha * 0.55}
            />
            <Stop
              offset={1}
              stopColor={tokenColor(glow.color)}
              stopOpacity={0}
            />
          </RadialGradient>
        </Defs>
        <Ellipse
          cx={size.width / 2}
          cy={size.height / 2}
          rx={size.width / 2}
          ry={size.height / 2}
          fill={`url(#ambient-glow-${glow.id})`}
        />
      </Svg>
    </Animated.View>
  );
}

function Wash({
  uri,
  width,
  height,
  scrollY,
  dimAt,
  still,
}: {
  uri: string;
  width: number;
  height: number;
  scrollY?: SharedValue<number>;
  dimAt?: number;
  still: boolean;
}) {
  const low = fractionToken("ambient-wash-low-alpha");
  const high = fractionToken("ambient-wash-high-alpha");
  const breathe = useLoop(BREATHE_CYCLE, still);
  const dim = useSharedValue(1);
  useAnimatedReaction(
    () => (scrollY && dimAt !== undefined ? scrollY.value > dimAt : false),
    (scrolled, previous) => {
      if (scrolled === previous) return;
      const target = scrolled ? 0.5 : 1;
      dim.set(still ? target : withTiming(target, { duration: DIM_DURATION }));
    },
  );
  const style = useAnimatedStyle(() => ({
    opacity: (low + (high - low) * breathe.value) * dim.value,
  }));
  return (
    <Animated.View
      testID="ambient-wash"
      style={[StyleSheet.absoluteFill, style]}
    >
      <Image
        source={{ uri: sizedImageUri(uri, 200) }}
        contentFit="cover"
        blurRadius={WASH_BLUR}
        accessibilityIgnoresInvertColors
        style={{
          position: "absolute",
          left: -width * WASH_OVERHANG,
          top: -height * WASH_OVERHANG,
          width: width * (1 + 2 * WASH_OVERHANG),
          height: height * (1 + 2 * WASH_OVERHANG),
        }}
      />
    </Animated.View>
  );
}

/**
 * The design's vignette, `radial-gradient(120% 80% at 50% 0%, transparent
 * 30%, base at 70% by 75%, base 100%)`: an ellipse from the top centre,
 * 120% of the width across and 80% of the height down.
 */
function Vignette({ width, height }: { width: number; height: number }) {
  const r = width * 1.2;
  const base = tokenColor("color-ambient-base");
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient
          id="ambient-vignette"
          gradientUnits="userSpaceOnUse"
          cx={width / 2}
          cy={0}
          r={r}
          gradientTransform={`scale(1 ${(height * 0.8) / r})`}
        >
          <Stop offset={0.3} stopColor={base} stopOpacity={0} />
          <Stop offset={0.75} stopColor={base} stopOpacity={0.7} />
          <Stop offset={1} stopColor={base} stopOpacity={1} />
        </RadialGradient>
      </Defs>
      <Rect width={width} height={height} fill="url(#ambient-vignette)" />
    </Svg>
  );
}

/**
 * The app's ambient background, the design's Media Detail 1b `ambient()`
 * layer (prompts/ambient-background.md): a near-black base, then on a
 * title page its own artwork blurred and breathing behind the page (dimmed
 * to half once `scrollY` passes `dimAt`), or on any other screen two slow
 * neutral glows, then a vignette and film grain. The wash and glows move on
 * the UI thread and hold still under Reduce Motion (AGENTS.md section 3,
 * accessibility). It takes no touches and is hidden from screen readers.
 */
export function AmbientBackground({
  artworkUrl = null,
  scrollY,
  dimAt,
}: {
  /** The title's backdrop or poster; none draws the glows instead. */
  artworkUrl?: string | null;
  scrollY?: SharedValue<number>;
  dimAt?: number;
}) {
  const { width, height } = useWindowDimensions();
  const still = useReduceMotion();
  return (
    <View
      testID="ambient-background"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        StyleSheet.absoluteFill,
        {
          overflow: "hidden",
          backgroundColor: tokenColor("color-ambient-base"),
        },
      ]}
    >
      {artworkUrl ? (
        <Wash
          uri={artworkUrl}
          width={width}
          height={height}
          scrollY={scrollY}
          dimAt={dimAt}
          still={still}
        />
      ) : (
        GLOWS.map((glow) => (
          <Glow
            key={glow.id}
            glow={glow}
            width={width}
            height={height}
            still={still}
          />
        ))
      )}
      <Vignette width={width} height={height} />
      {/* Tiles never overlap, so each blends with the layers under it
          alone, exactly as one repeated image would. */}
      {grainTiles(width, height).map(({ x, y }) => (
        <Image
          key={`${x}:${y}`}
          testID="ambient-grain"
          source={GRAIN}
          contentFit="fill"
          style={{
            position: "absolute",
            left: x,
            top: y,
            width: GRAIN_TILE,
            height: GRAIN_TILE,
            opacity: fractionToken("ambient-grain-alpha"),
            mixBlendMode: "overlay",
          }}
        />
      ))}
    </View>
  );
}
