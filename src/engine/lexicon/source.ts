import { fetchWithTimeout } from "../../fetchTimeout";

export type SourceName = "hyspell" | "wiktionary";

/** As written by scripts/build-lexicon.mjs. */
export type RawSection = [pos: string, definitions: string[], synonyms: string[][]];
export type RawEntry = [title: string | 0, classical: string | 0, sections: RawSection[], related?: string[]];

type FileContent = Record<string, RawEntry>;
/** Reads "hyspell/index.json" and the like. */
export type ReadJson = (path: string) => Promise<unknown>;

const CACHED_FILES = 24;

/** One source, read file by file as words are looked up. */
export class LexiconSource {
  private index: Promise<string[]> | null = null;
  private files: Array<{ number: number; content: Promise<FileContent> }> = [];

  constructor(
    readonly name: SourceName,
    private readonly readJson: ReadJson
  ) {}

  async get(word: string): Promise<RawEntry | null> {
    const index = await this.loadIndex();
    // The index holds the first word of every file: find the last one that is not after `word`.
    let low = 0;
    let high = index.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (index[middle] <= word) low = middle + 1;
      else high = middle;
    }
    if (low === 0) {
      return null;
    }
    const content = await this.loadFile(low - 1);
    return Object.prototype.hasOwnProperty.call(content, word) ? content[word] : null;
  }

  private loadIndex(): Promise<string[]> {
    if (!this.index) {
      const index = this.readJson(`${this.name}/index.json`) as Promise<string[]>;
      this.index = index;
      // A failed download is tried again at the next lookup.
      index.catch(() => (this.index = null));
    }
    return this.index;
  }

  private loadFile(number: number): Promise<FileContent> {
    const known = this.files.filter((file) => file.number === number)[0];
    if (known) {
      return known.content;
    }
    const content = this.readJson(`${this.name}/${number}.json`) as Promise<FileContent>;
    const file = { number, content };
    this.files.push(file);
    if (this.files.length > CACHED_FILES) {
      this.files.shift();
    }
    content.catch(() => (this.files = this.files.filter((item) => item !== file)));
    return content;
  }
}

/** Paths are relative to the page, so the add-in can be hosted in a subfolder. */
export function fetchLexiconJson(path: string): Promise<unknown> {
  const url = `data/lexicon/${path}`;
  return fetchWithTimeout(url).then((response) => {
    if (!response.ok) {
      throw new Error(`${url}: ${response.status}`);
    }
    return response.json();
  });
}
