import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Lexicon, type DocumentSpelling, type LexiconMatch } from "../src/engine/lexicon/lexicon";
import { LexiconSource, type SourceName } from "../src/engine/lexicon/source";
import { wordAt } from "../src/word/wordAtCursor";
// @ts-expect-error plain JavaScript build script
import { addRelated, cleanWikitext, makeShards, parseHySpell, parseSynonyms, parseWiktionaryPage, readLabels } from "../scripts/build-lexicon.mjs";
import { createTestConverter, read } from "./helpers";

const readJson = async (path: string) => JSON.parse(read(`data/lexicon/${path}`));
/** The Wiktionary data is not part of the published project, so these tests also run without it. */
const available: SourceName[] =
  process.env.DICTIONARY_SOURCES !== "hyspell" && existsSync(new URL("../data/lexicon/wiktionary/index.json", import.meta.url))
    ? ["wiktionary", "hyspell"]
    : ["hyspell"];
const converter = createTestConverter();
const createLexicon = (names: SourceName[] = available, reader = readJson) =>
  new Lexicon(converter, names.map((name) => new LexiconSource(name, reader)));
const lexicon = createLexicon();

const words = (matches: LexiconMatch[]) => matches.map((match) => match.word);
const lookUp = (word: string, spelling: DocumentSpelling = "reformed") => lexicon.lookUp(word, spelling);
const synonyms = (match: LexiconMatch, source: SourceName) =>
  match.parts
    .filter((part) => part.source === source)
    .flatMap((part) => part.sections.flatMap((section) => section.synonyms.flat().map(({ text }) => text)));

describe("reading HySpell", () => {
  it("separates definitions from one-word equivalents", () => {
    const [word] = parseHySpell("\uFEFF// comment\nվիպերգ գ. քնարական քերթուած, ռոմանս\n");
    expect(word).toMatchObject({ title: "վիպերգ", sections: [["noun", ["քնարական քերթուած, ռոմանս"], [["ռոմանս"]]]] });
  });

  it("does not repeat a list of synonyms as a definition", () => {
    expect(parseHySpell("տոկալ չզ. դիմանալ, ժուժել")[0].sections).toEqual([["vi", [], [["դիմանալ", "ժուժել"]]]]);
  });

  it("starts a new section at every part of speech", () => {
    const [word] = parseHySpell("մէկ ած. առաջին թիւ, նոյն; գ. անձ մը, ոմն");
    expect(word.sections.map(([pos]: [string]) => pos)).toEqual(["adj", "noun"]);
  });
});

describe("reading Wiktionary", () => {
  const labels = readLabels({ փխբ: '<span title="փոխաբերական">փխբ.</span>', արևմտ: "#REDIRECT [[Կաղապար:փխբ]]" });
  const page = (body: string, title = "փորձ") => parseWiktionaryPage(title, body, labels);

  it("keeps definitions with their labels and leaves quotations out", () => {
    const entry = page("{{-hy-}}\n{{-hy-գո-}}\n# {{փխբ}} [[ստուգում|ստուգելը]] {{օրինակ|Երկար մեջբերում։}}\n#\n");
    expect(entry.sections).toEqual([["noun", ["(փոխաբերական) ստուգելը"], []]]);
  });

  it("keeps synonyms by meaning and stops at the next heading", () => {
    const entry = page("{{-hy-}}\n{{-hy-գո-}}\n# ստուգելը\n===Հոմանիշներ===\n# [[փորձարկում]], [[ստուգում]]\n# [[ջանք]]\n===Թարգմանություններ===\n# [[այլ]]\n");
    expect(entry.sections[0][2]).toEqual([["փորձարկում", "ստուգում"], ["ջանք"]]);
  });

  it("leaves out phrases, other languages and empty pages", () => {
    const text = "{{-hy-}}\n{{-hy-գո-}}\n# ստուգելը\n";
    expect(page(text, "փորձ անել")).toBeNull();
    expect(page(text.replace("-hy-}}\n", "-hyd-}}\n"))).toBeNull();
    expect(page("{{-hy-}}\n{{-hy-գո-}}\n#\n")).toBeNull();
    expect(page(`${text}{{-en-}}\n# foreign\n`).sections[0][1]).toEqual(["ստուգելը"]);
  });

  it("removes markup", () => {
    expect(cleanWikitext("'''մի''' [[բան|բանի]] <ref>x</ref> {{անհայտ|y}} վերջ<!-- z", labels)).toBe("մի բանի վերջ");
  });

  it("reads optional letters, notes and cross-references in synonym lists", () => {
    expect(parseSynonyms("գեղուն(ի), տե՛ս սիրուն (1), (հին) աղվոր, փորձ", "փորձ")).toEqual(["գեղուն", "գեղունի", "սիրուն", "աղվոր|հին"]);
  });
});

