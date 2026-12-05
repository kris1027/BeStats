import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  countingFetch,
  formatServerTiming,
  runWithUpstreamCount,
  timeUpstreamCall,
} from "./upstream-count";

/**
 * covers: spec 0037, AC-1 (format, zeros), AC-3 (concurrent requests
 * never mix), AC-16 (counting never changes control flow)
 */
const verifyBearer = vi.fn();
vi.mock("@/lib/supabase/bearer", () => ({ verifyBearer }));

const { v1Ok, v1Fail, withV1 } = await import("@/lib/api/v1/with-v1");

const ENTRY = /^(\w+);dur=(\d+);desc="(\d+)"$/;

/** The header read back into counts, for asserting. */
function counts(header: string | null) {
  expect(header).not.toBeNull();
  const out: Record<string, number> = {};
  for (const part of (header as string).split(", ")) {
    const match = part.match(ENTRY);
    expect(match, part).not.toBeNull();
    out[(match as RegExpMatchArray)[1]] = Number(
      (match as RegExpMatchArray)[3],
    );
  }
  return out;
}

const ZERO = { db: 0, auth: 0 };
const ctx = () => ({ params: Promise.resolve({}) });
const VERSION = { "X-BeStats-App-Version": "1.0.0" };
const req = (headers: Record<string, string> = VERSION) =>
  new NextRequest("http://localhost/api/v1/test", { headers });

let warn: ReturnType<typeof vi.spyOn> | undefined;
afterEach(() => {
  vi.clearAllMocks();
  warn?.mockRestore();
});

describe("formatServerTiming", () => {
  it("writes every entry in a fixed order with whole milliseconds", async () => {
    const { tally } = await runWithUpstreamCount(async () => {});
    tally.db = { n: 2, ms: 40.6 };
    expect(formatServerTiming(tally)).toBe(
      'db;dur=41;desc="2", auth;dur=0;desc="0"',
    );
  });
});

describe("the request scoped tally", () => {
  it("is a no op outside a counted request", async () => {
    await expect(timeUpstreamCall("db", async () => 7)).resolves.toBe(7);
  });

  it("counts a call that throws, and lets the error through", async () => {
    const { tally } = await runWithUpstreamCount(async () => {
      await expect(
        timeUpstreamCall("auth", async () => {
          throw new Error("boom");
        }),
      ).rejects.toThrow("boom");
    });
    expect(tally.auth.n).toBe(1);
  });

  it("keeps two concurrent requests apart", async () => {
    const burst = (kind: "auth" | "db", times: number) =>
      runWithUpstreamCount(async () => {
        for (let i = 0; i < times; i++) {
          await timeUpstreamCall(
            kind,
            () => new Promise((resolve) => setTimeout(resolve, 1)),
          );
        }
      });
    const [a, b] = await Promise.all([burst("auth", 3), burst("db", 5)]);
    expect(a.tally.auth.n).toBe(3);
    expect(a.tally.db.n).toBe(0);
    expect(b.tally.db.n).toBe(5);
    expect(b.tally.auth.n).toBe(0);
  });

  it("splits Supabase calls into auth and db by path", async () => {
    const base = vi.fn(async () => new Response("{}"));
    const counted = countingFetch(base as unknown as typeof fetch);
    const { tally } = await runWithUpstreamCount(async () => {
      await counted("https://x.supabase.co/auth/v1/.well-known/jwks.json");
      await counted(new URL("https://x.supabase.co/rest/v1/movies?select=*"));
      await counted(new Request("https://x.supabase.co/rest/v1/rpc/f"));
    });
    expect(tally.auth.n).toBe(1);
    expect(tally.db.n).toBe(2);
    expect(base).toHaveBeenCalledTimes(3);
  });
});

describe("withV1's Server-Timing header", () => {
  const route = withV1({
    name: "test.public",
    auth: "public",
    cache: "public, s-maxage=300",
    handler: async () => {
      await timeUpstreamCall("db", async () => null);
      await timeUpstreamCall("db", async () => null);
      return v1Ok({ ok: true });
    },
  });

  it("reports the handler's calls on a success", async () => {
    const response = await route(req(), ctx());
    expect(response.status).toBe(200);
    expect(counts(response.headers.get("Server-Timing"))).toEqual({
      ...ZERO,
      db: 2,
    });
    expect(response.headers.get("Cache-Control")).toBe("public, s-maxage=300");
  });

  it("reports zeros on the version refusal, before anything ran", async () => {
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const response = await route(req({}), ctx());
    expect(response.status).toBe(400);
    expect(counts(response.headers.get("Server-Timing"))).toEqual(ZERO);
  });

  it("reports zeros on a 401 and a 404", async () => {
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    verifyBearer.mockResolvedValue(null);
    const me = withV1({
      name: "test.me",
      auth: "bearer",
      handler: async () => v1Ok({}),
    });
    const refused = await me(
      req({ ...VERSION, Authorization: "Bearer a.b.c" }),
      ctx(),
    );
    expect(refused.status).toBe(401);
    expect(counts(refused.headers.get("Server-Timing"))).toEqual(ZERO);

    const missing = withV1({
      name: "test.missing",
      auth: "public",
      cache: "public, s-maxage=300",
      handler: async () => v1Fail("not_found"),
    });
    const notFound = await missing(req(), ctx());
    expect(notFound.status).toBe(404);
    expect(counts(notFound.headers.get("Server-Timing"))).toEqual(ZERO);
  });

  it("carries the header on a 204 and on a thrown handler", async () => {
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const empty = withV1({
      name: "test.empty",
      auth: "public",
      cache: "no-store",
      handler: async () => v1Ok(null, 204),
    });
    const thrown = withV1({
      name: "test.thrown",
      auth: "public",
      cache: "no-store",
      handler: async () => {
        await timeUpstreamCall("auth", async () => null);
        throw new Error("bug");
      },
    });
    expect(
      counts((await empty(req(), ctx())).headers.get("Server-Timing")),
    ).toEqual(ZERO);
    const failed = await thrown(req(), ctx());
    expect(failed.status).toBe(500);
    expect(counts(failed.headers.get("Server-Timing"))).toEqual({
      ...ZERO,
      auth: 1,
    });
  });
});
