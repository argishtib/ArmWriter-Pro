import "./taskpane.css";
import { resolveHyphenVariant, type HyphenVariantChoice } from "../engine/hyphenation/hyphenator";
import { OrthographyConverter, type ConversionDirection } from "../engine/orthography/converter";
import {
  exportCustomList,
  importCustomList,
  isWord,
  loadCustomList,
  saveCustomList,
  upsertCustomPair,
  type CustomPair,
} from "../engine/orthography/customList";
import { fetchWithTimeout } from "../fetchTimeout";
import { loadOrthographyMaps } from "../engine/orthography/maps";
import {
  conversionPlanner,
  decisionPlanner,
  hyphenationPlanner,
  hyphenRemovalPlanner,
  type Planner,
  type ReviewItem,
} from "../engine/plan";
import {
  captureScope,
  editScope,
  isRefused,
  readScopeText,
  releaseAllRanges,
  releaseScope,
  type DocumentScope,
  type EditOptions,
  type EditResult,
} from "../word/document";
import { fetchLexiconJson, LexiconSource, type SourceName } from "../engine/lexicon/source";
import { Lexicon } from "../engine/lexicon/lexicon";
import { bindDictate, isDictating, renderDictate, startDictation, stopDictation } from "./dictate";
import {
  bindDictionary,
  closeDictionary,
  lookUpInDocument,
  refreshDictionary,
  renderDictionary,
  setDictionaryLexicon,
} from "./dictionary";
import { byId, onClick } from "./dom";
import {
  bindSpelling,
  checkSpelling,
  closeSpelling,
  renderPersonalWords,
  renderSpelling,
  setPairWords,
  setSpellingConverter,
} from "./spelling";
import { bindVoice, isReading, renderVoice, setVoiceConverter, stopReading } from "./voice";
import { initLanguage, setLanguage, t, translatePage, type Language, type TextKey } from "./i18n";

/** Set by webpack from addin.config.json. */
declare const DICTIONARY_SOURCES: SourceName[];

interface Review {
  direction: ConversionDirection;
  /** Remembered when the conversion started, so clicking elsewhere does not redirect the edits. */
  scope: DocumentScope;
  queue: ReviewItem[];
  changed: number;
  skipped: number;
  notes: string[];
}

let converter: OrthographyConverter | null = null;
let converterReady: Promise<OrthographyConverter> | null = null;
let customList: CustomPair[] = [];
let review: Review | null = null;
let busy = true;
let cancelRequested = false;
let currentTab: (typeof TABS)[number] = "orthography";
let settingsOpen = false;

const SPELL_PREFS_KEY = "armenian-orthography-spell-prefs";

const ACTION_BUTTONS = [
  "convert-new",
  "convert-old",
  "hyphenate",
  "remove-hyphens",
  "review-apply",
  "review-skip",
  "review-always",
  "review-never",
  "review-skip-all",
  "custom-add",
  "custom-import",
  "look-up",
  "check-spelling",
  "spell-replace",
  "spell-replace-all",
  "spell-ignore",
  "spell-ignore-all",
  "spell-add",
  "spell-show",
  "spell-stop",
  "personal-add",
  "mark-armenian",
  "read-aloud",
];

const TABS = ["orthography", "spelling", "hyphenation", "dictionary", "voice", "dictate"] as const;

const TAB_LABELS: Record<(typeof TABS)[number], TextKey> = {
  orthography: "tabOrthography",
  spelling: "tabSpelling",
  hyphenation: "tabHyphenation",
  dictionary: "tabDictionary",
  voice: "tabVoice",
  dictate: "tabDictate",
};

const ACTIONS: Record<string, () => Promise<void>> = {
  "convert-new": () => onTab("orthography", () => convert("toReformed")),
  "convert-old": () => onTab("orthography", () => convert("toClassical")),
  "check-spelling": () => onTab("spelling", checkSpelling),
  hyphenate: () => onTab("hyphenation", hyphenate),
  "remove-hyphens": () => onTab("hyphenation", removeHyphens),
  "look-up": () => onTab("dictionary", lookUpInDocument),
  dictate: () => onTab("dictate", async () => startDictation()),
};

