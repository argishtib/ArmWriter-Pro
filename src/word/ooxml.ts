import { OPTIONAL_HYPHEN } from "../engine/armenian";
import { diffHunks } from "../engine/diff";
import type { TextEdit } from "../engine/plan";

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const XML = "http://www.w3.org/XML/1998/namespace";

/** Stands for pictures, note references and other content that is not text. */
const OBJECT = "\uFFFC";

interface Piece {
  node: Element;
  /** "text" pieces can be rewritten; "other" ones only hold their place. */
  kind: "text" | "other";
  text: string;
  deleted: boolean;
  /** Formatting of the run, so words written in one format can be recognised. */
  format: string;
  start: number;
}

/** One paragraph of the document, with its text joined across formatting runs. */
export class OoxmlParagraph {
  /** Visible text: tracked deletions are left out, optional hyphens are U+001F. */
  readonly text: string;
  private readonly live: Piece[];

  constructor(
    private readonly pieces: Piece[],
    /** Inside a text box, which Word's paragraph list does not include. */
    readonly inTextBox: boolean,
    /** A text box is stored twice, for new and old versions of Word. True for the second copy. */
    readonly isFallbackCopy: boolean,
    /** Must not be replaced as a whole: section break, content control, comment, part of a longer field. */
    readonly isDelicate: boolean,
    /** A comment or bookmark is attached to some of the text, and is lost if that text is replaced. */
    readonly hasAnchors: boolean
  ) {
    this.live = pieces.filter((piece) => !piece.deleted);
    let at = 0;
    for (const piece of this.live) {
      piece.start = at;
      at += piece.text.length;
    }
    this.text = this.live.map((piece) => piece.text).join("");
  }

  /** Text as Word's search sees it, including tracked deletions. */
  get searchableText(): string {
    return this.pieces.map((piece) => piece.text).join("");
  }

  /** Converts an offset in `text` to an offset in `searchableText`. */
  toSearchable(offset: number): number {
    let at = 0;
    for (const piece of this.pieces) {
      if (!piece.deleted && offset < piece.start + piece.text.length) {
        return at + Math.max(0, offset - piece.start);
      }
      at += piece.text.length;
    }
    return at;
  }

  hasUniformFormat(start: number, end: number): boolean {
    const touched = this.live.filter((piece) => piece.start < end && piece.start + piece.text.length > start);
    return touched.every((piece) => piece.format === touched[0].format);
  }

  /** Writes edits back into the original runs, so each letter keeps its formatting. */
  apply(edits: TextEdit[]): void {
    const changed = new Map<Piece, string>();
    // Right to left, so offsets to the left of each change stay valid.
    for (const edit of edits.slice().sort((a, b) => b.start - a.start)) {
      const hunks = diffHunks(this.text.slice(edit.start, edit.end), edit.text);
      for (const hunk of hunks.reverse()) {
        const start = edit.start + hunk.start;
        const end = edit.start + hunk.end;
        const anchor = this.findAnchor(start, end, edit.start);
        for (const piece of this.live) {
          const limit = piece.text.length;
          const from = Math.min(Math.max(start - piece.start, 0), limit);
          const to = Math.min(Math.max(end - piece.start, from), limit);
          const inserted = piece === anchor ? hunk.text : "";
          if (to > from || inserted) {
            const current = changed.get(piece) ?? piece.text;
            changed.set(piece, current.slice(0, from) + inserted + current.slice(to));
          }
        }
      }
    }
    changed.forEach((text, piece) => {
      if (text !== piece.text) {
        writePiece(piece.node, text);
      }
    });
  }

  /** The run that receives new letters: where the replaced letters began, else the letter before. */
  private findAnchor(start: number, end: number, wordStart: number): Piece | undefined {
    const at = end > start || start === wordStart ? start : start - 1;
    return this.live.find((piece) => piece.kind === "text" && piece.start <= at && at < piece.start + piece.text.length);
  }
}

export class OoxmlFragment {
  readonly paragraphs: OoxmlParagraph[] = [];

  constructor(private readonly xml: Document) {
    const body = findBody(xml);
    if (!body) {
      throw new Error("Word returned a fragment without a document body.");
    }
    const nodes = body.getElementsByTagNameNS(W, "p");
    let fieldDepth = 0;
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      const pieces: Piece[] = [];
      const field = { depth: 0, lowest: 0 };
      collectPieces(node, false, "", pieces, field);
      const inTextBox = hasAncestor(node, "txbxContent", body);
      const spansFields = !inTextBox && (fieldDepth > 0 || field.depth !== 0 || field.lowest < 0);
      if (!inTextBox) {
        fieldDepth = Math.max(0, fieldDepth + field.depth);
      }
      this.paragraphs.push(
        new OoxmlParagraph(
          pieces,
          inTextBox,
          hasAncestor(node, "Fallback", body),
          spansFields || hasAncestor(node, "sdt", body) || contains(node, DELICATE),
          contains(node, ANCHORS)
        )
      );
    }
  }

  static parse(ooxml: string): OoxmlFragment {
    const xml = new DOMParser().parseFromString(ooxml, "application/xml");
    if (xml.getElementsByTagName("parsererror").length > 0) {
      throw new Error("Word returned XML that could not be read.");
    }
    return new OoxmlFragment(xml);
  }

  /** Paragraphs in the order of Word's own paragraph list. */
  get mainParagraphs(): OoxmlParagraph[] {
    return this.paragraphs.filter((paragraph) => !paragraph.inTextBox);
  }

  toString(): string {
    return new XMLSerializer().serializeToString(this.xml);
  }
}

