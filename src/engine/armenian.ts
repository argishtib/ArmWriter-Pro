import { diffHunks } from "./diff";

/** Word's optional hyphen as it appears in Word's text model (U+001F). */
export const OPTIONAL_HYPHEN = "\u001F";
/** Unicode soft hyphen. Version 1.0 of this add-in inserted these; Word shows them mid-line. */
export const LEGACY_SOFT_HYPHEN = "\u00AD";

const LETTER = /[\u0531-\u0556\u0561-\u0587]/;
/** Marks written inside a word, over its stressed vowel: ՛ ՜ ՞ */
const INNER_MARK = /[\u055B\u055C\u055E]/;
const HYPHEN_MARKS = /[\u001F\u00AD]/g;

export function isArmenianLetter(ch: string): boolean {
  return LETTER.test(ch);
}

export function isHyphenMark(ch: string): boolean {
  return ch === OPTIONAL_HYPHEN || ch === LEGACY_SOFT_HYPHEN;
}

export function stripHyphenMarks(text: string): string {
  return text.replace(HYPHEN_MARKS, "");
}

export function hasArmenian(text: string): boolean {
  return LETTER.test(text);
}

export interface WordSpan {
  /** UTF-16 offsets into the scanned text. */
  start: number;
  end: number;
  /** The word without hyphenation marks. Stress and question marks are kept. */
  word: string;
  /** True when the word currently contains hyphenation marks. */
  hyphenated: boolean;
}

/**
 * Finds Armenian words. Punctuation, including ։ ՝ ՚ ֊, separates words.
 * Hyphenation marks inside a word belong to it.
 */
export function wordSpans(text: string): WordSpan[] {
  const spans: WordSpan[] = [];
  let at = 0;
  while (at < text.length) {
    if (!LETTER.test(text[at])) {
      at += 1;
      continue;
    }
    const start = at;
    let end = at + 1;
    for (let next = end; next < text.length; next += 1) {
      const ch = text[next];
      if (LETTER.test(ch)) {
        end = next + 1;
      } else if (!INNER_MARK.test(ch) && !isHyphenMark(ch)) {
        break;
      } else if (ch === "\u055B" && next === start + 1 && !/[աեէըիոօ]/i.test(text[start])) {
        // Often typed as an apostrophe after a verb prefix: կ՛երթամ.
        break;
      }
    }
    // A question or stress mark can also follow the last letter: "է՞".
    while (end - start > 1 && end < text.length && INNER_MARK.test(text[end])) {
      end += 1;
    }
    const raw = text.slice(start, end);
    const word = stripHyphenMarks(raw);
    spans.push({ start, end, word, hyphenated: word !== raw });
    at = end;
  }
  return spans;
}

const upper = (text: string): string => text.replace(/և/g, "եվ").toUpperCase();
const isUpper = (ch: string): boolean => ch >= "\u0531" && ch <= "\u0556";

export function isAllCaps(word: string): boolean {
  const letters = word.split("").filter(isArmenianLetter);
  return letters.length > 1 && letters.every(isUpper);
}

/** Gives a lower-case conversion result the capitalisation of the original word. */
export function preserveCase(original: string, converted: string): string {
  const first = original.split("").find(isArmenianLetter);
  if (!first || !converted || !isUpper(first)) {
    return converted;
  }
  if (isAllCaps(original)) {
    return upper(converted);
  }
  // The ligature has no capital form: a capitalised և is written Եվ.
  const head = upper(converted[0]);
  return head[0] + head.slice(1).toLowerCase() + converted.slice(1);
}

export interface InnerMark {
  index: number;
  mark: string;
}

export function stripInnerMarks(word: string): { plain: string; marks: InnerMark[] } {
  const marks: InnerMark[] = [];
  let plain = "";
  for (const ch of word.split("")) {
    if (INNER_MARK.test(ch)) {
      marks.push({ index: plain.length, mark: ch });
    } else {
      plain += ch;
    }
  }
  return { plain, marks };
}

/** Puts marks back after the same vowel, even when the conversion changed the word's length. */
export function restoreInnerMarks(plain: string, converted: string, marks: InnerMark[]): string {
  if (marks.length === 0) {
    return converted;
  }
  const hunks = diffHunks(plain, converted);
  let result = converted;
  for (let i = marks.length - 1; i >= 0; i -= 1) {
    const { index, mark } = marks[i];
    let shift = 0;
    let at = index;
    for (const hunk of hunks) {
      if (hunk.end <= index && !(hunk.start === index && hunk.end === index)) {
        shift += hunk.text.length - (hunk.end - hunk.start);
      } else if (hunk.start < index) {
        at = Math.min(index, hunk.start + hunk.text.length);
      }
    }
    at = Math.min(at + shift, result.length);
    result = result.slice(0, at) + mark + result.slice(at);
  }
  return result;
}

/**
 * Decides whether a document is in classical or reformed spelling by comparing the
 * number of words that can only belong to one of them. Undecided text counts as reformed.
 *
 * The digraph եւ is not used as evidence, because many people type it in reformed text.
 */
export function detectSpelling(text: string): "classical" | "reformed" {
  let classical = 0;
  let reformed = 0;
  for (const span of wordSpans(text)) {
    const word = stripInnerMarks(span.word).plain.toLowerCase();
    if (/^չէ/.test(word)) {
      continue;
    }
    if (/.[էօ]|[աիէ]ւ|[^աեէըիոօու]եա|ոյ[^աեէըիոօ]/.test(word)) {
      classical += 1;
    } else if (/[^աեէըիոօու]յ[աո]|ույ[^աեէըիոօ]|[աի]վ/.test(word)) {
      reformed += 1;
    }
  }
  return classical > reformed ? "classical" : "reformed";
}
