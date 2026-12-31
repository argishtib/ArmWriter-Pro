import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyEdits } from "../src/engine/plan";
import { SpellingChecker } from "../src/engine/spelling/spellingChecker";
import { SpellingDictionary } from "../src/engine/spelling/spellingDictionary";
import { SpellingReview } from "../src/engine/spelling/spellingReview";
import { addPersonalWord } from "../src/engine/spelling/personalWords";
import { createTestConverter } from "./helpers";
import { sentences } from "./sentences";

const load = (name: string) => new SpellingDictionary(readFileSync(new URL(`../data/spelling/${name}.txt`, import.meta.url), "utf8"));
const dictionaries = { reformed: load("reformed"), classical: load("classical") };
const checker = new SpellingChecker(dictionaries, createTestConverter());
const reformed = { spelling: "reformed", skipNames: true } as const;
const classical = { spelling: "classical", skipNames: true } as const;
const wrong = (text: string, options: { spelling: "reformed" | "classical"; skipNames: boolean } = reformed) =>
  checker.check(text, options).found.map(({ word }) => word);

describe("spelling dictionary", () => {
  it("knows words with endings and prefixes", () => {
    for (const word of ["գիրք", "գրքերից", "տներում", "գրում", "չգրեցի", "ամենամեծ", "և", "երևան", "համալսարանի"]) {
      expect(dictionaries.reformed.has(word), word).toBe(true);
    }
    for (const word of ["պատմութիւնը", "լոյսը", "եւ", "Հայերէն"]) {
      expect(dictionaries.classical.has(word), word).toBe(true);
    }
  });

  it("knows endings and words HySpell leaves out", () => {
    for (const word of ["գինու", "այգուց", "տեղափոխման", "շախմատի", "էներգիայի", "օբյեկտների", "սպորտը"]) {
      expect(dictionaries.reformed.has(word), word).toBe(true);
    }
  });

  it("refuses misspelled words", () => {
    for (const word of ["աշխադանք", "համալսրան", "պատմությյուն", "դպրոծ"]) {
      expect(dictionaries.reformed.has(word), word).toBe(false);
    }
  });

  it.each([
    ["համալսրան", "համալսարան"],
    ["դպրոծ", "դպրոց"],
    ["պատմությյուն", "պատմություն"],
    ["աշխադանք", "աշխատանք"],
    ["հայեռեն", "հայերեն"],
  ])("suggests a correction for %s", (word, expected) => {
    expect(dictionaries.reformed.suggest(word)).toContain(expected);
  });
});

describe("spelling checker", () => {
  it("accepts the sample sentences in their own spelling", () => {
    for (const sentence of sentences) {
      expect(wrong(sentence.reformed), sentence.reformed).toEqual([]);
      expect(wrong(sentence.classical, classical), sentence.classical).toEqual([]);
    }
  });

  it("reports words of the other spelling and offers the converted form", () => {
    const { found } = checker.check("Մեր պատմութիւնը հին է։", reformed);
    expect(found).toHaveLength(1);
    expect(found[0].otherSpelling).toBe(true);
    expect(checker.suggest(found[0].word, "reformed")[0]).toBe("պատմությունը");
    expect(checker.suggest("Պատմությունը", "classical")[0]).toBe("Պատմութիւնը");
  });

  it("keeps capitals and stress marks in suggestions", () => {
    expect(checker.suggest("Դպրոծ", "reformed")).toContain("Դպրոց");
    expect(checker.suggest("ԴՊՐՈԾ", "reformed")).toContain("ԴՊՐՈՑ");
    expect(checker.suggest("դպրո՞ծ", "reformed")).toContain("դպրո՞ց");
  });

  it("checks words in capitals", () => {
    expect(wrong("ԴՊՐՈԾ ԴՊՐՈՑ")).toEqual(["ԴՊՐՈԾ"]);
  });

  it("leaves numbers, abbreviations and names alone", () => {
    expect(wrong("1990-ից 5 մլրդ դրամ՝ ԱՊՀ-ի և ՀՀ-ում, անգլ. տեքստ։")).toEqual([]);
    const text = "Այսօր Բլթոբլը եկավ։ Թմբլոբյանը գնաց։";
    expect(checker.check(text, reformed)).toMatchObject({ found: [], names: 2 });
    expect(wrong(text, { ...reformed, skipNames: false })).toEqual(["Բլթոբլը", "Թմբլոբյանը"]);
  });

  it("still checks the first word of a sentence", () => {
    expect(wrong("Դպրոծը մեծ է։ «Դպրոծը» մեծ է։")).toEqual(["Դպրոծը", "Դպրոծը"]);
  });

  it("accepts the user's words with their endings", () => {
    checker.setAccepted(["բլթոբլ"]);
    expect(wrong("բլթոբլ, բլթոբլը, բլթոբլից")).toEqual([]);
    checker.setAccepted(["բլթոբլը"]);
    expect(wrong("բլթոբլ, բլթոբլից")).toEqual([]);
    checker.setAccepted([]);
    expect(wrong("բլթոբլ")).toEqual(["բլթոբլ"]);
    expect(addPersonalWord(["Բլթոբլ"], "բլթոբլ")).toEqual(["Բլթոբլ"]);
  });
});

describe("spelling review", () => {
  const start = (...paragraphs: string[]) => {
    const review = new SpellingReview(checker, reformed);
    paragraphs.forEach((text) => review.scan(text, false));
    return review;
  };

  it("replaces one misspelling and still finds the others", () => {
    let text = "Մեծ դպրոծ, փոքր դպրոծ և համալսրան։";
    const review = start(text);
    expect(review.issues.map(({ word }) => word.word)).toEqual(["դպրոծ", "դպրոծ", "համալսրան"]);
    for (const correction of ["ուսումնարան", "դպրոց", "համալսարան"]) {
      const issue = review.current!;
      const { plan, isDone } = review.replaceOne(issue, correction);
      text = applyEdits(text, plan(text, false));
      expect(isDone()).toBe(true);
      expect(plan(text, false)).toEqual([]);
      review.applied(issue, correction);
      expect(review.issues.every(({ place }) => place.text === text)).toBe(true);
    }
    expect(text).toBe("Մեծ ուսումնարան, փոքր դպրոց և համալսարան։");
    expect(review.current).toBeUndefined();
  });

  it("replaces a word everywhere with the capitals of each place", () => {
    const text = "Դպրոծ և դպրոծ։";
    const review = start(text);
    const spell = (word: string) => (word[0] === "Դ" ? "Դպրոց" : "դպրոց");
    expect(applyEdits(text, review.replaceEvery("դպրոծ", spell)(text, false))).toBe("Դպրոց և դպրոց։");
    review.appliedEverywhere("դպրոծ", spell);
    expect(review.issues).toEqual([]);
  });

  it("does nothing when the paragraph was changed in the meantime", () => {
    const review = start("Մեծ դպրոծ։");
    const { plan, isDone } = review.replaceOne(review.current!, "դպրոց");
    expect(plan("Մեծ դպրոց։", false)).toEqual([]);
    expect(isDone()).toBe(false);
  });

  it("ignores one place, or the word everywhere", () => {
    const review = start("Մեծ դպրոծ, փոքր դպրոծ, մի դպրոծ։ Համալսրան։");
    review.ignore();
    expect(review.count(review.current!)).toBe(2);
    review.ignoreWord("դպրոծ");
    expect(review.issues).toHaveLength(1);
  });
});
