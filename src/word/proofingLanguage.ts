import { hasArmenian } from "../engine/armenian";
import type { DocumentScope } from "./document";

/** Windows and Mac versions of Word from 2025 on. */
export const canSetLanguage = (): boolean => Office.context.requirements.isSetSupported("WordApiDesktop", "1.3");

const OTHER_LETTERS = /[A-Za-z\u00C0-\u024F\u0370-\u052F\u0590-\u06FF\u10A0-\u10FF]/;
/** Word wildcards: everything from Ա to և, which includes the Armenian marks. */
const ARMENIAN_TEXT = "[Ա-և]{1,}";
const BATCH = 100;

/**
 * Tells Word that the Armenian text is Armenian. Word has no Armenian spell checker of its own,
 * and checks the text as English until it knows, which gives every word a red line.
 * Returns the number of paragraphs with Armenian text.
 */
export async function markAsArmenian(
  scope: DocumentScope,
  onProgress: (done: number, total: number) => void,
  isCancelled: () => boolean
): Promise<number> {
  const work = async (context: Word.RequestContext) => {
    // The language is not a change to the text, and would otherwise be tracked for every word.
    context.document.load("changeTrackingMode");
    await context.sync();
    const mode = context.document.changeTrackingMode as Word.ChangeTrackingMode;
    if (mode === "Off") {
      return mark(context);
    }
    context.document.changeTrackingMode = "Off";
    await context.sync();
    try {
      return await mark(context);
    } finally {
      context.document.changeTrackingMode = mode;
      await context.sync();
    }
  };
  const mark = async (context: Word.RequestContext) => {
    const source = scope.range ? scope.range.getRange() : context.document.body;
    const paragraphs = source.paragraphs;
    paragraphs.load("items/text");
    await context.sync();
    const armenian = paragraphs.items.filter((paragraph) => hasArmenian(paragraph.text));
    let done = 0;
    while (done < armenian.length && !isCancelled()) {
      const batch = armenian.slice(done, done + BATCH);
      const searches: Word.RangeCollection[] = [];
      for (const paragraph of batch) {
        if (OTHER_LETTERS.test(paragraph.text)) {
          const matches = paragraph.search(ARMENIAN_TEXT, { matchWildcards: true });
          matches.load("items");
          searches.push(matches);
        } else {
          paragraph.getRange().languageId = "Armenian";
        }
      }
      await context.sync();
      searches.forEach((matches) => matches.items.forEach((range) => (range.languageId = "Armenian")));
      await context.sync();
      done += batch.length;
      onProgress(done, armenian.length);
    }
    return done;
  };
  let paused: Word.ChangeTrackingMode | undefined;
  const tracked = async (context: Word.RequestContext) => {
    context.document.load("changeTrackingMode");
    await context.sync();
    if (context.document.changeTrackingMode !== "Off") {
      paused = context.document.changeTrackingMode as Word.ChangeTrackingMode;
    }
    return work(context);
  };
  try {
    return await (scope.range ? Word.run(scope.range, tracked) : Word.run(tracked));
  } catch (error) {
    if (paused) {
      await Word.run(async (context) => {
        context.document.changeTrackingMode = paused!;
        await context.sync();
      }).catch(() => undefined);
    }
    throw error;
  }
}
