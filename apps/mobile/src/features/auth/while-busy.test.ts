import { whileBusy } from "@/features/auth/while-busy";

/** covers: prompts/react-compiler-expo-image.md, R5. */
test("holds the flag while the work runs and returns its result", async () => {
  const calls: string[] = [];
  const result = await whileBusy(
    (busy) => calls.push(`busy ${busy}`),
    async () => {
      calls.push("work");
      return "done";
    },
    () => "failed",
  );
  expect(result).toBe("done");
  expect(calls).toEqual(["busy true", "work", "busy false"]);
});

test("a throw runs onError before the flag drops, never leaving it up", async () => {
  const calls: string[] = [];
  const result = await whileBusy(
    (busy) => calls.push(`busy ${busy}`),
    async () => {
      throw new Error("network");
    },
    () => {
      calls.push("error");
      return "failed";
    },
  );
  expect(result).toBe("failed");
  expect(calls).toEqual(["busy true", "error", "busy false"]);
});
