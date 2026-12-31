// Turns HySpell's Hunspell dictionaries (MIT) and the words in data/additions into the compact files the spell checker reads.
//
//   npm run spelling
//
// Output, one file per spelling in data/spelling/:
//   line 1   JSON: { suffixes: [flag, strip, add, condition, set][], prefixes: [flag, add][],
//            beginnings: string[], sets: number[][], replacements: [from, to][], similar: string[] }
//   others   the base words in order. Each line leaves out what the word shares with the line before:
//            one character for the shared length (0-9a-z…), the rest of the word, and the number of
//            its set of affix flags in base 36, unless the set is the same as on the line before.
// The ligature և is stored as եւ, so both ways of typing it are the same word.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const root = new URL("../", import.meta.url);
const LETTERS = /^[\u0561-\u0587]+$/;

const normalize = (text) => text.replace(/և/g, "եւ");
const lines = (path) => readFileSync(new URL(path, root), "utf8").replace(/^\uFEFF/, "").split(/\r?\n/);

class FlagSets {
  sets = [];
  numbers = new Map();

  /** The number of a set of flags. Set 0 is the empty one. */
  number(flags) {
    const sorted = [...new Set(flags)].sort((a, b) => a - b);
    const key = sorted.join();
    if (!this.numbers.has(key)) {
      this.numbers.set(key, this.sets.length);
      this.sets.push(sorted);
    }
    return this.numbers.get(key);
  }
}

function readAffixes(path, sets) {
  const suffixes = [];
  const prefixes = [];
  const replacements = [];
  const similar = [];
  let skipped = 0;
  for (const line of lines(path)) {
    const [kind, ...fields] = line.trim().split(/\s+/);
    if (kind === "REP" && fields.length === 2 && fields.every((field) => LETTERS.test(field))) {
      const pair = fields.map(normalize);
      if (pair[0] !== pair[1]) replacements.push(pair);
    } else if (kind === "MAP" && fields[0] && LETTERS.test(fields[0])) {
      similar.push(fields[0]);
    } else if ((kind === "SFX" || kind === "PFX") && fields.length >= 4) {
      const [add, continued = ""] = fields[2].split("/");
      const strip = fields[1] === "0" ? "" : fields[1];
      // Words are split at apostrophes and hyphens before they are checked.
      if (!LETTERS.test(add) || (strip && !LETTERS.test(strip))) {
        skipped += 1;
      } else if (kind === "PFX") {
        prefixes.push([Number(fields[0]), normalize(add)]);
      } else {
        const condition = fields[3] === "." ? "" : fields[3];
        const flags = continued.split(",").filter(Boolean).map(Number);
        suffixes.push([Number(fields[0]), normalize(strip), normalize(add), condition, sets.number(flags)]);
      }
    }
  }
  return { suffixes, prefixes, replacements, similar, skipped };
}

function readWords(path) {
  const words = new Map();
  for (const line of lines(path).slice(1)) {
    const [word, flags = ""] = line.trim().split("/");
    // A few entries are written with a hyphen. Their parts are checked separately.
    for (const part of word.split(/[-֊]/)) {
      if (LETTERS.test(part)) {
        const key = normalize(part);
        words.set(key, [...(words.get(key) ?? []), ...flags.split(",").filter(Boolean).map(Number)]);
      }
    }
  }
  return words;
}

/** Adds the words and endings of data/additions, which borrow their affix flags from known words. */
function readAdditions(path, words, affixes, sets) {
  const flagsOf = (word) => {
    if (!words.has(normalize(word))) throw new Error(`${path}: "${word}" is not in the dictionary`);
    return words.get(normalize(word));
  };
  const known = new Set(words.keys());
  let model = [];
  let added = 0;
  for (const line of lines(path)) {
    const [sign, ...fields] = line.trim().split(/\s+/);
    if (!sign || sign === "#") continue;
    if (sign === "=") {
      model = flagsOf(fields[0]);
    } else if (sign === "+") {
      affixes.beginnings.push(...fields.map(normalize));
    } else if (sign === "~") {
      const [flag, strip, add, next] = fields;
      const flags = next[0] === "=" ? flagsOf(next.slice(1)) : next.split(",").map(Number);
      affixes.suffixes.push([Number(flag), normalize(strip), normalize(add), normalize(strip), sets.number(flags)]);
    } else {
      for (const word of [sign, ...fields].map(normalize)) {
        if (!LETTERS.test(word)) throw new Error(`${path}: "${word}" is not a lower-case Armenian word`);
        if (known.has(word)) continue;
        words.set(word, model);
        added += 1;
      }
    }
  }
  return added;
}

function encode(words) {
  let previous = "";
  let previousSet = 0;
  return words.map(([word, set]) => {
    let shared = 0;
    while (shared < 35 && shared < word.length && word[shared] === previous[shared]) shared += 1;
    const line = shared.toString(36) + word.slice(shared) + (set === previousSet ? "" : set.toString(36));
    previous = word;
    previousSet = set;
    return line;
  });
}

mkdirSync(new URL("data/spelling/", root), { recursive: true });
for (const [name, path] of [["reformed", "data/hyspell/Dictr/hy-r"], ["classical", "data/hyspell/Dictc/hy-c"]]) {
  const sets = new FlagSets();
  sets.number([]);
  const { skipped, ...affixes } = readAffixes(`${path}.aff`, sets);
  const words = readWords(`${path}.dic`);
  affixes.beginnings = [];
  const added = readAdditions(`data/additions/${name}.txt`, words, affixes, sets);
  const numbered = [...words].map(([word, flags]) => [word, sets.number(flags)]).sort(([a], [b]) => (a < b ? -1 : 1));
  const text = [JSON.stringify({ ...affixes, sets: sets.sets }), ...encode(numbered)].join("\n");
  writeFileSync(new URL(`data/spelling/${name}.txt`, root), text);
  const size = (bytes) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  console.log(
    `${name}: ${words.size} base words (${added} added), ${affixes.suffixes.length} suffix rules (${skipped} affixes with apostrophes left out), ` +
      `${size(Buffer.byteLength(text))}, ${size(gzipSync(text).length)} compressed`
  );
}
