import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { act, render, waitFor } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { profileSummaryKey } from "@/features/account/account";
import { libraryKeys } from "@/features/library/library";
import { peopleKeys } from "@/features/people/people";
import { ApiError } from "@/lib/api";
import { ANNA, ANNA_ID } from "@/test-utils/people-fixtures";
import { Text } from "@/ui/text";
import { ToastProvider } from "@/ui/toast";
import { useTrackingWrite } from "./tracking";

/**
 * covers: a library card's write refetches its own page once. The page's key
 * sits under `libraryKeys.all`, so invalidating both used to refetch it
 * twice (the second cancelling the first).
 */
const pageKey = libraryKeys.page("movie", "/watchlist");

let write: ReturnType<typeof useTrackingWrite<string, void, void>> | null =
  null;

function Probe({ fetchPage }: { fetchPage: () => Promise<string> }) {
  const page = useQuery({ queryKey: pageKey, queryFn: fetchPage });
  write = useTrackingWrite<string, void, void>({
    stateKey: pageKey,
    control: "card",
    apply: (state) => state,
    write: async () => {},
    failure: "failed",
  });
  return <Text>{page.data ?? "loading"}</Text>;
}

test("a write on a library page refetches that page once", async () => {
  // No garbage collection timer outlives the test once it unmounts.
  const queries = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  const fetchPage = jest.fn(async () => "page");
  await render(
    <QueryClientProvider client={queries}>
      <ToastProvider>
        <Probe fetchPage={fetchPage} />
      </ToastProvider>
    </QueryClientProvider>,
  );
  await waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(1));

  await act(async () => {
    await write?.mutateAsync();
  });
  await waitFor(() => expect(queries.isFetching()).toBe(0));

  expect(fetchPage).toHaveBeenCalledTimes(2);
  queries.clear();
});

jest.mock("./haptics", () => ({
  confirmedWriteHaptic: jest.fn(),
  refusedWriteHaptic: jest.fn(),
}));

/**
 * covers: prompts/mobile-web-parity-foundation.md at v0.0.105, decision 10, requirement
 * 10 and AC-6 (a medium tap once the server confirms, the error buzz on a
 * refusal, nothing before the answer and nothing after a sign out)
 */
describe("haptics", () => {
  const haptics = jest.requireMock("./haptics") as {
    confirmedWriteHaptic: jest.Mock;
    refusedWriteHaptic: jest.Mock;
  };
  const METRICS = {
    frame: { x: 0, y: 0, width: 375, height: 812 },
    insets: { top: 0, left: 0, right: 0, bottom: 0 },
  };
  let send: ReturnType<typeof useTrackingWrite<string, void, void>> | null =
    null;

  function Writer({ run }: { run: () => Promise<void> }) {
    send = useTrackingWrite<string, void, void>({
      stateKey: ["me", "haptics"],
      control: "watched",
      apply: (state) => state,
      write: run,
      failure: "failed",
    });
    return null;
  }

  async function mount(run: () => Promise<void>) {
    const queries = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: Infinity },
        mutations: { gcTime: Infinity },
      },
    });
    await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <QueryClientProvider client={queries}>
          <ToastProvider>
            <Writer run={run} />
          </ToastProvider>
        </QueryClientProvider>
      </SafeAreaProvider>,
    );
    return queries;
  }

  beforeEach(() => {
    haptics.confirmedWriteHaptic.mockClear();
    haptics.refusedWriteHaptic.mockClear();
  });

  test("taps once the server confirms, never before", async () => {
    let answer: () => void = () => {};
    const queries = await mount(
      () =>
        new Promise<void>((resolve) => {
          answer = resolve;
        }),
    );
    await act(async () => {
      send?.mutate();
    });
    expect(haptics.confirmedWriteHaptic).not.toHaveBeenCalled();
    await act(async () => answer());
    await waitFor(() =>
      expect(haptics.confirmedWriteHaptic).toHaveBeenCalledTimes(1),
    );
    expect(haptics.refusedWriteHaptic).not.toHaveBeenCalled();
    queries.clear();
  });

  test("buzzes the error on a refusal", async () => {
    const queries = await mount(async () => {
      throw new ApiError(409, "conflict", "No longer applies");
    });
    await act(async () => {
      await send?.mutateAsync().catch(() => {});
    });
    expect(haptics.refusedWriteHaptic).toHaveBeenCalledTimes(1);
    expect(haptics.confirmedWriteHaptic).not.toHaveBeenCalled();
    queries.clear();
  });

  test("stays still when a sign out cut the write short", async () => {
    const queries = await mount(async () => {
      throw new ApiError(401, "unauthenticated", "Signed out");
    });
    await act(async () => {
      await send?.mutateAsync().catch(() => {});
    });
    expect(haptics.refusedWriteHaptic).not.toHaveBeenCalled();
    expect(haptics.confirmedWriteHaptic).not.toHaveBeenCalled();
    queries.clear();
  });
});

// covers: spec 0045, AC-8
test("a write asks for the profile counts again without waiting for them", async () => {
  const queries = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  let reads = 0;
  function Counts() {
    useQuery({
      queryKey: profileSummaryKey,
      // The first read answers; the one after the write never does.
      queryFn: () => {
        reads += 1;
        return reads === 1 ? Promise.resolve(1) : new Promise<number>(() => {});
      },
    });
    return null;
  }
  await render(
    <QueryClientProvider client={queries}>
      <ToastProvider>
        <Counts />
        <Probe fetchPage={async () => "page"} />
      </ToastProvider>
    </QueryClientProvider>,
  );
  await waitFor(() => expect(queries.isFetching()).toBe(0));
  await act(async () => {
    await write?.mutateAsync();
  });
  expect(reads).toBe(2);
  expect(queries.isMutating()).toBe(0);
  queries.clear();
});

// covers: spec 0044, AC-6 and AC-14
test("a write marks your own profile's pages old, never a lookup or someone else's pages", async () => {
  const queries = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  const OWN_ID = "22222222-2222-4222-8222-222222222222";
  const me = { ...ANNA, access: "self", userId: OWN_ID, username: "me" };
  queries.setQueryData(peopleKeys.profile("anna"), ANNA);
  queries.setQueryData(peopleKeys.profile("me"), me);
  const page = (id: string) => peopleKeys.libraryPage(id, "movie", "/watched");
  queries.setQueryData(page(OWN_ID), "mine");
  queries.setQueryData(page(ANNA_ID), "theirs");
  await render(
    <QueryClientProvider client={queries}>
      <ToastProvider>
        <Probe fetchPage={async () => "page"} />
      </ToastProvider>
    </QueryClientProvider>,
  );
  await act(async () => {
    await write?.mutateAsync();
  });
  const old = (key: readonly unknown[]) =>
    queries.getQueryState(key)?.isInvalidated;
  expect(old(page(OWN_ID))).toBe(true);
  expect(old(page(ANNA_ID))).toBe(false);
  expect(old(peopleKeys.profile("me"))).toBe(false);
  expect(old(peopleKeys.profile("anna"))).toBe(false);
  queries.clear();
});
