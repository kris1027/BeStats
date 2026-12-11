import type { QueryClient } from "@tanstack/react-query";
import { render, renderHook, waitFor } from "@testing-library/react-native";
import { trackingKeys } from "@/features/tracking/tracking";
import {
  createApiMock,
  testQueryClient,
  titleWrapper,
} from "@/test-utils/title-harness";
import {
  CARD_STATE_CHUNK,
  useCardState,
  useCardStates,
  useStableIds,
} from "./card-states";

/**
 * covers: prompts/mobile-look-card-actions.md at v0.0.105, R6 (one `/me/titles` read per
 * loaded page of cards, never one per card; AC-7) and R7 (signed out, no
 * read and no card known); prompts/mobile-look-review-fixes.md at v0.0.105, decisions 3,
 * 4 and 8 (a title the answer leaves out is not known, and a card for it
 * reads nothing alone, the same ids keep one array, a newer state is never
 * overwritten)
 */
const mockApi = createApiMock();
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  apiRequest: (...args: [string, unknown, Record<string, unknown>]) =>
    mockApi.handle(...args),
}));

let mockSession: object | null = { user: { email: "a@example.test" } };
jest.mock("@/lib/session", () => ({
  useSession: () => ({ session: mockSession }),
}));

const EMPTY = { planned: false, watchedAt: null, rating: null };
const page = (from: number) =>
  Array.from({ length: CARD_STATE_CHUNK }, (_, i) => from + i);
const pathFor = (ids: number[]) =>
  `/api/v1/me/titles?ids=${ids.map((id) => `movie:${id}`).join(",")}`;

/** Answers a page's read with an empty state for each of its movies. */
function answer(ids: number[]) {
  mockApi.on("GET", pathFor(ids), () =>
    Object.fromEntries(ids.map((id) => [`movie:${id}`, EMPTY])),
  );
}

const titleReads = () =>
  mockApi.calls.filter((call) => call.path.startsWith("/api/v1/me/titles"));

let clients: QueryClient[] = [];

/** A fresh client, cleared after the test so its timers never hold Jest open. */
function client() {
  const made = testQueryClient();
  clients.push(made);
  return made;
}

beforeEach(() => {
  mockApi.reset();
  mockSession = { user: { email: "a@example.test" } };
});

afterEach(() => {
  for (const made of clients) made.clear();
  clients = [];
});

test("a scrolled grid sends one read per loaded page and never reads a page again", async () => {
  const first = page(1);
  const second = page(1001);
  answer(first);
  answer(second);
  const queries = client();

  const { result, rerender } = await renderHook(
    ({ ids }: { ids: number[] }) => useCardStates("movie", ids),
    { initialProps: { ids: first }, wrapper: titleWrapper(queries) },
  );
  await waitFor(() => expect(result.current(1)).toBe("known"));
  expect(queries.getQueryData(trackingKeys.title("movie", 1))).toEqual(EMPTY);

  await rerender({ ids: [...first, ...second] });
  await waitFor(() => expect(result.current(1001)).toBe("known"));

  expect(titleReads().map((call) => call.path)).toEqual([
    pathFor(first),
    pathFor(second),
  ]);
});

test("a seeded card never reads its own title, even once the seed is old", async () => {
  const queries = client();
  queries.setQueryData(trackingKeys.title("movie", 7), EMPTY, { updatedAt: 0 });

  const { result } = await renderHook(() => useCardState("movie", 7), {
    wrapper: titleWrapper(queries),
  });

  expect(result.current).toEqual(EMPTY);
  expect(titleReads()).toEqual([]);
});

test("signed out, nothing is read and no card is known", async () => {
  mockSession = null;
  const queries = client();

  const { result } = await renderHook(() => useCardStates("movie", page(1)), {
    wrapper: titleWrapper(queries),
  });

  expect(result.current(1)).toBe("plain");
  expect(titleReads()).toEqual([]);
});

/** A card as `PosterCard` builds it: its own state read only once known. */
function Card({ id }: { id: number }) {
  useCardState("movie", id);
  return null;
}

/** A grid as the screens build it: one batch read, then the known cards. */
function Grid({ ids }: { ids: number[] }) {
  const known = useCardStates("movie", ids);
  return (
    <>
      {ids
        .filter((id) => known(id) === "known")
        .map((id) => (
          <Card key={id} id={id} />
        ))}
    </>
  );
}

