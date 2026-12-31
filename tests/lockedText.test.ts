// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { Planner } from "../src/engine/plan";
import { editRanges, type RangeUnit } from "../src/word/rangeEdits";

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const ooxml = (text: string) =>
  `<pkg:package xmlns:pkg="http://schemas.microsoft.com/office/2006/xmlPackage"><pkg:part pkg:name="/word/document.xml"><pkg:xmlData>` +
  `<w:document ${W}><w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p><w:sectPr/></w:body></w:document></pkg:xmlData></pkg:part></pkg:package>`;

/** Paragraphs that behave as in Word: edits wait for sync, and the first locked one stops the rest. */
function fakeWord(paragraphs: Array<{ text: string; locked?: boolean }>) {
  let waiting: Array<() => void> = [];
  const context = {
    sync: async () => {
      const jobs = waiting;
      waiting = [];
      jobs.forEach((job) => job());
    },
  };
  const units = paragraphs.map((paragraph) => ({
    target: {
      load: () => undefined,
      get text() {
        return paragraph.text;
      },
      getOoxml: () => {
        const result = { value: "" };
        waiting.push(() => (result.value = ooxml(paragraph.text)));
        return result;
      },
      search: (query: string) => ({
        load: () => undefined,
        items: paragraph.text.split(query).slice(1).map(() => ({
          insertText: (text: string) =>
            waiting.push(() => {
              if (paragraph.locked) throw new Error("GeneralException");
              paragraph.text = paragraph.text.replace(query, text);
            }),
        })),
      }),
    },
  }));
  return { context: context as unknown as Word.RequestContext, units: units as unknown as RangeUnit[], paragraphs };
}

const replace = (from: string, to: string, once: boolean): Planner => {
  let done = false;
  return (text) => {
    const start = text.indexOf(from);
    if (start < 0 || (once && done)) return [];
    done = true;
    return [{ start, end: start + from.length, text: to }];
  };
};

describe("locked text", () => {
  it("does not count a single correction that Word refused", async () => {
    const { context, units, paragraphs } = fakeWord([{ text: "Մեր տունը" }, { text: "Մեր դպրոծը", locked: true }]);
    const outcome = await editRanges(context, units, replace("դպրոծը", "դպրոցը", true));
    expect(outcome).toEqual({ changed: 0, failed: ["Մեր դպրոծը"], cutWords: 0 });
    expect(paragraphs[1].text).toBe("Մեր դպրոծը");
  });

  it("counts the edits made before the locked one, and those after it", async () => {
    const { context, units, paragraphs } = fakeWord([
      { text: "առաջին դպրոծը" },
      { text: "երկրորդ դպրոծը", locked: true },
      { text: "երրորդ դպրոծը" },
    ]);
    const outcome = await editRanges(context, units, replace("դպրոծը", "դպրոցը", false));
    expect(outcome).toEqual({ changed: 2, failed: ["երկրորդ դպրոծը"], cutWords: 0 });
    expect(paragraphs.map(({ text }) => text)).toEqual(["առաջին դպրոցը", "երկրորդ դպրոծը", "երրորդ դպրոցը"]);
  });
});
