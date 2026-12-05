import { afterEach, describe, expect, it, vi } from "vitest";

import { getPublicEnv } from "@/lib/env";

const COMPLETE = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
};

function stubEnv(values: Record<string, string>) {
  for (const name of Object.keys(COMPLETE)) {
    vi.stubEnv(name, values[name]);
  }
}

afterEach(() => {
  vi.unstubAllEnvs();
});

/**
 * covers: spec 0005
 *
 * The bearer client reads its Supabase config here, so a broken environment
 * must fail loudly, naming the variable and never its value.
 */
describe("getPublicEnv", () => {
  it("returns the public config when every variable is set", () => {
    stubEnv(COMPLETE);
    expect(getPublicEnv()).toEqual(COMPLETE);
  });

  it("names a missing variable without echoing any value", () => {
    stubEnv({ ...COMPLETE, NEXT_PUBLIC_SUPABASE_URL: "" });
    expect(() => getPublicEnv()).toThrow("NEXT_PUBLIC_SUPABASE_URL");
    expect(() => getPublicEnv()).not.toThrow("sb_publishable_test");
  });

  it("works without a site URL, which only the SEO routes read (spec 0038)", () => {
    stubEnv(COMPLETE);
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(getPublicEnv()).toEqual(COMPLETE);
  });
});
