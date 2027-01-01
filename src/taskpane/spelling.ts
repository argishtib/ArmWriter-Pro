import { detectSpelling, preserveCase, restoreInnerMarks, stripInnerMarks } from "../engine/armenian";
import { isWord } from "../engine/orthography/customList";
import type { OrthographyConverter } from "../engine/orthography/converter";
import type { Planner } from "../engine/plan";
import { addPersonalWord, loadPersonalWords, savePersonalWords } from "../engine/spelling/personalWords";
import { SpellingChecker, type Spelling } from "../engine/spelling/spellingChecker";
import { SpellingDictionary, spellingKey } from "../engine/spelling/spellingDictionary";
import { containsWord, SpellingReview, type SpellingIssue } from "../engine/spelling/spellingReview";
import {
  captureScope,
  editScope,
  isRefused,
  readScopeText,
  releaseScope,
  type DocumentScope,
  type EditOptions,
  type EditResult,
} from "../word/document";
import { selectWord } from "../word/selectWord";
import { canSetLanguage, markAsArmenian } from "../word/proofingLanguage";
import { Underlines, type UnderlineRequest } from "../word/underlines";
import { fetchWithTimeout } from "../fetchTimeout";
import { add, addButton, byId, onClick } from "./dom";
import { t } from "./i18n";

interface Helpers {
  /** Runs one operation at a time and shows the lines it returns as the status. */
  perform: (work: () => Promise<string[]>) => Promise<void>;
  editOptions: (extra?: EditOptions) => EditOptions;
  notesOf: (result: EditResult) => string[];
  setStatus: (message: string) => void;
  ensureConverter?: () => Promise<unknown>;
}

interface Session {
  scope: DocumentScope;
  review: SpellingReview;
  changed: number;
  ignored: number;
}

/** Suggestions take a moment to work out, so words with many underlines share them. */
const SHOWN_SUGGESTIONS = 6;
const POPUP_SUGGESTIONS = 3;

let helpers: Helpers;
let converter: OrthographyConverter;
let checker: SpellingChecker | null = null;
let personalWords: string[] = [];
/** Words of the user's list of spelling pairs, which are correct as well. */
let pairWords: string[] = [];
let session: Session | null = null;
const underlines = new Underlines(onUnderlineAction);

export function bindSpelling(shared: Helpers): void {
  helpers = shared;
  onClick("spell-replace", () => void replace(false));
  onClick("spell-replace-all", () => void replace(true));
  onClick("spell-ignore", () => void ignore(false));
  onClick("spell-ignore-all", () => void ignore(true));
  onClick("spell-add", () => void addWord());
  onClick("spell-show", () => void showInDocument());
  onClick("spell-stop", () => void stop());
  onClick("personal-add", addTyped);
  onClick("mark-armenian", () => void markLanguage());
  byId("language-card").hidden = !canSetLanguage();
  byId("spell-input").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      void replace(false);
    }
  });
  byId("underline-row").hidden = !Underlines.areSupported();
  personalWords = loadPersonalWords();
  renderPersonalWords();
}

export function setSpellingConverter(orthography: OrthographyConverter): void {
  converter = orthography;
}

export function setPairWords(words: string[]): void {
  pairWords = words;
  checker?.setAccepted(personalWords.concat(pairWords));
}

/** The dictionaries are large, so they are loaded when the first check starts. */
async function loadChecker(): Promise<SpellingChecker> {
  if (!checker) {
    helpers.setStatus(t("loading"));
    const [reformed, classical] = await Promise.all((["reformed", "classical"] as const).map(loadDictionary));
    checker = new SpellingChecker({ reformed, classical }, converter);
    checker.setAccepted(personalWords.concat(pairWords));
    helpers.setStatus(t("working"));
  }
  return checker;
}

async function loadDictionary(name: Spelling): Promise<SpellingDictionary> {
  const response = await fetchWithTimeout(`data/spelling/${name}.txt`);
  if (!response.ok) {
    throw new Error(`${name}: ${response.status}`);
  }
  return new SpellingDictionary(await response.text());
}

