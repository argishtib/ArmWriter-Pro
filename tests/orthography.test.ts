import { describe, expect, it } from "vitest";
import type { ConversionDirection } from "../src/engine/orthography/converter";
import { applyEdits, conversionPlanner, decisionPlanner, type ReviewItem } from "../src/engine/plan";
import { convertText, createTestConverter } from "./helpers";
import { sentences } from "./sentences";

const converter = createTestConverter();

function expectCertain(direction: ConversionDirection, pairs: Record<string, string>): void {
  for (const [word, expected] of Object.entries(pairs)) {
    const candidate = converter.convertWord(word, direction);
    expect({ word, form: candidate.suggestion, asks: candidate.needsReview }).toEqual({ word, form: expected, asks: false });
  }
}

describe("sentences", () => {
  it.each(sentences)("$classical", ({ classical, reformed, ambiguous = [] }) => {
    expect(convertText(converter, classical, "toReformed")).toEqual({ text: reformed, review: [] });

    const back = convertText(converter, reformed, "toClassical");
    expect(back.review).toEqual(ambiguous);
    if (ambiguous.length === 0) {
      expect(back.text).toBe(classical);
    }
  });

  it("leaves text alone that is already in the target spelling", () => {
    for (const { classical, reformed } of sentences) {
      expect(convertText(converter, reformed, "toReformed").text).toBe(reformed);
      expect(convertText(converter, classical, "toClassical").text).toBe(classical);
    }
  });
});

describe("classical to reformed", () => {
  it("converts common words", () => {
    expectCertain("toReformed", {
      հայերէն: "հայերեն",
      թիւ: "թիվ",
      լոյս: "լույս",
      քոյր: "քույր",
      ինչպէս: "ինչպես",
      նուէր: "նվեր",
      աղբիւր: "աղբյուր",
      ոյժ: "ուժ",
    });
  });

  it("converts regular endings of known words", () => {
    expectCertain("toReformed", { լոյսը: "լույսը", սկսուեց: "սկսվեց" });
  });

  it("writes եւ as և, and as Եվ or ԵՎ in capitals", () => {
    expectCertain("toReformed", { եւ: "և", Եւ: "Եվ", ԵՒ: "ԵՎ", Երեւան: "Երևան", ԵՐԵՒԱՆ: "ԵՐԵՎԱՆ" });
  });

  it("keeps capitals and stress marks", () => {
    expectCertain("toReformed", { Հայերէն: "Հայերեն", ՀԱՅԵՐԷՆ: "ՀԱՅԵՐԵՆ", "Ինչպէ՞ս": "Ինչպե՞ս" });
  });
});

describe("reformed to classical", () => {
  it("converts unambiguous words", () => {
    expectCertain("toClassical", { հայերեն: "հայերէն", թիվ: "թիւ", լույս: "լոյս", հույս: "յոյս", և: "եւ", Եվ: "Եւ" });
  });

  it("does not mistake verb and plural endings for է", () => {
    expectCertain("toClassical", { կազմեն: "կազմեն", հայեր: "հայեր" });
  });

  it("leaves classical words alone that end like a reformed suffix", () => {
    expectCertain("toClassical", { լոյսը: "լոյսը", նորագոյն: "նորագոյն" });
  });

  it.each(["անվան", "ուժ"])("asks about %s, which has several spellings", (word) => {
    const result = converter.convertWord(word, "toClassical");
    expect(result.needsReview).toBe(true);
    expect(result.reason).toBe("ambiguous");
    expect(result.alternatives.length).toBeGreaterThan(1);
  });
});

describe("unknown words", () => {
  it.each([
    ["toReformed", "բլիւրակօղ"],
    ["toClassical", "բլյուրակող"],
  ] as const)("%s: are sent to review with a suggestion", (direction, word) => {
    const result = converter.convertWord(word, direction);
    expect(result.needsReview).toBe(true);
    expect(result.reason).toBe("unknown");
    expect(result.suggestion).not.toBe("");
  });
});

describe("review", () => {
  it("collects each word once with its sentence, then applies the choice everywhere", () => {
    const text = "Առաջին։ Նրա անվան մեջ։ Անվան ցանկը։";
    const found = new Map<string, ReviewItem>();
    conversionPlanner(converter, "toClassical", found)(text, false);
    const item = found.get("անվան")!;
    expect(item.occurrences).toBe(2);
    expect(item.context).toEqual({ before: "Նրա ", word: "անվան", after: " մեջ։" });

    const plan = decisionPlanner(converter, "toClassical", new Map([["անվան", "անուան"]]));
    expect(applyEdits(text, plan(text, false))).toBe("Առաջին։ Նրա անուան մեջ։ Անուան ցանկը։");
  });
});
