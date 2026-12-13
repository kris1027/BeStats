import { screen } from "@testing-library/react-native";
import { Stack } from "expo-router";
import { HeaderHeightContext } from "expo-router/react-navigation";
import { renderRouter } from "expo-router/testing-library";
import { Dimensions } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { posterHeroHeight } from "@/lib/images";
import { Text } from "@/ui/text";
import { BACKDROP_HEADER_OPTIONS } from "@/ui/theme/stack-options";

import { stretchTransform } from "./title-backdrop";
import { backdropHeight, TitleScroll } from "./title-header";
import { solidness } from "./title-header-fade";

let mockReduceTransparency = false;
jest.mock("@/lib/reduce-transparency", () => ({
  useReduceTransparency: () => mockReduceTransparency,
}));

// Only a native long press makes a real preview, so the hook is stood in for;
// every other export stays Expo Router's own.
let mockIsPreview = false;
jest.mock("expo-router", () => {
  const actual = jest.requireActual("expo-router");
  return new Proxy(actual, {
    get: (target, key) =>
      key === "useIsPreview" ? () => mockIsPreview : target[key],
  });
});

afterEach(() => {
  mockReduceTransparency = false;
  mockIsPreview = false;
});

/**
 * covers: prompts/mobile-look-title-pages.md at v0.0.105, decision 4 and AC-1 (a
 * backdrop runs full bleed under the header and fills the 16:9 artwork plus
 * the bar; with none, the screen keeps the solid header and shows no blank
 * artwork). The scroll fade and stretch run on the UI thread, which Jest
 * does not drive; they are checked in the simulator.
 */

function screenWith(backdropUrl: string | null, posterUrl: string | null) {
  return function Title() {
    return (
      <TitleScroll
        title="Dune: Part Two"
        backdropUrl={backdropUrl}
        posterUrl={posterUrl}
      >
        <Text>Hero</Text>
      </TitleScroll>
    );
  };
}

async function open(
  backdropUrl: string | null,
  posterUrl: string | null = null,
) {
  await renderRouter(
    {
      _layout: () => <Stack />,
      index: screenWith(backdropUrl, posterUrl),
    },
    { initialUrl: "/" },
  );
}

test("the backdrop is the hero artwork plus the header it runs under", () => {
  // prompts/media-detail-redesign.md, decision 5: 1.1 times the width.
  expect(backdropHeight(375, 0)).toBe(413);
  expect(backdropHeight(375, 100)).toBe(513);
});

test("a title with a backdrop draws the artwork, hidden from screen readers", async () => {
  await open("https://image.tmdb.org/t/p/original/backdrop.jpg");
  expect(await screen.findByText("Hero")).toBeOnTheScreen();
  expect(
    screen.getByTestId("title-backdrop", { includeHiddenElements: true }),
  ).toBeOnTheScreen();
});

/**
 * covers: prompts/mobile-look-title-pages.md at v0.0.105, AC-1, and
 * prompts/mobile-title-header-clear-bar.md at v0.0.105: over a backdrop the bar itself
 * is clear. The stack's solid `headerStyle` colour (STACK_SCREEN_OPTIONS)
 * still paints under a transparent native header, which hid the artwork's
 * top behind an opaque band; only `HeaderFade` may draw the solid colour.
 * The options reach `Stack.Screen` unchanged through `HeaderOptions`, so the
 * spy reads exactly what the native header gets.
 */
test("a title with a backdrop clears the stack's solid bar colour", async () => {
  const screenSpy = jest.spyOn(Stack, "Screen");
  try {
    await open("https://image.tmdb.org/t/p/original/backdrop.jpg");
    expect(await screen.findByText("Hero")).toBeOnTheScreen();
    const clearHeader = screenSpy.mock.calls.some(([{ options }]) =>
      expect.objectContaining(BACKDROP_HEADER_OPTIONS).asymmetricMatch(options),
    );
    expect(clearHeader).toBe(true);
    expect(BACKDROP_HEADER_OPTIONS).toEqual({
      headerTransparent: true,
      headerStyle: { backgroundColor: "transparent" },
    });
  } finally {
    screenSpy.mockRestore();
  }
});

/**
 * covers: prompts/media-detail-redesign.md, decision 5: with no backdrop the
 * poster stands in at a shorter height, under the solid header, so the
 * header never fades over it.
 */
