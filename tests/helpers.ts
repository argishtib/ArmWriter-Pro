import { readFileSync } from "fs";
import { resolve } from "path";
import { wordSpans } from "../src/engine/armenian";
import { OrthographyConverter, type ConversionDirection } from "../src/engine/orthography/converter";
import { buildMaps, type OrthographyMaps } from "../src/engine/orthography/maps";

const root = resolve(__dirname, "..");

export function read(relativePath: string): string {
  return readFileSync(resolve(root, relativePath), "utf8");
}

let maps: OrthographyMaps | undefined;

export function loadTestMaps(): OrthographyMaps {
  maps ??= buildMaps(
    read("data/dictionary.txt"),
    read("data/suffixes-to-reformed.txt"),
    read("data/suffixes-to-classical.txt")
  );
  return maps;
}

export function createTestConverter(): OrthographyConverter {
  return new OrthographyConverter(loadTestMaps(), { overrides: JSON.parse(read("data/overrides.json")) });
}

/** Converts a text the way the add-in does, listing the words it would ask about. */
export function convertText(
  converter: OrthographyConverter,
  text: string,
  direction: ConversionDirection
): { text: string; review: string[] } {
  const review: string[] = [];
  let result = "";
  let at = 0;
  for (const span of wordSpans(text)) {
    const candidate = converter.convertWord(span.word, direction);
    result += text.slice(at, span.start) + (candidate.needsReview ? span.word : candidate.suggestion);
    if (candidate.needsReview) {
      review.push(candidate.key);
    }
    at = span.end;
  }
  return { text: result + text.slice(at), review };
}
