import { fireEvent, screen } from "@testing-library/react-native";
import type { Href } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { useState } from "react";
import { Platform, Pressable } from "react-native";
import { CardLink, hrefKey, type MenuEntry } from "@/features/cards/card-link";
import { Text } from "@/ui/text";

/**
 * covers: prompts/mobile-flashlist.md AC-6. FlashList hands a mounted card
 * to another title as you scroll, so an Android menu left open must close
 * when the card's link changes, and stay put while the link stays the same.
 */
// Jest resolves the iOS files; the Android tests need the Android menu.
jest.mock("@/features/cards/native/card-menu", () =>
  jest.requireActual("@/features/cards/native/card-menu.android"),
);

const MENU: MenuEntry[] = [
  {
    id: "plan",
    title: "Plan",
    disabled: false,
    destructive: false,
    onPress: () => {},
  },
  {
    id: "watched",
    title: "Mark watched",
    disabled: false,
    destructive: false,
    onPress: () => {},
  },
];

/**
 * One card whose props change in place, as a recycled FlashList cell's do:
 * "Next title" gives it another title, "Redraw" the same title again.
 */
function RecycledCard() {
  const [id, setId] = useState(603);
  const [, setTick] = useState(0);
  return (
    <>
      <CardLink
        href={`/movies/${id}`}
        title={`Movie ${id}`}
        label={`Movie ${id}`}
        width={110}
        menu={MENU}
      >
        <Text>{`Movie ${id}`}</Text>
      </CardLink>
      <Pressable accessibilityRole="button" onPress={() => setId(604)}>
        <Text>Next title</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => setTick((tick) => tick + 1)}
      >
        <Text>Redraw</Text>
      </Pressable>
    </>
  );
}

async function openCard() {
  await renderRouter({ index: RecycledCard, "movies/[id]": () => null });
}

beforeEach(() => {
  jest.replaceProperty(Platform, "OS", "android");
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("a long press opens the card's menu", async () => {
  await openCard();
  expect(screen.queryAllByRole("menuitem")).toEqual([]);

  await fireEvent(screen.getByRole("link", { name: "Movie 603" }), "longPress");

  expect(screen.getAllByRole("menuitem")).toHaveLength(2);
});

test("an open menu closes when the card is reused for another title", async () => {
  await openCard();
  await fireEvent(screen.getByRole("link", { name: "Movie 603" }), "longPress");
  expect(screen.getAllByRole("menuitem")).toHaveLength(2);

  await fireEvent.press(screen.getByRole("button", { name: "Next title" }));

  expect(screen.getByRole("link", { name: "Movie 604" })).toBeOnTheScreen();
  expect(screen.queryAllByRole("menuitem")).toEqual([]);
});

test("an open menu stays open when the same card redraws", async () => {
  await openCard();
  await fireEvent(screen.getByRole("link", { name: "Movie 603" }), "longPress");

  await fireEvent.press(screen.getByRole("button", { name: "Redraw" }));

  expect(screen.getAllByRole("menuitem")).toHaveLength(2);
});

test("the reused card still opens its own menu afterwards", async () => {
  await openCard();
  await fireEvent(screen.getByRole("link", { name: "Movie 603" }), "longPress");
  await fireEvent.press(screen.getByRole("button", { name: "Next title" }));

  await fireEvent(screen.getByRole("link", { name: "Movie 604" }), "longPress");

  expect(screen.getAllByRole("menuitem")).toHaveLength(2);
});

/**
 * covers: prompts/mobile-verify-findings.md AC-1. On iOS the card is one
 * link element outside `Link.Trigger`'s native view, which accessibility
 * never walks into, carrying the card's name and its menu as actions; a
 * double tap reaches the link through it.
 */
describe("on iOS", () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, "OS", "ios");
  });

  test("the card is one link named by its label, with its menu as actions", async () => {
    const onPress = jest.fn();
    await renderRouter({
      index: () => (
        <CardLink
          href="/movies/603"
          title="Movie 603"
          label="Movie 603, 1999"
          width={110}
          menu={[{ ...MENU[0], onPress }, MENU[1]]}
        >
          <Text>Movie 603</Text>
        </CardLink>
      ),
      "movies/[id]": () => <Text>Title page</Text>,
    });

    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAccessibleName("Movie 603, 1999");
    expect(links[0].props.accessibilityActions).toEqual([
      { name: "plan", label: "Plan" },
      { name: "watched", label: "Mark watched" },
    ]);

    await fireEvent(links[0], "accessibilityAction", {
      nativeEvent: { actionName: "plan" },
    });
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe("hrefKey", () => {
  test("keeps a string link as it is", () => {
    expect(hrefKey("/movies/603")).toBe("/movies/603");
  });

  test("reads the same link object the same whatever its params' order", () => {
    const one = { pathname: "/shows/[id]", params: { id: "1", tab: "cast" } };
    const two = { pathname: "/shows/[id]", params: { tab: "cast", id: "1" } };
    expect(hrefKey(one as Href)).toBe(hrefKey(two as Href));
  });

  test("tells two titles apart", () => {
    const one = { pathname: "/shows/[id]", params: { id: "1" } };
    const two = { pathname: "/shows/[id]", params: { id: "2" } };
    expect(hrefKey(one as Href)).not.toBe(hrefKey(two as Href));
  });
});
