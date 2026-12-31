/**
 * Spelling rules for words the dictionary does not know. Their results are only
 * suggestions: the converter sends every one of them to review.
 * Input is lower case, without marks, and uses the ligature և for both եւ and և.
 */

const V = "աեէըիոօ";
const NOT_V = `[^${V}]`;

/** Letters and sequences that classical and reformed spelling write differently. */
const CLASSICAL_ONLY = new RegExp(`.[էօ]|[^ո]ւ|ու[${V}]|եա|եօ|ոյ(?![${V}])|^յ|..այ$`);

export function hasClassicalSpelling(word: string): boolean {
  return CLASSICAL_ONLY.test(word);
}

export function classicalToReformedRules(word: string): string {
  return word
    .replace(/^յ(?=[աեէըիո])/, "հ")
    .replace(/եայ$/, "յա")
    .replace(/(..)այ$/, "$1ա")
    .replace(/ոյ$/, "ո")
    .replace(new RegExp(`ոյ(?!$|[${V}])`, "g"), "ույ")
    .replace(/եա/g, "յա")
    .replace(/եօ/g, "յո")
    .replace(new RegExp(`իւ(?=$|[${V}])`, "g"), "իվ")
    .replace(/իւ/g, "յու")
    .replace(new RegExp(`(.)ու(?=[${V}])`, "g"), "$1վ")
    .replace(/([^ո])ւ/g, "$1վ")
    .replace(/(.)է/g, "$1ե")
    .replace(/(.)օ/g, "$1ո");
}

/**
 * Reformed spelling lost distinctions that classical spelling makes, so several
 * classical forms are usually possible. The first one is the most likely.
 */
export function reformedToClassicalRules(word: string): string[] {
  const base = word
    .replace(new RegExp(`(^|${NOT_V})յու`, "g"), "$1իւ")
    .replace(new RegExp(`(${NOT_V})յա$`), "$1եայ")
    .replace(new RegExp(`(${NOT_V})յա`, "g"), "$1եա")
    .replace(new RegExp(`(${NOT_V})յո`, "g"), "$1եօ")
    .replace(/ույ/g, "ոյ")
    .replace(new RegExp(`([աի])վ(?![${V}])`, "g"), "$1ւ")
    .replace(new RegExp(`([^${V}և])վ(?=[${V}])`, "g"), "$1ու")
    .replace(/(..)ե$/, "$1է")
    .replace(/ե(?=ք$)/, "է");

  const options = [base];
  const add = (value: string) => {
    if (options.indexOf(value) < 0) {
      options.push(value);
    }
  };
  // Vowels of a regular ending are not in doubt: only the stem can hide an է, օ or յ.
  const ending = /(?:ն?եր)?(?:ից|ով|ում|ուց|ու|ի)?[ընսդ]?$/.exec(base)?.[0] ?? "";
  const cut = base.length - ending.length < 2 ? base.length : base.length - ending.length;
  const stem = base.slice(0, cut);
  const rest = base.slice(cut);
  add(stem.replace(/^հ/, "յ") + rest);
  add(stem.replace(/(.)ե(?![աօւ]|ր?$)/g, "$1է") + rest);
  add(stem.replace(/(.)ո(?![ւյ])/g, "$1օ") + rest);
  if (!rest) {
    add(base.replace(/([^ե].)ա$/, "$1այ"));
    add(base.replace(/(.)ո$/, "$1ոյ"));
  }
  add(word);
  return options;
}