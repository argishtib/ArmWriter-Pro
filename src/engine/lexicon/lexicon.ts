import { stripHyphenMarks, stripInnerMarks, wordSpans } from "../armenian";
import type { ConversionDirection, OrthographyConverter } from "../orthography/converter";
import { baseForms, irregularBases } from "./baseForms";
import type { LexiconSource, RawEntry, SourceName } from "./source";

export type DocumentSpelling = "classical" | "reformed";
/** How Dictionary results are written. "document" keeps the spelling of the text. */
export type DictionaryDisplay = "document" | "reformed" | "original";

export interface LexiconWord {
  /** In the spelling chosen for display, or of the document when inserting. */
  text: string;
  note?: string;
  /** The spelling was derived by rules or is ambiguous, so it should be checked. */
  uncertain?: boolean;
}

export interface LexiconSection {
  /** Part of speech, empty when the source does not say. */
  pos: string;
  /** In the spelling of the source. */
  definitions: string[];
  /** One group per meaning. */
  synonyms: LexiconWord[][];
}

export interface LexiconPart {
  source: SourceName;
  /** The word as the source writes it. */
  title: string;
  sections: LexiconSection[];
  related: LexiconWord[];
}

export interface LexiconMatch {
  /** The word in the spelling of the document. */
  word: string;
  reformed: string;
  classical: string;
  parts: LexiconPart[];
}

interface Found {
  source: LexiconSource;
  key: string;
  entry: RawEntry;
}

const MAX_MATCHES = 6;

export const lexiconKey = (word: string): string =>
  stripInnerMarks(stripHyphenMarks(word)).plain.toLowerCase().replace(/եւ/g, "և");

const unique = (list: string[]): string[] => list.filter((item, i) => list.indexOf(item) === i);
const hasContent = (entry: RawEntry): boolean => entry[2].length > 0;

export class Lexicon {
  constructor(
    private readonly converter: OrthographyConverter,
    private readonly sources: LexiconSource[]
  ) {}

  /** All entries for a word in any form and either spelling. The best match comes first. */
  async lookUp(text: string, spelling: DocumentSpelling, display: DictionaryDisplay = "document"): Promise<LexiconMatch[]> {
    const key = lexiconKey(text);
    if (!key) {
      return [];
    }
    const spellings = this.bothSpellings(key);
    const irregular = spellings.reduce<string[]>((all, form) => all.concat(irregularBases(form)), []);

    const direct = await this.find(unique(spellings.concat(irregular)));
    const exact = direct.filter(({ entry }) => hasContent(entry));
    const bases = spellings.map(baseForms);
    const collect = (kind: "regular" | "fallback") =>
      unique(bases.reduce<string[]>((all, forms) => all.concat(forms[kind]), []));

    let inflected = await this.find(collect("regular"));
    if (inflected.length === 0 && (exact.length === 0 || !/^[չկ]/.test(key))) {
      inflected = await this.find(collect("fallback"));
    }
    const useful = inflected.filter(({ entry }) => hasContent(entry));
    if (exact.length + useful.length > 0) {
      const matches = await this.describe(exact, spelling, display);
      const more = (await this.describe(useful, spelling, display)).filter(
        (match) => !matches.some((other) => other.reformed === match.reformed)
      );
      // A base form that both sources know is usually the more common word.
      const known = more.filter(({ parts }) => parts.length > 1);
      return matches.concat(known, more.filter(({ parts }) => parts.length <= 1)).slice(0, MAX_MATCHES);
    }
    // Words that only appear in the synonym lists of others come last.
    return this.describe(direct.length > 0 ? direct : inflected, spelling, display);
  }

  /** Writes a word or phrase in the spelling of the document, for inserting a synonym. */
  inSpelling(text: string, spelling: DocumentSpelling): LexiconWord {
    const converted = this.convertPhrase(text, spelling === "reformed" ? "toReformed" : "toClassical");
    return converted.uncertain ? { text: converted.text, uncertain: true } : { text: converted.text };
  }

  private bothSpellings(key: string): string[] {
    const forms = [key];
    for (const direction of ["toReformed", "toClassical"] as const) {
      forms.push(...this.converter.convertWord(key, direction).alternatives.map(({ form }) => lexiconKey(form)));
    }
    return unique(forms);
  }

  private async find(keys: string[]): Promise<Found[]> {
    const requests: Array<Promise<Found | null>> = [];
    for (const key of keys) {
      for (const source of this.sources) {
        requests.push(source.get(key).then((entry) => entry && { source, key, entry }));
      }
    }
    return (await Promise.all(requests)).filter((found): found is Found => found !== null);
  }

