import { describe, expect, it } from "vitest";
import { countMatches, partEdits } from "../src/word/rangeEdits";

/** Applies part edits the way Word does: search first, then edit each match. */
function simulate(before: string, after: string): string {
  const edits = partEdits(before, after).map((part) => {
    if (part.query === "^-") {
      let at = -1;
      for (let i = 0; i <= part.index; i += 1) at = before.indexOf("\u001F", at + 1);
      return { start: at, end: at + 1, text: part.text };
    }
    // Matches are found in the text without optional hyphens, then mapped back.
    const map = [...before].map((ch, i) => (ch === "\u001F" ? -1 : i)).filter((i) => i >= 0);
    const plain = map.map((i) => before[i]).join("");
    let at = -part.query.length;
    for (let i = 0; i <= part.index; i += 1) at = plain.indexOf(part.query, at + part.query.length);
    const start = map[at];
    const end = map[at + part.query.length - 1] + 1;
    if (part.location === "End") return { start: end, end, text: part.text };
    if (part.location === "Start") return { start, end: start, text: part.text };
    return { start, end, text: part.text };
  });
  return edits
    .sort((a, b) => b.start - a.start || b.end - a.end)
    .reduce((text, edit) => text.slice(0, edit.start) + edit.text + text.slice(edit.end), before);
}

describe("editing letters inside a word", () => {
  it.each([
    ["Հայերէն", "Հայերեն"],
    ["նուէր", "նվեր"],
    ["լոյս", "լույս"],
    ["լույս", "լոյս"],
    ["երեխայ", "երեխա"],
    ["երեխա", "երեխայ"],
    ["աղբիւր", "աղբյուր"],
    ["կանգնել", "կանգ\u001Fնել"],
    ["բուրժուական", "բուր\u001Fժու\u001Fա\u001Fկան"],
    ["բուր\u001Fժու\u001Fա\u001Fկան", "բուրժուական"],
    ["սե\u001Fնեակ", "սե\u001Fնյակ"],
    ["ոյժ", "ուժ"],
  ])("turns %j into %j", (before, after) => {
    expect(simulate(before, after)).toBe(after);
  });

  it("changes only the letters that differ", () => {
    expect(partEdits("Հայերէն", "Հայերեն")).toEqual([{ query: "է", index: 0, text: "ե", location: "Replace" }]);
  });

  it("counts matches without overlaps, like Word's search", () => {
    expect(countMatches("աաաա", "աա")).toBe(2);
  });
});
