import { detectSpelling, hasArmenian } from "../engine/armenian";
import {
  lexiconKey,
  type DocumentSpelling,
  type Lexicon,
  type LexiconMatch,
  type LexiconPart,
  type LexiconWord,
} from "../engine/lexicon/lexicon";
import { readDocumentText } from "../word/document";
import { captureWord, releaseWord, replaceCapturedWord, type CapturedWord } from "../word/wordAtCursor";
import { add, addButton, addLink, byId, onClick } from "./dom";
import { t, type TextKey } from "./i18n";
import { nayiriByValue, nayiriSearchUrl, openNayiriSearch } from "./nayiri";
import { speakWord } from "./voice";

/** Runs one operation at a time and shows the lines it returns as the status. */
type Perform = (work: () => Promise<string[]>) => Promise<void>;

interface View {
  word: string;
  matches: LexiconMatch[];
  nayiriUrl?: string;
}

const SHOWN_DEFINITIONS = 6;
const SHOWN_WORDS = 40;
const SHOWN_RELATED = 12;

const HYSPELL_URL = "https://github.com/hyspell/HySpell_3.0.1";
const LICENSE_URL = "https://creativecommons.org/licenses/by-sa/4.0/";
const DICTIONARY_CHOICE_KEY = "armenian-orthography-dictionary";
/** The first book prints classical spelling, the other two reformed. */
const NAYIRI: Array<{ id: number; label: TextKey; spelling: DocumentSpelling }> = [
  { id: 6, label: "malkhasiants", spelling: "classical" },
  { id: 24, label: "aghayan", spelling: "reformed" },
  { id: 25, label: "sukiasyan", spelling: "reformed" },
];

let lexicon: Lexicon | null = null;
let perform: Perform;
let ensureConverter: (() => Promise<unknown>) | null = null;
let view: View | null = null;
let history: string[] = [];
let spelling: DocumentSpelling = "reformed";
/** The word in the document that ⇄ replaces. Clicking elsewhere does not change it. */
let target: CapturedWord | null = null;
/** The word as it was looked up, when it was not in its base form. */
let inflected: string | null = null;
/** The word was found in the document, but its place could not be determined. */
let fixed = false;

export function bindDictionary(run: Perform, ensure?: () => Promise<unknown>): void {
  perform = run;
  ensureConverter = ensure ?? null;
  rememberDictionaryChoice();
  byId("search-input").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      void searchTyped();
    }
  });
  onClick("search-back", () => {
    const previous = history.pop();
    if (previous) {
      void perform(() => show(previous));
    }
  });
}

export function setDictionaryLexicon(source: Lexicon): void {
  lexicon = source;
}

/** Lets go of the remembered document word when the pane closes. */
export async function closeDictionary(): Promise<void> {
  await setTarget(null);
}

export function lookUpInDocument(): Promise<void> {
  return perform(async () => {
    if (ensureConverter) {
      await ensureConverter();
    }
    const found = await captureWord();
    if (!found) {
      return [t("noWord")];
    }
    await setTarget(found.captured);
    history = [];
    fixed = !found.captured;
    await readSpelling(found.word);
    byId<HTMLInputElement>("search-input").value = found.word;
    const status = await show(found.word);
    const first = view?.matches[0];
    const key = lexiconKey(found.word);
    const isBase = !first || lexiconKey(first.reformed) === key || lexiconKey(first.classical) === key;
    inflected = isBase ? null : found.word;
    return status;
  });
}

function searchTyped(): Promise<void> {
  return perform(async () => {
    if (ensureConverter) {
      await ensureConverter();
    }
    const word = byId<HTMLInputElement>("search-input").value.trim();
    if (!hasArmenian(word)) {
      return [t("noWord")];
    }
    await setTarget(null);
    history = [];
    await readSpelling(word);
    return show(word);
  });
}

function follow(word: string): void {
  void perform(async () => {
    if (view) {
      history.push(view.word);
    }
    return show(word);
  });
}

async function setTarget(next: CapturedWord | null): Promise<void> {
  const previous = target;
  target = next;
  inflected = null;
  fixed = false;
  if (previous) {
    await releaseWord(previous);
  }
}

/** Synonyms are shown in the spelling of the document, or of the word if there is no other text. */
async function readSpelling(word: string): Promise<void> {
  const text = await readDocumentText();
  spelling = detectSpelling(hasArmenian(text) ? text : word);
}

