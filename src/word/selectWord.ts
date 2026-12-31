import type { DocumentScope } from "./document";
import { countMatches, searchable } from "./rangeEdits";

const letters = (text: string): string => text.replace(/[^\u0531-\u0556\u0561-\u0587]/g, "");

/**
 * Selects a word of the paragraph with the given text, so Word scrolls to it.
 * Returns false when it is not in the main text of the document.
 */
export async function selectWord(
  scope: DocumentScope,
  text: string,
  { start, end }: { start: number; end: number }
): Promise<boolean> {
  const query = searchable(text.slice(start, end));
  const index = countMatches(searchable(text.slice(0, start)), query);
  const wanted = letters(text);
  const work = async (context: Word.RequestContext) => {
    const paragraphs = (scope.range ? scope.range.getRange() : context.document.body).paragraphs;
    paragraphs.load("items/text");
    await context.sync();
    const paragraph = paragraphs.items.filter((item) => letters(item.text) === wanted)[0];
    if (!paragraph) {
      return false;
    }
    const matches = paragraph.search(query, { matchCase: true });
    matches.load("items");
    await context.sync();
    const match = matches.items[index];
    if (!match) {
      return false;
    }
    match.select();
    await context.sync();
    return true;
  };
  return scope.range ? Word.run(scope.range, work) : Word.run(work);
}
