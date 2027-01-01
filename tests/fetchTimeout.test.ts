import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchWithTimeout } from "../src/fetchTimeout";

describe("download timeout", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("fails when the download does not finish", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      () =>
        new Promise(() => {
          // Never settles, like a stalled GitHub request.
        })
    );
    const pending = fetchWithTimeout("data/dictionary.txt", 20);
    const assertion = expect(pending).rejects.toThrow(/timeout/);
    await vi.advanceTimersByTimeAsync(20);
    await assertion;
  });

  it("returns a finished download", async () => {
    const response = { ok: true } as Response;
    vi.stubGlobal("fetch", async () => response);
    await expect(fetchWithTimeout("data/overrides.json", 20)).resolves.toBe(response);
  });
});
