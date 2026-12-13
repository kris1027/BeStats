import { Stack, useIsPreview } from "expo-router";
import { HeaderHeightContext } from "expo-router/react-navigation";
import {
  type ComponentProps,
  type ComponentRef,
  type ReactNode,
  use,
  useEffect,
  useRef,
  useState,
} from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import Animated, {
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import {
  activeSectionIndex,
  type SectionEntry,
  TitleScrollContext,
} from "@/features/titles/section-nav";
import { Backdrop, StillAmbient } from "@/features/titles/title-backdrop";
import {
  HeaderFade,
  HeaderSolid,
  HeaderTitle,
} from "@/features/titles/title-header-fade";
import {
  heroArtworkHeight,
  posterHeroHeight,
  sizedImageUri,
} from "@/lib/images";
import { useReduceMotion } from "@/lib/reduce-motion";
import { useReduceTransparency } from "@/lib/reduce-transparency";
import { BACKDROP_HEADER_OPTIONS } from "@/ui/theme/stack-options";

/**
 * The backdrop's height: the hero's artwork plus the header it runs under,
 * tall enough for the title to sit over its lower part
 * (prompts/media-detail-redesign.md, decision 5). `TitleSkeleton` places
 * its hero text from it, so the title does not jump when the detail arrives
 * (AGENTS.md section 3, loading states).
 */
export function backdropHeight(width: number, headerHeight: number): number {
  return Math.round(heroArtworkHeight(width) + headerHeight);
}

/**
 * How close to the end of the page counts as scrolled to it. The end is
 * measured short of the tab bar's inset, since iOS adds that inset only to a
 * scroll view present when the screen was pushed; without it, the offset
 * stops that much sooner.
 */
const END_SLACK = 4;

type Props = {
  title: string;
  backdropUrl: string | null;
  /**
   * The poster or cover, drawn as the hero only when there is no backdrop:
   * shorter, under the solid header (decision 5).
   */
  posterUrl: string | null;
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
 * The scroll view is the screen's first view, with the ambient background
 * (its artwork washed behind the page) inside it, which is how
 * `react-native-screens` finds it to hide iOS's top edge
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
export function TitleScroll({
  title,
  backdropUrl,
  posterUrl,
  children,
}: Props) {
  const scrollY = useSharedValue(0);
  const [laidOut, setLaidOut] = useState(false);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.set(event.contentOffset.y);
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
  // With no backdrop the poster stands in, shorter and under the solid
  // header, so the header never fades over a poster (decision 5).
  const artworkUrl = backdropUrl ?? posterUrl;
  const underHeader = backdropUrl !== null && !reduceTransparency;
  const height =
    backdropUrl === null
      ? Math.round(posterHeroHeight(width))
      : backdropHeight(width, underHeader ? headerHeight : 0);
  const solidAt = height - headerHeight;

  // The section bar (prompts/media-detail-redesign.md, decision 9): where
  // each section laid out, which one is in view, and a way to scroll to one.
  const scrollRef = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const [sections, setSections] = useState<readonly SectionEntry[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const tops = useSharedValue<number[]>([]);
  const barY = useSharedValue(0);
  const barHeight = useSharedValue(0);
  const contentHeight = useSharedValue(0);
  const viewportHeight = useSharedValue(0);
  useEffect(() => {
    tops.set(sections.map((section) => section.y));
  }, [sections, tops]);
  useAnimatedReaction(
    () =>
      activeSectionIndex(
        tops.value,
        scrollY.value + headerHeight + barHeight.value + 1,
        contentHeight.value > 0 &&
          scrollY.value + viewportHeight.value >=
            contentHeight.value - bottomInset - END_SLACK,
      ),
    (index, previous) => {
      if (index !== previous) scheduleOnRN(setActiveIndex, index);
    },
  );
  const place = (entry: SectionEntry) =>
    setSections((current) => {
      const same = current.find((section) => section.id === entry.id);
      if (same && same.y === entry.y && same.label === entry.label) {
        return current;
      }
      return [...current.filter((section) => section.id !== entry.id), entry]
        .slice()
        .sort((a, b) => a.y - b.y);
    });
  const remove = (id: string) =>
    setSections((current) =>
      current.some((section) => section.id === id)
        ? current.filter((section) => section.id !== id)
        : current,
    );
  const scrollToSection = (id: string) => {
    const section = sections.find((entry) => entry.id === id);
    if (!section) return;
    scrollRef.current?.scrollTo({
      y: Math.max(0, section.y - headerHeight - barHeight.get()),
      animated: !reduceMotion,
    });
  };

  return (
    <Animated.ScrollView
      ref={scrollRef}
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
      onLayout={(event) => {
        setLaidOut(true);
        viewportHeight.set(event.nativeEvent.layout.height);
      }}
      onContentSizeChange={(_, contentSize) => contentHeight.set(contentSize)}
    >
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
      <StillAmbient artworkUrl={artworkUrl} scrollY={scrollY} dimAt={solidAt} />
      {artworkUrl ? (
        <Backdrop
          uri={sizedImageUri(artworkUrl, width)}
          height={height}
          scrollY={scrollY}
          stretch={underHeader && !reduceMotion}
        />
      ) : null}
      <TitleScrollContext
        value={{
          heroHeight: artworkUrl ? height : null,
          scrollY,
          headerHeight,
          sections,
          active: sections[activeIndex]?.id ?? null,
          place,
          remove,
          scrollToSection,
          barY,
          barHeight,
        }}
      >
        {children}
      </TitleScrollContext>
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingBottom: 96 },
});
