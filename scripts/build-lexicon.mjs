// Builds data/lexicon from two sources, kept apart because their licenses differ:
//   hyspell     data/hyspell/SmallArmDic.txt (MIT)
//   wiktionary  the Armenian Wiktionary download (CC BY-SA 4.0), fetched once into node_modules/.cache
//
// Usage: npm run lexicon            build both
//        npm run lexicon -- hyspell build one source only
//
// Output per source: alphabetical files of similar size (0.json, 1.json, ...) and index.json,
// the first word of each file.
//   { key: [title, classical spelling or 0, sections, related words] }
//   section: [part of speech, definitions, synonym groups]
// Words, definitions and synonyms are plain strings. A synonym can be "word|note".
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { StringDecoder } from "node:string_decoder";
import { fileURLToPath } from "node:url";
import unbzip2 from "unbzip2-stream";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DUMP_URL = "https://dumps.wikimedia.org/hywiktionary/latest/hywiktionary-latest-pages-articles.xml.bz2";
const DUMP_FILE = resolve(root, "node_modules/.cache/hywiktionary.xml.bz2");
const SHARD_LIMIT = 70000; // characters

const LETTERS = "\u0531-\u0556\u0561-\u0587";
const WORD = new RegExp(`^[${LETTERS}]+(?:-[${LETTERS}]+)*$`);
const MAX_SYNONYM = 40;
const MAX_DEFINITION = 320;

export const toKey = (word) => word.toLowerCase().replace(/եւ/g, "և");

/* Synonym lists, shared by both sources */

