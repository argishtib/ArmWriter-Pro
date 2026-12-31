import { detectSpelling, hasArmenian, stripHyphenMarks, wordSpans } from "../armenian";
import type { OrthographyConverter } from "../orthography/converter";
import { normalizeSpeech } from "./normalize";

const MAX_CHUNK = 280;
/** The first passages are short: speech starts sooner, and each one is ready before the last one ends. */
const FIRST_CHUNKS = [120, 160, 220];
/** Armenian ՞ and ՜ often sit inside a word, so they are not treated as sentence ends. */
const SENTENCE_END = /[։!?]/;
const CLOSING = /[»"”)\]]/;

/** Prepares document text for the local Armenian voice. The document itself is not changed. */
export function prepareSpeechText(text: string, converter?: OrthographyConverter | null): string {
  let prepared = stripHyphenMarks(text)
    .replace(/\u0007/g, " ")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (converter && detectSpelling(prepared) === "classical") {
    prepared = convertSpeechSpelling(prepared, converter);
  }
  return normalizeSpeech(prepared);
}

/** Converts classical spelling to reformed spelling so the Eastern Armenian voice can read it. */
export function convertSpeechSpelling(text: string, converter: OrthographyConverter): string {
  let result = "";
  let at = 0;
  for (const span of wordSpans(text)) {
    result += text.slice(at, span.start) + converter.convertWord(span.word, "toReformed").suggestion;
    at = span.end;
  }
  return result + text.slice(at);
}

/** Splits prepared text into passages at sentence ends. The first passage is one sentence. */
export function chunkSpeech(text: string, maxLength = MAX_CHUNK): string[] {
  const chunks: string[] = [];
  const limit = (): number => Math.min(maxLength, FIRST_CHUNKS[chunks.length] || maxLength);
  let current = "";
  for (const part of splitSentences(text)) {
    let piece = part.replace(/\s+/g, " ").trim();
    if (!isSpeakable(piece)) {
      continue;
    }
    if (/\n$/.test(part) && !/[։.!?,;:՝]["»”)\]]?$/.test(piece)) {
      // A heading or list item has no full stop, but the voice needs one to pause after it.
      piece += "։";
    }
    if (current && (current + " " + piece).length <= limit()) {
      current += " " + piece;
    } else {
      if (current) {
        chunks.push(current);
      }
      current = piece;
    }
    while (current.length > limit()) {
      const cut = cutPoint(current, limit());
      chunks.push(current.slice(0, cut).trim());
      current = current.slice(cut).trim();
    }
    if (chunks.length === 0) {
      chunks.push(current);
      current = "";
    }
  }
  if (current) {
    chunks.push(current);
  }
  return chunks;
}

/** One clipboard payload: prepared chunks separated by blank lines. */
export function speechPayload(text: string, converter?: OrthographyConverter | null): string {
  return chunkSpeech(prepareSpeechText(text, converter)).join("\n\n");
}

const isSpeakable = (text: string): boolean => hasArmenian(text) || /[A-Za-z0-9]/.test(text);

function splitSentences(text: string): string[] {
  const parts: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] !== "\n" && !endsSentence(text, i)) {
      continue;
    }
    while (text[i] !== "\n" && i + 1 < text.length && (SENTENCE_END.test(text[i + 1]) || CLOSING.test(text[i + 1]))) {
      i += 1;
    }
    if (text[i] !== "\n" && text[i + 1] === "\n") {
      i += 1;
    }
    parts.push(text.slice(start, i + 1));
    start = i + 1;
  }
  if (start < text.length) {
    parts.push(text.slice(start));
  }
  return parts;
}

/** A dot ends a sentence only before a space, and not when the sentence goes on in lower case. */
function endsSentence(text: string, at: number): boolean {
  if (text[at] !== ".") {
    return SENTENCE_END.test(text[at]);
  }
  return /^["»”)\]]?(?:\s+[^\sա-և]|\s*$)/.test(text.slice(at + 1, at + 20));
}

/** The best place to divide a sentence that is too long: after a pause, or else at a space. */
function cutPoint(text: string, maxLength: number): number {
  const head = text.slice(0, maxLength);
  const pause = Math.max(head.lastIndexOf(", "), head.lastIndexOf("՝ "), head.lastIndexOf("; "));
  if (pause >= maxLength / 3) {
    return pause + 1;
  }
  const space = text.lastIndexOf(" ", maxLength);
  return space >= maxLength / 2 ? space : maxLength;
}