describe("files", () => {
  it("adds reverse links once, and not where the word is already a synonym", () => {
    const entry = (title: string, list: string[]) => ({ title, classical: 0, sections: [["noun", [], [list]]] });
    const all = addRelated([entry("ա1", ["բ1"]), entry("բ1", ["ա1"]), entry("գ1", ["ա1"])]);
    expect(all.get("ա1").related).toEqual(["գ1"]);
    expect(all.get("բ1").related).toEqual([]);
  });

  it("finds every word of the first, a middle and the last file", async () => {
    for (const name of available) {
      const index = JSON.parse(read(`data/lexicon/${name}/index.json`)) as string[];
      expect([...index].sort()).toEqual(index);
      const source = new LexiconSource(name, readJson);
      for (const number of [0, index.length >> 1, index.length - 1]) {
        const content = JSON.parse(read(`data/lexicon/${name}/${number}.json`));
        for (const word of Object.keys(content)) {
          expect(await source.get(word), word).toEqual(content[word]);
        }
      }
      expect(await source.get("a")).toBeNull();
    }
  });

  it("keeps the files in order", () => {
    const shards: Map<string, string> = makeShards(addRelated([{ title: "Բ", classical: 0, sections: [["", ["x"], []]] }]));
    expect([...shards]).toEqual([["բ", '{"բ":["Բ",0,[["",["x"],[]]]]}']]);
  });

  it("tries again after a failed download", async () => {
    let fail = true;
    const source = new LexiconSource("hyspell", (path) => (fail ? Promise.reject(new Error("offline")) : readJson(path)));
    await expect(source.get("տուն")).rejects.toThrow("offline");
    fail = false;
    expect(await source.get("տուն")).not.toBeNull();
  });
});

