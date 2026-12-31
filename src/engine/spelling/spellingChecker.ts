import { isAllCaps, isArmenianLetter, preserveCase, restoreInnerMarks, stripInnerMarks, wordSpans, type WordSpan } from "../armenian";
import { baseForms } from "../lexicon/baseForms";
import type { OrthographyConverter } from "../orthography/converter";
import { spellingKey, type SpellingDictionary } from "./spellingDictionary";

export type Spelling = "classical" | "reformed";

export interface Misspelling extends WordSpan {
  /** The same for every way of capitalising and stressing the word. */
  key: string;
  /** The word is correct in the spelling the document does not use. */
  otherSpelling: boolean;
}

export interface CheckOptions {
  spelling: Spelling;
  /** Leaves out unknown words that are probably names. */
  skipNames: boolean;
}

const VOWEL = /[աեէըիոօ]/;
const SENTENCE_START = /(?:^|[։:.․!?…«“"(\r\n\v\t]|^\s*[-–—])\s*[«“"(]*$/;
const SURNAME = /.{2}(?:յան|եան|յանց|եանց|ունի|ունց)(?:ը|ն|ս|դ|ի|ին|ից|ով|ում|է|էն|եր|երը|երի|ները|ների)?$/;

/** Finds misspelled Armenian words. The two dictionaries are HySpell's for the new and the old spelling. */
export class SpellingChecker {
  private accepted: Record<string, true> = {};
  private results = new Map<string, "correct" | "other" | "wrong">();

  constructor(
    private readonly dictionaries: Record<Spelling, SpellingDictionary>,
    private readonly converter: OrthographyConverter
  ) {}

  /** Words the user added. Their usual endings are accepted as well. */
  setAccepted(words: string[]): void {
    this.accepted = {};
    for (const word of words) {
      const key = spellingKey(word);
      this.accepted[key] = true;
      // Words are often added with their article: բլոգը stands for բլոգ and its other endings too.
      if (key.length > 3 && /(?:ը|[աեէըիոօու]ն)$/.test(key)) {
        this.accepted[key.slice(0, -1)] = true;
      }
    }
    this.results.clear();
  }

  /** Misspelled words of a paragraph, and the number of unknown words left out as probable names. */
  check(text: string, { spelling, skipNames }: CheckOptions): { found: Misspelling[]; names: number } {
    const found: Misspelling[] = [];
    let names = 0;
    for (const span of wordSpans(text)) {
      const { plain } = stripInnerMarks(span.word);
      const key = spellingKey(plain);
      if (isPartOfNumberOrAbbreviation(text, span, plain)) {
        continue;
      }
      const result = this.look(key, spelling);
      if (result === "correct") {
        continue;
      }
      if (result === "wrong" && skipNames && isName(text, span, plain)) {
        names += 1;
        continue;
      }
      found.push({ ...span, key, otherSpelling: result === "other" });
    }
    return { found, names };
  }

  /** Corrections with the capitals and stress marks of the word, best first. */
  suggest(word: string, spelling: Spelling): string[] {
    const { plain, marks } = stripInnerMarks(word);
    const key = spellingKey(plain);
    const dictionary = this.dictionaries[spelling];
    const forms: string[] = [];
    if (this.look(key, spelling) === "other") {
      const { alternatives } = this.converter.convertWord(plain.toLowerCase(), spelling === "reformed" ? "toReformed" : "toClassical");
      const converted = alternatives.map(({ form }) => spellingKey(form)).filter((form) => form !== key);
      // Rules can offer several spellings. The ones the dictionary has come first.
      forms.push(...converted.filter((form) => dictionary.has(form)), ...converted.filter((form) => !dictionary.has(form)));
    }
    if (forms.length === 0) {
      forms.push(...dictionary.suggest(key));
    }
    return forms
      .map((form) => (spelling === "reformed" ? form.replace(/եւ/g, "և") : form))
      .map((form) => restoreInnerMarks(plain, preserveCase(plain, form), marks))
      .filter((form, i, all) => form !== word && all.indexOf(form) === i);
  }

  private look(key: string, spelling: Spelling): "correct" | "other" | "wrong" {
    const cacheKey = spelling + key;
    let result = this.results.get(cacheKey);
    if (!result) {
      const other = spelling === "reformed" ? "classical" : "reformed";
      result =
        this.dictionaries[spelling].has(key) || this.isAccepted(key)
          ? "correct"
          : this.dictionaries[other].has(key)
            ? "other"
            : "wrong";
      this.results.set(cacheKey, result);
    }
    return result;
  }

  private isAccepted(key: string): boolean {
    return this.accepted[key] || baseForms(key).regular.some((form) => this.accepted[form]);
  }
}

function isPartOfNumberOrAbbreviation(text: string, span: WordSpan, plain: string): boolean {
  if (plain.length < 2) {
    return true;
  }
  // The ending in 1990-ից, ԱՄՆ-ի and WHO-ն.
  const before = text.slice(Math.max(0, span.start - 3), span.start);
  if (/[0-9A-Za-z%][-֊‑–]?$/.test(before) || (/[Ա-Ֆ][-֊‑]$/.test(before) && plain.length <= 5)) {
    return true;
  }
  // ԱՄՆ, մլրդ, and shortened words such as «անգլ.».
  const isShort = isAllCaps(plain) || /[.․]/.test(text.charAt(span.end));
  return plain.length < 5 && (isShort || !VOWEL.test(plain.toLowerCase()));
}

/** A capital letter inside a sentence, or the usual ending of a surname. */
function isName(text: string, span: WordSpan, plain: string): boolean {
  if (plain.charAt(0) === plain.charAt(0).toLowerCase() || isAllCaps(plain)) {
    return false;
  }
  const before = text.slice(Math.max(0, span.start - 12), span.start);
  const afterInitial = /(?:^|[\s(«])[Ա-Ֆ]ւ?[.․]\s*$/.test(before);
  return SURNAME.test(plain) || afterInitial || (!SENTENCE_START.test(before) && !isArmenianLetter(before.slice(-1)));
}
