import { describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript build script
import { buildDictionary } from "../scripts/build-dictionary.mjs";
import { loadTestMaps, read } from "./helpers";

const normalise = (text: string) => text.replace(/եւ|եվ/g, "և").replace(/\s+/g, "");

/** Compares every entry of a source map with the compact dictionary. */
function differences(path: string, lex: Map<string, string>): string[] {
  const wrong: string[] = [];
  const seen = new Set<string>();
  for (const raw of read(path).replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const line = raw.trim();
    const colon = line.indexOf(":");
    if (line.startsWith("//") || colon < 1 || !line.slice(colon + 1).trim()) continue;
    const key = line.slice(0, colon).replace(/եւ/g, "և");
    if (seen.has(key)) continue;
    seen.add(key);
    const value = lex.get(key) ?? lex.get(key.replace(/եվ/g, "և"));
    if (value === undefined || normalise(value) !== normalise(line.slice(colon + 1))) {
      wrong.push(`${line} / ${value}`);
    }
  }
  return wrong;
}

describe("compact dictionary", () => {
  it("is up to date with the source maps", () => {
    expect(read("data/dictionary.txt").replace(/\r\n/g, "\n") === buildDictionary()).toBe(true);
  });

  it("keeps every entry of the source maps", () => {
    const maps = loadTestMaps();
    expect(differences("data/hyspell/Dictc/CRLexMap.dic", maps.classicalToReformed.lex).slice(0, 10)).toEqual([]);
    // The source has two entries for each of these words, with և and with եվ, that disagree.
    // The ligature entry is kept, because reformed spelling uses the ligature.
    expect(differences("data/hyspell/Dictr/RCLexMap.dic", maps.reformedToClassical.lex).slice(0, 10)).toEqual([
      "ամենակարեվոր:ամենակարեւոր / ամէնակարևոր",
      "թեվասքողեցնել:թեւասքօղեցնել / թևասքողեցնել",
    ]);
  });
});
