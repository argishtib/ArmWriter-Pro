/**
 * The dictionary lists base forms, and its suffix files only cover endings whose
 * spelling differs between the systems. This module covers regular word formation
 * where the ending is the same in both: քոյր-ը / քույր-ը, սկսուել-եց / սկսվել-եց.
 *
 * Every function returns all distinct results, so that a word whose possible base
 * forms disagree is treated as ambiguous and goes to review.
 */

/** Finds the counterparts of a word, or null when it is unknown. */
export type Lookup = (word: string) => string[] | null;

const VOWEL_START = /^[աեէըիոօ]/;
const ARTICLES = ["ը", "ն", "ս", "դ"];

function nounEndings(): string[] {
  const endings: string[] = [];
  for (const plural of ["", "եր", "ներ"]) {
    for (const ending of ["", "ի", "ից", "ով", "ում", "ու", "ուց", "ուն"]) {
      const definite = ["", "ի", "ում", "ու"].indexOf(ending) >= 0;
      for (const article of ["", ...(definite ? ARTICLES : ["ս", "դ"])]) {
        const text = plural + ending + article;
        if (text && endings.indexOf(text) < 0) {
          endings.push(text);
        }
      }
    }
  }
  return endings;
}

/** Infinitive ending -> endings that replace it. */
const VERB_ENDINGS: Array<[string, string]> = [
  ["ել", "եմ ես ենք են ում եց եցի եցիր եցինք եցիք եցին եցան եցանք ած ող ի իր իս իք ինք ին իցիք ելիք ելի"],
  ["իլ", "իմ իս ի ինք իք ին ում եցի եցիր եցան եցանք ած ող ելիք ելի"],
  ["ալ", "ամ աս անք ան աք ում աց ացի ացիր ացինք ացիք ացին ացան ացանք ացել ացած ացող ող ած ալիք ալի"],
  ["ուլ", "ում ուս ու ունք ուք ուն ած ող ուլիք ուլի"],
  ["նալ", "ցել ցած ցող ց ցի ցիր ցինք ցիք ցին ցան ցանք"],
  ["նել", "ել ած ի իր իս ինք իք ին ան անք րել րած րի րիր րինք րիք րին րեց ր"],
  ["նիլ", "ել ած ի իր իս ան անք"],
  ["չել", "ել ած ի իր իս ինք իք ին ան անք"],
  ["չիլ", "ել ած ի իր իս ան անք"],
];

export interface Ending {
  /** What the base form has instead of `add`. */
  strip: string;
  add: string;
}

const NOUNS = nounEndings();
export const NOUN_RULES: Ending[] = [
  ...NOUNS.map((add) => ({ strip: "", add })),
  // կղզի: կղզու, կղզուց. կատարում: կատարման, կատարմամբ.
  ...["ու", "ուն", "ուց", "ուս", "ուդ", "ում"].map((add) => ({ strip: "ի", add })),
  ...["ման", "մանը", "մանն", "մանս", "մամբ"].map((add) => ({ strip: "ում", add })),
];
export const VERB_RULES: Ending[] = [];
for (const [strip, endings] of VERB_ENDINGS) {
  for (const ending of endings.split(" ")) {
    // Participles are declined like nouns: գրած, գրածը, գրածների.
    const declined = /(ած|ող|ելիք|ալիք|ուլիք)$/.test(ending) ? ["", ...NOUNS] : [""];
    for (const extra of declined) {
      VERB_RULES.push({ strip, add: ending + extra });
    }
  }
}

function collect(word: string, rules: Ending[], lookup: Lookup, found: string[]): void {
  const push = (form: string) => {
    if (found.indexOf(form) < 0) {
      found.push(form);
    }
  };
  for (const { strip, add } of rules) {
    if (word.length < add.length + 2 || !word.endsWith(add)) {
      continue;
    }
    const stem = word.slice(0, word.length - add.length);
    const direct = lookup(stem + strip);
    for (const candidate of direct ?? []) {
      if (candidate.endsWith(strip)) {
        let base = candidate.slice(0, candidate.length - strip.length);
        // Classical արքայ drops its յ before a consonant: արքաներ.
        if (/ա$/.test(stem) && /այ$/.test(base) && !VOWEL_START.test(add)) {
          base = base.slice(0, -1);
        }
        // Classical կլիմայ loses its final յ, but not before a vowel: կլիմայի.
        const glide = /յ$/.test(stem) && !/յ$/.test(base) && VOWEL_START.test(add) ? "յ" : "";
        push(base + glide + add);
      }
    }
    if (!direct && !strip && /[աոի]յ$/.test(stem) && VOWEL_START.test(add)) {
      for (const candidate of lookup(stem.slice(0, -1)) ?? []) {
        push(candidate + (/յ$/.test(candidate) ? "" : "յ") + add);
      }
    }
  }
}

/**
 * @param lookup finds base forms
 * @param lookupChanged finds forms with an ending that changes spelling
 */
