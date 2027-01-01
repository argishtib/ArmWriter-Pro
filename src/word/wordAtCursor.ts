import { isArmenianLetter, preserveCase, stripHyphenMarks, stripInnerMarks, wordSpans, type WordSpan } from "../engine/armenian";
import { lexiconKey } from "../engine/lexicon/lexicon";
import type { Planner } from "../engine/plan";
import { editScope } from "./document";
import { countMatches, searchable, swapWord } from "./rangeEdits";
import { forgetRange, rememberRange, releaseRange } from "./tracked";

/** A word in the document, remembered while the user clicks elsewhere. */
export interface CapturedWord {
  word: string;
  range: Word.Range;
}

export interface FoundWord {
  word: string;
  /** Null when the place of the word could not be determined, so it cannot be replaced. */
  captured: CapturedWord | null;
}

/** The word at `offset`, or the word that ends there. */
export function wordAt(text: string, offset: number): WordSpan | null {
  const near = wordSpans(text).filter((span) => span.start <= offset && offset <= span.end);
  return near.filter((span) => offset < span.end)[0] ?? near[0] ?? null;
}

const supports = (version: string): boolean => Office.context.requirements.isSetSupported("WordApi", version);

const plainWord = (word: string): string => stripInnerMarks(stripHyphenMarks(word)).plain;

interface LocatedWord {
  word: string;
  selection: Word.Range;
  paragraph?: Word.Range;
  text?: string;
  span?: WordSpan;
}

/** Finds the first selected word, whole even if only a part is selected, or the word at the cursor. */
async function locateWord(context: Word.RequestContext): Promise<LocatedWord | null> {
  const selection = context.document.getSelection();
  selection.load("text");

  if (supports("1.3")) {
    const paragraph = selection.paragraphs.getFirst().getRange("Content");
    const before = paragraph.getRange("Start").expandTo(selection.getRange("Start"));
    // Letters deleted with Track Changes on are still part of the plain text.
    const read = [paragraph, before, selection].map((range) => {
      if (supports("1.4")) {
        const reviewed = range.getReviewedText("Current");
        return () => reviewed.value;
      }
      range.load("text");
      return () => range.text;
    });
    await context.sync();
    const [text, textBefore, selected] = read.map((value) => value());
    const skipped = selected.split("").findIndex(isArmenianLetter);
    const span = selected && skipped < 0 ? null : wordAt(text, textBefore.length + Math.max(skipped, 0));
    if (span) {
      return { word: span.word, selection, paragraph, text, span };
    }
  } else {
    await context.sync();
  }
  // Word 2016 cannot tell where the cursor is, so there the word has to be selected.
  const span = wordSpans(selection.text)[0];
  return span ? { word: span.word, selection, span } : null;
}

/** Finds the first selected word, whole even if only a part is selected, or the word at the cursor. */
export async function captureWord(): Promise<FoundWord | null> {
  return Word.run(async (context) => {
    const located = await locateWord(context);
    if (!located) {
      return null;
    }
    const { selection, paragraph, text, span } = located;
    let word = located.word;
    let search: { matches: Word.RangeCollection; index: number; expected: number };
    if (paragraph && text && span) {
      const query = searchable(text.slice(span.start, span.end));
      search = {
        matches: paragraph.search(query, { matchCase: true }),
        index: countMatches(searchable(text.slice(0, span.start)), query),
        expected: countMatches(searchable(text), query),
      };
    } else {
      const query = searchable(selection.text.slice(span!.start, span!.end));
      word = span!.word;
      search = {
        matches: selection.search(query, { matchCase: true }),
        index: 0,
        expected: countMatches(searchable(selection.text), query),
      };
    }

    const { matches, index, expected } = search;
    matches.load("items");
    await context.sync();
    const match = matches.items.length === expected ? matches.items[index] : undefined;
    // Word forgets the items of a search result, so a separate range is remembered.
    const range = match && supports("1.3") ? match.getRange() : match;
    if (range) {
      context.trackedObjects.add(range);
      await context.sync();
      rememberRange(range);
    }
    return { word: plainWord(word), captured: range ? { word: plainWord(word), range } : null };
  });
}

export async function releaseWord({ range }: CapturedWord): Promise<void> {
  await releaseRange(range);
}

/** Puts `replacement` in place of the word, with its capitals, and remembers the new word instead. */
export async function replaceCapturedWord(
  captured: CapturedWord,
  replacement: string
): Promise<"replaced" | "changed" | "failed"> {
  const { range } = captured;
  const key = lexiconKey(captured.word);
  const next = preserveCase(captured.word, replacement);
  const done = await Word.run(range, async (context) => {
    range.load("text");
    try {
      await context.sync();
    } catch {
      // Word forgets the range when its text is deleted.
      return "changed";
    }
    if (lexiconKey(range.text.trim()) !== key) {
      return "changed";
    }
    if (!supports("1.3")) {
      return null;
    }
    let inserted: Word.Range | null;
    try {
      inserted = await swapWord(context, range, next);
    } catch {
      return "failed";
    }
    if (!inserted) {
      return "failed";
    }
    context.trackedObjects.add(inserted);
    context.trackedObjects.remove(range);
    await context.sync();
    forgetRange(range);
    rememberRange(inserted);
    captured.range = inserted;
    captured.word = next;
    return "replaced";
  });
  if (done) {
    return done;
  }
  const plan: Planner = (text) =>
    wordSpans(text)
      .filter((span) => lexiconKey(span.word) === key)
      .slice(0, 1)
      .map(({ start, end }) => ({ start, end, text: next }));
  const result = await editScope({ kind: "selection", range }, plan);
  if (result.changed === 0 || result.failed.length > 0) {
    return "failed";
  }
  captured.word = next;
  return "replaced";
}