async function show(word: string): Promise<string[]> {
  if (!lexicon) {
    return [t("loading")];
  }
  const nayiri = nayiriByValue(byId<HTMLSelectElement>("dictionary-choice").value);
  if (nayiri) {
    const query = lexicon.inSpelling(word, nayiri.spelling).text;
    const nayiriUrl = nayiriSearchUrl(nayiri.id, query);
    view = { word, matches: [], nayiriUrl };
    openNayiriSearch(nayiriUrl);
    renderDictionary();
    window.scrollTo(0, 0);
    return [t("nayiriOpened", { word: query })];
  }
  view = { word, matches: await lexicon.lookUp(word, spelling, displayMode()) };
  renderDictionary();
  window.scrollTo(0, 0);
  return [t(view.matches.length > 0 ? "found" : "notFound", { word })];
}

/** Looks the current word up again after the New Orthography setting changes. */
export function refreshDictionary(): void {
  if (!lexicon || !perform) {
    return;
  }
  if (!view) {
    renderDictionary();
    return;
  }
  void perform(() => show(view!.word));
}

function displayMode(): "reformed" | "original" {
  return byId<HTMLInputElement>("dict-new-orthography").checked ? "reformed" : "original";
}

function rememberDictionaryChoice(): void {
  const list = byId<HTMLSelectElement>("dictionary-choice");
  try {
    const saved = localStorage.getItem(DICTIONARY_CHOICE_KEY);
    if (Array.from(list.options).some((option) => option.value === saved)) {
      list.value = saved as string;
    }
  } catch {
    // Keep the first choice if the saved one cannot be read.
  }
  list.addEventListener("change", () => {
    try {
      localStorage.setItem(DICTIONARY_CHOICE_KEY, list.value);
    } catch {
      // The choice still applies until the pane is closed.
    }
    if (view) {
      void perform(() => show(view!.word));
    }
  });
}

function swap(word: LexiconWord): void {
  void perform(async () => {
    if (!target) {
      return [t("swapLost")];
    }
    const from = target.word;
    if (!lexicon) {
      return [t("swapLost")];
    }
    const placed = lexicon.inSpelling(word.text, spelling);
    const outcome = await replaceCapturedWord(target, placed.text);
    if (outcome !== "replaced") {
      return [outcome === "changed" ? t("swapLost") : t("swapFailed", { word: from })];
    }
    renderDictionary();
    const lines = [t("swapped", { from, to: target.word })];
    if (inflected) lines.push(t("swapEnding", { word: inflected }));
    if (word.uncertain || placed.uncertain) lines.push(t("swapSpelling"));
    return lines;
  });
}

/* Results */

export function renderDictionary(): void {
  const results = byId("search-results");
  results.textContent = "";
  byId("search-back").hidden = history.length === 0;
  if (!view) {
    return;
  }
  const { word, matches, nayiriUrl } = view;
  if (nayiriUrl) {
    const card = add(results, "section", "", "card");
    add(card, "p", t("nayiriOpened", { word }), "context");
    return;
  }
  if ((target || fixed) && matches.length > 0) {
    const hint = target ? t("swapHint", { word: target.word }) : t("noSwap");
    add(add(results, "section", "", "card target"), "p", hint, "hint");
  }
  matches.forEach((match, i) => renderMatch(results, match, i === 0));
  if (matches.length === 0) {
    add(add(results, "section", "", "card"), "p", t("notFound", { word }), "context");
  }
  renderNayiri(results, word, matches[0]);
}

function renderMatch(results: HTMLElement, match: LexiconMatch, open: boolean): void {
  const card = add(results, "section", "", "card entry");
  const heading = add(card, "h2", match.word);
  const other = lexiconKey(match.word) === lexiconKey(match.reformed) ? match.classical : match.reformed;
  if (lexiconKey(other) !== lexiconKey(match.word)) {
    add(heading, "small", ` ${other}`);
  }
  addButton(card, t("speak"), () => speakWord(match.word), "speak");
  const renderParts = () => {
    // After following a synonym, the word it leads to can be inserted as well.
    if (history.length > 0 && target && lexiconKey(target.word) !== lexiconKey(match.word)) {
      renderWords(card, [{ text: match.word }], 1, false);
    }
    match.parts.forEach((part) => renderPart(card, part));
  };
  if (open) {
    renderParts();
    return;
  }
  const button = addButton(card, t("showEntry"), () => {
    card.removeChild(button);
    renderParts();
  }, "link fold");
}