Office.onReady(async () => {
  byId<HTMLSelectElement>("language").value = initLanguage(Office.context.displayLanguage);
  translatePage();
  loadSpellPrefs();
  bindUi();
  bindVoice(perform, setStatus, ensureConverter);
  bindDictate(setStatus);
  bindDictionary(perform, ensureConverter);
  bindSpelling({ perform, editOptions, notesOf, setStatus, ensureConverter });
  customList = loadCustomList();
  renderCustomList();
  setPairWords(wordsOf(customList));
  setBusy(false);
  setStatus(t("ready"));
  // Word 2024 fires beforeunload and pagehide when the task pane is closed.
  window.addEventListener("beforeunload", () => {
    void leavePane();
  });
  window.addEventListener("pagehide", () => {
    void leavePane();
  });
  // Ribbon buttons open the pane with ?action=…
  const action = /[?&]action=([\w-]+)/.exec(location.search);
  if (action && ACTIONS[action[1]]) {
    await ACTIONS[action[1]]();
  }
});

/** Loads the conversion dictionary the first time a tool needs it. */
async function ensureConverter(): Promise<OrthographyConverter> {
  if (converter) {
    return converter;
  }
  if (!converterReady) {
    converterReady = loadConverter().catch((error) => {
      converterReady = null;
      throw error;
    });
  }
  return converterReady;
}

async function loadConverter(): Promise<OrthographyConverter> {
  setStatus(t("loading"));
  const [maps, overrides] = await Promise.all([loadOrthographyMaps(), loadOverrides()]);
  converter = new OrthographyConverter(maps, { customList, overrides });
  // The sources are read one small file at a time, when a word is looked up.
  const sources = DICTIONARY_SOURCES.map((name) => new LexiconSource(name, fetchLexiconJson));
  setDictionaryLexicon(new Lexicon(converter, sources));
  setSpellingConverter(converter);
  setVoiceConverter(converter);
  setPairWords(wordsOf(customList));
  setStatus(t("ready"));
  return converter;
}

async function loadOverrides(): Promise<{
  classicalToReformed?: Record<string, string>;
  reformedToClassical?: Record<string, string>;
}> {
  const response = await fetchWithTimeout("data/overrides.json");
  if (!response.ok) {
    throw new Error(`data/overrides.json: ${response.status}`);
  }
  return response.json();
}

let leaving = false;

/** Stops leftover work when Word closes the pane. */
async function leavePane(): Promise<void> {
  if (leaving) {
    return;
  }
  leaving = true;
  cancelRequested = true;
  try {
    await waitUntilIdle(2000);
    await closePane();
  } finally {
    leaving = false;
  }
}

