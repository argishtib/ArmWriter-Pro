import { afterEach, describe, expect, it, vi } from "vitest";
import { isRemembered, releaseAllRanges, releaseRange, rememberRange } from "../src/word/tracked";

describe("tracked Word ranges", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("retries a failed release and then forgets the range", async () => {
    const range = {} as Word.Range;
    rememberRange(range);
    let calls = 0;
    vi.stubGlobal("Word", {
      run: async (_range: Word.Range, work: (context: { trackedObjects: { remove: (item: Word.Range) => void }; sync: () => Promise<void> }) => Promise<void>) => {
        calls += 1;
        if (calls === 1) {
          throw new Error("Word is busy");
        }
        await work({
          trackedObjects: { remove: () => undefined },
          sync: async () => undefined,
        });
      },
    });
    await releaseRange(range);
    expect(calls).toBe(2);
    expect(isRemembered(range)).toBe(false);
  });

  it("keeps a range that still cannot be released, then tries again on close", async () => {
    const range = {} as Word.Range;
    rememberRange(range);
    vi.stubGlobal("Word", {
      run: async () => {
        throw new Error("Word is busy");
      },
    });
    await releaseRange(range);
    expect(isRemembered(range)).toBe(true);

    let released = false;
    vi.stubGlobal("Word", {
      run: async (_range: Word.Range, work: (context: { trackedObjects: { remove: (item: Word.Range) => void }; sync: () => Promise<void> }) => Promise<void>) => {
        released = true;
        await work({
          trackedObjects: { remove: () => undefined },
          sync: async () => undefined,
        });
      },
    });
    await releaseAllRanges();
    expect(released).toBe(true);
    expect(isRemembered(range)).toBe(false);
  });
});
