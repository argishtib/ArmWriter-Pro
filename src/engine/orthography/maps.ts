import { fetchWithTimeout } from "../../fetchTimeout";
import { decodeDictionary } from "./dictionary";
import { prepareFlexRules, type FlexRule } from "./flex";

export type FlexMap = Map<string, string>;

export interface DirectionMaps {
  /**
   * Word to its spelling in the other system. Keys use the ligature և, never եւ.
   * Ambiguous words hold several spellings: "անուան (անունին);անվան (անվանելի)".
   */
  lex: Map<string, string>;
  flex: FlexRule[];
}

export interface OrthographyMaps {
  classicalToReformed: DirectionMaps;
  reformedToClassical: DirectionMaps;
}

export interface Spelling {
  form: string;
  /** Short Armenian gloss telling homographs apart, when the dictionary has one. */
  note?: string;
}

const FLAG_DIGITS = /\d+$/;

export function parseSpellings(value: string): Spelling[] {
  if (value.indexOf(";") < 0 && value.indexOf("(") < 0) {
    return [{ form: value }];
  }
  const spellings: Spelling[] = [];
  for (const part of value.split(";")) {
    const match = /^\s*([^(]*?)\s*(?:\((.*)\))?\s*$/.exec(part);
    if (match && match[1] && !spellings.some((item) => item.form === match[1])) {
      spellings.push(match[2] ? { form: match[1], note: match[2] } : { form: match[1] });
    }
  }
  return spellings;
}

export function parseFlexMap(text: string): FlexMap {
  const map: FlexMap = new Map();
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/^\uFEFF/, "").trim();
    const colon = line.indexOf(":");
    if (colon < 1) {
      continue;
    }
    const key = line.slice(0, colon).trim().replace(FLAG_DIGITS, "");
    const value = line.slice(colon + 1).trim().replace(FLAG_DIGITS, "");
    if (!map.has(key)) {
      map.set(key, value);
    }
  }
  return map;
}

export function buildMaps(dictionary: string, forwardFlex: string, backwardFlex: string): OrthographyMaps {
  const { toReformed, toClassical } = decodeDictionary(dictionary);
  return {
    classicalToReformed: { lex: toReformed, flex: prepareFlexRules(parseFlexMap(forwardFlex)) },
    reformedToClassical: { lex: toClassical, flex: prepareFlexRules(parseFlexMap(backwardFlex)) },
  };
}

/** Paths are relative to the page, so the add-in can be hosted in a subfolder. */
export async function loadOrthographyMaps(base = "data/"): Promise<OrthographyMaps> {
  const [dictionary, forwardFlex, backwardFlex] = await Promise.all([
    fetchText(`${base}dictionary.txt`),
    fetchText(`${base}suffixes-to-reformed.txt`),
    fetchText(`${base}suffixes-to-classical.txt`),
  ]);
  return buildMaps(dictionary, forwardFlex, backwardFlex);
}

async function fetchText(url: string): Promise<string> {
  const response = await fetchWithTimeout(url);
  if (!response.ok) {
    throw new Error(`${url}: ${response.status}`);
  }
  return response.text();
}