async function waitUntilIdle(limit: number): Promise<void> {
  const started = Date.now();
  while (busy && Date.now() - started < limit) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

async function closePane(): Promise<void> {
  if (isDictating()) {
    stopDictation();
  }
  if (isReading()) {
    stopReading();
  }
  await closeReview();
  await closeSpelling();
  await closeDictionary();
  await releaseAllRanges();
}

function bindUi(): void {
  for (const id of Object.keys(ACTIONS)) {
    if (document.getElementById(id)) {
      onClick(id, () => void ACTIONS[id]());
    }
  }
  TABS.forEach((name) => onClick(`tab-${name}`, () => showTab(name)));
  onClick("settings", () => setSettings(!settingsOpen));
  onClick("settings-done", () => setSettings(false));
  byId("spell-variant").addEventListener("change", saveSpellPrefs);
  byId("spell-names").addEventListener("change", saveSpellPrefs);
  byId("spell-underline").addEventListener("change", saveSpellPrefs);
  byId("dict-new-orthography").addEventListener("change", () => {
    saveSpellPrefs();
    refreshDictionary();
  });
  onClick("cancel", () => {
    cancelRequested = true;
    byId<HTMLButtonElement>("cancel").disabled = true;
  });
  onClick("review-apply", () => void replaceWord(false));
  onClick("review-always", () => void replaceWord(true));
  onClick("review-skip", () => void skipWord());
  onClick("review-never", () => void neverAsk());
  onClick("review-skip-all", () => void skipRest());
  onClick("custom-add", addCustomPair);
  onClick("custom-export", () => {
    const area = byId<HTMLTextAreaElement>("transfer-text");
    area.value = exportCustomList(customList);
    area.focus();
    area.select();
  });
  onClick("custom-import", () => importText(byId<HTMLTextAreaElement>("transfer-text").value));
  onClick("custom-open", () => byId("custom-file").click());
  byId("custom-file").addEventListener("change", readImportFile);
  byId("language").addEventListener("change", () => {
    setLanguage(byId<HTMLSelectElement>("language").value as Language);
    translatePage();
    labelSettings();
    labelTabs();
    renderCustomList();
    renderReview();
    renderDictionary();
    renderDictate();
    renderVoice();
    if (converter) {
      renderSpelling();
      renderPersonalWords();
    }
    if (busy) {
      for (const id of ACTION_BUTTONS) {
        byId<HTMLButtonElement>(id).disabled = true;
      }
    }
    if (isDictating()) {
      setStatus(t("dictateStarted"));
    } else if (!busy) {
      setStatus(t("ready"));
    }
  });
  byId("review-input").addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !busy) {
      void replaceWord(false);
    }
  });
}

function onTab(name: (typeof TABS)[number], work: () => Promise<void>): Promise<void> {
  showTab(name);
  return work();
}

function showTab(name: (typeof TABS)[number]): void {
  currentTab = name;
  settingsOpen = false;
  applyView();
}

function setSettings(open: boolean): void {
  settingsOpen = open;
  applyView();
}

function applyView(): void {
  byId("tabs").hidden = settingsOpen;
  byId("panel-settings").hidden = !settingsOpen;
  byId("settings").setAttribute("aria-expanded", String(settingsOpen));
  for (const tab of TABS) {
    byId(`panel-${tab}`).hidden = settingsOpen || tab !== currentTab;
    byId(`tab-${tab}`).setAttribute("aria-selected", String(tab === currentTab));
  }
}

function labelSettings(): void {
  const label = t("settings");
  byId("settings").setAttribute("aria-label", label);
  byId("settings").setAttribute("title", label);
}

function labelTabs(): void {
  for (const tab of TABS) {
    const label = t(TAB_LABELS[tab]);
    const button = byId(`tab-${tab}`);
    button.setAttribute("aria-label", label);
    button.setAttribute("title", label);
  }
}

function loadSpellPrefs(): void {
  labelSettings();
  labelTabs();
  try {
    const saved = JSON.parse(localStorage.getItem(SPELL_PREFS_KEY) || "null") as {
      variant?: string;
      skipNames?: boolean;
      underline?: boolean;
      dictionaryNewOrthography?: boolean;
    } | null;
    if (!saved) {
      return;
    }
    if (saved.variant === "auto" || saved.variant === "reformed" || saved.variant === "classical") {
      byId<HTMLSelectElement>("spell-variant").value = saved.variant;
    }
    if (typeof saved.skipNames === "boolean") {
      byId<HTMLInputElement>("spell-names").checked = saved.skipNames;
    }
    if (typeof saved.underline === "boolean") {
      byId<HTMLInputElement>("spell-underline").checked = saved.underline;
    }
    if (typeof saved.dictionaryNewOrthography === "boolean") {
      byId<HTMLInputElement>("dict-new-orthography").checked = saved.dictionaryNewOrthography;
    }
  } catch {
    // Keep the defaults in the page if the saved settings cannot be read.
  }
}

