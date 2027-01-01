import { hasArmenian, isArmenianLetter } from "../engine/armenian";
import type { Planner, TextEdit } from "../engine/plan";
import { OoxmlFragment, type OoxmlParagraph } from "./ooxml";
import { editRanges, type RangeUnit } from "./rangeEdits";
import { isRemembered, rememberRange, releaseAllRanges, releaseRange } from "./tracked";

/** The part of the document an operation works on. It stays the same while the user clicks elsewhere. */
export interface DocumentScope {
  kind: "selection" | "document";
  range?: Word.Range;
}

export interface EditOptions {
  onProgress?: (done: number, total: number) => void;
  isCancelled?: () => boolean;
  /** Paragraphs for which this returns false are skipped without being read in full. */
  concerns?: (text: string) => boolean;
  /** Turns change tracking off while editing. Used for break marks, which do not change the text. */
  untracked?: boolean;
  /** Only hands the paragraphs to the plan, in the order of the document. Nothing is written. */
  readOnly?: boolean;
  /** Edits word by word instead of replacing paragraphs, which also works next to locked text. */
  inPlace?: boolean;
  /** Overrides the usual number of characters replaced together. */
  chunkSize?: number;
}

export interface EditResult {
  /** Number of words changed. */
  changed: number;
  /** Beginnings of the paragraphs that could not be changed. */
  failed: string[];
  /** Words left alone because the selection starts or ends inside them. */
  cutWords: number;
  cancelled: boolean;
  trackingPaused: boolean;
}

/**
 * Characters replaced together. Word needs a fixed time for every replacement,
 * so larger chunks are faster, but they report progress and react to Cancel less often.
 */
const CHUNK_SIZE = 70000;
/** Counted for every paragraph besides its text, because empty paragraphs take time as well. */
const PARAGRAPH_WEIGHT = 100;

const supports = (version: string): boolean => Office.context.requirements.isSetSupported("WordApi", version);

/** Internet Explorer, used by Word 2016 and 2019, does not write Word's XML back correctly. */
const canWriteOoxml = (): boolean => supports("1.3") && !("documentMode" in document);

export async function captureScope(): Promise<DocumentScope> {
  return Word.run(async (context) => {
    const selection = context.document.getSelection();
    selection.load("text");
    await context.sync();
    if (!/[^\s\u0007]/.test(selection.text)) {
      return { kind: "document" };
    }
    context.trackedObjects.add(selection);
    await context.sync();
    rememberRange(selection);
    return { kind: "selection", range: selection };
  });
}

export async function releaseScope(scope: DocumentScope): Promise<void> {
  const { range } = scope;
  if (range) {
    await releaseRange(range);
    if (!isRemembered(range)) {
      scope.range = undefined;
    }
  }
}

export { releaseAllRanges };

export async function readDocumentText(): Promise<string> {
  return Word.run(async (context) => {
    const body = context.document.body;
    body.load("text");
    await context.sync();
    return body.text;
  });
}

/** Reads the captured selection, or the whole document when nothing was selected. */
export async function readScopeText(scope: DocumentScope): Promise<string> {
  if (!scope.range) {
    return readDocumentText();
  }
  return Word.run(scope.range, async (context) => {
    scope.range!.load("text");
    await context.sync();
    return scope.range!.text;
  });
}

/** Word refused every change, because the text is protected or the document is open for viewing only. */
export const isRefused = (result: EditResult): boolean => result.changed === 0 && result.failed.length > 0;

/** Runs `plan` over every paragraph in the scope and writes the edits it returns. */
export async function editScope(scope: DocumentScope, plan: Planner, options: EditOptions = {}): Promise<EditResult> {
  const editor = { current: null as ScopeEditor | null };
  const work = async (context: Word.RequestContext) => {
    editor.current = new ScopeEditor(context, plan, options);
    return editor.current.run(scope);
  };
  try {
    return await (scope.range ? Word.run(scope.range, work) : Word.run(work));
  } catch (error) {
    const mode = editor.current?.pausedTracking;
    if (mode) {
      await restoreChangeTracking(mode);
    }
    throw error;
  }
}

async function restoreChangeTracking(mode: Word.ChangeTrackingMode): Promise<void> {
  await Word.run(async (context) => {
    context.document.changeTrackingMode = mode;
    await context.sync();
  }).catch(() => undefined);
}