/** The fragment is a whole package. Only the document body may change, not styles or notes. */
function findBody(xml: Document): Element | null {
  const documents = xml.getElementsByTagNameNS(W, "document");
  const root = documents.length > 0 ? documents[0] : xml.documentElement;
  const bodies = root.getElementsByTagNameNS(W, "body");
  return bodies.length > 0 ? bodies[0] : null;
}

function collectPieces(
  parent: Element,
  deleted: boolean,
  format: string,
  pieces: Piece[],
  field: { depth: number; lowest: number }
): void {
  for (let child = parent.firstChild; child; child = child.nextSibling) {
    if (child.nodeType !== 1) {
      continue;
    }
    const node = child as Element;
    const add = (kind: Piece["kind"], text: string, isDeleted = deleted) =>
      pieces.push({ node, kind, text, deleted: isDeleted, format, start: 0 });

    switch (node.localName) {
      case "p":
      case "txbxContent":
      case "pPr":
      case "rPr":
      case "instrText":
      case "delInstrText":
        break;
      case "r":
        collectPieces(node, deleted, formatOf(node), pieces, field);
        break;
      case "del":
      case "moveFrom":
        collectPieces(node, true, format, pieces, field);
        break;
      case "t":
        add("text", node.textContent ?? "");
        break;
      case "delText":
        add("other", node.textContent ?? "", true);
        break;
      case "softHyphen":
        add("text", OPTIONAL_HYPHEN);
        break;
      case "noBreakHyphen":
        add("other", "\u001E");
        break;
      case "tab":
      case "ptab":
        add("other", "\t");
        break;
      case "br":
      case "cr":
        add("other", "\v");
        break;
      case "fldChar": {
        const type = node.getAttributeNS(W, "fldCharType");
        field.depth += type === "begin" ? 1 : type === "end" ? -1 : 0;
        field.lowest = Math.min(field.lowest, field.depth);
        break;
      }
      case "sym":
      case "drawing":
      case "pict":
      case "object":
      case "footnoteReference":
      case "endnoteReference":
        add("other", OBJECT);
        break;
      default:
        collectPieces(node, deleted, format, pieces, field);
    }
  }
}

/** Language and proofing settings do not affect how a word looks. */
function formatOf(run: Element): string {
  for (let child = run.firstChild; child; child = child.nextSibling) {
    if ((child as Element).localName === "rPr") {
      const parts: string[] = [];
      for (let item = child.firstChild; item; item = item.nextSibling) {
        const node = item as Element;
        if (node.nodeType === 1 && node.localName !== "lang" && node.localName !== "noProof") {
          const attributes: string[] = [];
          for (let i = 0; i < node.attributes.length; i += 1) {
            attributes.push(`${node.attributes[i].name}=${node.attributes[i].value}`);
          }
          parts.push(`${node.localName}[${attributes.join(",")}]`);
        }
      }
      return parts.join("");
    }
  }
  return "";
}

const DELICATE = ["sectPr", "sdt", "commentRangeStart", "commentRangeEnd", "commentReference", "permStart", "permEnd", "object"];

const ANCHORS = ["commentRangeStart", "commentRangeEnd", "bookmarkStart", "bookmarkEnd", "permStart", "permEnd"];

function contains(node: Element, names: string[]): boolean {
  return names.some((name) => node.getElementsByTagNameNS(W, name).length > 0);
}

function hasAncestor(node: Element, name: string, stop: Element): boolean {
  for (let parent = node.parentNode as Element | null; parent && parent !== stop; parent = parent.parentNode as Element | null) {
    if (parent.localName === name) {
      return true;
    }
  }
  return false;
}

/** Replaces one text element with text and `<w:softHyphen/>` elements. */
function writePiece(node: Element, text: string): void {
  const xml = node.ownerDocument;
  const parent = node.parentNode as Node;
  const prefix = node.prefix ? `${node.prefix}:` : "";
  const append = (name: string, content?: string) => {
    const element = xml.createElementNS(W, prefix + name);
    if (content !== undefined) {
      element.setAttributeNS(XML, "xml:space", "preserve");
      element.textContent = content;
    }
    parent.insertBefore(element, node);
  };

  let pending = "";
  for (const ch of text.split("")) {
    if (ch !== OPTIONAL_HYPHEN) {
      pending += ch;
      continue;
    }
    if (pending) {
      append("t", pending);
      pending = "";
    }
    append("softHyphen");
  }
  if (pending) {
    append("t", pending);
  }
  parent.removeChild(node);
}
