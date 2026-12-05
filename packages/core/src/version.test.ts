import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  latestTag,
  nextVersion,
  readVersion,
  releaseCheck,
  VERSION_FILES,
  versionOf,
  withVersion,
} from "../scripts/version";
import { semverSchema } from "./api/v1/version";

/**
 * The product version lives in five files and moves when the owner asks for
 * a release (AGENTS.md, Code conventions). CI runs this suite, so a PR that bumps one
 * file and forgets another fails here (run `pnpm version:bump` to fix it).
 */
describe("product version", () => {
  it("is one major.minor.patch in every version file", () => {
    expect(VERSION_FILES).toHaveLength(5);
    expect(semverSchema.safeParse(readVersion()).success).toBe(true);
  });

  it("fails when one file drifts", () => {
    const dir = mkdtempSync(join(tmpdir(), "bestats-version-"));
    const a = join(dir, "a.json");
    const b = join(dir, "b.json");
    writeFileSync(a, '{ "version": "0.0.100" }');
    writeFileSync(b, '{ "expo": { "version": "0.0.101" } }');
    expect(() => readVersion([a, b])).toThrow(/expected 0\.0\.100/);
  });

  it("reads app.json's expo.version, not a nested field", () => {
    expect(
      versionOf('{ "expo": { "version": "1.2.3", "x": { "version": "9" } } }'),
    ).toBe("1.2.3");
  });

  it("bumps patch, minor and major", () => {
    expect(nextVersion("0.0.100", "patch")).toBe("0.0.101");
    expect(nextVersion("0.0.100", "minor")).toBe("0.1.0");
    expect(nextVersion("0.9.4", "major")).toBe("1.0.0");
    expect(() => nextVersion("1.0", "patch")).toThrow();
  });

  it("rewrites only the version field", () => {
    expect(
      withVersion('{\n  "name": "x",\n  "version": "0.0.1"\n}', "0.0.2"),
    ).toBe('{\n  "name": "x",\n  "version": "0.0.2"\n}');
  });

  it("picks the highest release tag by number", () => {
    expect(latestTag(["v0.0.9", "v0.0.100", "v0.0.99", "other", ""])).toBe(
      "0.0.100",
    );
    expect(latestTag([""])).toBeUndefined();
  });

  it("lets a PR keep the released version or raise it, never lower it", () => {
    expect(releaseCheck("0.0.111", "0.0.111")).toMatch(/no new version/);
    expect(releaseCheck("0.0.112", "0.0.111")).toMatch(/above v0\.0\.111/);
    expect(releaseCheck("0.0.1", undefined)).toMatch(/no release tag yet/);
    expect(() => releaseCheck("0.0.110", "0.0.111")).toThrow(/below/);
  });
});
