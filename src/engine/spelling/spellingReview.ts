import { hyphenateArmenianWord } from "../hyphenation/hyphenator";
import { sentenceAround, type Planner, type SentenceContext, type TextEdit } from "../plan";
import { wordSpans } from "../armenian";
import type { CheckOptions, Misspelling, Spelling, SpellingChecker } from "./spellingChecker";

/** A paragraph as it was read. Shared by its misspellings, and kept up to date when one is corrected. */
interface Place {
  text: string;
}

export interface SpellingIssue {
  place: Place;
  word: Misspelling;
}

/**
 * The misspellings of a document in reading order. A misspelling is found again by the text
 * of its paragraph, so it does not matter in which order Word hands over the paragraphs.
 */
export class SpellingReview {
  issues: SpellingIssue[] = [];
  names = 0;

  constructor(
    private readonly checker: SpellingChecker,
    readonly options: CheckOptions
  ) {}

  /** Collects misspellings without changing anything. */
  readonly scan: Planner = (text, isRetry) => {
    if (!isRetry) {
      const place = { text };
      const { found, names } = this.checker.check(text, this.options);
      this.names += names;
      this.issues.push(...found.map((word) => ({ place, word })));
    }
    return [];
  };

  get current(): SpellingIssue | undefined {
    return this.issues[0];
  }

  context({ place, word }: SpellingIssue): SentenceContext {
    return sentenceAround(place.text, word);
  }

  /** How often the word of the issue is still waiting. */
  count({ word }: SpellingIssue): number {
    return this.issues.filter((issue) => issue.word.key === word.key).length;
  }

  ignore(): void {
    this.issues.shift();
  }

  ignoreWord(key: string): void {
    this.issues = this.issues.filter(({ word }) => word.key !== key);
  }

  /** Leaves out the waiting words that are correct by now, after a word was added to the dictionary. */
  recheck(): void {
    this.issues = this.issues.filter(({ place, word }) =>
      this.checker.check(place.text, this.options).found.some(({ start }) => start === word.start)
    );
  }

  /** Plans replacing one misspelling only. `isDone` tells whether it was found. */
  replaceOne({ place, word }: SpellingIssue, replacement: string): { plan: Planner; isDone: () => boolean } {
    let done = false;
    return {
      isDone: () => done,
      plan: (text) => {
        if (done || text !== place.text) {
          return [];
        }
        done = true;
        return [{ start: word.start, end: word.end, text: this.write(word, replacement) }];
      },
    };
  }

  /** Plans replacing the word everywhere, each time with the capitals it has there. */
  replaceEvery(key: string, spell: (word: string) => string): Planner {
    return (text) => {
      const edits: TextEdit[] = [];
      for (const word of this.checker.check(text, { ...this.options, skipNames: false }).found) {
        if (word.key === key) {
          edits.push({ start: word.start, end: word.end, text: this.write(word, spell(word.word)) });
        }
      }
      return edits;
    };
  }

  /** Records a correction, so the other misspellings of the paragraph are still found. */
  applied(issue: SpellingIssue, replacement: string): void {
    const { place, word } = issue;
    const text = this.write(word, replacement);
    const shift = text.length - (word.end - word.start);
    place.text = place.text.slice(0, word.start) + text + place.text.slice(word.end);
    this.issues = this.issues.filter((item) => item !== issue);
    for (const other of this.issues) {
      if (other.place === place && other.word.start > word.start) {
        other.word = { ...other.word, start: other.word.start + shift, end: other.word.end + shift };
      }
    }
  }

  appliedEverywhere(key: string, spell: (word: string) => string): void {
    let next = this.issues.filter(({ word }) => word.key === key)[0];
    while (next) {
      this.applied(next, spell(next.word.word));
      next = this.issues.filter(({ word }) => word.key === key)[0];
    }
  }

  private write(word: Misspelling, replacement: string): string {
    if (!word.hyphenated) {
      return replacement;
    }
    const variant = variantOf(this.options.spelling);
    return replacement.split(" ").map((part) => hyphenateArmenianWord(part, variant)).join(" ");
  }
}

const variantOf = (spelling: Spelling) => (spelling === "reformed" ? "eastern" : "western");

/** A test for paragraphs that can contain the word. */
export const containsWord = (word: string) => (text: string): boolean =>
  wordSpans(text).some((span) => span.word.toLowerCase() === word.toLowerCase());
