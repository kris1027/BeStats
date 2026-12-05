import "server-only";

import { AsyncLocalStorage } from "node:async_hooks";

/**
 * The upstreams the live header counts, in header order.
 *
 * TMDB and IGDB are left out on purpose. Next.js runs every `use cache` fill
 * in a clean async context (`runInCleanSnapshot` in its use cache wrapper), so
 * a request scoped store never sees the catalog calls a cold read makes, and a
 * partial count would read as a real one. Catalog call counts come from the
 * fixture harness (`app/api/v1/upstream-calls.test.ts`) instead, as spec 0037
 * build plan step 2 decides for this case. Supabase calls run outside any
 * cache scope, so they count here.
 */
export const UPSTREAM_KINDS = ["db", "auth"] as const;

export type UpstreamKind = (typeof UPSTREAM_KINDS)[number];

/** Calls made and their summed time, per upstream, for one request. */
export type UpstreamTally = Record<UpstreamKind, { n: number; ms: number }>;

const store = new AsyncLocalStorage<UpstreamTally>();

/**
 * Runs one request inside its own tally (spec 0037, AC-1 and AC-3).
 *
 * The tally lives in an `AsyncLocalStorage`, never a module level total, so
 * two requests on one warm function each count only their own calls.
 *
 * @param fn The request's work.
 * @returns What `fn` returned, and the tally it filled.
 */
export async function runWithUpstreamCount<T>(
  fn: () => Promise<T>,
): Promise<{ result: T; tally: UpstreamTally }> {
  const tally: UpstreamTally = { db: { n: 0, ms: 0 }, auth: { n: 0, ms: 0 } };
  const result = await store.run(tally, fn);
  return { result, tally };
}

/**
 * Times one upstream call against the current request's tally. The call
 * counts the moment it starts, so a call that throws still costs one, and a
 * retry is a second call (spec 0037, feature design).
 *
 * Outside a counted request (a page render, a test) it only runs the call.
 * Counting never throws and never changes what the call returns
 * (spec 0037, key invariants).
 *
 * @param kind Which upstream the call goes to.
 * @param call The call itself.
 */
export async function timeUpstreamCall<T>(
  kind: UpstreamKind,
  call: () => Promise<T>,
): Promise<T> {
  const entry = store.getStore()?.[kind];
  if (!entry) return call();
  entry.n += 1;
  const startedAt = performance.now();
  try {
    return await call();
  } finally {
    entry.ms += performance.now() - startedAt;
  }
}

/**
 * Wraps the `fetch` a Supabase client uses so every call it makes is counted:
 * Supabase Auth (`/auth/v1/`, the JWKS included) under `auth`, everything else
 * (PostgREST, RPC) under `db` (spec 0037, feature design). Its time runs to
 * the response headers, because supabase-js reads the body after `fetch`
 * returns.
 *
 * It sits inside `withJwtSkewRetry`, so each retried attempt counts.
 *
 * @param baseFetch The fetch to wrap, `globalThis.fetch` in the app.
 */
export function countingFetch(baseFetch: typeof fetch): typeof fetch {
  return (input, init) =>
    timeUpstreamCall(supabaseKind(input), () => baseFetch(input, init));
}

function supabaseKind(input: Parameters<typeof fetch>[0]): UpstreamKind {
  try {
    const href =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    return new URL(href).pathname.startsWith("/auth/v1/") ? "auth" : "db";
  } catch {
    return "db";
  }
}

/** The header name the tally travels in. */
export const SERVER_TIMING = "Server-Timing";

/**
 * Formats a tally as one `Server-Timing` value, every entry always present in
 * a fixed order, so a request with no call reports zeros rather than no
 * header (spec 0037, AC-1 and AC-2): `db;dur=41;desc="2", auth;dur=0;desc="0"`.
 *
 * `desc` is the call count and `dur` the summed whole milliseconds, which can
 * exceed wall time when calls run in parallel. It carries only names, counts
 * and durations, never an endpoint, ID or anything from the request
 * (AGENTS.md section 11).
 *
 * @param tally The request's tally.
 */
export function formatServerTiming(tally: UpstreamTally): string {
  return UPSTREAM_KINDS.map(
    (kind) =>
      `${kind};dur=${Math.round(tally[kind].ms)};desc="${tally[kind].n}"`,
  ).join(", ");
}