function renderPart(card: HTMLElement, part: LexiconPart): void {
  const block = add(card, "div", "", "part");
  for (const { pos, definitions, synonyms } of part.sections) {
    if (pos) {
      add(block, "p", t(`pos_${pos}` as TextKey), "pos");
    }
    if (definitions.length > 0) {
      const list = add(block, "ol", "", definitions.length === 1 ? "single" : "");
      const addItems = (items: string[]) => items.forEach((text) => renderDefinition(add(list, "li"), text));
      addItems(definitions.slice(0, SHOWN_DEFINITIONS));
      addMore(block, definitions.length, SHOWN_DEFINITIONS, () => addItems(definitions.slice(SHOWN_DEFINITIONS)));
    }
    if (synonyms.length > 0) {
      add(block, "h3", t("synonyms"));
      synonyms.forEach((group) => renderWords(block, group, SHOWN_WORDS));
    }
  }
  if (part.related.length > 0) {
    add(block, "h3", t("related"));
    renderWords(block, part.related, SHOWN_RELATED);
  }
  const source = add(block, "p", `${t("source")}: `, "source");
  if (part.source === "wiktionary") {
    addLink(source, `${t("wiktionary")}, ${part.title}`, `https://hy.wiktionary.org/wiki/${encodeURIComponent(part.title)}`);
    source.appendChild(document.createTextNode(" · "));
    addLink(source, "CC BY-SA 4.0", LICENSE_URL);
  } else {
    addLink(source, `HySpell, ${part.title}`, HYSPELL_URL);
    source.appendChild(document.createTextNode(" · MIT"));
  }
}

/** Makes the word in «տե՛ս …» and «նույնն է՝ …» clickable. */
function renderDefinition(item: HTMLElement, text: string): void {
  const reference = /((?:^|\s)(?:[Տտ]ե[՛'’´]?ս[՛'’´]?|նույնն\s+է)[՝`՛:]?\s+)([\u0531-\u0556\u0561-\u0587]{2,})/;
  let rest = text;
  for (let match = reference.exec(rest); match; match = reference.exec(rest)) {
    const word = match[2];
    const start = match.index + match[1].length;
    item.appendChild(document.createTextNode(rest.slice(0, start)));
    addButton(item, word, () => follow(word), "link");
    rest = rest.slice(start + word.length);
  }
  item.appendChild(document.createTextNode(rest));
}

function renderWords(block: HTMLElement, words: LexiconWord[], limit: number, clickable = true): void {
  const list = add(block, "p", "", "words");
  const addChips = (items: LexiconWord[]) => {
    for (const word of items) {
      const chip = add(list, "span", "", "chip");
      if (clickable) {
        addButton(chip, word.text, () => follow(word.text), word.text.length > 24 ? "long" : "");
      }
      if (target && lexiconKey(target.word) !== lexiconKey(word.text)) {
        const title = t("swapTitle", { from: target.word, to: word.text });
        const button = addButton(chip, clickable ? "⇄" : `⇄ ${title}`, () => swap(word), clickable ? "swap" : "swap long");
        button.title = title;
        button.setAttribute("aria-label", title);
      }
      if (word.note) {
        add(chip, "small", ` ${word.note}`);
      }
    }
  };
  addChips(words.slice(0, limit));
  addMore(block, words.length, limit, () => addChips(words.slice(limit)));
}

function addMore(block: HTMLElement, total: number, limit: number, showRest: () => void): void {
  if (total > limit) {
    const button = addButton(block, t("showAll", { n: total }), () => {
      block.removeChild(button);
      showRest();
    }, "link");
  }
}

function renderNayiri(results: HTMLElement, word: string, match: LexiconMatch | undefined): void {
  const card = add(results, "section", "", "card links");
  add(card, "h2", t("moreAt", { word: match?.word ?? word }));
  add(card, "p", t("moreHint"), "hint");
  for (const { id, label, spelling: printed } of NAYIRI) {
    const query = encodeURIComponent(match ? match[printed] : word);
    addLink(card, t(label), `http://www.nayiri.com/imagedDictionaryBrowser.jsp?dictionaryId=${id}&query=${query}`);
  }
}
