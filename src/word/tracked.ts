/** Ranges Word must keep alive until the add-in lets them go. */
const live: Word.Range[] = [];

export function rememberRange(range: Word.Range): void {
  if (live.indexOf(range) < 0) {
    live.push(range);
  }
}

export function forgetRange(range: Word.Range): void {
  const at = live.indexOf(range);
  if (at >= 0) {
    live.splice(at, 1);
  }
}

export function isRemembered(range: Word.Range): boolean {
  return live.indexOf(range) >= 0;
}

/** Lets Word forget a remembered range. A failed remove is tried once more. */
export async function releaseRange(range: Word.Range): Promise<void> {
  const remove = () =>
    Word.run(range, async (context) => {
      context.trackedObjects.remove(range);
      await context.sync();
    });
  try {
    await remove();
    forgetRange(range);
  } catch {
    try {
      await remove();
      forgetRange(range);
    } catch {
      // Keep the range on the list so pane close can try again.
    }
  }
}

/** Releases every range still remembered, for pane close after a review was cleared. */
export async function releaseAllRanges(): Promise<void> {
  const pending = live.slice();
  for (const range of pending) {
    await releaseRange(range);
  }
}
