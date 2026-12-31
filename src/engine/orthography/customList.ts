export interface CustomPair {
  classical: string;
  reformed: string;
}

const STORAGE_KEY = "armenian-orthography-custom-list";

export function loadCustomList(): CustomPair[] {
  try {
    return readPairs(JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"));
  } catch {
    return [];
  }
}

export function saveCustomList(list: CustomPair[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

/** Adds a pair, replacing earlier pairs that give either word a different counterpart. */
export function upsertCustomPair(list: CustomPair[], pair: CustomPair): CustomPair[] {
  const next = list.filter((item) => !same(item.classical, pair.classical) && !same(item.reformed, pair.reformed));
  next.push(pair);
  return next;
}

export function findCustomConversion(
  list: CustomPair[],
  word: string,
  direction: "toReformed" | "toClassical"
): string | null {
  for (const pair of list) {
    if (direction === "toReformed" && same(pair.classical, word)) {
      return pair.reformed;
    }
    if (direction === "toClassical" && same(pair.reformed, word)) {
      return pair.classical;
    }
  }
  return null;
}

/** One pair per line, classical first, separated by a tab. Opens directly in Excel or Notepad. */
export function exportCustomList(list: CustomPair[]): string {
  return ["classical\treformed", ...list.map((pair) => `${pair.classical}\t${pair.reformed}`)].join("\r\n");
}

/** Reads an exported list. Also accepts pairs separated by a comma, semicolon, colon or =. */
export function importCustomList(text: string): { pairs: CustomPair[]; rejected: number } {
  const pairs: CustomPair[] = [];
  let rejected = 0;
  for (const raw of text.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || /^classical\s*[\t,;:=]\s*reformed$/i.test(line)) {
      continue;
    }
    const parts = line.split(/[\t,;:=]/).map((part) => part.trim().replace(/^"(.*)"$/, "$1"));
    if (parts.length === 2 && isWord(parts[0]) && isWord(parts[1])) {
      pairs.push({ classical: parts[0], reformed: parts[1] });
    } else {
      rejected += 1;
    }
  }
  return { pairs, rejected };
}

/** Conversion works word by word, so an entry must be one Armenian word. */
export function isWord(text: string): boolean {
  return /^[\u0531-\u0556\u0561-\u0587]+$/.test(text);
}

function same(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

function readPairs(value: unknown): CustomPair[] {
  return Array.isArray(value)
    ? value.filter((item): item is CustomPair => Boolean(item && typeof item.classical === "string" && item.classical && typeof item.reformed === "string" && item.reformed))
    : [];
}