class ScopeEditor {
  private readonly result: EditResult = { changed: 0, failed: [], cutWords: 0, cancelled: false, trackingPaused: false };
  private tracking = false;
  /** Set when tracking was turned off, so a failed Word.run can turn it back on. */
  pausedTracking: Word.ChangeTrackingMode | undefined;

  constructor(
    private readonly context: Word.RequestContext,
    private readonly plan: Planner,
    private readonly options: EditOptions
  ) {}

  async run(scope: DocumentScope): Promise<EditResult> {
    const { context, options, result } = this;
    let restoreTracking: Word.ChangeTrackingMode | undefined;
    if (supports("1.4")) {
      context.document.load("changeTrackingMode");
      await context.sync();
      const mode = context.document.changeTrackingMode;
      this.tracking = mode !== "Off";
      if (this.tracking && options.untracked) {
        restoreTracking = mode as Word.ChangeTrackingMode;
        this.pausedTracking = restoreTracking;
        context.document.changeTrackingMode = "Off";
        await context.sync();
        this.tracking = false;
        result.trackingPaused = true;
      }
    }
    try {
      if (scope.range) {
        // A fresh object: the remembered one still holds the paragraph list of the previous run.
        await this.editSelection(supports("1.3") ? scope.range.getRange() : scope.range);
      } else {
        await this.editDocument();
      }
    } finally {
      if (restoreTracking) {
        context.document.changeTrackingMode = restoreTracking;
        await context.sync();
      }
    }
    return result;
  }

  private async editDocument(): Promise<void> {
    const { context, options } = this;
    const main = await this.loadParagraphs(context.document.body.paragraphs);
    const chunks = makeChunks(main, options.chunkSize).filter((chunk) => this.concerns(chunk));
    const total = chunks.length + 1;
    let done = 0;
    for (const chunk of chunks) {
      if (this.shouldStop()) {
        return;
      }
      await this.editChunk(chunk);
      this.options.onProgress?.((done += 1), total);
    }
    // Replacing a paragraph recreates its footnotes, so notes are only looked up now.
    for (const body of await this.loadOtherBodies()) {
      if (this.shouldStop()) {
        return;
      }
      await this.editBody(body);
    }
    this.options.onProgress?.(total, total);
  }

  /**
   * The first and last paragraphs may be selected in part, so only the selected part of
   * them is edited, in place. That also keeps both ends of the remembered range valid.
   */
  private async editSelection(range: Word.Range): Promise<void> {
    if (!supports("1.3")) {
      await this.editUnits([{ target: range }]);
      return;
    }
    const paragraphs = await this.loadParagraphs(range.paragraphs);
    if (paragraphs.length === 0) {
      return;
    }
    const first = paragraphs[0];
    const last = paragraphs[paragraphs.length - 1];
    const inner = paragraphs.slice(1, -1);
    // Rows of a table that the selection enters or leaves cannot be replaced as a whole table.
    const splitsTable = (paragraph: Word.Paragraph) => paragraph.tableNestingLevel > 0;
    let from = 0;
    let to = inner.length;
    if (splitsTable(first)) {
      while (from < to && splitsTable(inner[from])) from += 1;
    }
    if (splitsTable(last)) {
      while (to > from && splitsTable(inner[to - 1])) to -= 1;
    }
    const chunks = makeChunks(inner.slice(from, to), this.options.chunkSize).filter((chunk) => this.concerns(chunk));
    const total = chunks.length + 2;
    let done = 0;

    await this.editUnits([await this.selectedPart(range, first)]);
    await this.editUnits([...inner.slice(0, from), ...inner.slice(to)].map((target) => ({ target })));
    this.options.onProgress?.((done += 1), total);
    for (const chunk of chunks) {
      if (this.shouldStop()) {
        return;
      }
      await this.editChunk(chunk);
      this.options.onProgress?.((done += 1), total);
    }
    if (last !== first) {
      await this.editUnits([await this.selectedPart(range, last)]);
    }
    this.options.onProgress?.(total, total);
  }

