import { isAllCaps, preserveCase, restoreInnerMarks, stripHyphenMarks, stripInnerMarks } from "../armenian";
import { findCustomConversion, type CustomPair } from "./customList";
import { convertWithFlex } from "./flex";
import { convertCommonReading, convertCompound, convertInflected, passiveLookup, pluralLookup } from "./inflection";
import { parseSpellings, type DirectionMaps, type OrthographyMaps, type Spelling } from "./maps";
import { classicalToReformedRules, hasClassicalSpelling, reformedToClassicalRules } from "./rules";

export type ConversionDirection = "toReformed" | "toClassical";

export interface ConversionCandidate {
  original: string;
  /** Identifies the word regardless of capitals and stress marks. */
  key: string;
  suggestion: string;
  alternatives: Spelling[];
  needsReview: boolean;
  reason: "unchanged" | "dictionary" | "ambiguous" | "unknown" | "custom";
}

export interface ConverterOptions {
  customList?: CustomPair[];
  overrides?: {
    classicalToReformed?: Record<string, string>;
    reformedToClassical?: Record<string, string>;
  };
}

type CoreResult = Pick<ConversionCandidate, "needsReview" | "reason"> & { spellings: Spelling[] };

export class OrthographyConverter {
  private customList: CustomPair[] = [];
  /** Overrides and custom pairs, looked up before the dictionary, also as the base of inflected words. */
  private exceptions: Record<ConversionDirection, Record<string, string>> = { toReformed: {}, toClassical: {} };
  private cache = new Map<string, CoreResult>();

  constructor(
    private readonly maps: OrthographyMaps,
    private readonly options: ConverterOptions = {}
  ) {
    this.setCustomList(options.customList ?? []);
  }

  /** Replaces the custom list without reloading the dictionaries. */
  setCustomList(list: CustomPair[]): void {
    this.customList = list;
    const { classicalToReformed, reformedToClassical } = this.options.overrides ?? {};
    const exceptions = { toReformed: { ...classicalToReformed }, toClassical: { ...reformedToClassical } };
    for (const { classical, reformed } of list) {
      const [from, to] = [classical, reformed].map((word) => word.toLowerCase().replace(/եւ/g, "և"));
      exceptions.toReformed[from] = to;
      exceptions.toClassical[to] = from;
    }
    this.exceptions = exceptions;
    this.cache.clear();
  }

  convertWord(word: string, direction: ConversionDirection): ConversionCandidate {
    const original = stripHyphenMarks(word);
    const { plain } = stripInnerMarks(original);
    const key = plain.toLowerCase();

    const cacheKey = direction + key;
    let core = this.cache.get(cacheKey);
    if (!core) {
      core = this.convertCore(key, direction);
      this.cache.set(cacheKey, core);
    }
    // Letter abbreviations such as ԵՊՀ are not words of the dictionary, and are not converted.
    if (core.reason === "unknown" && isAllCaps(plain) && plain.length <= 4) {
      return { original, key, suggestion: original, alternatives: [], needsReview: false, reason: "unchanged" };
    }

    const alternatives = core.spellings.map(({ form, note }) => {
      const cased = applySpelling(original, form);
      return note ? { form: cased, note } : { form: cased };
    });
    return {
      original,
      key,
      suggestion: alternatives[0].form,
      alternatives,
      needsReview: core.needsReview,
      reason: core.reason,
    };
  }

