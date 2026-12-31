import { hyphenate } from "vankatum";
import { detectSpelling, OPTIONAL_HYPHEN, stripHyphenMarks } from "../armenian";

export type HyphenVariant = "eastern" | "western";
export type HyphenVariantChoice = HyphenVariant | "auto";

/** Resolves "auto" once, from the text of the whole document. */
export function resolveHyphenVariant(documentText: string, choice: HyphenVariantChoice): HyphenVariant {
  if (choice !== "auto") {
    return choice;
  }
  return detectSpelling(documentText) === "classical" ? "western" : "eastern";
}

/** Marks every permitted break in one Armenian word with Word's optional hyphen. */
export function hyphenateArmenianWord(word: string, variant: HyphenVariant): string {
  return hyphenate(stripHyphenMarks(word), { variant, hyphen: OPTIONAL_HYPHEN });
}
