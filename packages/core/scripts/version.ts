import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

import { compareSemver, semverSchema } from "../src/api/v1/version.ts";

/**
 * `pnpm version:bump` and `pnpm version:check`: BeStats carries one product
 * version in every file that holds one, raised only when the owner says a PR
 * ships a new version (AGENTS.md, Code conventions; prompts/app-version.md at
 * v0.0.105). The script writes all of them at once so no PR moves one file and
 * forgets another, and the CI check compares that version with the latest
 * release tag.
 */

/**
 * Every file that holds the product version, resolved from this file so the
 * script and its test run from any working directory. The mobile `app.json`
 * is the version the app reports and sends as `X-BeStats-App-Version`.
 */
export const VERSION_FILES = [
  "../../../package.json",
  "../../../apps/server/package.json",
  "../package.json",
  "../../../apps/mobile/package.json",
  "../../../apps/mobile/app.json",
].map((path) => fileURLToPath(new URL(path, import.meta.url)));

/** A version part the bump raises. */
export type BumpPart = "patch" | "minor" | "major";

/** The first `"version": "..."` in a file, which is the version field itself. */
const VERSION_FIELD = /"version":\s*"([^"]*)"/;

/**
 * The version a file holds: the top level `version` of a `package.json`, or
 * `expo.version` of `app.json`. Read through JSON so a stray match elsewhere
 * in the text can never pass for it.
 */
export function versionOf(text: string): string | undefined {
  const json = JSON.parse(text) as {
    version?: unknown;
    expo?: { version?: unknown };
  };
  const value = json.expo ? json.expo.version : json.version;
  return typeof value === "string" ? value : undefined;
}

/**
 * The next version, by the part the owner asks for: patch, minor or major
 * (AGENTS.md, Code conventions).
 */
export function nextVersion(version: string, part: BumpPart): string {
  const [major, minor, patch] = semverSchema
    .parse(version)
    .split(".")
    .map(Number);
  if (part === "major") return `${major + 1}.0.0`;
  if (part === "minor") return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

/**
 * Rewrites only the version field, so the file keeps its own formatting and
 * Biome has nothing to reformat.
 */
export function withVersion(text: string, version: string): string {
  if (!VERSION_FIELD.test(text)) throw new Error("No version field found");
  return text.replace(VERSION_FIELD, `"version": "${version}"`);
}

/**
 * The one version every file agrees on. Throws when one differs or is not
 * `major.minor.patch`, which is what the drift test and the bump rely on.
 */
export function readVersion(files: readonly string[] = VERSION_FILES): string {
  const versions = files.map((file) => versionOf(readFileSync(file, "utf8")));
  const [first] = versions;
  if (!semverSchema.safeParse(first).success) {
    throw new Error(`Not a major.minor.patch version: ${String(first)}`);
  }
  versions.forEach((version, index) => {
    if (version !== first) {
      throw new Error(
        `${files[index]} holds ${String(version)}, expected ${first}`,
      );
    }
  });
  return first as string;
}

/**
 * The highest `v<major.minor.patch>` among the given tags, or undefined when
 * none is a release tag yet (before the first release, `v0.0.100`).
 */
export function latestTag(tags: readonly string[]): string | undefined {
  return tags
    .map((tag) => tag.trim().replace(/^v/, ""))
    .filter((tag) => semverSchema.safeParse(tag).success)
    .sort(compareSemver)
    .at(-1);
}

/**
 * What `pnpm version:check` reports for a PR's version against the latest
 * release tag. A bump is the owner's call (AGENTS.md, Code conventions), so a
 * PR may keep the released version, which ships nothing new; it may never go
 * below it. Throws on a version below the tag.
 */
export function releaseCheck(
  version: string,
  released: string | undefined,
): string {
  if (!released) return `Version ${version}, no release tag yet`;
  const order = compareSemver(version, released);
  if (order < 0) {
    throw new Error(
      `Version ${version} is below the released v${released}: rebase on main`,
    );
  }
  return order === 0
    ? `Version ${version}, already released: this PR ships no new version`
    : `Version ${version}, above v${released}`;
}

function run(argv: readonly string[]): void {
  const [command, part = "patch"] = argv;
  if (command === "bump") {
    if (part !== "patch" && part !== "minor" && part !== "major") {
      throw new Error(`Use patch, minor or major, not "${part}"`);
    }
    const next = nextVersion(readVersion(), part);
    for (const file of VERSION_FILES) {
      writeFileSync(file, withVersion(readFileSync(file, "utf8"), next));
    }
    console.log(`Version ${next}`);
    return;
  }
  if (command === "check") {
    const version = readVersion();
    const tags = execFileSync("git", ["tag", "--list", "v*"], {
      encoding: "utf8",
    }).split("\n");
    console.log(releaseCheck(version, latestTag(tags)));
    return;
  }
  throw new Error("Use `bump [patch|minor|major]` or `check`");
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    run(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