function saveSpellPrefs(): void {
  localStorage.setItem(
    SPELL_PREFS_KEY,
    JSON.stringify({
      variant: byId<HTMLSelectElement>("spell-variant").value,
      skipNames: byId<HTMLInputElement>("spell-names").checked,
      underline: byId<HTMLInputElement>("spell-underline").checked,
      dictionaryNewOrthography: byId<HTMLInputElement>("dict-new-orthography").checked,
    })
  );
}

/** Runs one operation at a time, with progress and cancelling. */
async function perform(work: () => Promise<string[]>): Promise<void> {
  if (busy) {
    return;
  }
  if (isDictating()) {
    setStatus(t("dictateBusy"));
    return;
  }
  cancelRequested = false;
  setBusy(true);
  setStatus(t("working"));
  try {
    setStatus((await work()).join("\n"));
  } catch (error) {
    const message = describe(error);
    setStatus(converter ? t("error", { error: message }) : t("loadFailed", { error: message }));
  } finally {
    setBusy(false);
  }
}

const editOptions = (extra: EditOptions = {}): EditOptions => ({
  onProgress: (done, total) => {
    const bar = byId<HTMLProgressElement>("progress");
    bar.max = total;
    bar.value = done;
  },
  isCancelled: () => cancelRequested,
  ...extra,
});

function convert(direction: ConversionDirection): Promise<void> {
  return perform(async () => {
    await ensureConverter();
    await closeReview();
    await closeSpelling();
    const scope = await captureScope();
    let keep = false;
    try {
      const found = new Map<string, ReviewItem>();
      const result = await editScope(scope, conversionPlanner(converter!, direction, found), editOptions());
      const queue: ReviewItem[] = [];
      found.forEach((item) => queue.push(item));
      const lines = [t("converted", { n: result.changed }), ...notesOf(result)];
      if (queue.length === 0 || isRefused(result)) {
        return lines;
      }
      review = { direction, scope, queue, changed: result.changed, skipped: 0, notes: notesOf(result) };
      keep = true;
      renderReview();
      return [lines[0], t("toReview", { n: queue.length }), ...lines.slice(1)];
    } finally {
      if (!keep) {
        await releaseScope(scope);
      }
    }
  });
}

function hyphenate(): Promise<void> {
  return perform(async () => {
    const choice = byId<HTMLSelectElement>("hyphen-variant").value as HyphenVariantChoice;
    await closeSpelling();
    const scope = await captureScope();
    try {
      const variant = resolveHyphenVariant(choice === "auto" ? await readScopeText(scope) : "", choice);
      const result = await editScope(scope, hyphenationPlanner(variant), editOptions({ untracked: true }));
      return [t("hyphenated", { n: result.changed }), ...notesOf(result)];
    } finally {
      await releaseScope(scope);
    }
  });
}

function removeHyphens(): Promise<void> {
  return perform(() => editOnce(hyphenRemovalPlanner(), "hyphensRemoved", REMOVAL_CHUNK));
}

/** Every replacement takes Word longer the more marks the document has, so few large ones are used. */
const REMOVAL_CHUNK = 300000;

async function editOnce(plan: Planner, message: TextKey, chunkSize?: number): Promise<string[]> {
  await closeSpelling();
  const scope = await captureScope();
  try {
    const result = await editScope(scope, plan, editOptions({ untracked: true, chunkSize }));
    return [t(message, { n: result.changed }), ...notesOf(result)];
  } finally {
    await releaseScope(scope);
  }
}

function notesOf(result: EditResult): string[] {
  const notes: string[] = [];
  if (result.cancelled) {
    notes.push(t("cancelled"));
  }
  if (isRefused(result)) {
    notes.push(t("refused"));
  } else if (result.failed.length > 0) {
    const list = result.failed.slice(0, 5).map((text) => `«${text}»`).join(", ");
    notes.push(t("failed", { n: result.failed.length, list: result.failed.length > 5 ? `${list}…` : list }));
  }
  if (result.cutWords > 0) {
    notes.push(t("cutWords"));
  }
  if (result.trackingPaused) {
    notes.push(t("trackingPaused"));
  }
  return notes;
}

