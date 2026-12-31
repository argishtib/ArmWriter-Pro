import { hasArmenian, isHyphenMark, OPTIONAL_HYPHEN } from "../engine/armenian";
import { diffHunks } from "../engine/diff";
import type { Planner, TextEdit } from "../engine/plan";
import { OoxmlFragment, type OoxmlParagraph } from "./ooxml";

/** A paragraph, or part of one, that is edited word by word without being replaced. */
export interface RangeUnit {
  target: Word.Paragraph | Word.Range;
  /** The unit's text model, if it has been read already. */
  models?: OoxmlParagraph[];
  /** The unit starts or ends in the middle of a word, which is then left alone. */
  cutStart?: boolean;
  cutEnd?: boolean;
  skip?: boolean;
}

export interface RangeOutcome {
  changed: number;
  failed: string[];
  cutWords: number;
}

interface WordEdit {
  before: string;
  after: string;
  /** What to search for, which match it is, and how many matches there must be. */
  query: string;
  index: number;
  expected: number;
  /** The word has one format and nothing attached to it, so it can be replaced in one step. */
  replaceWhole: boolean;
}

/** What was about to be done to a unit, and its text at that moment. */
interface Attempt {
  count: number;
  text: string;
}

/** Search and replace positions inside a word, so that every letter keeps its own formatting. */
export interface PartEdit {
  query: string;
  index: number;
  text: string;
  location: "Replace" | "Start" | "End";
}

const FIND_OPTIONAL_HYPHEN = "^-";

const LEADING_WORD = /^[\u0531-\u0556\u0561-\u0587\u055B\u055C\u055E\u001F\u00AD]+/;
const TRAILING_WORD = /[\u0531-\u0556\u0561-\u0587\u055B\u055C\u055E\u001F\u00AD]+[\r\n]*$/;

/** Word's search ignores optional hyphens in the document, so they are left out of queries. */
export const searchable = (text: string): string => text.split(OPTIONAL_HYPHEN).join("");

/** Number of matches Word finds: it continues after the end of each match. */
export function countMatches(text: string, query: string): number {
  let count = 0;
  for (let at = text.indexOf(query); at >= 0; at = text.indexOf(query, at + query.length)) {
    count += 1;
  }
  return count;
}

export async function editRanges(
  context: Word.RequestContext,
  units: RangeUnit[],
  plan: Planner,
  isRetry = false,
  planned = new Map<RangeUnit, Attempt>()
): Promise<RangeOutcome> {
  const outcome: RangeOutcome = { changed: 0, failed: [], cutWords: 0 };
  if (units.length === 0) {
    return outcome;
  }
  try {
    const attempt = await editTogether(context, units, plan, isRetry, planned);
    outcome.changed += attempt.changed;
    outcome.cutWords += attempt.cutWords;
    outcome.failed.push(...attempt.failed);
  } catch (error) {
    if (units.length === 1) {
      outcome.failed.push(await describe(context, units[0], error));
      return outcome;
    }
    // One locked paragraph stops the whole batch, so go through them one at a time.
    for (const unit of units) {
      const again = { ...unit, models: undefined };
      const now = new Map<RangeUnit, Attempt>();
      const single = await editRanges(context, [again], plan, true, now);
      const before = planned.get(unit);
      if (before && before.count > 0 && single.changed === 0 && single.failed.length === 0 && now.get(again)?.text === before.text) {
        // A plan for one word only does not repeat itself, but the word is still as it was.
        single.failed.push(before.text.slice(0, 60));
      }
      // Word keeps the edits it made before the error, and the second attempt does not see those.
      outcome.changed += single.failed.length > 0 ? single.changed : Math.max(single.changed, before?.count ?? 0);
      outcome.cutWords += single.cutWords;
      outcome.failed.push(...single.failed);
    }
  }
  return outcome;
}

async function editTogether(
  context: Word.RequestContext,
  units: RangeUnit[],
  plan: Planner,
  isRetry: boolean,
  attempts: Map<RangeUnit, Attempt>
): Promise<RangeOutcome> {
  const outcome: RangeOutcome = { changed: 0, failed: [], cutWords: 0 };

  const unread = units.filter((unit) => !unit.models);
  const fragments = unread.map((unit) => unit.target.getOoxml());
  if (unread.length > 0) {
    await context.sync();
  }

  const jobs: Array<{ matches: Word.RangeCollection; edit: WordEdit }> = [];
  units.forEach((unit) => {
    const models = unit.models ?? OoxmlFragment.parse(fragments[unread.indexOf(unit)].value).mainParagraphs;
    const planned = planUnit(models, unit, plan, isRetry);
    outcome.cutWords += planned.cutWords;
    const text = models.map((model) => model.text).join("\r").replace(/\r+$/, "");
    attempts.set(unit, { count: planned.edits.length, text });
    const searches = new Map<string, Word.RangeCollection>();
    for (const edit of planned.edits) {
      let matches = searches.get(edit.query);
      if (!matches) {
        matches = unit.target.search(edit.query, { matchCase: true });
        matches.load("items");
        searches.set(edit.query, matches);
      }
      jobs.push({ matches, edit });
    }
  });
  if (jobs.length === 0) {
    return outcome;
  }
  await context.sync();

  const parts: Array<{ matches: Word.RangeCollection; part: PartEdit }> = [];
  const whole: Array<{ range: Word.Range; text: string }> = [];
  for (const { matches, edit } of jobs) {
    if (matches.items.length !== edit.expected) {
      outcome.failed.push(edit.before);
      continue;
    }
    const range = matches.items[edit.index];
    if (edit.replaceWhole) {
      whole.push({ range, text: edit.after });
    } else {
      for (const part of partEdits(edit.before, edit.after)) {
        const found = range.search(part.query, { matchCase: true });
        found.load("items");
        parts.push({ matches: found, part });
      }
    }
    outcome.changed += 1;
  }
  if (parts.length > 0) {
    await context.sync();
  }

  for (const { range, text } of whole) {
    range.insertText(text, "Replace");
  }
  for (const { matches, part } of parts) {
    const range = matches.items[part.index];
    if (!range) {
      throw new Error("The text changed while it was being edited.");
    }
    if (part.location === "Replace" && part.text === "") {
      range.delete();
    } else {
      range.insertText(part.text, part.location);
    }
  }
  await context.sync();
  return outcome;
}

