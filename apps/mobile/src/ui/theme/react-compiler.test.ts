import { transformSync } from "@babel/core";
import reactCompiler from "babel-plugin-react-compiler";
import { sourceFiles } from "@/test-utils/source-files";

/**
 * covers: scope M11 (prompts/react-compiler-expo-image.md, R2). React
 * Compiler skips, without a word, any component or hook it cannot compile,
 * and the app carries no hand written memos, so a skipped file would quietly
 * lose its memoization. This runs the same compiler Metro runs
 * (`babel-plugin-react-compiler` 1.0.0, as `babel-preset-expo` resolves it)
 * on the TypeScript source, before types are stripped, as in the Metro
 * pipeline, and fails naming each file and reason. `test-utils/` is left
 * out: only tests import it, so the app never ships it.
 */
test("React Compiler compiles every source file", () => {
  const failures: string[] = [];
  for (const { path, text } of sourceFiles()) {
    if (path.startsWith("test-utils/")) continue;
    transformSync(text, {
      filename: path,
      babelrc: false,
      configFile: false,
      parserOpts: { plugins: ["typescript", "jsx"] },
      plugins: [
        [
          reactCompiler,
          {
            logger: {
              logEvent: (
                _file: string | null,
                event: { kind: string; detail?: { reason?: string } },
              ) => {
                if (event.kind === "CompileError")
                  failures.push(
                    `${path}: ${event.detail?.reason ?? "unknown"}`,
                  );
              },
            },
          },
        ],
      ],
    });
  }
  expect(failures).toEqual([]);
}, 60_000);
