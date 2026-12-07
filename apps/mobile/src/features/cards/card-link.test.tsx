import { fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { useState } from "react";
import { Platform, Pressable } from "react-native";
import { CardLink, type MenuEntry } from "@/features/cards/card-link";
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
