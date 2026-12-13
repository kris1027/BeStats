import {
  type ComponentRef,
  createContext,
  type ReactNode,
  use,
  useEffect,
  useRef,
  useState,
} from "react";
import { Pressable, ScrollView, View } from "react-native";
import Animated, {
  type SharedValue,
  useAnimatedStyle,
} from "react-native-reanimated";
import { useReduceMotion } from "@/lib/reduce-motion";
import { Text } from "@/ui/text";
import { PILL_FONT_SCALE_CAP } from "@/ui/theme/pill";
import { HEADER_BACKGROUND } from "@/ui/theme/stack-options";
import { tokenColorAlpha } from "@/ui/theme/token-vars";

/** A section the bar can jump to, where it sits in the scroll content. */
export type SectionEntry = { id: string; label: string; y: number };

/**
 * What `TitleScroll` hands its page (prompts/media-detail-redesign.md,
 * decisions 5 and 9): the hero's artwork height, the scroll position and
 * the sections registered for the bar, with a way to scroll to one.
 */
export type TitleScrollApi = {
  /** The artwork's height the hero overlaps, or null with no artwork. */
  heroHeight: number | null;
  scrollY: SharedValue<number>;
  /** Where the visible area starts under the native header. */
  headerHeight: number;
  sections: readonly SectionEntry[];
  active: string | null;
  place: (entry: SectionEntry) => void;
  remove: (id: string) => void;
  scrollToSection: (id: string) => void;
  /** The bar's own place in the content, so it can pin under the header. */
  barY: SharedValue<number>;
  barHeight: SharedValue<number>;
};

export const TitleScrollContext = createContext<TitleScrollApi | null>(null);

/**
 * The bar's pin offset: zero while it sits in its place, then exactly the
 * distance it has scrolled under the header, so it stays put below it.
 * Pulling down past the top (a negative offset) never moves it. A worklet,
 * so pinning runs on the UI thread and scrolling renders no React frame
 * (prompts/media-detail-redesign.md, requirement 8; AGENTS.md section 3,
 * phone size performance).
 */
export function pinOffset(
  scrollY: number,
  headerHeight: number,
  barY: number,
): number {
  "worklet";
  return Math.max(0, scrollY + headerHeight - barY);
}

/**
 * Which section is in view: the last one whose top has passed under the
 * pinned bar, or the last one once the page is scrolled to its end, so a
 * short final section can still light its tab (decision 9). -1 with none.
 * Pure and a worklet, so the UI thread works it out per frame and React
 * renders only when the answer changes (requirement 8), and a screen reader
 * hears the same tab as selected that the eye sees lit (AGENTS.md
 * section 3).
 */
export function activeSectionIndex(
  tops: readonly number[],
  line: number,
  atEnd: boolean,
): number {
  "worklet";
  if (tops.length === 0) return -1;
  if (atEnd) return tops.length - 1;
  let index = 0;
  for (let i = 0; i < tops.length; i += 1) {
    if (tops[i] <= line) index = i;
  }
  return index;
}

/**
 * One section of a title page that the section bar can name and jump to
 * (decision 9). It registers where it laid out and leaves the bar when it
 * unmounts; `show` false renders nothing and names no tab, so a section with
 * no content never gets one (AGENTS.md section 3: only real metadata).
 */
