import { describe, expect, it } from "vitest";
import { exportCustomList, importCustomList, upsertCustomPair } from "../src/engine/orthography/customList";
import { createTestConverter } from "./helpers";

const pair = { classical: "բլիւրակօղ", reformed: "բլյուրակող" };

describe("custom word list", () => {
  it("takes effect at once and stops when the pair is removed", () => {
    const converter = createTestConverter();
    expect(converter.convertWord(pair.classical, "toReformed").needsReview).toBe(true);

    converter.setCustomList([pair]);
    expect(converter.convertWord(pair.classical, "toReformed")).toMatchObject({ suggestion: pair.reformed, needsReview: false });
    expect(converter.convertWord(pair.reformed, "toClassical")).toMatchObject({ suggestion: pair.classical, needsReview: false });

    converter.setCustomList([]);
    expect(converter.convertWord(pair.classical, "toReformed").needsReview).toBe(true);
  });

  it("comes before the dictionary", () => {
    const converter = createTestConverter();
    converter.setCustomList([{ classical: "անուան", reformed: "անվան" }]);
    expect(converter.convertWord("անվան", "toClassical")).toMatchObject({ suggestion: "անուան", needsReview: false });
  });

  it("replaces an earlier pair for the same word", () => {
    const next = { classical: pair.classical, reformed: "բլուրակող" };
    expect(upsertCustomPair([pair], next)).toEqual([next]);
  });

  it("survives export and import", () => {
    expect(importCustomList(exportCustomList([pair]))).toEqual({ pairs: [pair], rejected: 0 });
  });

  it("accepts common separators and counts lines it cannot use", () => {
    const text = "\uFEFFթիւ,թիվ\nլոյս = լույս\n\nhello,world\nմէկ երկու\tմեկ";
    expect(importCustomList(text)).toEqual({
      pairs: [
        { classical: "թիւ", reformed: "թիվ" },
        { classical: "լոյս", reformed: "լույս" },
      ],
      rejected: 2,
    });
  });
});