test("a card is pending while its batch is out, then known", async () => {
  const ids = [1];
  let answer: (value: unknown) => void = () => {};
  mockApi.on(
    "GET",
    pathFor(ids),
    () =>
      new Promise((resolve) => {
        answer = resolve;
      }),
  );
  const queries = client();

  const { result } = await renderHook(() => useCardStates("movie", ids), {
    wrapper: titleWrapper(queries),
  });
  expect(result.current(1)).toBe("pending");

  answer({ "movie:1": EMPTY });
  await waitFor(() => expect(result.current(1)).toBe("known"));
});

test("a title the answer leaves out stays unknown and never reads alone", async () => {
  const ids = [1, 2];
  mockApi.on("GET", pathFor(ids), () => ({ "movie:1": EMPTY }));
  const queries = client();

  const { result } = await renderHook(() => useCardStates("movie", ids), {
    wrapper: titleWrapper(queries),
  });
  await waitFor(() => expect(result.current(1)).toBe("known"));

  expect(result.current(2)).toBe("plain");
  expect(queries.getQueryData(trackingKeys.title("movie", 2))).toBeUndefined();
});

test("a card the answer leaves out never sends a read of its own", async () => {
  const ids = [1, 2];
  mockApi.on("GET", pathFor(ids), () => ({ "movie:1": EMPTY }));
  const queries = client();

  await render(<Grid ids={ids} />, { wrapper: titleWrapper(queries) });
  await waitFor(() =>
    expect(queries.getQueryData(trackingKeys.title("movie", 1))).toEqual(EMPTY),
  );
  // Gives a card that wrongly counted as known the time to send its read.
  await new Promise((resolve) => setImmediate(resolve));

  expect(titleReads().map((call) => call.path)).toEqual([pathFor(ids)]);
});

test("a state written while the read was out is not overwritten by it", async () => {
  const ids = [1];
  const newer = { planned: true, watchedAt: null, rating: null };
  const queries = client();
  mockApi.on("GET", pathFor(ids), () => {
    // A write confirmed while the batch read was on its way.
    queries.setQueryData(trackingKeys.title("movie", 1), newer);
    return { "movie:1": EMPTY };
  });

  const { result } = await renderHook(() => useCardStates("movie", ids), {
    wrapper: titleWrapper(queries),
  });
  await waitFor(() => expect(result.current(1)).toBe("known"));

  expect(queries.getQueryData(trackingKeys.title("movie", 1))).toEqual(newer);
});

test("the same ids in a new array keep the first array", async () => {
  const first = [1, 2, 3];
  const { result, rerender } = await renderHook(
    ({ ids }: { ids: number[] }) => useStableIds(ids),
    { initialProps: { ids: first } },
  );
  await rerender({ ids: [1, 2, 3] });
  expect(result.current).toBe(first);

  const next = [1, 2, 4];
  await rerender({ ids: next });
  expect(result.current).toBe(next);
});

// covers: prompts/react-compiler-expo-image.md, R7 and decision 3 (the ids
// now live in state, set during render, so the new ones must be the kept ones).
test("after the ids change, the new array is the one kept on the next redraw", async () => {
  const { result, rerender } = await renderHook(
    ({ ids }: { ids: number[] }) => useStableIds(ids),
    { initialProps: { ids: [1, 2, 3] } },
  );
  const next = [1, 2, 4];
  await rerender({ ids: next });
  await rerender({ ids: [1, 2, 4] });
  expect(result.current).toBe(next);
});

test("an empty list stays the same array across redraws", async () => {
  const first: number[] = [];
  const { result, rerender } = await renderHook(
    ({ ids }: { ids: number[] }) => useStableIds(ids),
    { initialProps: { ids: first } },
  );
  await rerender({ ids: [] });
  expect(result.current).toBe(first);
});

// covers: prompts/react-compiler-expo-image.md, R7 (the chunks are no longer
// memoized by hand, so a redraw must not change their keys or reads).
test("a redraw with the same ids in a new array sends no new read", async () => {
  const first = page(1);
  answer(first);
  const queries = client();
  const { result, rerender } = await renderHook(
    ({ ids }: { ids: number[] }) => useCardStates("movie", ids),
    { initialProps: { ids: first }, wrapper: titleWrapper(queries) },
  );
  await waitFor(() => expect(result.current(1)).toBe("known"));

  await rerender({ ids: [...first] });
  await rerender({ ids: [...first] });

  expect(result.current(1)).toBe("known");
  expect(titleReads().map((call) => call.path)).toEqual([pathFor(first)]);
});
