/** Decoder for data/dictionary.txt. The format is described in scripts/build-dictionary.mjs. */
export interface DecodedDictionary {
  toReformed: Map<string, string>;
  toClassical: Map<string, string>;
}

const COUNT_BASE = 48;

export function decodeDictionary(text: string): DecodedDictionary {
  const toReformed = new Map<string, string>();
  const toClassical = new Map<string, string>();
  let section = "";
  let previous = "";

  for (const line of text.split("\n")) {
    if (!line || line.charAt(0) === "/") {
      continue;
    }
    if (line.charAt(0) === "#") {
      section = line.slice(1).trim();
      previous = "";
      continue;
    }
    const mark = findValueMark(line);
    const key = previous.slice(0, line.charCodeAt(0) - COUNT_BASE) + line.slice(1, mark);
    previous = key;
    const value = mark === line.length ? key : decodeValue(key, line, mark);

    if (section !== "toClassical") {
      toReformed.set(key, value);
    }
    if (section === "same" || section === "pairs") {
      toClassical.set(value, key);
    } else if (section === "toClassical") {
      toClassical.set(key, value);
    }
  }

  if (toReformed.size === 0 || toClassical.size === 0) {
    throw new Error("The dictionary file is empty or damaged.");
  }
  return { toReformed, toClassical };
}

function findValueMark(line: string): number {
  // Position 0 is the prefix count, which may itself be "=" or ":".
  for (let i = 1; i < line.length; i += 1) {
    const code = line.charCodeAt(i);
    if (code === 61 || code === 58) {
      return i;
    }
  }
  return line.length;
}

function decodeValue(key: string, line: string, mark: number): string {
  if (line.charAt(mark) === ":") {
    return line.slice(mark + 1);
  }
  const head = line.charCodeAt(mark + 1) - COUNT_BASE;
  const tail = line.charCodeAt(mark + 2) - COUNT_BASE;
  return key.slice(0, head) + line.slice(mark + 3) + key.slice(key.length - tail);
}
