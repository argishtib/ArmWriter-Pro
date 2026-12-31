import { isWord } from "../orthography/customList";

const STORAGE_KEY = "armwriter-pro-personal-dictionary";

export function loadPersonalWords(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(value) ? value.filter((word): word is string => typeof word === "string" && isWord(word)) : [];
  } catch {
    return [];
  }
}

export function savePersonalWords(words: string[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(words));
}

/** Adds a word unless it is there already in any capitalisation. */
export function addPersonalWord(words: string[], word: string): string[] {
  const known = words.some((item) => item.toLowerCase() === word.toLowerCase());
  return known ? words : words.concat(word).sort((a, b) => a.localeCompare(b, "hy"));
}
