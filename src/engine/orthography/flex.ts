import type { FlexMap } from "./maps";

interface AffixOp {
  strip: string;
  add: string;
}

export interface FlexRule {
  from: AffixOp;
  to: AffixOp;
}

function parseAffix(side: string): AffixOp | null {
  if (!side || side.startsWith("[")) {
    return null;
  }
  if (side.includes("|")) {
    const [left, right] = side.split("|");
    return {
      strip: left.replace(/^-/, ""),
      add: right.replace(/\+/g, ""),
    };
  }
  if (side.startsWith("-") && side.includes("+")) {
    const rest = side.slice(1);
    const plus = rest.indexOf("+");
    return {
      strip: rest.slice(0, plus),
      add: rest.slice(plus + 1),
    };
  }
  if (side.startsWith("+")) {
    return { strip: "", add: side.slice(1) };
  }
  if (side.startsWith("-")) {
    return { strip: side.slice(1), add: "" };
  }
  return { strip: "", add: side };
}

function applyAffix(stem: string, op: AffixOp): string | null {
  if (op.strip) {
    if (!stem.endsWith(op.strip)) {
      return null;
    }
    return stem.slice(0, stem.length - op.strip.length) + op.add;
  }
  return stem + op.add;
}

/** Parses the suffix rules and sorts them most specific first. Do this once per dictionary. */
export function prepareFlexRules(flex: FlexMap): FlexRule[] {
  const rules: FlexRule[] = [];
  flex.forEach((toSide, fromSide) => {
    const from = parseAffix(fromSide);
    const to = parseAffix(toSide);
    if (from && to && from.add) {
      rules.push({ from, to });
    }
  });
  return rules.sort((a, b) => b.from.add.length - a.from.add.length || b.from.strip.length - a.from.strip.length);
}

export function convertWithFlex(
  word: string,
  lookup: (stem: string) => string[] | null,
  rules: FlexRule[]
): string[] | null {
  for (const { from, to } of rules) {
    if (word.length < from.add.length + 2 || !word.endsWith(from.add)) {
      continue;
    }
    const mapped = lookup(word.slice(0, word.length - from.add.length) + from.strip);
    if (!mapped) {
      continue;
    }
    const converted = mapped
      .map((candidate) => applyAffix(candidate, to))
      .filter((value): value is string => Boolean(value));
    if (converted.length > 0) {
      return converted.filter((value, index) => converted.indexOf(value) === index);
    }
  }
  return null;
}
