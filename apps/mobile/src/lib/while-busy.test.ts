import { whileBusy } from "@/lib/while-busy";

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

test("raises the flag before the work starts, so a second tap meets a locked form", async () => {
  const flags: boolean[] = [];
  let flagWhenWorkStarted: boolean | undefined;
  await whileBusy(
    (busy) => flags.push(busy),
    async () => {
      flagWhenWorkStarted = flags.at(-1);
    },
    () => undefined,
  );
  expect(flagWhenWorkStarted).toBe(true);
});

test("a refusal the work returns passes through without onError", async () => {
  const onError = jest.fn(() => "failed");
  const result = await whileBusy(
    () => {},
    async () => "refused",
    onError,
  );
  expect(result).toBe("refused");
  expect(onError).not.toHaveBeenCalled();
});

test("drops the flag even when onError itself throws, and passes that throw on", async () => {
  const flags: boolean[] = [];
  await expect(
    whileBusy(
      (busy) => flags.push(busy),
      async () => {
        throw new Error("network");
      },
      () => {
        throw new Error("handler broke");
      },
    ),
  ).rejects.toThrow("handler broke");
  expect(flags).toEqual([true, false]);
});

test("with no onError, a throw passes on after the flag drops", async () => {
  const flags: boolean[] = [];
  await expect(
    whileBusy(
      (busy) => flags.push(busy),
      async () => {
        throw new Error("network");
      },
    ),
  ).rejects.toThrow("network");
  expect(flags).toEqual([true, false]);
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