  /** Puts the entries of all sources for the same word together. */
  private async describe(found: Found[], spelling: DocumentSpelling, display: DictionaryDisplay): Promise<LexiconMatch[]> {
    const groups = new Map<string, Found[]>();
    for (const item of found) {
      const reformed = this.reformedKey(item);
      const group = groups.get(reformed);
      if (group) group.push(item);
      else groups.set(reformed, [item]);
    }
    const matches: LexiconMatch[] = [];
    const keys: string[] = [];
    groups.forEach((_, reformed) => keys.push(reformed));
    for (const reformed of keys.slice(0, MAX_MATCHES)) {
      const items = groups.get(reformed)!;
      // The other source may have the same base form in the other spelling.
      const more = await this.find(this.bothSpellings(reformed));
      for (const item of more) {
        const known = items.some((other) => other.source === item.source && other.key === item.key);
        if (!known && this.reformedKey(item) === reformed) {
          items.push(item);
        }
      }
      const order = (item: Found) => this.sources.indexOf(item.source);
      items.sort((a, b) => order(a) - order(b));
      matches.push(this.toMatch(reformed, items, spelling, display));
    }
    return matches;
  }

  private reformedKey({ source, key }: Found): string {
    const { needsReview, suggestion } = this.converter.convertWord(key, "toReformed");
    // Wiktionary's headwords are nearly always in reformed spelling already.
    return source.name === "wiktionary" && needsReview ? key : lexiconKey(suggestion);
  }

  private toMatch(reformed: string, items: Found[], spelling: DocumentSpelling, display: DictionaryDisplay): LexiconMatch {
    const titleOf = (item: Found) => item.entry[0] || item.key;
    const wiktionary = items.filter(({ source }) => source.name === "wiktionary")[0];
    const hyspell = items.filter(({ source }) => source.name === "hyspell")[0];
    const reformedTitle = wiktionary ? titleOf(wiktionary) : reformed;
    // Some classical spellings in Wiktionary are cut short, so they are only used for unknown words.
    const converted = this.converter.convertWord(reformedTitle, "toClassical");
    const listed = wiktionary && converted.needsReview ? wiktionary.entry[1] : 0;
    const classicalTitle = hyspell ? titleOf(hyspell) : listed || converted.suggestion;
    const shown: DocumentSpelling | null =
      display === "original" ? null : display === "reformed" ? "reformed" : spelling;
    return {
      word: shown === null ? (hyspell ? classicalTitle : reformedTitle) : shown === "classical" ? classicalTitle : reformedTitle,
      reformed: reformedTitle,
      classical: classicalTitle,
      parts: items.map((item) => {
        const respell = (word: string) => (shown === null ? this.originalWord(word) : this.respell(word, item.source.name, shown));
        return {
          source: item.source.name,
          title: titleOf(item),
          sections: item.entry[2].map(([pos, definitions, synonyms]) => ({
            pos,
            definitions:
              display === "reformed" ? definitions.map((text) => this.convertPhrase(text, "toReformed").text) : definitions,
            synonyms: synonyms.map((group) => group.map(respell)),
          })),
          related: (item.entry[3] ?? []).map(respell),
        };
      }),
    };
  }

  /** The synonym or related word as the source wrote it. */
  private originalWord(item: string): LexiconWord {
    const [text, note] = item.split("|");
    return note ? { text, note } : { text };
  }

  /** Writes a word or phrase of a source in the requested spelling. */
  private respell(item: string, source: SourceName, spelling: DocumentSpelling): LexiconWord {
    const original = this.originalWord(item);
    const written: DocumentSpelling = source === "hyspell" ? "classical" : "reformed";
    if (written === spelling) {
      return original;
    }
    const converted = this.convertPhrase(original.text, spelling === "reformed" ? "toReformed" : "toClassical");
    const word: LexiconWord = { text: converted.text };
    if (original.note) word.note = original.note;
    if (converted.uncertain) word.uncertain = true;
    return word;
  }

  /** Converts every Armenian word in a phrase, and keeps the punctuation around them. */
  private convertPhrase(text: string, direction: ConversionDirection): { text: string; uncertain: boolean } {
    let result = "";
    let at = 0;
    let uncertain = false;
    for (const span of wordSpans(text)) {
      const candidate = this.converter.convertWord(span.word, direction);
      uncertain = uncertain || candidate.needsReview;
      result += text.slice(at, span.start) + candidate.suggestion;
      at = span.end;
    }
    return { text: result + text.slice(at), uncertain };
  }
}