  /** Cuts a paragraph down to its selected part and notes whether a word is cut in two. */
  private async selectedPart(range: Word.Range, paragraph: Word.Paragraph): Promise<RangeUnit> {
    const whole = paragraph.getRange("Content");
    const target = range.intersectWithOrNullObject(whole);
    target.load("text");
    await this.context.sync();
    if (target.isNullObject || !target.text) {
      return { target: whole, skip: true };
    }
    const before = whole.getRange("Start").expandTo(target.getRange("Start"));
    const after = target.getRange("End").expandTo(whole.getRange("End"));
    before.load("text");
    after.load("text");
    await this.context.sync();
    const touches = (left: string, right: string) =>
      isArmenianLetter(left.charAt(left.length - 1)) && isArmenianLetter(right.charAt(0));
    return {
      target,
      cutStart: touches(before.text, target.text),
      cutEnd: touches(target.text, after.text),
    };
  }

  private async editChunk(paragraphs: Word.Paragraph[]): Promise<void> {
    if (this.options.inPlace || !canWriteOoxml()) {
      await this.editUnits(paragraphs.map((target) => ({ target })));
      return;
    }
    const read = await this.readChunk(paragraphs);
    if (!read) {
      await this.editUnits(paragraphs.map((target) => ({ target })));
      return;
    }
    const { fragment, range, models } = read;
    if (this.options.readOnly) {
      fragment.paragraphs.forEach((model) => this.planParagraph(model, model.isFallbackCopy));
      return;
    }
    if (this.tracking) {
      await this.editUnits(paragraphs.map((target, i) => ({ target, models: [models[i]] })));
      this.reportTextBoxes(fragment);
      return;
    }

    if (models.every((model) => !model.isDelicate)) {
      await this.replaceChunk(fragment, range, paragraphs);
      return;
    }
    // Edit the delicate paragraphs in place, and replace the plain stretches between them.
    const delicate = expandToTables(paragraphs, (i) => models[i].isDelicate);
    await this.editUnits(paragraphs.map((target, i) => ({ target, models: [models[i]] })).filter((_, i) => delicate[i]));
    let start = 0;
    while (start < paragraphs.length) {
      let end = start;
      while (end < paragraphs.length && !delicate[end]) end += 1;
      if (end > start && this.concerns(paragraphs.slice(start, end))) {
        const part = paragraphs.slice(start, end);
        const again = await this.readChunk(part);
        if (again && again.models.every((model) => !model.isDelicate)) {
          await this.replaceChunk(again.fragment, again.range, part);
        } else {
          await this.editUnits(part.map((target) => ({ target })));
        }
      }
      start = end + 1;
    }
  }

  private async readChunk(paragraphs: Word.Paragraph[]) {
    const first = paragraphs[0].getRange();
    const range = paragraphs.length > 1 ? first.expandTo(paragraphs[paragraphs.length - 1].getRange()) : first;
    const ooxml = range.getOoxml();
    await this.context.sync();
    const fragment = OoxmlFragment.parse(ooxml.value);
    const models = matchParagraphs(fragment.mainParagraphs, paragraphs);
    return models && { fragment, range, models };
  }

  private async replaceChunk(fragment: OoxmlFragment, range: Word.Range, paragraphs: Word.Paragraph[]): Promise<void> {
    let changed = 0;
    let touched = false;
    for (const model of fragment.paragraphs) {
      const edits = this.planParagraph(model, model.isFallbackCopy);
      if (edits.length > 0) {
        model.apply(edits);
        touched = true;
        changed += model.isFallbackCopy ? 0 : edits.length;
      }
    }
    if (!touched) {
      return;
    }
    try {
      range.insertOoxml(fragment.toString(), "Replace");
      await this.context.sync();
      this.result.changed += changed;
    } catch {
      // Protected or locked content somewhere in the chunk: find it paragraph by paragraph.
      await this.editUnits(paragraphs.map((target) => ({ target })), true);
    }
  }

  private planParagraph(model: OoxmlParagraph, isRetry: boolean): TextEdit[] {
    return hasArmenian(model.text) ? this.plan(model.text, isRetry) : [];
  }

  private async editUnits(units: RangeUnit[], isRetry = false): Promise<void> {
    const pending = units.filter((unit) => !unit.skip);
    for (let i = 0; i < pending.length; i += 10) {
      const outcome = await editRanges(this.context, pending.slice(i, i + 10), this.plan, isRetry);
      this.result.changed += outcome.changed;
      this.result.cutWords += outcome.cutWords;
      this.result.failed.push(...outcome.failed);
    }
  }

  private async editBody(body: Word.Body): Promise<void> {
    const paragraphs = body.paragraphs;
    paragraphs.load("items/text");
    const ooxml = body.getOoxml();
    await this.context.sync();
    const models = matchParagraphs(OoxmlFragment.parse(ooxml.value).mainParagraphs, paragraphs.items);
    await this.editUnits(paragraphs.items.map((target, i) => ({ target, models: models ? [models[i]] : undefined })));
  }

