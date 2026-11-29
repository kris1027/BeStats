/**
 * `pnpm perf:session <file>`: counts the API calls of one recorded phone
 * session (spec 0037, AC-14).
 *
 * The file is a saved Metro console from a development build, where
 * `apiRequest` writes one `[perf] METHOD route` line per call (the route
 * pattern, never an ID). The counts per route feed the report's cost rank:
 * upstream calls per request times calls per session.
 */
import { readFileSync } from "node:fs";

import { fail, writeRaw } from "./lib.ts";

const file = process.argv[2];
if (!file) fail("Usage: pnpm perf:session <saved Metro log>");

const LINE = /\[perf\] (GET|PUT|POST|DELETE) (\S+)/;
const counts = new Map<string, number>();
for (const line of readFileSync(file, "utf8").split("\n")) {
  const match = line.match(LINE);
  if (!match) continue;
  const key = `${match[1]} ${match[2]}`;
  counts.set(key, (counts.get(key) ?? 0) + 1);
}
if (counts.size === 0) fail(`No [perf] lines found in ${file}.`);

const routes = [...counts]
  .map(([key, calls]) => {
    const [method, route] = key.split(" ");
    return { method, route, calls };
  })
  .sort((a, b) => b.calls - a.calls);
const total = routes.reduce((sum, route) => sum + route.calls, 0);

console.table(routes);
console.log(`${total} calls in the session.`);
const saved = writeRaw("session", {
  kind: "perf:session",
  ranAt: new Date().toISOString(),
  total,
  routes,
});
console.log(`Saved ${saved}`);