/* Review */

function renderReview(): void {
  const card = byId("review-card");
  const item = review?.queue[0];
  card.hidden = !item;
  if (!review || !item) {
    return;
  }
  const { candidate, occurrences, context } = item;
  byId("review-progress").textContent = `(${t("reviewLeft", { n: review.queue.length })})`;
  const sentence = byId("review-context");
  sentence.textContent = "";
  const mark = document.createElement("mark");
  mark.textContent = context.word;
  sentence.appendChild(document.createTextNode(context.before));
  sentence.appendChild(mark);
  sentence.appendChild(document.createTextNode(context.after));
  byId("review-reason").textContent =
    t(candidate.reason === "ambiguous" ? "reviewAmbiguous" : "reviewUnknown") +
    (occurrences > 1 ? ` (${t("reviewCount", { n: occurrences })})` : "");
  byId<HTMLInputElement>("review-input").value = candidate.suggestion;

  const options = byId("review-alternatives");
  options.textContent = "";
  for (const { form, note } of candidate.alternatives) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = form;
    if (note) {
      const gloss = document.createElement("small");
      gloss.textContent = ` ${note}`;
      button.appendChild(gloss);
    }
    button.addEventListener("click", () => {
      byId<HTMLInputElement>("review-input").value = form;
    });
    options.appendChild(button);
  }
}

function replaceWord(always: boolean): Promise<void> {
  return perform(async () => {
    const item = review?.queue[0];
    if (!review || !item) {
      return [t("ready")];
    }
    const chosen = byId<HTMLInputElement>("review-input").value.trim();
    if (!isWord(chosen.replace(/[\u055B\u055C\u055E]/g, ""))) {
      return [t("needBoth")];
    }
    const spelling = baseForm(chosen, item);
    const decisions = new Map([[item.candidate.key, spelling]]);
    let queue = review.queue.slice(1);
    if (always) {
      rememberPair(item.candidate.key, spelling, review.direction);
      // The new entry can settle other waiting words, such as the same word with an ending.
      queue = queue.filter((waiting) => {
        const again = converter!.convertWord(waiting.candidate.key, review!.direction);
        if (!again.needsReview) {
          decisions.set(waiting.candidate.key, again.suggestion);
        }
        return again.needsReview;
      });
    }
    const plan = decisionPlanner(converter!, review.direction, decisions);
    const result = await editScope(
      review.scope,
      plan,
      editOptions({ concerns: (text) => plan(text, true).length > 0 })
    );
    if (isRefused(result)) {
      return notesOf(result);
    }
    review.queue = queue;
    review.changed += result.changed;
    review.notes.push(...notesOf(result));
    return nextWord();
  });
}

/** Spelling without the capitals and marks that belong to the first occurrence only. */
function baseForm(chosen: string, item: ReviewItem): string {
  const plain = chosen.replace(/[\u055B\u055C\u055E]/g, "");
  const wasLower = item.candidate.original.charAt(0) === item.candidate.key.charAt(0);
  // ԵՎ and Եվ are the capital forms of the ligature և.
  const capitalYev = item.candidate.alternatives.some(({ form }) => form === chosen && /^Եվ|ԵՎ/.test(form));
  const lower = plain.toLowerCase();
  return wasLower ? plain : capitalYev && review?.direction === "toReformed" ? lower.replace(/եվ/g, "և") : lower;
}

function skipWord(): Promise<void> {
  return perform(async () => {
    if (review?.queue.shift()) {
      review.skipped += 1;
    }
    return nextWord();
  });
}

/** Saves the word as its own counterpart, so later conversions leave it as it is. */
function neverAsk(): Promise<void> {
  return perform(async () => {
    const item = review?.queue.shift();
    if (review && item) {
      rememberPair(item.candidate.key, item.candidate.key, review.direction);
      review.skipped += 1;
    }
    return nextWord();
  });
}