/** Splits at commas and semicolons that are not inside parentheses. */
function splitList(text) {
  const parts = [];
  let depth = 0;
  let current = "";
  for (const ch of text) {
    if (ch === "(") depth += 1;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if (depth === 0 && /[,;՝։:]/.test(ch)) {
      parts.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
}

/** "գեղուն(ի)" stands for two words, "գեշ(ա)նալ" too. */
function expandOptional(word) {
  const match = /^(.*[^\s(])\(([^\s()]{1,3})\)(.*)$/.exec(word);
  return match ? [match[1] + match[3], match[1] + match[2] + match[3]] : [word];
}

export function parseSynonyms(text, self) {
  const found = [];
  for (const part of splitList(text)) {
    let notes = [];
    const bare = part
      .replace(/^տե[՛'’´]?ս[՛'’´]?(?:\s+նաև)?\s+/i, "")
      .replace(/(^|\s)\(([^()]*)\)(?=\s|$)/g, (_, before, note) => {
        // A lone number points at a meaning of another entry, a lone letter is the article.
        if (!/^\d+$|^[ըն]$/.test(note.trim())) notes.push(note.trim());
        return before;
      })
      .replace(/[.․…]+$/, "")
      .replace(/\s+/g, " ")
      .trim();
    notes = notes.filter(Boolean);
    for (const word of expandOptional(bare)) {
      const valid = word.length > 1 && word.length <= MAX_SYNONYM && word.split(" ").every((item) => WORD.test(item));
      if (valid && toKey(word) !== toKey(self) && !found.some((item) => item.split("|")[0] === word)) {
        found.push(notes.length > 0 ? `${word}|${notes.join(", ")}` : word);
      }
    }
  }
  return found;
}

/* HySpell */

const HYSPELL_POS = {
  գ: "noun", ած: "adj", նրգ: "vt", նրզ: "vt", ն: "vt", չզ: "vi", մկ: "adv", օտր: "foreign",
  նխ: "prep", շղ: "conj", ձյն: "interj", դեր: "pron",
};
const POS_NAMES = Object.keys(HYSPELL_POS).sort((a, b) => b.length - a.length).join("|");

export function parseHySpell(text) {
  const entries = [];
  const line = new RegExp(`^(\\S+)\\s+(${POS_NAMES})[.,․]\\s*(.*)$`);
  const inner = new RegExp(`(?:^|[;։,]?\\s+)(${POS_NAMES})[.․]\\s+`);
  for (const raw of text.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const match = raw.startsWith("//") ? null : line.exec(raw.trim());
    if (!match || !WORD.test(match[1])) continue;
    const [, title, pos, rest] = match;
    const parts = [pos, ...rest.split(inner)];
    // "word գ. ած. ժլատ": the first label has no text of its own.
    const texts = [parts[1], ...parts.slice(3).filter((_, i) => i % 2 === 0)];
    const labels = [parts[0], ...parts.slice(2).filter((_, i) => i % 2 === 0)];
    const sections = [];
    labels.forEach((label, i) => {
      const definition = (texts[i] ?? "").replace(/[\s;,։՚]+$/, "").trim();
      if (!definition) return;
      const synonyms = parseSynonyms(definition, title).filter((item) => !item.split("|")[0].includes(" "));
      const onlyWords = splitList(definition).every((part) => WORD.test(part));
      sections.push([HYSPELL_POS[label], onlyWords ? [] : [definition], synonyms.length > 0 ? [synonyms] : []]);
    });
    if (sections.some(([, definitions, synonyms]) => definitions.length + synonyms.length > 0)) {
      entries.push({ title, classical: 0, sections });
    }
  }
  return entries;
}

/* Wiktionary */

const WIKTIONARY_POS = {
  գո: "noun", գոյ: "noun", գ: "noun", ած: "adj", բայ: "verb", նբ: "vt", չբ: "vi", կր: "vp", հատ: "name", մակ: "adv", մկբ: "adv",
  հպվ: "abbr", հպբ: "abbr", ձա: "interj", թվ: "num", դեր: "pron", կապ: "prep", շաղ: "conj", եղբ: "modal", մաս: "part",
};
const HEADING_POS = { Գոյական: "noun", Ածական: "adj", Բայ: "verb", Մակբայ: "adv", Բացատրություն: "", Ձայնարկություն: "interj" };
const EXAMPLE = /^(օրն|օրինակ|Հեղինակ|հեղինակ)$/;
/** Dialect labels are built by a script on the site, so they have no text to read. */
const FIXED_LABELS = { բրբռ: "բարբառային", բրբ: "բարբառային" };

/** Reads the text behind label templates such as {{փխբ}}: "փոխաբերական". */
export function readLabels(templates) {
  const labels = { ...FIXED_LABELS };
  const read = (name, depth = 0) => {
    const text = templates[name];
    if (text === undefined || depth > 3) return undefined;
    const redirect = /^#\S+\s*\[\[[^:\]]*:([^\]]+)\]\]/.exec(text.trim());
    if (redirect) return read(redirect[1].trim(), depth + 1);
    return /<span title="([^"{]+)"/.exec(text)?.[1].trim();
  };
  for (const name of Object.keys(templates)) {
    const label = labels[name] ?? read(name);
    if (label) labels[name] = label;
  }
  return labels;
}

export function cleanWikitext(source, labels, unknown = new Map()) {
  let text = source
    .replace(/<!--[\s\S]*?-->|<!--.*$|={3,}.*$/g, "")
    .replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, "");
  // Templates are resolved from the inside out.
  for (let i = 0; i < 8 && text.includes("{{"); i += 1) {
    text = text.replace(/\{\{([^{}]*)\}\}/g, (_, body) => {
      const [name, ...args] = body.split("|").map((part) => part.trim());
      if (name === "ընդգծել") return args[0] ?? "";
      if (EXAMPLE.test(name)) return " ";
      const label = labels[name];
      if (label) return ` (${label}) `;
      unknown.set(name, (unknown.get(name) ?? 0) + 1);
      return " ";
    });
  }
  return text
    .replace(/\{\{.*$/, "")
    .replace(/\[\[(?:Պատկեր|Կատեգորիա|File|Image|Category):[^\]]*\]\]/gi, "")
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/\[https?:\S+\s*([^\]]*)\]/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/'{2,}/g, "")
    .replace(/&nbsp;|\u00A0/g, " ")
    .replace(/[\[\]{}]/g, "")
    .replace(/\s+/g, " ")
    .replace(/\(\s*\)/g, "")
    .replace(/\(\s*\(([^()]*)\)\s*\)/g, (_, label) => `(${labels[label.replace(/\.$/, "")] ?? label})`)
    .replace(/\s+([,;։:.)])/g, "$1")
    .replace(/\)\s*:\s*/g, ") ")
    .trim();
}

function shorten(text) {
  if (text.length <= MAX_DEFINITION) return text;
  const cut = text.slice(0, MAX_DEFINITION);
  const end = cut.lastIndexOf("։");
  return end > 80 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}