export function checkSpelling(): Promise<void> {
  return helpers.perform(async () => {
    await closeSpelling();
    // The spelling files are large, so they download while the document is read.
    const loading = (async () => {
      if (helpers.ensureConverter) {
        await helpers.ensureConverter();
      }
      return loadChecker();
    })();
    const choice = byId<HTMLSelectElement>("spell-variant").value;
    const skipNames = byId<HTMLInputElement>("spell-names").checked;
    const scope = await captureScope();
    try {
      const [ready, text] = await Promise.all([loading, choice === "auto" ? readScopeText(scope) : Promise.resolve("")]);
      const spelling = choice === "auto" ? detectSpelling(text) : (choice as Spelling);
      const review = new SpellingReview(ready, { spelling, skipNames });
      const result = await editScope(scope, review.scan, helpers.editOptions({ readOnly: true }));
      const lines = [t(spelling === "reformed" ? "checkedNew" : "checkedOld")];
      const names = review.names > 0 ? [t("namesSkipped", { n: review.names })] : [];
      const notes = result.cancelled ? [t("checkStopped")] : [];
      if (!review.current) {
        await releaseScope(scope);
        return [...lines, t("noMistakes"), ...names, ...notes];
      }
      session = { scope, review, changed: 0, ignored: 0 };
      renderSpelling();
      if (Underlines.areSupported() && byId<HTMLInputElement>("spell-underline").checked && !(await underline(session, ready))) {
        notes.push(t("noUnderlines"));
      }
      return [...lines, t("toReview", { n: review.issues.length }), ...names, ...notes];
    } catch (error) {
      await releaseScope(scope);
      throw error;
    }
  });
}

async function underline({ scope, review }: Session, ready: SpellingChecker): Promise<boolean> {
  const suggestions = new Map<string, string[]>();
  const byText = new Map<string, UnderlineRequest[]>();
  for (const { place, word } of review.issues) {
    if (!suggestions.has(word.word)) {
      suggestions.set(word.word, ready.suggest(word.word, review.options.spelling).slice(0, POPUP_SUGGESTIONS));
    }
    const requests = byText.get(place.text) ?? [];
    requests.push({
      start: word.start,
      length: word.end - word.start,
      key: word.key,
      suggestions: suggestions.get(word.word)!,
    });
    byText.set(place.text, requests);
  }
  try {
    await underlines.show(scope, (text) => byText.get(text) ?? []);
  } catch {
    // Some versions report the function as available and then refuse it.
    return false;
  }
  return underlines.count > 0;
}

function markLanguage(): Promise<void> {
  return helpers.perform(async () => {
    const scope = await captureScope();
    const { onProgress, isCancelled } = helpers.editOptions();
    try {
      return [t("marked", { n: await markAsArmenian(scope, onProgress!, isCancelled!) })];
    } finally {
      await releaseScope(scope);
    }
  });
}

/** Ends the check. Called before anything else changes the text. */
export async function closeSpelling(): Promise<void> {
  const scope = session?.scope;
  session = null;
  renderSpelling();
  await underlines.stop().catch(() => undefined);
  if (scope) {
    await releaseScope(scope);
  }
}

/* The word being decided on */

