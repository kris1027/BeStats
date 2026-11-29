/**
 * `pnpm perf:bundle`: records the iOS Hermes bundle size (spec 0037, AC-11).
 *
 * Runs `npx expo export --platform ios` in `apps/mobile` with Expo Atlas
 * switched on, measures the `.hbc` bundle it writes, saves the bytes to
 * `docs/perf/raw/<date>-bundle.json`, and prints how to open Atlas to read
 * the largest modules for the report. The export goes to a temporary folder,
 * so nothing in the app's tree changes apart from Atlas's own `.expo` file.
 */
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

import { appVersion, commit, REPO_ROOT, writeRaw } from "./lib.ts";

const MOBILE = join(REPO_ROOT, "apps", "mobile");
const out = mkdtempSync(join(tmpdir(), "bestats-bundle-"));

try {
  execFileSync(
    "npx",
    ["expo", "export", "--platform", "ios", "--output-dir", out],
    {
      cwd: MOBILE,
      stdio: "inherit",
      env: { ...process.env, EXPO_ATLAS: "true", NODE_ENV: "production" },
    },
  );

  const bundles = walk(out).filter((file) => file.endsWith(".hbc"));
  if (bundles.length === 0) throw new Error("expo export wrote no .hbc bundle");
  const files = bundles.map((file) => ({
    file: file.slice(out.length + 1),
    bytes: statSync(file).size,
    gzipBytes: gzipSync(readFileSync(file)).length,
  }));
  const bytes = files.reduce((sum, file) => sum + file.bytes, 0);

  const saved = writeRaw("bundle", {
    kind: "perf:bundle",
    platform: "ios",
    commit: commit(),
    appVersion: appVersion(),
    ranAt: new Date().toISOString(),
    bytes,
    files,
  });
  console.table(files);
  console.log(`Hermes bundle: ${bytes} bytes. Saved ${saved}`);
  console.log(
    "Largest modules: run `npx expo-atlas .expo/atlas.jsonl` in apps/mobile and list the top ten by size in the report.",
  );
} finally {
  rmSync(out, { recursive: true, force: true });
}

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}