describe("lookup", () => {
  it.each(["լույս", "լոյս", "Լույս", "ԼՈՅՍ", "լո\u001Fյս", "լո՜ւյս"])("finds every source for %j", async (word) => {
    const [match] = await lookUp(word);
    expect(match).toMatchObject({ word: "լույս", classical: "լոյս" });
    expect(match.parts.map(({ source }) => source)).toEqual(available);
  });

  /** HySpell alone does not have these words, or has another entry before them. */
  const needsWiktionary = ["տներից", "երեխաները", "գնացել", "սիրով"];
  const testable = (cases: string[][]) =>
    cases.filter(([word]) => available.length > 1 || needsWiktionary.indexOf(word) < 0);

  it.each(testable([
    ["տներից", "տուն"],
    ["սենյակի", "սենյակ"],
    ["սենեակին", "սենյակ"],
    ["լեզվի", "լեզու"],
    ["կատվի", "կատու"],
    ["երեխաները", "երեխա"],
    ["պատմության", "պատմություն"],
    ["պատմութեան", "պատմություն"],
    ["ժողովրդի", "ժողովուրդ"],
    ["գրեցին", "գրել"],
    ["չգրեց", "գրել"],
    ["գնացել", "գնալ"],
    ["ամենագեղեցիկ", "գեղեցիկ"],
    ["մարդկանց", "մարդ"],
    ["եկավ", "գալ"],
    ["տեսավ", "տեսնել"],
  ]))("finds the base form of %s", async (word, base) => {
    expect(words(await lookUp(word))[0]).toBe(base);
  });

  it.each(testable([
    ["տան", "տուն"],
    ["սիրով", "սեր"],
    ["սրտի", "սիրտ"],
  ]))("shows %s itself first and then %s", async (word, base) => {
    const found = words(await lookUp(word));
    expect(found[0]).toBe(word);
    expect(found).toContain(base);
  });

  it("writes synonyms in the spelling of the document, and definitions as in the source", async () => {
    const [reformed] = await lookUp("ուրախութիւն", "reformed");
    expect(reformed.word).toBe("ուրախություն");
    expect(synonyms(reformed, "hyspell")).toContain("խնդություն");
    const [classical] = await lookUp("ուրախություն", "classical");
    expect(classical.word).toBe("ուրախութիւն");
    expect(synonyms(classical, "hyspell")).toContain("խնդութիւն");
    const definitions = (match: LexiconMatch) => match.parts.map((part) => part.sections.map((section) => section.definitions));
    expect(definitions(classical)).toEqual(definitions(reformed));
  });

  it("shows HySpell definitions in New Orthography or as printed", async () => {
    const definitions = (match: LexiconMatch) =>
      match.parts.filter(({ source }) => source === "hyspell").flatMap((part) => part.sections.flatMap((section) => section.definitions));
    const [printed] = await lexicon.lookUp("նուագահան", "reformed", "original");
    const [modern] = await lexicon.lookUp("նուագահան", "classical", "reformed");
    expect(printed.word).toBe("նուագահան");
    expect(definitions(printed).join(" ")).toContain("երաժշտութիւն");
    expect(synonyms(printed, "hyspell")).toContain("երաժիշտ");
    expect(modern.word).toBe("նվագահան");
    expect(definitions(modern).join(" ")).toContain("երաժշտություն");
    expect(definitions(modern).join(" ")).not.toContain("երաժշտութիւն");
    expect(synonyms(modern, "hyspell")).toContain("երաժիշտ");
  });

  it("shows words that list this one as a synonym separately", async () => {
    const [match] = await lookUp("տոկալ");
    const hyspell = match.parts.filter(({ source }) => source === "hyspell")[0];
    expect(hyspell.related.map(({ text }) => text)).toContain("դիմադրել");
    expect(synonyms(match, "hyspell")).not.toContain("դիմադրել");
  });

  it("finds nothing for unknown words", async () => {
    expect(await lookUp("բլբլբլյուրակող")).toEqual([]);
    expect(await lookUp("")).toEqual([]);
  });

  it("works with one source only", async () => {
    for (const name of available) {
      const [match] = await createLexicon([name]).lookUp("գեղեցիկների", "reformed");
      expect(match.word).toBe("գեղեցիկ");
      expect(match.parts.every(({ source }) => source === name)).toBe(true);
    }
  });

  it("reads only a few files for a word", async () => {
    const paths: string[] = [];
    const fresh = createLexicon(undefined, (path) => {
      paths.push(path);
      return readJson(path);
    });
    await fresh.lookUp("պատմության", "reformed");
    expect(paths.length).toBeLessThan(12);
  });
});

describe("word at the cursor", () => {
  const text = "Մեծ տուն, կ՛երթամ";
  it.each([
    [0, "Մեծ"],
    [3, "Մեծ"],
    [5, "տուն"],
    [8, "տուն"],
    [12, "երթամ"],
  ])("at %i is %s", (offset, word) => {
    expect(wordAt(text, offset)?.word).toBe(word);
  });

  it("is nothing between spaces", () => {
    expect(wordAt("տուն   տուն", 5)).toBeNull();
  });
});