export function renderSpelling(): void {
  const issue = session?.review.current;
  byId("spell-card").hidden = !issue;
  if (!session || !issue || !checker) {
    return;
  }
  const { review } = session;
  const { before, word, after } = review.context(issue);
  byId("spell-progress").textContent = `(${t("reviewLeft", { n: review.issues.length })})`;
  const sentence = byId("spell-context");
  sentence.textContent = "";
  sentence.appendChild(document.createTextNode(before));
  add(sentence, "mark", word);
  sentence.appendChild(document.createTextNode(after));

  const count = review.count(issue);
  const reason = issue.word.otherSpelling
    ? t(review.options.spelling === "reformed" ? "isOldSpelling" : "isNewSpelling")
    : t("isUnknown");
  byId("spell-reason").textContent = reason + (count > 1 ? ` (${t("reviewCount", { n: count })})` : "");

  const suggestions = checker.suggest(word, review.options.spelling).slice(0, SHOWN_SUGGESTIONS);
  const input = byId<HTMLInputElement>("spell-input");
  input.value = suggestions[0] ?? word;
  const options = byId("spell-suggestions");
  options.textContent = "";
  suggestions.forEach((form) => addButton(options, form, () => (input.value = form)));
  if (suggestions.length === 0) {
    add(options, "p", t("noSuggestions"), "hint");
  }
}

function replace(everywhere: boolean): Promise<void> {
  return helpers.perform(async () => {
    const issue = session?.review.current;
    if (!session || !issue) {
      return [t("ready")];
    }
    const { review, scope } = session;
    const chosen = byId<HTMLInputElement>("spell-input").value.trim().replace(/\s+/g, " ");
    if (!/^[\u0531-\u0556\u0561-\u0587\u055B\u055C\u055E]+(?:[ \-֊][\u0531-\u0556\u0561-\u0587\u055B\u055C\u055E]+)*$/.test(chosen)) {
      return [t("needWord")];
    }
    if (chosen === issue.word.word) {
      return [t("sameWord")];
    }
    return everywhere
      ? replaceEverywhere(session, issue, spellLike(issue.word.word, chosen))
      : replaceHere(review, scope, issue, chosen);
  });
}

async function replaceHere(review: SpellingReview, scope: DocumentScope, issue: SpellingIssue, chosen: string): Promise<string[]> {
  const attempt = async (inPlace: boolean) => {
    const { plan, isDone } = review.replaceOne(issue, chosen);
    // One paragraph at a time, so the rest of the document is not touched.
    const options = { concerns: containsWord(issue.word.word), chunkSize: 1, isCancelled: isDone, inPlace };
    const result = await editScope(scope, plan, helpers.editOptions(options));
    return { isDone: isDone(), result: { ...result, cancelled: false } };
  };
  let { isDone, result } = await attempt(false);
  if (isDone && result.changed === 0 && result.failed.length === 0) {
    // Something in the same table is locked, or the word itself. The plan finds a word only once, so it starts again.
    ({ isDone, result } = await attempt(true));
  }
  if (!isDone) {
    review.ignore();
    return next([t("textChanged")]);
  }
  if (result.changed === 0) {
    // The word stays in the list, so it can be tried again or ignored.
    return helpers.notesOf(result);
  }
  await underlines.remove(issue.word.key, true);
  review.applied(issue, chosen);
  session!.changed += 1;
  return next(helpers.notesOf(result));
}

async function replaceEverywhere(
  { review, scope }: Session,
  issue: SpellingIssue,
  spell: (word: string) => string
): Promise<string[]> {
  const { key } = issue.word;
  const plan: Planner = review.replaceEvery(key, spell);
  const result = await editScope(scope, plan, helpers.editOptions({ concerns: (text) => plan(text, true).length > 0 }));
  if (isRefused(result)) {
    return helpers.notesOf(result);
  }
  await underlines.remove(key);
  if (result.cancelled) {
    review.ignoreWord(key);
  } else {
    review.appliedEverywhere(key, spell);
  }
  session!.changed += result.changed;
  return next(helpers.notesOf(result));
}

/** Writes the correction with the capitals and marks of each place where the word stands. */
function spellLike(original: string, chosen: string): (word: string) => string {
  const plain = stripInnerMarks(chosen).plain;
  const first = stripInnerMarks(original).plain.charAt(0);
  const base = first === first.toLowerCase() ? plain : plain.toLowerCase();
  return (word) => {
    const own = stripInnerMarks(word);
    return word === original ? chosen : restoreInnerMarks(own.plain, preserveCase(own.plain, base), own.marks);
  };
}