  /** Headers, footers, footnotes and endnotes that contain Armenian text. */
  private async loadOtherBodies(): Promise<Word.Body[]> {
    const { context } = this;
    const sections = context.document.sections;
    sections.load("items");
    await context.sync();
    const bodies: Word.Body[] = [];
    for (const section of sections.items) {
      for (const type of ["Primary", "FirstPage", "EvenPages"] as const) {
        bodies.push(section.getHeader(type), section.getFooter(type));
      }
    }
    if (supports("1.5")) {
      const notes = [context.document.body.footnotes, context.document.body.endnotes];
      notes.forEach((collection) => collection.load("items"));
      await context.sync();
      notes.forEach((collection) => bodies.push(...collection.items.map((note) => note.body)));
    }
    bodies.forEach((body) => body.load("text"));
    await context.sync();
    return bodies.filter((body) => this.concernsText(body.text));
  }

  private async loadParagraphs(collection: Word.ParagraphCollection): Promise<Word.Paragraph[]> {
    collection.load(supports("1.3") ? "items/text,items/tableNestingLevel" : "items/text");
    await this.context.sync();
    return collection.items;
  }

  private reportTextBoxes(fragment: OoxmlFragment): void {
    for (const model of fragment.paragraphs) {
      if (model.inTextBox && !model.isFallbackCopy && this.planParagraph(model, true).length > 0) {
        this.result.failed.push(model.text.slice(0, 60));
      }
    }
  }

  private concernsText(text: string): boolean {
    return hasArmenian(text) && (this.options.concerns?.(text) ?? true);
  }

  private concerns(paragraphs: Word.Paragraph[]): boolean {
    // Text boxes are not part of the paragraph text, so chunks are only skipped for a specific word.
    return this.options.concerns
      ? paragraphs.some((paragraph) => this.concernsText(paragraph.text))
      : true;
  }

  private shouldStop(): boolean {
    if (this.options.isCancelled?.()) {
      this.result.cancelled = true;
    }
    return this.result.cancelled;
  }
}

/** Splits a paragraph list into chunks without cutting a table in two. */
function makeChunks(paragraphs: Word.Paragraph[], chunkSize = CHUNK_SIZE): Word.Paragraph[][] {
  const chunks: Word.Paragraph[][] = [];
  let current: Word.Paragraph[] = [];
  let length = 0;
  const nested = (paragraph: Word.Paragraph) => supports("1.3") && paragraph.tableNestingLevel > 0;
  paragraphs.forEach((paragraph, i) => {
    if (length >= chunkSize && !(nested(paragraph) && nested(paragraphs[i - 1]))) {
      chunks.push(current);
      current = [];
      length = 0;
    }
    current.push(paragraph);
    length += paragraph.text.length + PARAGRAPH_WEIGHT;
  });
  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks;
}

/** Marks whole tables when any of their paragraphs is marked. */
function expandToTables(paragraphs: Word.Paragraph[], isMarked: (index: number) => boolean): boolean[] {
  const marked = paragraphs.map((_, i) => isMarked(i));
  let start = 0;
  while (start < paragraphs.length) {
    let end = start + 1;
    if (paragraphs[start].tableNestingLevel > 0) {
      while (end < paragraphs.length && paragraphs[end].tableNestingLevel > 0) end += 1;
      if (marked.slice(start, end).some(Boolean)) {
        for (let i = start; i < end; i += 1) marked[i] = true;
      }
    }
    start = end;
  }
  return marked;
}

/**
 * Pairs the paragraphs of a fragment with Word's own paragraph objects. Word may add an
 * empty paragraph at the end of a fragment. Returns null if the two lists disagree.
 */
export function matchParagraphs(models: OoxmlParagraph[], paragraphs: Array<{ text: string }>): OoxmlParagraph[] | null {
  const letters = (text: string) => text.replace(/[^\u0531-\u0556\u0561-\u0587]/g, "");
  if (models.length < paragraphs.length) {
    return null;
  }
  const matches = paragraphs.every((paragraph, i) => {
    const text = letters(paragraph.text);
    return text === letters(models[i].searchableText) || text === letters(models[i].text);
  });
  return matches ? models.slice(0, paragraphs.length) : null;
}
