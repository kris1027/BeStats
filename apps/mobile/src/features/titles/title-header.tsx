import { Stack, useIsPreview } from "expo-router";
import { HeaderHeightContext } from "expo-router/react-navigation";
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  use,
  useState,
} from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { Backdrop, StillBackground } from "@/features/titles/title-backdrop";
import {
  HeaderFade,
  HeaderSolid,
  HeaderTitle,
} from "@/features/titles/title-header-fade";
import { artworkHeight, sizedImageUri } from "@/lib/images";
import { useReduceMotion } from "@/lib/reduce-motion";
import { useReduceTransparency } from "@/lib/reduce-transparency";
import { BACKDROP_HEADER_OPTIONS } from "@/ui/theme/stack-options";

/** How much of the poster hangs over the backdrop's lower edge. */
export const POSTER_OVERLAP = 64;

/**
 * The backdrop's height: the 16:9 artwork plus the header it runs under.
 * Shared with `TitleSkeleton`, so the hero does not jump when the detail
 * arrives (AGENTS.md section 3, loading states).
 */
export function backdropHeight(width: number, headerHeight: number): number {
  return Math.round(artworkHeight(width) + headerHeight);
}

/**
 * Whether the hero sits under a backdrop, so its poster hangs over the
 * artwork's lower edge. `TitleScroll` provides it, since it alone knows
 * whether it drew one, so no screen passes the same fact twice
 * (feature 29, slice 2, decision 5).
 */
export const OverBackdrop = createContext(false);

type Props = {
  title: string;
  backdropUrl: string | null;
  children: ReactNode;
};

/**
 * The stack header's options, left out inside a long press preview of the
 * title (prompts/mobile-look-card-actions.md at v0.0.105): a preview has no header of
 * its own, and Expo Router warns when a previewed screen sets one.
 */
function HeaderOptions(props: ComponentProps<typeof Stack.Screen>) {
  return useIsPreview() ? null : <Stack.Screen {...props} />;
}

/**
 * A title screen's scroll view and its header (feature 29, slice 2,
 * decision 4): with a backdrop, the artwork runs full bleed under a clear
 * native header, which turns solid with the title as the artwork scrolls
 * under it, and stretches when pulled down. The backdrop moves 1:1 with the
 * content (the owner ruled out parallax), and under Reduce Motion it does
 * not stretch and the header switches at once. Without a backdrop, and under
 * Reduce Transparency, the header is solid and the content starts under it.
 *
 * The scroll view is the screen's first view, with the page background inside
 * it, which is how `react-native-screens` finds it to hide iOS's top edge
 * effect. That setting is applied only when it changes, and a change that
 * arrives with the scroll view is applied before the view is inserted, so it
 * is sent once the scroll view has laid out. Being found also lets
 * the native tab bar turn a `never` inset behaviour into `automatic`, though
 * only on a screen whose scroll view is there when it is pushed. So the
 * behaviour is `automatic` outright, and both insets it adds are taken back:
 * the header's height at the top, and the tab bar's at the bottom, where the
 * content's own padding already clears the bar. The header stays transparent
 * in every case, so that one rule holds. A long press preview has no header
 * or tab bar, but renders inside the screen it was opened from and would read
 * that screen's, so it takes neither (prompts/mobile-backdrop-clear-top.md at v0.0.105).
 *
 * The scroll handler and the styles run on the UI thread, so scrolling
 * renders no React frame. Reduce Motion and Reduce Transparency both keep
 * the header usable without the effect (AGENTS.md section 3, accessibility).
 */
export function TitleScroll({ title, backdropUrl, children }: Props) {
  const scrollY = useSharedValue(0);
  const [laidOut, setLaidOut] = useState(false);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });
  const isPreview = useIsPreview();
  // The contexts, not `useHeaderHeight` and `useSafeAreaInsets`, which throw
  // outside their providers (a screen rendered on its own, as the screen tests
  // do): no header means nothing for the artwork to run under.
  const stackHeaderHeight = use(HeaderHeightContext) ?? 0;
  const safeBottom = use(SafeAreaInsetsContext)?.bottom ?? 0;
  const headerHeight = isPreview ? 0 : stackHeaderHeight;
  const bottomInset = isPreview ? 0 : safeBottom;
  const { width } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const reduceTransparency = useReduceTransparency();
  // Reduce Transparency keeps the solid header: the artwork starts under it,
  // nothing shows through the bar, and nothing stretches (decision 4,
  // requirement 6).
  const underHeader = backdropUrl !== null && !reduceTransparency;
  const height = backdropHeight(width, underHeader ? headerHeight : 0);
  const solidAt = height - headerHeight;

  return (
    <Animated.ScrollView
      testID="title-scroll"
      style={styles.fill}
      contentContainerStyle={[
        styles.content,
        { paddingTop: underHeader ? 0 : headerHeight },
      ]}
      contentInsetAdjustmentBehavior="automatic"
      contentInset={{ top: -headerHeight, bottom: -bottomInset }}
      scrollEventThrottle={16}
      onScroll={onScroll}
      onLayout={() => setLaidOut(true)}
    >
      <StillBackground scrollY={scrollY} />
      <HeaderOptions
        options={{
          title,
          // `headerBackground` alone draws the solid colour.
          ...BACKDROP_HEADER_OPTIONS,
          scrollEdgeEffects: { top: laidOut ? "hidden" : "automatic" },
          headerBackground: underHeader
            ? () => (
                <HeaderFade
                  scrollY={scrollY}
                  solidAt={solidAt}
                  reduceMotion={reduceMotion}
                />
              )
            : () => <HeaderSolid />,
          // `undefined` gives back the stack's own title.
          headerTitle: underHeader
            ? () => (
                <HeaderTitle
                  title={title}
                  scrollY={scrollY}
                  solidAt={solidAt}
                  reduceMotion={reduceMotion}
                />
              )
            : undefined,
        }}
      />
      {backdropUrl ? (
        <Backdrop
          uri={sizedImageUri(backdropUrl, width)}
          height={height}
          scrollY={scrollY}
          stretch={underHeader && !reduceMotion}
        />
      ) : null}
      <OverBackdrop value={backdropUrl !== null}>{children}</OverBackdrop>
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingBottom: 96 },
});
