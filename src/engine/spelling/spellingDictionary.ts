interface Suffix {
  flag: number;
  strip: string;
  /** Tested against the end of the word the suffix is added to. */
  condition: RegExp | null;
  /** Flags of the affixes that can follow this suffix. */
  next: FlagSet;
}

interface Header {
  suffixes: Array<[flag: number, strip: string, add: string, condition: string, set: number]>;
  prefixes: Array<[flag: number, add: string]>;
  /** Can be put before any word. */
  beginnings: string[];
  sets: number[][];
  replacements: Array<[string, string]>;
  similar: string[];
}

type FlagSet = Record<number, true>;

/** Lower-case letters, roughly from frequent to rare. */
const ALPHABET = "աեոինրւկտմսլվյգդպհծցբքթշզխղձչջճռօէըժփֆ".split("");
const NONE = 9;

/** The dictionaries store the ligature և as its two letters. */
export const spellingKey = (word: string): string => word.toLowerCase().replace(/և/g, "եւ");

/**
 * Checks words against HySpell's Hunspell dictionary, with the affix rules Hunspell uses:
 * a base word, up to two suffixes, and one prefix. The file is made by scripts/build-spelling.mjs.
 */
export class SpellingDictionary {
  private readonly words = new Map<string, number>();
  private readonly suffixes = new Map<string, Suffix[]>();
  /** Suffixes that can follow another suffix. */
  private readonly outer: FlagSet = {};
  private readonly longest: number = 0;
  private readonly prefixes: Header["prefixes"];
  private readonly beginnings: string[];
  private readonly sets: FlagSet[];
  private readonly replacements: Array<[string, string]>;

  constructor(text: string) {
    const lines = text.split("\n");
    const header = JSON.parse(lines[0]) as Header;
    this.sets = header.sets.map((flags) => {
      const set: FlagSet = {};
      flags.forEach((flag) => (set[flag] = true));
      return set;
    });
    this.prefixes = header.prefixes;
    this.beginnings = header.beginnings;
    for (const [flag, strip, add, condition, set] of header.suffixes) {
      const list = this.suffixes.get(add) ?? [];
      list.push({ flag, strip, condition: condition ? new RegExp(`${condition}$`) : null, next: this.sets[set] });
      this.suffixes.set(add, list);
      this.longest = Math.max(this.longest, add.length);
      header.sets[set].forEach((next) => (this.outer[next] = true));
    }
    const both = header.similar.reduce<Array<[string, string]>>(
      (pairs, [a, b]) => pairs.concat([[a, b], [b, a]]),
      []
    );
    this.replacements = header.replacements.concat(both).filter(isFirst);

    let word = "";
    let set = 0;
    for (let i = 1; i < lines.length; i += 1) {
      const line = lines[i];
      let end = line.length;
      while (end > 1 && line.charCodeAt(end - 1) < 128) end -= 1;
      word = word.slice(0, parseInt(line.charAt(0), 36)) + line.slice(1, end);
      if (end < line.length) {
        set = parseInt(line.slice(end), 36);
      }
      this.words.set(word, set);
    }
  }

  has(word: string): boolean {
    return this.depth(spellingKey(word)) < NONE;
  }

  /** Likely corrections, best first, in lower case and with եւ written as two letters. */
  suggest(word: string, limit = 6): string[] {
    const key = spellingKey(word);
    const found = new Map<string, number>();
    const consider = (candidate: string, cost: number) => {
      const known = found.get(candidate);
      if (candidate === key || (known !== undefined && known <= cost)) {
        return;
      }
      const depth = this.depth(candidate);
      if (depth < NONE) {
        // Among equally close words, a plain word is likelier than one with several affixes.
        found.set(candidate, cost + depth * 0.4);
      }
    };
    const similar = this.replaced(key);
    similar.forEach((candidate) => consider(candidate, 1));
    eachEdit(key, consider);
    if (found.size < 2) {
      for (const candidate of similar) {
        this.replaced(candidate).forEach((next) => consider(next, 4));
      }
    }
    if (found.size === 0 && key.length > 3) {
      for (const candidate of similar) {
        eachEdit(candidate, (next, cost) => consider(next, cost + 3));
      }
    }
    if (found.size === 0 && key.length > 5) {
      this.eachWithoutLetter(key, (candidate) => eachEdit(candidate, (next, cost) => consider(next, cost + 5)));
    }
    for (let i = 2; i <= key.length - 2 && found.size < 3; i += 1) {
      const [left, right] = [key.slice(0, i), key.slice(i)];
      if (this.words.has(left) && this.depth(right) < NONE) {
        found.set(`${left} ${right}`, 6);
      }
    }
    const order: string[] = [];
    found.forEach((_, candidate) => order.push(candidate));
    return order.sort((a, b) => found.get(a)! - found.get(b)! || (a < b ? -1 : 1)).slice(0, limit);
  }

