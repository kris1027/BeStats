import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * The app's `src/` folder, found from this file rather than the working
 * directory, so a boundary test passes from the repo root and from
 * `apps/mobile` alike (AGENTS.md, Commands and repo facts).
 */
export const SRC = fileURLToPath(new URL("..", import.meta.url));

/** One source file under `src/`, its path relative to `src/` with `/` separators. */
export type SourceFile = { path: string; text: string };

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return walk(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
      ? [path]
      : [];
  });
}

/**
 * Every non test `.ts` and `.tsx` file under `src/`, read once. The layer and
 * UI boundary tests share it so both judge the same file set; test files are
 * left out because tests mount routes and screens on purpose (spec 0040,
 * AC-4). Paths use `/` on every OS, so the tests' path rules hold on Windows
 * too.
 */
export function sourceFiles(): SourceFile[] {
  return walk(SRC).map((path) => ({
    path: relative(SRC, path).split(sep).join("/"),
    text: readFileSync(path, "utf8"),
  }));
}