export function convertInflected(word: string, lookup: Lookup, lookupChanged: Lookup): string[] | null {
  const found: string[] = [];
  collect(word, NOUN_RULES, lookup, found);
  if (found.length === 0) {
    collect(word, VERB_RULES, lookup, found);
  }

  // An article can follow an ending that changes: պատմութեան-ը / պատմության-ը.
  const last = word.charAt(word.length - 1);
  const rest = word.slice(0, -1);
  if (found.length === 0 && word.length > 3 && ARTICLES.indexOf(last) >= 0 && !/այ$/.test(rest)) {
    for (const form of lookupChanged(rest) ?? []) {
      if (!/յ$/.test(form)) {
        found.push(form + last);
      }
    }
  }

  // Negation and future prefixes are written together with the verb: չսկսվեց, կսկսվի.
  if (found.length === 0 && /^[չկ]../.test(word)) {
    const verb = word.slice(1);
    collect(verb, VERB_RULES, lookup, found);
    const forms = found.length > 0 ? found.splice(0) : lookupChanged(verb) ?? (word.charAt(0) === "չ" ? lookup(verb) : null) ?? [];
    for (const form of forms) {
      found.push(word.charAt(0) + form);
    }
  }
  return found.length > 0 ? found : null;
}

/** Adds plurals to a lookup, for endings that follow them: լեռներ-էն / լեռներ-են. */
export function pluralLookup(lookup: Lookup): Lookup {
  return (word) => {
    const found = lookup(word);
    const plural = /..(ն?եր)$/.exec(word);
    if (found || !plural) {
      return found;
    }
    for (const ending of plural[1] === "ներ" ? ["ներ", "եր"] : ["եր"]) {
      const forms = lookup(word.slice(0, -ending.length));
      if (forms) {
        return forms.map((form) => form.replace(/այ$/, "ա") + ending);
      }
    }
    return null;
  };
}

/**
 * Reformed spelling writes both the plural -եր and the past tense -էր as -եր, and both
 * the verb ending -են and the ablative -էն as -են. The first reading is far more
 * common, so it wins whenever its base form exists.
 */
export function convertCommonReading(word: string, lookup: Lookup): string[] | null {
  if (/..եր$/.test(word)) {
    const forms = lookup(word.slice(0, -2));
    return forms && forms.map((form) => form + "եր");
  }
  const verb = /^(..+)(եմ|ես|ենք|են)$/.exec(word);
  const forms = verb && lookup(verb[1] + "ել");
  return verb && forms ? forms.filter((form) => /ել$/.test(form)).map((form) => form.slice(0, -2) + verb[2]) : null;
}

/** Derives a passive from its active verb: կառուցել -> կառուցուել / կառուցվել. */
export function passiveLookup(lookup: Lookup, toReformed: boolean): Lookup {
  const [from, to] = toReformed ? ["ու", "վ"] : ["վ", "ու"];
  return (word) => {
    const found = lookup(word);
    if (found) {
      return found;
    }
    for (const infinitive of ["ել", "իլ"]) {
      const ending = from + infinitive;
      if (word.length > ending.length + 2 && word.endsWith(ending)) {
        const stem = word.slice(0, word.length - ending.length);
        // Causatives lose their ն: սովորեցնել -> սովորեցուել.
        const forms = (lookup(stem + "ել") ?? (/ց$/.test(stem) ? lookup(stem + "նել") : null) ?? [])
          .filter((form) => /ել$/.test(form))
          .map((form) => form.replace(/(ց)նել$|ել$/, "$1") + to + infinitive);
        return forms.length > 0 ? forms : null;
      }
    }
    return null;
  };
}

const PREFIXES = ["վեր", "վերա", "ենթա", "հակա", "նախա", "արտա", "ներ", "գեր", "համա", "ան", "ամենա", "միջ", "բազմա"];

/** Converts a compound whose parts are both known: քաղաք-ա-շինութիւն. */
export function convertCompound(word: string, lookup: Lookup, lookupAny: Lookup): string[] | null {
  const found: string[] = [];
  const join = (first: string, second: string[] | null) => {
    for (const part of second ?? []) {
      if (found.indexOf(first + part) < 0) {
        found.push(first + part);
      }
    }
  };
  for (const prefix of PREFIXES) {
    if (word.length >= prefix.length + 4 && word.slice(0, prefix.length) === prefix) {
      join(prefix, lookupAny(word.slice(prefix.length)));
    }
  }
  for (let i = 3; i < word.length - 4 && found.length === 0; i += 1) {
    if (word.charAt(i) === "ա") {
      const second = lookupAny(word.slice(i + 1));
      for (const first of (second && lookup(word.slice(0, i))) ?? []) {
        const glide = word.charAt(i - 1) === "յ" && !/յ$/.test(first) ? "յ" : "";
        join(first + glide + "ա", second);
      }
    }
  }
  return found.length > 0 ? found : null;
}
