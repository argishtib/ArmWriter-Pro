// Builds data/dictionary.txt from the HySpell maps in data/hyspell.
//
// The source maps are 12 MB, mostly words that are spelled the same both ways and
// pairs that appear once per direction. This file stores each fact once:
//   #same         words known to be spelled identically in both systems
//   #pairs        classical word and its reformed spelling, valid in both directions
//   #toReformed   entries that only exist in the classical -> reformed map
//   #toClassical  entries that only exist in the reformed -> classical map, including ambiguous ones
//
// Keys are sorted and front-coded: the first character gives the number of leading
// characters shared with the previous key. Decoder: src/engine/orthography/dictionary.ts.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const COUNT_BASE = 48; // "0"

function readMap(path) {
  const map = new Map();
  const text = readFileSync(resolve(root, path), "utf8").replace(/^\uFEFF/, "");
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const colon = line.indexOf(":");
    if (line.startsWith("//") || colon < 1) continue;
    const key = line.slice(0, colon);
    const value = line.slice(colon + 1).trim();
    if (value && !map.has(key)) map.set(key, value);
  }
  return map;
}

/** Keys are stored with the ligature; եւ and եվ spellings of the same word collapse into it. */
const toKey = (word) => word.replace(/եւ/g, "և");

function normaliseClassicalToReformed(source) {
  const out = new Map();
  for (const [key, value] of source) {
    const word = toKey(key);
    const converted = word.includes("և") ? value.replace(/եւ|եվ/g, "և") : value;
    if (!out.has(word)) out.set(word, converted);
  }
  return out;
}

function normaliseReformedToClassical(source) {
  const out = new Map();
  // First the entries typed with և or եւ, then the եվ spellings that add something new.
  for (const [key, value] of source) {
    const word = toKey(key);
    if (!out.has(word)) out.set(word, value.replace(/եւ/g, "և"));
  }
  for (const key of [...out.keys()]) {
    if (key.includes("եվ") && out.has(key.replace(/եվ/g, "և"))) out.delete(key);
  }
  return out;
}

function sharedPrefix(a, b) {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n] && n < 60) n += 1;
  return n;
}

const count = (n) => String.fromCharCode(COUNT_BASE + n);

function encodeSection(name, entries) {
  const lines = [`#${name}`];
  let previous = "";
  for (const [key, value] of entries.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) {
    const shared = sharedPrefix(previous, key);
    let line = count(shared) + key.slice(shared);
    if (value !== undefined && value !== key) {
      if (/[;(]/.test(value)) {
        line += ":" + value;
      } else {
        const head = sharedPrefix(key, value);
        let tail = 0;
        while (tail < key.length - head && tail < value.length - head && key[key.length - 1 - tail] === value[value.length - 1 - tail]) tail += 1;
        line += "=" + count(head) + count(tail) + value.slice(head, value.length - tail);
      }
    }
    lines.push(line);
    previous = key;
  }
  return lines;
}

export function buildDictionary() {
  const forward = normaliseClassicalToReformed(readMap("data/hyspell/Dictc/CRLexMap.dic"));
  const backward = normaliseReformedToClassical(readMap("data/hyspell/Dictr/RCLexMap.dic"));

  const same = [];
  const pairs = [];
  const toReformed = [];
  const usedBackward = new Set();
  for (const [classical, reformed] of forward) {
    if (backward.get(reformed) === classical) {
      usedBackward.add(reformed);
      if (classical === reformed) same.push([classical]);
      else pairs.push([classical, reformed]);
    } else {
      toReformed.push([classical, reformed]);
    }
  }
  const toClassical = [...backward].filter(([reformed]) => !usedBackward.has(reformed));

  return [
    "#armenian-orthography-dictionary 1",
    "// Derived from the HySpell conversion maps, Copyright (c) 2017 hyspell.com, MIT license.",
    ...encodeSection("same", same),
    ...encodeSection("pairs", pairs),
    ...encodeSection("toReformed", toReformed),
    ...encodeSection("toClassical", toClassical),
    "",
  ].join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const text = buildDictionary();
  writeFileSync(resolve(root, "data/dictionary.txt"), text, "utf8");
  console.log(`data/dictionary.txt: ${(Buffer.byteLength(text) / 1e6).toFixed(2)} MB`);
}