  private convertCore(word: string, direction: ConversionDirection): CoreResult {
    const custom = findCustomConversion(this.customList, word, direction);
    if (custom) {
      return certain(custom, "custom");
    }
    const { classicalToReformed, reformedToClassical } = this.maps;
    const source = direction === "toReformed" ? classicalToReformed : reformedToClassical;
    const target = direction === "toReformed" ? reformedToClassical : classicalToReformed;
    const forward = this.exceptions.toReformed;
    const backward = this.exceptions.toClassical;
    const [sourceOverrides, targetOverrides] = direction === "toReformed" ? [forward, backward] : [backward, forward];
    const finish = direction === "toReformed" ? writeReformedYev : writeClassicalYev;

    // The maps leave եւ and և as typed, so both are looked up as և and written out afterwards.
    const normal = normaliseYev(word, direction);
    const isTarget = () => findInMaps(target, normal, targetOverrides, direction !== "toReformed") !== null;
    // Suffix rules can misread a word that is already converted: classical լոյս is not լո-յս.
    const converted =
      !lookup(source, normal, sourceOverrides) &&
      (lookup(target, normal, targetOverrides) !== null ||
        (direction === "toClassical" && hasClassicalSpelling(normal) && isTarget()));
    if (converted) {
      return certain(finish(normal), "unchanged");
    }
    const found = findInMaps(source, normal, sourceOverrides, direction === "toReformed");
    if (found) {
      const spellings = found.map((item) => ({ ...item, form: finish(item.form) }));
      if (spellings.length > 1) {
        return { spellings, needsReview: true, reason: "ambiguous" };
      }
      return certain(spellings[0].form, spellings[0].form === word ? "unchanged" : "dictionary");
    }

    // A word only the opposite dictionary knows is already in the requested spelling.
    // Letters without a vowel are abbreviations.
    if (normal.length < 2 || !/[աեէըիոօև]/.test(normal) || isTarget()) {
      return certain(finish(normal), "unchanged");
    }

    if (direction === "toReformed") {
      const suggestion = finish(classicalToReformedRules(normal));
      if (!hasClassicalSpelling(normal)) {
        return certain(suggestion, "unchanged");
      }
      return { spellings: toSpellings([suggestion, finish(normal)]), needsReview: true, reason: "unknown" };
    }
    const options = reformedToClassicalRules(normal).map(finish);
    if (options.length === 1) {
      return certain(options[0], "unchanged");
    }
    return { spellings: toSpellings(options), needsReview: true, reason: "unknown" };
  }
}

/** Writes a chosen spelling with the capitals and marks of the word it replaces. */
export function applySpelling(original: string, spelling: string): string {
  const { plain, marks } = stripInnerMarks(original);
  if (plain.toLowerCase() === spelling) {
    return original;
  }
  const cased = preserveCase(plain, spelling);
  return restoreInnerMarks(plain, cased, marks);
}

function findInMaps(
  maps: DirectionMaps,
  word: string,
  overrides: Record<string, string>,
  toReformed: boolean
): Spelling[] | null {
  const direct = lookup(maps, word, overrides);
  if (direct) {
    return direct;
  }
  const base = passiveLookup((stem) => lookup(maps, stem, overrides)?.map((item) => item.form) ?? null, toReformed);
  const withPlurals = pluralLookup(base);
  const changedEnding = (stem: string) => convertWithFlex(stem, withPlurals, maps.flex);
  const simple = (stem: string) =>
    base(stem) ??
    (toReformed ? null : convertCommonReading(stem, base)) ??
    changedEnding(stem) ??
    convertInflected(stem, base, changedEnding);
  const found = simple(word) ?? convertCompound(word, base, simple);
  return found && found.map((form) => ({ form }));
}

function lookup(maps: DirectionMaps, word: string, overrides: Record<string, string>): Spelling[] | null {
  if (Object.prototype.hasOwnProperty.call(overrides, word)) {
    return parseSpellings(overrides[word]);
  }
  const value = maps.lex.get(word);
  if (value !== undefined) {
    return parseSpellings(value);
  }
  // Reformed text is sometimes typed with եվ where և belongs: "արեվ".
  if (word.indexOf("եվ") >= 0) {
    const ligature = maps.lex.get(word.replace(/եվ/g, "և"));
    return ligature === undefined ? null : parseSpellings(ligature);
  }
  return null;
}

function normaliseYev(word: string, direction: ConversionDirection): string {
  const normal = word.replace(/եւ/g, "և");
  return direction === "toClassical" && normal === "եվ" ? "և" : normal;
}

/** Reformed spelling uses the ligature, except in Եվրոպա and its derivatives. */
function writeReformedYev(word: string): string {
  return word.replace(/եւ/g, "և").replace(/ևրոպ/g, "եվրոպ").replace(/^ևրո/, "եվրո");
}

function writeClassicalYev(word: string): string {
  return word.replace(/և/g, "եւ");
}

function certain(form: string, reason: CoreResult["reason"]): CoreResult {
  return { spellings: [{ form }], needsReview: false, reason };
}

function toSpellings(forms: string[]): Spelling[] {
  return forms.filter((form, index) => forms.indexOf(form) === index).map((form) => ({ form }));
}
