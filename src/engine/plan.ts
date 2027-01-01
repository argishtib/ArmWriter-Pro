import { stripHyphenMarks, wordSpans, type WordSpan } from "./armenian";
import { hyphenateArmenianWord, type HyphenVariant } from "./hyphenation/hyphenator";
import {
  applySpelling,
  type ConversionCandidate,
  type ConversionDirection,
  type OrthographyConverter,
} from "./orthography/converter";

/** Replace the characters [start, end) of a paragraph with `text`. Edits never overlap. */
export interface TextEdit {
  start: number;
  end: number;
  text: string;
}

/** The sentence around a word, split so the word can be highlighted. */
export interface SentenceContext {
  before: string;
  word: string;
  after: string;
}

export interface ReviewItem {
  candidate: ConversionCandidate;
  occurrences: number;
  /** The sentence around the first occurrence. */
  context: SentenceContext;
}

/** What to do with one paragraph. `isRetry` is set when the same paragraph is planned again. */
export type Planner = (text: string, isRetry: boolean) => TextEdit[];

function editWords(text: string, change: (span: WordSpan) => string | null): TextEdit[] {
  const edits: TextEdit[] = [];
  for (const span of wordSpans(text)) {
    const next = change(span);
    if (next !== null && next !== text.slice(span.start, span.end)) {
      edits.push({ start: span.start, end: span.end, text: next });
    }
  }
  return edits;
}

/** A converted word gets fresh break marks if it had marks, because syllables can move. */
function keepHyphenation(span: WordSpan, converted: string, direction: ConversionDirection): string {
  return span.hyphenated ? hyphenateArmenianWord(converted, direction === "toReformed" ? "eastern" : "western") : converted;
}

/** Plans the certain conversions and collects the uncertain words into `review`. */
export function conversionPlanner(
  converter: OrthographyConverter,
  direction: ConversionDirection,
  review: Map<string, ReviewItem>
): Planner {
  return (text, isRetry) =>
    editWords(text, (span) => {
      const candidate = converter.convertWord(span.word, direction);
      if (candidate.needsReview) {
        const known = review.get(candidate.key);
        if (!known) {
          review.set(candidate.key, { candidate, occurrences: 1, context: sentenceAround(text, span) });
        } else if (!isRetry) {
          known.occurrences += 1;
        }
        return null;
      }
      return candidate.suggestion === candidate.original
        ? null
        : keepHyphenation(span, candidate.suggestion, direction);
    });
}

/** Plans replacing every form of the reviewed words with the spellings the user chose. */
export function decisionPlanner(
  converter: OrthographyConverter,
  direction: ConversionDirection,
  decisions: Map<string, string>
): Planner {
  return (text) =>
    editWords(text, (span) => {
      const candidate = converter.convertWord(span.word, direction);
      const spelling = decisions.get(candidate.key);
      if (spelling === undefined) {
        return null;
      }
      const next = applySpelling(candidate.original, spelling);
      return next === candidate.original ? null : keepHyphenation(span, next, direction);
    });
}

export function hyphenationPlanner(variant: HyphenVariant): Planner {
  return (text) =>
    editWords(text, (span) => {
      const next = hyphenateArmenianWord(span.word, variant);
      // Keep words that already have the right break marks, so a second run writes nothing.
      return next === text.slice(span.start, span.end) ? null : next;
    });
}

/** Clears the marks from Armenian words. Optional hyphens in other languages are left alone. */
export function hyphenRemovalPlanner(): Planner {
  return (text) => editWords(text, (span) => (span.hyphenated ? span.word : null));
}

export function applyEdits(text: string, edits: TextEdit[]): string {
  let result = text;
  for (let i = edits.length - 1; i >= 0; i -= 1) {
    result = result.slice(0, edits[i].start) + edits[i].text + result.slice(edits[i].end);
  }
  return result;
}

const SENTENCE_END = /[։:.!?…\r\n\v]/;
const CONTEXT_LIMIT = 90;

export function sentenceAround(text: string, span: WordSpan): SentenceContext {
  let start = span.start;
  while (start > 0 && span.start - start < CONTEXT_LIMIT && !SENTENCE_END.test(text[start - 1])) {
    start -= 1;
  }
  let end = span.end;
  while (end < text.length && end - span.end < CONTEXT_LIMIT && !SENTENCE_END.test(text[end])) {
    end += 1;
  }
  const clean = (part: string) => stripHyphenMarks(part).replace(/[\u0000-\u001F\uFFFC]+/g, " ");
  const cutStart = span.start - start >= CONTEXT_LIMIT ? "…" : "";
  const cutEnd = end - span.end >= CONTEXT_LIMIT ? "…" : "";
  return {
    before: cutStart + clean(text.slice(start, span.start)).replace(/^\s+/, ""),
    word: span.word,
    after: clean(text.slice(span.end, end + (cutEnd ? 0 : 1))) + cutEnd,
  };
}
