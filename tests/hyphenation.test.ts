import { describe, expect, it } from "vitest";
import { hyphenate } from "vankatum";
import { detectSpelling } from "../src/engine/armenian";
import { hyphenateArmenianWord, resolveHyphenVariant } from "../src/engine/hyphenation/hyphenator";
import { applyEdits, hyphenationPlanner, hyphenRemovalPlanner } from "../src/engine/plan";
import { sentences } from "./sentences";

const visible = (text: string) => text.replace(/\u001F/g, "|");
const hyphenateText = (text: string) => applyEdits(text, hyphenationPlanner("eastern")(text, false));
const clearText = (text: string) => applyEdits(text, hyphenRemovalPlanner()(text, false));

describe("syllable breaks", () => {
  it("breaks consonant clusters", () => {
    expect(hyphenate("կանգնել")).toBe("կանգ-նել");
  });

  it("does not break inside the և ligature before a vowel", () => {
    expect(hyphenate("Երևան")).toBe("Ե-րևան");
  });
});

describe("hyphenation marks", () => {
  it("uses Word's optional hyphen, never the Unicode soft hyphen", () => {
    expect(visible(hyphenateArmenianWord("կանգնել", "eastern"))).toBe("կանգ|նել");
  });

  it("replaces the marks that version 1.0 inserted", () => {
    expect(visible(hyphenateText("կա\u00ADնգ\u00ADնել"))).toBe("կանգ|նել");
  });

  it("changes nothing when run twice", () => {
    const once = hyphenateText("կանգնել Երևան");
    expect(hyphenationPlanner("eastern")(once, false)).toEqual([]);
  });

  it("leaves other languages alone, including their optional hyphens", () => {
    const text = "co\u001Foperate կանգնել Word";
    expect(visible(hyphenateText(text))).toBe("co|operate կանգ|նել Word");
    expect(visible(clearText(hyphenateText(text)))).toBe("co|operate կանգնել Word");
  });

  it("clears both kinds of marks", () => {
    expect(clearText("կանգ\u001Fնել կանգ\u00ADնել")).toBe("կանգնել կանգնել");
  });
});

describe("spelling detection", () => {
  it("recognises both spellings", () => {
    expect(detectSpelling(sentences.map((pair) => pair.classical).join(" "))).toBe("classical");
    expect(detectSpelling(sentences.map((pair) => pair.reformed).join(" "))).toBe("reformed");
  });

  it("is not misled by եւ typed in reformed text or by words beginning with է or օ", () => {
    expect(detectSpelling("Հայերեն լեզուն եւ գրականությունը էական են օրվա համար")).toBe("reformed");
  });

  it("only looks at the text when the choice is automatic", () => {
    expect(resolveHyphenVariant("հայերէն", "auto")).toBe("western");
    expect(resolveHyphenVariant("հայերէն", "eastern")).toBe("eastern");
  });
});