function ignore(everywhere: boolean): Promise<void> {
  return helpers.perform(async () => {
    const issue = session?.review.current;
    if (session && issue) {
      session.ignored += everywhere ? session.review.count(issue) : 1;
      await underlines.remove(issue.word.key, !everywhere);
      if (everywhere) {
        session.review.ignoreWord(issue.word.key);
      } else {
        session.review.ignore();
      }
    }
    return next();
  });
}

function stop(): Promise<void> {
  return helpers.perform(async () => {
    const lines = session ? [t("corrected", { n: session.changed })] : [t("ready")];
    await closeSpelling();
    return lines;
  });
}

function showInDocument(): Promise<void> {
  return helpers.perform(async () => {
    const issue = session?.review.current;
    if (!session || !issue) {
      return [t("ready")];
    }
    const shown = await selectWord(session.scope, issue.place.text, issue.word);
    return [t(shown ? "shown" : "notShown")];
  });
}

async function next(notes: string[] = []): Promise<string[]> {
  if (!session) {
    return [t("ready")];
  }
  const { review, changed, ignored } = session;
  const lines = [t("corrected", { n: changed })];
  if (review.issues.length > 0) {
    lines.push(t("toReview", { n: review.issues.length }));
  } else {
    if (ignored > 0) lines.push(t("skipped", { n: ignored }));
    await closeSpelling();
  }
  renderSpelling();
  return lines.concat(notes);
}

/** A choice in the menu of an underlined word. */
function onUnderlineAction(key: string, replacement: string | null): void {
  void helpers.perform(async () => {
    const issue = session?.review.issues.filter(({ word }) => word.key === key)[0];
    if (!session || !issue) {
      return [t("ready")];
    }
    const { review } = session;
    if (replacement === null) {
      review.issues = review.issues.filter((item) => item !== issue);
      session.ignored += 1;
      return next();
    }
    // Word may have replaced the word already. Then this finds nothing left to do.
    const { plan, isDone } = review.replaceOne(issue, replacement);
    await editScope(
      session.scope,
      plan,
      helpers.editOptions({ concerns: containsWord(issue.word.word), chunkSize: 1, isCancelled: isDone })
    );
    review.applied(issue, replacement);
    session.changed += 1;
    return next();
  });
}

/* Personal dictionary */

function addWord(): Promise<void> {
  return helpers.perform(async () => {
    const issue = session?.review.current;
    if (!session || !issue) {
      return [t("ready")];
    }
    const { plain } = stripInnerMarks(issue.word.word);
    update(addPersonalWord(personalWords, plain));
    const waiting = session.review.issues.map(({ word }) => word.key);
    session.review.recheck();
    const left = session.review.issues.map(({ word }) => word.key);
    for (const key of waiting.filter((item, i) => waiting.indexOf(item) === i && left.indexOf(item) < 0)) {
      await underlines.remove(key);
    }
    return [t("savedWord", { word: plain }), ...(await next())];
  });
}

function addTyped(): void {
  const input = byId<HTMLInputElement>("personal-input");
  const word = input.value.trim();
  if (!isWord(word)) {
    helpers.setStatus(t("needWord"));
    return;
  }
  update(addPersonalWord(personalWords, word));
  input.value = "";
  helpers.setStatus(t("savedWord", { word }));
}

function update(words: string[]): void {
  personalWords = words;
  savePersonalWords(words);
  checker?.setAccepted(personalWords.concat(pairWords));
  renderPersonalWords();
}

export function renderPersonalWords(): void {
  const list = byId("personal-list");
  list.textContent = "";
  for (const word of personalWords) {
    const item = add(list, "li");
    add(item, "span", word);
    addButton(item, t("remove"), () => {
      update(personalWords.filter((other) => spellingKey(other) !== spellingKey(word)));
      helpers.setStatus(t("removed", { pair: word }));
    });
  }
}
