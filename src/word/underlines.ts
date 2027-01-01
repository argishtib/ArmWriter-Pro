import type { DocumentScope } from "./document";

/** What to underline in a paragraph. */
export interface UnderlineRequest {
  start: number;
  length: number;
  key: string;
  suggestions: string[];
}

interface Underline {
  id: string;
  key: string;
}

type Action = (key: string, replacement: string | null) => void;

const supports = (version: string): boolean => Office.context.requirements.isSetSupported("WordApi", version);
const BATCH = 40;
/** Word gets slow with many underlines. The list in the pane is always complete. */
const LIMIT = 1000;

/**
 * Coloured underlines in the document. Word only shows them to Microsoft 365 subscribers, and does
 * not say so when it leaves them out. They are not saved with the document.
 */
export class Underlines {
  private items: Underline[] = [];
  private listening = false;
  private handler: ((event: Word.AnnotationPopupActionEventArgs) => Promise<void>) | null = null;

  constructor(private readonly onAction: Action) {}

  static areSupported(): boolean {
    return supports("1.7");
  }

  get count(): number {
    return this.items.length;
  }

  async show(scope: DocumentScope, plan: (text: string) => UnderlineRequest[]): Promise<void> {
    if (!Underlines.areSupported()) {
      return;
    }
    await this.clear();
    const work = async (context: Word.RequestContext) => {
      const source = scope.range ? scope.range.getRange() : context.document.body;
      const paragraphs = source.paragraphs;
      paragraphs.load("items/text");
      await context.sync();
      const wanted = paragraphs.items
        .map((paragraph) => ({ paragraph, requests: plan(paragraph.text) }))
        .filter(({ requests }) => requests.length > 0);
      for (let i = 0; i < wanted.length && this.items.length < LIMIT; i += BATCH) {
        const inserted = wanted.slice(i, i + BATCH).map(({ paragraph, requests }) => ({
          requests,
          ids: paragraph.insertAnnotations({ critiques: requests.map(toCritique) }),
        }));
        await context.sync();
        for (const { requests, ids } of inserted) {
          (ids.value ?? []).forEach((id, n) => this.items.push({ id, key: requests[n]?.key ?? "" }));
        }
      }
    };
    await (scope.range ? Word.run(scope.range, work) : Word.run(work));
    await this.listen();
  }

  /** Takes away the underlines of a word, or only the first of them. */
  async remove(key: string, onlyFirst = false): Promise<void> {
    const matching = this.items.filter((item) => item.key === key);
    await this.delete(onlyFirst ? matching.slice(0, 1) : matching);
  }

  async clear(): Promise<void> {
    await this.delete(this.items);
  }

  /** Clears the underlines and stops listening for popup actions. */
  async stop(): Promise<void> {
    await this.clear();
    const handler = this.handler;
    this.handler = null;
    this.listening = false;
    if (!handler || !supports("1.8")) {
      return;
    }
    await Word.run(async (context) => {
      context.document.onAnnotationPopupAction.remove(handler);
      await context.sync();
    }).catch(() => undefined);
  }

  private async delete(items: Underline[]): Promise<void> {
    if (items.length === 0) {
      return;
    }
    this.items = this.items.filter((item) => items.indexOf(item) < 0);
    // Word drops an underline by itself when its text changes, and then no longer knows its number.
    await Word.run(async (context) => {
      items.forEach(({ id }) => context.document.getAnnotationById(id).delete());
      await context.sync();
    }).catch(() =>
      items.reduce(
        (previous, { id }) =>
          previous.then(() =>
            Word.run(async (context) => {
              context.document.getAnnotationById(id).delete();
              await context.sync();
            }).catch(() => undefined)
          ),
        Promise.resolve()
      )
    );
  }

  /** The menu of an underlined word can replace or ignore it. */
  private async listen(): Promise<void> {
    if (this.listening || !supports("1.8")) {
      return;
    }
    this.listening = true;
    this.handler = async (event) => {
      const item = this.items.filter(({ id }) => id === event.id)[0];
      if (item) {
        this.items = this.items.filter((other) => other !== item);
        this.onAction(item.key, event.action === "Accept" ? event.critiqueSuggestion : null);
      }
    };
    const handler = this.handler;
    await Word.run(async (context) => {
      context.document.onAnnotationPopupAction.add(handler);
      await context.sync();
    });
  }
}

function toCritique({ start, length, suggestions }: UnderlineRequest): Word.Critique {
  const critique: Word.Critique = { colorScheme: Word.CritiqueColorScheme.red, start, length };
  if (supports("1.8")) {
    critique.popupOptions = {
      brandingTextResourceId: "Underline.Brand",
      titleResourceId: "Underline.Title",
      subtitleResourceId: "Underline.Subtitle",
      suggestions,
    };
  }
  return critique;
}