export function TitleSection({
  id,
  label,
  show = true,
  className,
  children,
}: {
  id: string;
  label: string;
  show?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const api = use(TitleScrollContext);
  const remove = api?.remove;
  useEffect(() => {
    if (!show) remove?.(id);
    return () => remove?.(id);
  }, [remove, id, show]);
  if (!show) return null;
  return (
    <View
      className={className}
      onLayout={(event) =>
        api?.place({ id, label, y: event.nativeEvent.layout.y })
      }
    >
      {children}
    </View>
  );
}

/**
 * The bar's scroll offset that centres a tab, never before the start
 * (decision 9: the lit tab stays visible however many sections there are),
 * so the selected tab is never off screen at phone size (AGENTS.md
 * section 3).
 */
export function centredTabOffset(
  tab: { x: number; width: number },
  barWidth: number,
): number {
  return Math.max(0, tab.x + tab.width / 2 - barWidth / 2);
}

/**
 * The section bar's fill: clear while it sits in the page, so the ambient
 * wash runs on behind it with no band (prompts/ambient-background.md), and
 * the header's solid base once it pins, so the content scrolling under it
 * never shows through its labels.
 */
const SECTION_BAR_PINNED = HEADER_BACKGROUND;
const SECTION_BAR_IN_PAGE = tokenColorAlpha("color-ambient-base", 0);

/**
 * The section bar under the hero (decision 9): text tabs for the page's
 * sections that pin under the native header with a transform on the UI
 * thread, since a ScrollView sticky header has no offset for a header that
 * overlays the content. White text and underline, never the personal cyan
 * (packages/core/AGENTS.md, Design rules). A screen reader hears a tab list
 * whose tabs scroll the page to their section.
 */
export function SectionBar() {
  const api = use(TitleScrollContext);
  const scrollY = api?.scrollY;
  const barY = api?.barY;
  const headerHeight = api?.headerHeight ?? 0;
  const pinned = useAnimatedStyle(() => {
    const offset =
      scrollY && barY ? pinOffset(scrollY.value, headerHeight, barY.value) : 0;
    return {
      transform: [{ translateY: offset }],
      backgroundColor: offset > 0 ? SECTION_BAR_PINNED : SECTION_BAR_IN_PAGE,
    };
  });
  // Keeps the lit tab in view when the page scrolls to a section whose tab
  // sits past the bar's edge; the frames are read only in the effect.
  const reduceMotion = useReduceMotion();
  const tabsRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const tabFrames = useRef(new Map<string, { x: number; width: number }>());
  const barWidth = useRef(0);
  // A hardware keyboard on Android moves focus between the tabs; the focused
  // one draws the ring token's outline (AGENTS.md section 3, visible focus).
  const [focused, setFocused] = useState<string | null>(null);
  const active = api?.active ?? null;
  useEffect(() => {
    const frame = active ? tabFrames.current.get(active) : undefined;
    if (!frame) return;
    tabsRef.current?.scrollTo({
      x: centredTabOffset(frame, barWidth.current),
      animated: !reduceMotion,
    });
  }, [active, reduceMotion]);
  if (!api || api.sections.length < 2) return null;

  return (
    <Animated.View
      testID="section-bar"
      onLayout={(event) => {
        api.barY.set(event.nativeEvent.layout.y);
        api.barHeight.set(event.nativeEvent.layout.height);
      }}
      style={[{ zIndex: 10, elevation: 10 }, pinned]}
      className="border-b border-border"
    >
      <ScrollView
        ref={tabsRef}
        horizontal
        onLayout={(event) => {
          barWidth.current = event.nativeEvent.layout.width;
        }}
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        contentContainerClassName="gap-6 px-4"
      >
        {api.sections.map((section) => {
          const selected = section.id === api.active;
          return (
            <Pressable
              key={section.id}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityHint="Scrolls to this section"
              onPress={() => api.scrollToSection(section.id)}
              onFocus={() => setFocused(section.id)}
              onBlur={() =>
                setFocused((current) =>
                  current === section.id ? null : current,
                )
              }
              onLayout={(event) => {
                const { x, width } = event.nativeEvent.layout;
                tabFrames.current.set(section.id, { x, width });
              }}
              className="h-12 justify-center border-b-2"
              style={{
                borderBottomColor: tokenColorAlpha(
                  "color-foreground",
                  selected ? 1 : 0,
                ),
              }}
            >
              <View
                testID={`section-tab-focus-${section.id}`}
                className="rounded-md border-2 px-1"
                style={{
                  borderColor: tokenColorAlpha(
                    "color-ring",
                    focused === section.id ? 1 : 0,
                  ),
                }}
              >
                <Text
                  maxFontSizeMultiplier={PILL_FONT_SCALE_CAP}
                  className={
                    selected
                      ? "text-[15px] font-semibold text-foreground"
                      : "text-[15px] font-semibold text-muted-foreground"
                  }
                >
                  {section.label}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </Animated.View>
  );
}
