/** Replace the characters [start, end) of the old text with `text`. */
export interface Hunk {
  start: number;
  end: number;
  text: string;
}

/**
 * Smallest set of replacements turning `before` into `after`, in ascending order.
 * Meant for single words: the cost grows with the product of the two lengths.
 */
export function diffHunks(before: string, after: string): Hunk[] {
  const n = before.length;
  const m = after.length;
  // common[i][j] = length of the longest common subsequence of before[i..] and after[j..]
  const common: number[][] = [];
  for (let i = n; i >= 0; i -= 1) {
    common[i] = [];
    for (let j = m; j >= 0; j -= 1) {
      if (i === n || j === m) {
        common[i][j] = 0;
      } else if (before[i] === after[j]) {
        common[i][j] = common[i + 1][j + 1] + 1;
      } else {
        common[i][j] = Math.max(common[i + 1][j], common[i][j + 1]);
      }
    }
  }

  const hunks: Hunk[] = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && before[i] === after[j]) {
      i += 1;
      j += 1;
      continue;
    }
    const hunk: Hunk = { start: i, end: i, text: "" };
    while ((i < n || j < m) && !(i < n && j < m && before[i] === after[j])) {
      if (j >= m || (i < n && common[i + 1][j] >= common[i][j + 1])) {
        i += 1;
      } else {
        hunk.text += after[j];
        j += 1;
      }
    }
    hunk.end = i;
    // Pair letters from the right, so ուէ -> վե is ու -> վ and է -> ե.
    const pairs = Math.max(0, Math.min(hunk.end - hunk.start, hunk.text.length) - 1);
    const split = hunk.text.length - pairs;
    hunks.push({ start: hunk.start, end: hunk.end - pairs, text: hunk.text.slice(0, split) });
    for (let k = 0; k < pairs; k += 1) {
      const at = hunk.end - pairs + k;
      hunks.push({ start: at, end: at + 1, text: hunk.text[split + k] });
    }
  }
  return hunks;
}