function skipRest(): Promise<void> {
  return perform(async () => {
    if (review) {
      review.skipped += review.queue.length;
      review.queue = [];
    }
    return nextWord();
  });
}

async function nextWord(): Promise<string[]> {
  if (!review) {
    return [t("ready")];
  }
  const { queue, changed, skipped, notes } = review;
  const lines = [t("converted", { n: changed })];
  if (queue.length > 0) {
    lines.push(t("toReview", { n: queue.length }));
  } else if (skipped > 0) {
    lines.push(t("skipped", { n: skipped }));
  }
  lines.push(...notes.filter((note, i) => notes.indexOf(note) === i));
  if (queue.length === 0) {
    await closeReview();
  }
  renderReview();
  return lines;
}

async function closeReview(): Promise<void> {
  const scope = review?.scope;
  review = null;
  renderReview();
  if (scope) {
    await releaseScope(scope);
  }
}

/* Custom word list */

function rememberPair(from: string, to: string, direction: ConversionDirection): void {
  updateCustomList(
    upsertCustomPair(
      customList,
      direction === "toReformed" ? { classical: from, reformed: to } : { classical: to, reformed: from }
    )
  );
}

function updateCustomList(list: CustomPair[]): void {
  customList = list;
  saveCustomList(customList);
  converter?.setCustomList(customList);
  setPairWords(wordsOf(customList));
  renderCustomList();
}

function addCustomPair(): void {
  const classical = byId<HTMLInputElement>("custom-classical");
  const reformed = byId<HTMLInputElement>("custom-reformed");
  const pair = { classical: classical.value.trim(), reformed: reformed.value.trim() };
  if (!isWord(pair.classical) || !isWord(pair.reformed)) {
    setStatus(t("needBoth"));
    return;
  }
  updateCustomList(upsertCustomPair(customList, pair));
  classical.value = "";
  reformed.value = "";
  setStatus(t("saved", { pair: showPair(pair) }));
}

function importText(text: string): void {
  const { pairs, rejected } = importCustomList(text);
  updateCustomList(pairs.reduce(upsertCustomPair, customList));
  setStatus(t("imported", { n: pairs.length, rejected }));
}

function readImportFile(): void {
  const input = byId<HTMLInputElement>("custom-file");
  const file = input.files?.[0];
  if (!file) {
    return;
  }
  const reader = new FileReader();
  reader.onload = () => importText(String(reader.result));
  reader.onerror = () => setStatus(t("error", { error: file.name }));
  reader.readAsText(file);
  input.value = "";
}

function renderCustomList(): void {
  const list = byId("custom-list");
  list.textContent = "";
  for (const pair of customList) {
    const item = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = showPair(pair);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = t("remove");
    remove.addEventListener("click", () => {
      updateCustomList(customList.filter((entry) => entry !== pair));
      setStatus(t("removed", { pair: showPair(pair) }));
    });
    item.appendChild(label);
    item.appendChild(remove);
    list.appendChild(item);
  }
}

const wordsOf = (list: CustomPair[]): string[] =>
  list.reduce<string[]>((words, { classical, reformed }) => words.concat(classical, reformed), []);

const showPair = (pair: CustomPair): string => `${pair.classical} ↔ ${pair.reformed}`;

/* Page helpers */

function setBusy(next: boolean): void {
  busy = next;
  for (const id of ACTION_BUTTONS) {
    byId<HTMLButtonElement>(id).disabled = next;
  }
  byId<HTMLButtonElement>("cancel").disabled = false;
  byId<HTMLProgressElement>("progress").removeAttribute("value");
  byId("progress-row").hidden = !next;
  if (!next) {
    renderVoice();
  }
}

function setStatus(message: string): void {
  byId("status").textContent = message;
}

function describe(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error);
  }
  // Office names the call that failed, which is what a bug report needs.
  const location = (error as OfficeExtension.Error).debugInfo?.errorLocation;
  return location ? `${error.message} (${location})` : error.message;
}