test("a title with only a poster draws it shorter, under the solid header", async () => {
  const screenSpy = jest.spyOn(Stack, "Screen");
  try {
    await open(null, "https://image.tmdb.org/t/p/original/poster.jpg");
    expect(await screen.findByText("Hero")).toBeOnTheScreen();
    const { width } = Dimensions.get("window");
    expect(
      screen.getByTestId("title-backdrop", { includeHiddenElements: true }),
    ).toHaveStyle({ height: Math.round(posterHeroHeight(width)) });
    const clearHeader = screenSpy.mock.calls.some(([{ options }]) =>
      expect.objectContaining(BACKDROP_HEADER_OPTIONS).asymmetricMatch(options),
    );
    expect(clearHeader).toBe(true);
    const fading = screenSpy.mock.calls.some(
      ([{ options }]) =>
        typeof options === "object" &&
        options !== null &&
        "headerTitle" in options &&
        typeof options.headerTitle === "function",
    );
    expect(fading).toBe(false);
  } finally {
    screenSpy.mockRestore();
  }
});

test("a title with no backdrop and no poster draws no artwork", async () => {
  await open(null);
  expect(await screen.findByText("Hero")).toBeOnTheScreen();
  expect(
    screen.queryByTestId("title-backdrop", { includeHiddenElements: true }),
  ).toBeNull();
});

/**
 * covers: prompts/mobile-look-title-pages.md at v0.0.105, requirement 6 and AC-1:
 * Reduce Motion stops the stretch and makes the header switch at once.
 */
test("Reduce Motion: the backdrop never stretches when pulled", () => {
  expect(stretchTransform(-80, 300, false)).toEqual([]);
  expect(stretchTransform(-80, 300, true)).not.toEqual([]);
  expect(stretchTransform(40, 300, true)).toEqual([]);
});

test("Reduce Motion: the header switches at once instead of fading", () => {
  // The fade itself is Reanimated's `interpolate`, which the Jest stand-in
  // does not compute; the step under Reduce Motion is this file's own.
  const solidAt = 200;
  expect(solidness(solidAt - 1, solidAt, true)).toBe(0);
  expect(solidness(solidAt, solidAt, true)).toBe(1);
  expect(solidness(solidAt + 300, solidAt, true)).toBe(1);
});

/**
 * covers: prompts/mobile-look-title-pages.md at v0.0.105, requirement 6: Reduce
 * Transparency keeps the solid header, so the artwork starts under it and
 * fills only its own 16:9, not the bar's height too.
 */
test("Reduce Transparency: the artwork starts under the solid header", async () => {
  mockReduceTransparency = true;
  await open("https://image.tmdb.org/t/p/original/backdrop.jpg");
  expect(await screen.findByText("Hero")).toBeOnTheScreen();
  const backdrop = screen.getByTestId("title-backdrop", {
    includeHiddenElements: true,
  });
  const { width } = Dimensions.get("window");
  expect(backdrop).toHaveStyle({ height: backdropHeight(width, 0) });
});

async function openWithInsets() {
  const Title = screenWith(
    "https://image.tmdb.org/t/p/original/backdrop.jpg",
    null,
  );
  await renderRouter(
    {
      _layout: () => <Stack />,
      index: () => (
        <SafeAreaInsetsContext
          value={{ top: 62, bottom: 83, left: 0, right: 0 }}
        >
          <HeaderHeightContext value={116}>
            <Title />
          </HeaderHeightContext>
        </SafeAreaInsetsContext>
      ),
    },
    { initialUrl: "/" },
  );
  expect(await screen.findByText("Hero")).toBeOnTheScreen();
  return screen.getByTestId("title-scroll");
}

/**
 * covers: prompts/mobile-backdrop-clear-top.md at v0.0.105, "Backdrop height and layout
 * do not change": the `automatic` behaviour's insets are both taken back, so
 * the artwork starts at the screen's top and no gap grows at the bottom.
 */
test("the header and tab bar insets iOS adds are taken back", async () => {
  expect(await openWithInsets()).toHaveProp("contentInset", {
    top: -116,
    bottom: -83,
  });
});

test("a long press preview takes none of the opening screen's insets", async () => {
  mockIsPreview = true;
  const scroll = await openWithInsets();
  expect(scroll.props.contentInset.top).toBeCloseTo(0);
  expect(scroll.props.contentInset.bottom).toBeCloseTo(0);
  const { width } = Dimensions.get("window");
  expect(
    screen.getByTestId("title-backdrop", { includeHiddenElements: true }),
  ).toHaveStyle({ height: backdropHeight(width, 0) });
});