  /** The number of affixes needed to read the word, or NONE. */
  private depth(word: string): number {
    if (this.words.has(word)) {
      return 0;
    }
    const suffixes = this.suffixDepth(word, null);
    if (suffixes < NONE) {
      return suffixes;
    }
    for (const [flag, add] of this.prefixes) {
      if (word.length > add.length && word.slice(0, add.length) === add) {
        const rest = word.slice(add.length);
        const set = this.words.get(rest);
        const found = set !== undefined && this.sets[set][flag] ? 0 : this.suffixDepth(rest, flag);
        if (found < NONE) {
          return found + 1;
        }
      }
    }
    for (const add of this.beginnings) {
      if (word.length > add.length + 2 && word.slice(0, add.length) === add) {
        return this.depth(word.slice(add.length)) + 1;
      }
    }
    return NONE;
  }

  private suffixDepth(word: string, prefix: number | null): number {
    if (this.hasSuffixed(word, prefix, null)) {
      return 1;
    }
    for (let length = Math.min(this.longest, word.length - 1); length > 0; length -= 1) {
      for (const suffix of this.suffixes.get(word.slice(-length)) ?? []) {
        const stem = word.slice(0, -length) + suffix.strip;
        if (this.outer[suffix.flag] && fits(suffix, stem) && this.hasSuffixed(stem, prefix, suffix.flag)) {
          return 2;
        }
      }
    }
    return NONE;
  }

  /** Reads the word as a base word with one suffix, which `outer` must be able to follow. */
  private hasSuffixed(word: string, prefix: number | null, outer: number | null): boolean {
    for (let length = Math.min(this.longest, word.length - 1); length > 0; length -= 1) {
      const suffixes = this.suffixes.get(word.slice(-length));
      if (!suffixes) {
        continue;
      }
      const start = word.slice(0, -length);
      for (const suffix of suffixes) {
        if (outer !== null && !suffix.next[outer]) {
          continue;
        }
        const stem = start + suffix.strip;
        const set = this.words.get(stem);
        if (
          set !== undefined &&
          this.sets[set][suffix.flag] &&
          fits(suffix, stem) &&
          (prefix === null || this.sets[set][prefix] || suffix.next[prefix])
        ) {
          return true;
        }
      }
    }
    return false;
  }

  /** Every way to exchange one group of letters for one that is often confused with it. */
  private replaced(word: string): string[] {
    const results: string[] = [];
    for (const [from, to] of this.replacements) {
      for (let at = word.indexOf(from); at >= 0; at = word.indexOf(from, at + 1)) {
        results.push(word.slice(0, at) + to + word.slice(at + from.length));
      }
    }
    return results;
  }

  private eachWithoutLetter(word: string, visit: (candidate: string) => void): void {
    for (let i = 0; i < word.length; i += 1) {
      visit(word.slice(0, i) + word.slice(i + 1));
    }
  }
}

const fits = (suffix: Suffix, stem: string): boolean => !suffix.condition || suffix.condition.test(stem);

const isFirst = (pair: [string, string], index: number, pairs: Array<[string, string]>): boolean =>
  pairs.every(([from, to], i) => i >= index || from !== pair[0] || to !== pair[1]);

/** Visits every word that is one typing mistake away. */
function eachEdit(word: string, visit: (candidate: string, cost: number) => void): void {
  for (let i = 0; i <= word.length; i += 1) {
    const [start, rest] = [word.slice(0, i), word.slice(i)];
    // The first letter is rarely wrong.
    const extra = i === 0 ? 0.6 : 0;
    if (rest.length > 1 && rest[0] !== rest[1]) {
      visit(start + rest[1] + rest[0] + rest.slice(2), 1.5 + extra);
    }
    if (rest) {
      visit(start + rest.slice(1), (rest[0] === word[i - 1] ? 1.2 : 2) + extra);
    }
    for (const letter of ALPHABET) {
      visit(start + letter + rest, (letter === word[i - 1] ? 1.2 : 1.9) + extra);
      if (rest && letter !== rest[0]) {
        visit(start + letter + rest.slice(1), 2.2 + extra);
      }
    }
  }
}
