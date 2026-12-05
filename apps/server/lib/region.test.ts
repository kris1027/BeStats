import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * covers: spec 0022, AC-9
 *
 * The one place the country header is read: it goes through `parseRegion`,
 * so a real country is named and anything else falls back to the United
 * States. `next/headers` is the boundary and is replaced; the parsing is real.
 */
const header = vi.fn<(name: string) => string | null>();

/** Answers each header from `values`, and null for any other. */
function stubHeaders(values: Record<string, string>) {
  header.mockImplementation((name) => values[name] ?? null);
}

vi.mock("next/headers", () => ({
  headers: async () => ({ get: (name: string) => header(name) }),
}));

const { getVisitorRegion, regionFromHeaders } = await import("./region");

afterEach(() => {
  header.mockReset();
});

describe("getVisitorRegion", () => {
  it("reads Netlify's country header and names the country", async () => {
    header.mockReturnValue("PL");

    const region = await getVisitorRegion();

    expect(header).toHaveBeenCalledWith("x-country");
    expect(region).toEqual({ code: "PL", name: "Poland" });
  });

  it.each<[string | null, string]>([
    [null, "no header, as on a local run"],
    ["XX", "an unknown country"],
    ["pl", "a lower case code"],
  ])("falls back to the United States for %j (%s)", async (value) => {
    header.mockReturnValue(value);

    await expect(getVisitorRegion()).resolves.toEqual({
      code: "US",
      name: "United States",
    });
  });
});

/**
 * covers: scope M4
 *
 * Netlify, the only host, names the country `x-country`.
 */
describe("the host's country header", () => {
  it("reads only Netlify's header", async () => {
    stubHeaders({ "x-country": "PL" });

    await expect(getVisitorRegion()).resolves.toEqual({
      code: "PL",
      name: "Poland",
    });
  });

  it("falls back to the United States with no header", () => {
    expect(regionFromHeaders(new Headers()).code).toBe("US");
  });

  it("ignores the old host's header, which no deployment sends any more", () => {
    const headers = new Headers({ "x-vercel-ip-country": "PL" });
    expect(regionFromHeaders(headers).code).toBe("US");
  });
});