/** Returns null for pages that are not single Armenian words with some content. */
export function parseWiktionaryPage(title, source, labels, unknown) {
  if (!WORD.test(title)) return null;
  const start = source.search(/\{\{-hy-\}\}/);
  if (start < 0) return null;
  let text = source.slice(start + 8);
  const nextLanguage = text.search(/\{\{-(?!hy-)[a-z]{2,4}-\}\}/);
  if (nextLanguage >= 0) text = text.slice(0, nextLanguage);

  const sections = [];
  let section = null;
  let part = "";
  const open = (pos) => {
    section = [pos, [], []];
    sections.push(section);
    part = "definitions";
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const pos = /^\{\{-hy-\s*([^}|\s\-–֊]*)[^}]*\}\}/.exec(line);
    const heading = /^=+\s*(.*?)\s*=+$/.exec(line);
    if (pos && !line.startsWith("{{-hy-}}")) {
      open(WIKTIONARY_POS[pos[1]] ?? "");
    } else if (heading) {
      const name = heading[1];
      if (/^Հոմանիշ/.test(name)) part = "synonyms";
      else if (HEADING_POS[name] !== undefined) open(HEADING_POS[name]);
      else part = "";
    } else if (/^\{\{(trans-top|translation-top|der-top)/.test(line)) {
      part = "";
    } else if (part && /^#(?![#:*])/.test(line)) {
      if (!section) open("");
      const content = cleanWikitext(line.replace(/^#+\s*/, ""), labels, unknown);
      if (!/[\u0561-\u0587]/.test(content.replace(/\([^)]*\)/g, ""))) continue;
      if (part === "synonyms") {
        const group = parseSynonyms(content, title);
        if (group.length > 0) section[2].push(group);
      } else {
        section[1].push(shorten(content));
      }
    }
  }
  const useful = sections.filter(([, definitions, synonyms]) => definitions.length + synonyms.length > 0);
  if (useful.length === 0) return null;
  const why = /\{\{why\|\s*([^}|]*?)\s*[|}]/.exec(text)?.[1] ?? "";
  return { title, classical: WORD.test(why) && why !== title ? why : 0, sections: useful };
}

/* Output */

/** If A lists B as a synonym, B gets A as a related word, unless B lists it already. */
export function addRelated(entries) {
  const byKey = new Map();
  for (const entry of entries) {
    const key = toKey(entry.title);
    const known = byKey.get(key);
    if (known) known.sections.push(...entry.sections);
    else byKey.set(key, { ...entry, sections: [...entry.sections], related: new Set() });
  }
  const own = (entry) => new Set(entry.sections.flatMap((section) => section[2].flat()).map((item) => toKey(item.split("|")[0])));
  for (const [key, entry] of [...byKey]) {
    for (const synonym of own(entry)) {
      if (synonym.includes(" ")) continue;
      let target = byKey.get(synonym);
      if (!target) {
        target = { title: synonym, classical: 0, sections: [], related: new Set() };
        byKey.set(synonym, target);
      }
      if (synonym !== key) target.related.add(entry.title);
    }
  }
  for (const entry of byKey.values()) {
    const listed = own(entry);
    entry.related = [...entry.related].filter((word) => !listed.has(toKey(word))).sort((a, b) => a.localeCompare(b, "hy")).slice(0, 60);
  }
  return byKey;
}

/** Cuts the alphabetical list into files of similar size. Each file is known by its first word. */
export function makeShards(byKey) {
  const lines = [...byKey]
    .filter(([, entry]) => entry.sections.length + entry.related.length > 0)
    .map(([key, entry]) => {
      const value = [entry.title === key ? 0 : entry.title, entry.classical, entry.sections];
      if (entry.related.length > 0) value.push(entry.related);
      return [key, `${JSON.stringify(key)}:${JSON.stringify(value)}`];
    })
    .sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const shards = new Map();
  let first = "";
  let group = [];
  let size = 0;
  const close = () => {
    if (group.length > 0) shards.set(first, `{${group.join(",\n")}}`);
    group = [];
    size = 0;
  };
  for (const [key, line] of lines) {
    if (size + line.length > SHARD_LIMIT) close();
    if (group.length === 0) first = key;
    group.push(line);
    size += line.length;
  }
  close();
  return shards;
}

const LICENSE_NOTES = {
  hyspell: `Made from SmallArmDic.txt of the HySpell project, https://github.com/hyspell
MIT License. The full text is in licenses/ of the add-in's source.
`,
  wiktionary: `Made from the Armenian Wiktionary, https://hy.wiktionary.org, by its contributors.
The page of each word, with its list of authors, is https://hy.wiktionary.org/wiki/WORD
License: Creative Commons Attribution-ShareAlike 4.0, https://creativecommons.org/licenses/by-sa/4.0/

Changes: only Armenian words are kept, and of those only the part of speech, definitions,
synonyms and classical spelling. Quotations are left out and long definitions are shortened.
Reverse synonym links ("related words") are added. These changed files are offered under the
same license.
`,
};

/** 25 entries per source, picked at even distances, for a fluent reader to check. */
function writeSample(name, counts, entries) {
  const sorted = [...entries].sort((a, b) => (a.title < b.title ? -1 : 1));
  const lines = Array.from({ length: 25 }, (_, i) => sorted[Math.floor(((i + 0.37) * sorted.length) / 25)]).map((entry) => {
    const parts = entry.sections.map(([pos, definitions, synonyms]) => {
      const text = definitions.map((definition, i) => `${i + 1}) ${definition}`).join(" ");
      const same = synonyms.map((group) => group.join(", ").replace(/\|([^,]*)/g, " ($1)")).join("; ");
      return [pos && `[${pos}]`, text, same && `Synonyms: ${same}`].filter(Boolean).join(" ");
    });
    if (entry.related.length > 0) parts.push(`Related: ${entry.related.slice(0, 8).join(", ")}`);
    return `- **${entry.title}** ${parts.join(" / ")}`;
  });
  const numbers = Object.entries(counts).slice(1).map(([key, value]) => `${key} ${value.toLocaleString("en")}`).join(", ");
  mkdirSync(resolve(root, "docs"), { recursive: true });
  writeFileSync(resolve(root, `docs/lexicon-sample-${name}.md`), `# ${name}\n\n${numbers}\n\n${lines.join("\n")}\n`, "utf8");
}

function writeSource(name, entries) {
  const byKey = addRelated(entries);
  const shards = makeShards(byKey);
  const folder = resolve(root, "data/lexicon", name);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  let bytes = 0;
  let largest = 0;
  [...shards.values()].forEach((text, i) => {
    writeFileSync(resolve(folder, `${i}.json`), text, "utf8");
    bytes += Buffer.byteLength(text);
    largest = Math.max(largest, Buffer.byteLength(text));
  });
  writeFileSync(resolve(folder, "index.json"), JSON.stringify([...shards.keys()]), "utf8");
  writeFileSync(resolve(folder, "LICENSE.txt"), LICENSE_NOTES[name], "utf8");
  const all = [...byKey.values()];
  const withContent = all.filter((entry) => entry.sections.length > 0);
  const counts = {
    source: name,
    words: withContent.length,
    withDefinition: withContent.filter((entry) => entry.sections.some((section) => section[1].length > 0)).length,
    definitions: withContent.reduce((sum, entry) => sum + entry.sections.reduce((n, section) => n + section[1].length, 0), 0),
    withSynonyms: withContent.filter((entry) => entry.sections.some((section) => section[2].length > 0)).length,
    synonyms: withContent.reduce((sum, entry) => sum + entry.sections.reduce((n, section) => n + section[2].flat().length, 0), 0),
    relatedOnly: all.filter((entry) => entry.sections.length === 0 && entry.related.length > 0).length,
    files: shards.size,
    megabytes: +(bytes / 1e6).toFixed(1),
    largestFileKB: Math.round(largest / 1000),
  };
  writeSample(name, counts, withContent);
  return counts;
}

/* Reading the Wiktionary download */

async function download() {
  if (existsSync(DUMP_FILE)) return;
  console.log(`Downloading ${DUMP_URL}`);
  const response = await fetch(DUMP_URL, { headers: { "User-Agent": "armenian-orthography-word-addin (dictionary build)" } });
  if (!response.ok) throw new Error(`Wiktionary download: ${response.status}`);
  mkdirSync(dirname(DUMP_FILE), { recursive: true });
  await pipeline(Readable.fromWeb(response.body), createWriteStream(`${DUMP_FILE}.part`));
  renameSync(`${DUMP_FILE}.part`, DUMP_FILE);
}

const decode = (text) => text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

async function readDump() {
  const pages = [];
  const templates = {};
  const decoder = new StringDecoder("utf8");
  let buffer = "";
  for await (const chunk of new Readable().wrap(createReadStream(DUMP_FILE).pipe(unbzip2()))) {
    buffer += decoder.write(chunk);
    let from = 0;
    for (let end = buffer.indexOf("</page>"); end >= 0; end = buffer.indexOf("</page>", from)) {
      const page = buffer.slice(from, end);
      from = end + 7;
      const space = /<ns>(\d+)<\/ns>/.exec(page)?.[1];
      if (space !== "0" && space !== "10") continue;
      const title = decode(/<title>([^<]*)/.exec(page)[1]);
      const text = decode(/<text[^>]*>([\s\S]*?)<\/text>/.exec(page)?.[1] ?? "");
      if (space === "10") templates[title.slice(title.indexOf(":") + 1)] = text;
      else if (text.includes("{{-hy-}}")) pages.push([title, text]);
    }
    buffer = buffer.slice(from);
  }
  return { pages, templates };
}

async function buildWiktionary() {
  await download();
  const { pages, templates } = await readDump();
  const labels = readLabels(templates);
  const unknown = new Map();
  const entries = pages.map(([title, text]) => parseWiktionaryPage(title, text, labels, unknown)).filter(Boolean);
  const skipped = [...unknown].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([name, n]) => `${name} ${n}`);
  console.log(`Templates left out: ${skipped.join(", ")}`);
  return writeSource("wiktionary", entries);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const only = process.argv[2];
  if (only !== "wiktionary") {
    console.log(writeSource("hyspell", parseHySpell(readFileSync(resolve(root, "data/hyspell/SmallArmDic.txt"), "utf8"))));
  }
  if (only !== "hyspell") {
    console.log(await buildWiktionary());
  }
}
