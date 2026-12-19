import { act, renderHook } from "@testing-library/react-native";
import {
  clearVisibilitySheetHolds,
  holdVisibilitySheet,
  markLaunchDone,
  setSheetSettled,
  setSignUpRunning,
  useVisibilityGateSignals,
} from "@/features/account/visibility-gate-signals";

/**
 * covers: spec 0043, AC-2, AC-3, AC-5. The in memory signals the sheet's gate
 * reads: who it is held for this session, sign up running, the launch done
 * and a sheet closed by a confirmed choice.
 */
beforeEach(() => {
  clearVisibilitySheetHolds();
  setSignUpRunning(false);
  setSheetSettled(false);
});

describe("visibility gate signals", () => {
  it("holds the sheet per user, and a sign out forgets every hold", async () => {
    const { result } = await renderHook(() => useVisibilityGateSignals());
    await act(async () => {
      holdVisibilitySheet("user-a");
      holdVisibilitySheet("user-b");
    });
    expect([...result.current.held].sort()).toEqual(["user-a", "user-b"]);
    await act(async () => clearVisibilitySheetHolds());
    expect(result.current.held.size).toBe(0);
  });

  it("gives the same snapshot when nothing changed", async () => {
    const { result } = await renderHook(() => useVisibilityGateSignals());
    await act(async () => holdVisibilitySheet("user-a"));
    const before = result.current;
    await act(async () => {
      holdVisibilitySheet("user-a");
      setSignUpRunning(false);
      setSheetSettled(false);
    });
    expect(result.current).toBe(before);
  });

  it("follows sign up and a settled sheet live", async () => {
    const { result } = await renderHook(() => useVisibilityGateSignals());
    await act(async () => setSignUpRunning(true));
    expect(result.current.signUpRunning).toBe(true);
    await act(async () => setSheetSettled(true));
    expect(result.current.sheetSettled).toBe(true);
    await act(async () => setSignUpRunning(false));
    expect(result.current.signUpRunning).toBe(false);
  });

  it("keeps the launch done once it is marked", async () => {
    const { result } = await renderHook(() => useVisibilityGateSignals());
    await act(async () => markLaunchDone());
    expect(result.current.launchDone).toBe(true);
    await act(async () => markLaunchDone());
    expect(result.current.launchDone).toBe(true);
  });
});