function planUnit(
  models: OoxmlParagraph[],
  unit: RangeUnit,
  plan: Planner,
  isRetry: boolean
): { edits: WordEdit[]; cutWords: number } {
  const edits: WordEdit[] = [];
  let cutWords = 0;
  const text = searchable(models.map((model) => model.searchableText).join("\r"));
  let offset = 0;
  models.forEach((model, i) => {
    // Words cut by the selection are hidden from the planner, so they are not reviewed either.
    let visible = model.text;
    const hide = (cut: string) => {
      cutWords += 1;
      return cut.replace(/[^\r\n]/g, " ");
    };
    if (unit.cutStart && i === 0) {
      visible = visible.replace(LEADING_WORD, hide);
    }
    if (unit.cutEnd && i === models.length - 1) {
      visible = visible.replace(TRAILING_WORD, hide);
    }
    const planned: TextEdit[] = hasArmenian(visible) ? plan(visible, isRetry) : [];
    for (const { start, end, text: after } of planned) {
      const before = model.text.slice(start, end);
      const query = searchable(before);
      const at = offset + searchable(model.searchableText.slice(0, model.toSearchable(start))).length;
      edits.push({
        before,
        after,
        query,
        index: countMatches(text.slice(0, at), query),
        expected: countMatches(text, query),
        replaceWhole: model.hasUniformFormat(start, end) && !model.hasAnchors,
      });
    }
    offset += searchable(model.searchableText).length + 1;
  });
  return { edits, cutWords };
}

/** Breaks a word change into replacements of single letters or marks. */
export function partEdits(before: string, after: string): PartEdit[] {
  const parts: PartEdit[] = [];
  const plainBefore = (end: number) => searchable(before.slice(0, end));
  const plain = searchable(before);
  for (const hunk of diffHunks(before, after)) {
    const removed = before.slice(hunk.start, hunk.end);
    const letters = searchable(removed);
    const marks = removed.length - letters.length;
    if (letters) {
      parts.push({
        query: letters,
        index: countMatches(plainBefore(hunk.start), letters),
        text: hunk.text,
        location: "Replace",
      });
    } else if (marks > 0) {
      const first = before.slice(0, hunk.start).split(OPTIONAL_HYPHEN).length - 1;
      for (let i = 0; i < marks; i += 1) {
        parts.push({ query: FIND_OPTIONAL_HYPHEN, index: first + i, text: i === 0 ? hunk.text : "", location: "Replace" });
      }
    } else {
      // Nothing is removed: attach the new letters to the letter before them.
      let anchor = hunk.start - 1;
      while (anchor >= 0 && isHyphenMark(before[anchor])) anchor -= 1;
      const at = Math.max(anchor, 0);
      const query = anchor >= 0 ? before[at] : plain[0];
      parts.push({
        query,
        index: anchor >= 0 ? countMatches(plainBefore(at), query) : 0,
        text: hunk.text,
        location: anchor >= 0 ? "End" : "Start",
      });
    }
  }
  return parts;
}

/**
 * Puts a different word in place of the word in `range` and returns its range, or null if
 * that would lose a comment or bookmark. The new word is inserted behind the first letter
 * before the old letters are deleted, so that whatever is attached to the word stays on it.
 * Needs WordApi 1.3.
 */
export async function swapWord(context: Word.RequestContext, range: Word.Range, text: string): Promise<Word.Range | null> {
  range.load("text");
  await context.sync();
  const letters = searchable(range.text);
  if (letters.length < 2) {
    const ooxml = range.getOoxml();
    await context.sync();
    if (OoxmlFragment.parse(ooxml.value).mainParagraphs.some((model) => model.hasAnchors)) {
      return null;
    }
  }
  const matches = range.search(letters.charAt(0), { matchCase: true });
  matches.load("items");
  await context.sync();
  const first = matches.items[0];
  // These two are separate from `first`, which grows when text is inserted at its end.
  const firstLetter = first.getRange("Start").expandTo(first.getRange("End"));
  const rest = first.getRange("End").expandTo(range.getRange("End"));
  rest.load("text");
  await context.sync();
  const inserted = first.insertText(text, "End").getRange();
  if (rest.text) {
    rest.delete();
  }
  firstLetter.delete();
  await context.sync();
  return inserted;
}

async function describe(context: Word.RequestContext, unit: RangeUnit, error: unknown): Promise<string> {
  try {
    unit.target.load("text");
    await context.sync();
    return unit.target.text.replace(/[\u0000-\u001F\u00AD]/g, "").slice(0, 60);
  } catch {
    return String(error);
  }
}
