/**
 * Rewrites numbers, abbreviations and punctuation the way they are spoken, before the Armenian voice
 * reads them. The document itself is never changed. Piper already reads ՞ ՜ ՛ ՝ and capital letters well,
 * so those are left alone.
 *
 * The word lists still need to be checked by a fluent reader.
 * Old Word versions run this in Internet Explorer 11, so there is no lookbehind and no u flag.
 */

const LOWER = "\u0561-\u0587";
const UPPER = "\u0531-\u0556";
const LETTERS = UPPER + LOWER;
/** Stands for a space that must not join two numbers into one, such as 10:30 or 5-10. */
const GAP = "\u0001";

/* Numbers */

const UNITS = ["", "մեկ", "երկու", "երեք", "չորս", "հինգ", "վեց", "յոթ", "ութ", "ինը"];
/** Written with the ը that is spoken but not spelled: the voice reads տասնմեկ as "tasnmek". */
const TEENS = [
  "տասը",
  "տասնըմեկ",
  "տասներկու",
  "տասներեք",
  "տասնըչորս",
  "տասնըհինգ",
  "տասնըվեց",
  "տասնըյոթ",
  "տասնութ",
  "տասնինը",
];
const TENS = ["", "", "քսան", "երեսուն", "քառասուն", "հիսուն", "վաթսուն", "յոթանասուն", "ութսուն", "իննըսուն"];
const SCALES: [number, string][] = [
  [1e12, "տրիլիոն"],
  [1e9, "միլիարդ"],
  [1e6, "միլիոն"],
];
const FRACTIONS = ["", "տասնորդական", "հարյուրերորդական", "հազարերորդական"];
const FIRST_ORDINALS = ["", "առաջին", "երկրորդ", "երրորդ", "չորրորդ"];
/** Stems used before -ամյա and -ամյակ: հնգամյա, տասնամյակ. */
const YEAR_STEMS = ["", "մի", "երկ", "եռ", "քառ", "հնգ", "վեց", "յոթ", "ութ", "ինն", "տասն"];

/** A whole number from 0 up to 999 trillion in words. */
export function numberWords(value: number): string {
  if (value === 0) {
    return "զրո";
  }
  const words: string[] = [];
  let rest = value;
  for (const [size, name] of SCALES) {
    if (rest >= size) {
      words.push(belowThousand(Math.floor(rest / size)), name);
      rest %= size;
    }
  }
  if (rest >= 1000) {
    const thousands = Math.floor(rest / 1000);
    if (thousands > 1) {
      words.push(belowThousand(thousands));
    }
    words.push("հազար");
    rest %= 1000;
  }
  if (rest > 0) {
    words.push(belowThousand(rest));
  }
  return words.join(" ");
}

function belowThousand(value: number): string {
  const words: string[] = [];
  const hundreds = Math.floor(value / 100);
  const rest = value % 100;
  if (hundreds > 0) {
    words.push(hundreds > 1 ? `${UNITS[hundreds]} հարյուր` : "հարյուր");
  }
  if (rest >= 20) {
    words.push(TENS[Math.floor(rest / 10)] + UNITS[rest % 10]);
  } else if (rest >= 10) {
    words.push(TEENS[rest - 10]);
  } else if (rest > 0) {
    words.push(UNITS[rest]);
  }
  return words.join(" ");
}

/** The ordinal of a whole number: 1 → առաջին, 5 → հինգերորդ. */
export function ordinalWords(value: number): string {
  if (value > 0 && value < FIRST_ORDINALS.length) {
    return FIRST_ORDINALS[value];
  }
  return `${numberWords(value).replace(/ինը$/, "ինն").replace(/տասը$/, "տասն")}երորդ`;
}

/** Adds a case ending or article to a number or unit: 10-ին → տասին, 2-ից → երկուսից. */
function withEnding(word: string, ending: string): string {
  if (/ը$/.test(word)) {
    if (ending === "ը") {
      return word;
    }
    const stem = word.slice(0, -1);
    return (ending !== "ն" && /ին$/.test(stem) ? `${stem}ն` : stem) + ending;
  }
  if (/երկու$/.test(word) && /^[ըինո]/.test(ending)) {
    return `${word}ս${ending}`;
  }
  if (/ո$/.test(word)) {
    return word + (ending === "ը" ? "ն" : /^[աեիո]/.test(ending) ? `յ${ending}` : ending);
  }
  return word + ending;
}

const digitByDigit = (digits: string): string =>
  digits
    .split("")
    .map((digit) => numberWords(Number(digit)))
    .join(" ");

const wholeWords = (digits: string): string =>
  digits.length > 15 || /^0\d/.test(digits) ? digitByDigit(digits) : numberWords(Number(digits));

interface ParsedNumber {
  words: string;
  /** Set only for a whole number, which can have an ordinal. */
  whole: number | null;
}

/** Tells thousands separators from a decimal point. Armenian texts use both 3,5 and 1,250,000. */
function parseNumber(token: string): ParsedNumber {
  const whole = (digits: string): ParsedNumber => ({
    words: wholeWords(digits),
    whole: digits.length > 15 || /^0\d/.test(digits) ? null : Number(digits),
  });
  const compact = token.replace(/ /g, "");
  const parts = compact.split(/[.,]/);
  if (parts.length === 1) {
    return whole(compact);
  }
  const grouped = parts[0].length <= 3 && parts[0].charAt(0) !== "0";
  const last = parts[parts.length - 1];
  if (grouped && parts.slice(1).every((part) => part.length === 3)) {
    // One group is ambiguous. A decimal does not end in 0, so 5,000 is five thousand and 1,234 a decimal.
    if (parts.length > 2 || /0$/.test(last)) {
      return whole(parts.join(""));
    }
  }
  const separators = compact.replace(/\d/g, "");
  const mixed =
    parts.length > 2 &&
    separators.charAt(separators.length - 1) !== separators.charAt(0) &&
    grouped &&
    parts.slice(1, -1).every((part) => part.length === 3);
  if (parts.length === 2 || mixed) {
    const fraction = FRACTIONS[last.length];
    const tail = fraction ? `${numberWords(Number(last))} ${fraction}` : digitByDigit(last);
    return { words: `${wholeWords(parts.slice(0, -1).join(""))} ամբողջ ${tail}`, whole: null };
  }
  // A date or a section number, such as 05.10.2020 or 1.2.3.
  return { words: parts.map((part) => numberWords(Number(part))).join(" "), whole: null };
}

const MONTHS =
  "հունվարի|փետրվարի|մարտի|ապրիլի|մայիսի|հունիսի|հուլիսի|օգոստոսի|սեպտեմբերի|հոկտեմբերի|նոյեմբերի|դեկտեմբերի";
const AFTER_MONTH = new RegExp(`(?:${MONTHS})\\s*$`);

const NUMBER = new RegExp(
  `(\\d{1,3}(?: \\d{3})+(?!\\d)|\\d+(?:[.,]\\d+)*)(?:-?([${LOWER}]+))?`,
  "g"
);

function speakNumbers(text: string): string {
  return text.replace(NUMBER, (match: string, token: string, ending: string | undefined, at: number) => {
    const before = text.charAt(at - 1);
    if (/[A-Za-z]/.test(before)) {
      return match;
    }
    const { words, whole } = parseNumber(token);
    const space = before && new RegExp(`[${LETTERS}]`).test(before) ? " " : "";
    return space + (ending ? numberWithEnding(words, whole, ending, text.slice(0, at)) : words);
  });
}

function numberWithEnding(words: string, whole: number | null, ending: string, before: string): string {
  if (whole !== null) {
    if (/^րդ/.test(ending)) {
      return ordinalWords(whole) + ending.slice(2);
    }
    // 1-ին is "first", but in a date it is "on the 1st".
    if (whole === 1 && /^ին/.test(ending) && !AFTER_MONTH.test(before)) {
      return FIRST_ORDINALS[1] + ending.slice(2);
    }
    if (/^ամյա/.test(ending) && whole > 0 && whole < YEAR_STEMS.length) {
      return YEAR_STEMS[whole] + ending;
    }
  }
  // The letter of a school class or a section: 5-ա, 3-բ.
  if (ending.length === 1 && !/[ըինս]/.test(ending)) {
    return `${words} ${ending}`;
  }
  return withEnding(words, ending);
}

/* Roman numerals, which the voice reads in English */

const ROMAN_VALUES: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100 };
const ROMAN = /^(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/;

function romanValue(roman: string): number {
  let sum = 0;
  for (let i = 0; i < roman.length; i += 1) {
    const value = ROMAN_VALUES[roman.charAt(i)];
    sum += value < (ROMAN_VALUES[roman.charAt(i + 1)] || 0) ? -value : value;
  }
  return sum;
}

const CENTURY = /([IVXLC]+)(?:\s*[-–—]\s*([IVXLC]+))?(?:-?րդ)?(?=\s*(?:դար|դդ?\.))|([IVXLC]+)-?րդ/g;

function speakRoman(text: string): string {
  return text.replace(CENTURY, (match: string, first?: string, second?: string, single?: string, at?: number) => {
    const numerals = [first || single || "", second || ""].filter(Boolean);
    if (/[A-Za-z]/.test(text.charAt((at || 0) - 1)) || !numerals.every((roman) => ROMAN.test(roman))) {
      return match;
    }
    return numerals.map((roman) => `${romanValue(roman)}-րդ`).join(" ");
  });
}

/* Abbreviations */

/** After a number. */
const MEASURES: Record<string, string> = {
  կմ: "կիլոմետր",
  մ: "մետր",
  սմ: "սանտիմետր",
  մմ: "միլիմետր",
  կգ: "կիլոգրամ",
  գ: "գրամ",
  մգ: "միլիգրամ",
  լ: "լիտր",
  մլ: "միլիլիտր",
  հա: "հեկտար",
  ժ: "ժամ",
  վրկ: "վայրկյան",
  հզ: "հազար",
  մլն: "միլիոն",
  մլրդ: "միլիարդ",
  դր: "դրամ",
};
const MEASURE = new RegExp(
  `(\\d)[ \\t]*(${Object.keys(MEASURES)
    .sort((a, b) => b.length - a.length)
    .join("|")})([²³]?)(?:-([${LOWER}]+))?(?![${LETTERS}])(\\.(?=[ \\t]*[${LOWER}]))?`,
  "g"
);

/** Before a number. */
const REFERENCES: Record<string, string> = {
  էջ: "էջ",
  նկ: "նկար",
  գլ: "գլուխ",
  հոդ: "հոդված",
  աղ: "աղյուսակ",
  հ: "հատոր",
};
const REFERENCE = new RegExp(`(^|[^${LETTERS}])(${Object.keys(REFERENCES).join("|")})\\.[ \\t]*(?=\\d)`, "gi");

/** Anywhere. The dot is required. */
const ABBREVIATIONS: [string, string][] = [
  ["մ\\. ?թ\\. ?ա\\.", "մեր թվարկությունից առաջ"],
  ["մ\\. ?թ\\.", "մեր թվարկության"],
  ["պրոֆ\\.", "պրոֆեսոր"],
  ["դոկտ\\.", "դոկտոր"],
  ["ակադ\\.", "ակադեմիկոս"],
  ["փող\\.", "փողոց"],
  ["պող\\.", "պողոտա"],
  ["բն\\.", "բնակարան"],
  ["հեռ\\.", "հեռախոս"],
  ["ընկ\\.", "ընկեր"],
  ["սբ\\.", "սուրբ"],
];
const ABBREVIATION_RULES = ABBREVIATIONS.map(
  ([pattern, spoken]): [RegExp, string] => [new RegExp(`(^|[^${LETTERS}])${pattern}`, "gi"), spoken]
);

/** Words after "1995 թ." that need the genitive: "1995 թվականի մայիսին". */
const YEAR_OF = new RegExp(
  "^\\s*(?:հունվար|փետրվար|մարտ|ապրիլ|մայիս|հունիս|հուլիս|օգոստոս|սեպտեմբեր|հոկտեմբեր|նոյեմբեր|դեկտեմբեր|" +
    "գարն|ամռ|ամառ|աշն|ձմռ|ձմեռ|ընթացք|սկզբ|կես|վերջ|դրությամբ|համար|բյուջե|պետական)"
);
const YEAR = new RegExp(`(\\d)[ \\t]*(թթ|թ)(?:\\.?-([${LOWER}]+)|\\.|(?![${LETTERS}.]))`, "g");
const CENTURY_ABBREVIATION = new RegExp(`(\\d-րդ)[ \\t]*(դդ|դ)\\.(?:-([${LOWER}]+))?`, "g");

function speakAbbreviations(text: string): string {
  let result = text
    .replace(YEAR, (match: string, digit: string, short: string, ending: string | undefined, at: number, all: string) => {
      const next = all.slice(at + match.length);
      return `${digit} թվական${short === "թթ" ? "ներ" : ""}${ending || (YEAR_OF.test(next) ? "ի" : "ին")}`;
    })
    .replace(
      CENTURY_ABBREVIATION,
      (match: string, ordinal: string, short: string, ending: string | undefined, at: number, all: string) => {
        const lower = new RegExp(`^\\s*[${LOWER}]`).test(all.slice(at + match.length));
        return `${ordinal} դար${short === "դդ" ? "եր" : ""}${ending || (lower ? "ի" : "")}`;
      }
    );
  for (const [pattern, spoken] of ABBREVIATION_RULES) {
    result = result.replace(pattern, (_match: string, before: string) => before + spoken);
  }
  // օր. is "for example" after a pause, but "day" at the end of a sentence.
  return result
    .replace(/(^|[(,;՝։:«\n])([ \t]*)[օՕ]ր\.(?=[ \t]*\S)/g, "$1$2օրինակ")
    .replace(REFERENCE, (_match: string, before: string, short: string) => `${before}${REFERENCES[short.toLowerCase()]} `)
    .replace(MEASURE, (_match: string, digit: string, short: string, power: string, ending: string | undefined) => {
      const kind = power === "²" ? "քառակուսի " : power === "³" ? "խորանարդ " : "";
      return `${digit} ${kind}${withEnding(MEASURES[short], ending || "")}`;
    });
}

/* Signs */

const SIGNS: Record<string, string> = { "%": "տոկոս", "֏": "դրամ", $: "դոլար", "€": "եվրո" };
const SIGN_BEFORE = new RegExp(
  `([֏$€])[ \\t]*(\\d[\\d.,]*\\d|\\d)((?:[ \\t]*(?:հազար|միլիոն|միլիարդ|մլն|մլրդ|հզ)(?![${LETTERS}])\\.?)?)`,
  "g"
);
const SIGN_AFTER = new RegExp(`[ \\t]*([%֏$€])(?:-([${LOWER}]+))?`, "g");

function speakSigns(text: string): string {
  return text
    .replace(/№[ \t]*(?=\d)/g, "համար ")
    .replace(SIGN_BEFORE, "$2$3 $1")
    .replace(
      SIGN_AFTER,
      (_match: string, sign: string, ending: string | undefined) => ` ${withEnding(SIGNS[sign], ending || "")}`
    );
}

/* Punctuation */

const startsLower = (text: string): boolean => new RegExp(`^\\s*[«"(]?[${LOWER}]`).test(text);

function fixPunctuation(text: string): string {
  return (
    text
      // The voice makes no pause at a colon, which many people type in place of ։.
      .replace(new RegExp(`(\\S):(?=\\s|$|[»")\\]${UPPER}])`, "g"), (_match: string, before: string, at: number, all: string) =>
        before + (startsLower(all.slice(at + 2)) ? "," : "։")
      )
      .replace(/[ \t]*(?:\.{2,}|…)/g, (match: string, at: number, all: string) => {
        const next = all.slice(at + match.length);
        return !/\S/.test(all.slice(0, at)) ? "" : startsLower(next) ? ", " : "։";
      })
      // The first letter of a name does not end a sentence: Հ. Թումանյան.
      .replace(new RegExp(`(Յու|[${UPPER}])\\.[ \\t]*(?=[${UPPER}])`, "g"), (match: string, initial: string, at: number, all: string) =>
        new RegExp(`[${LETTERS}]`).test(all.charAt(at - 1)) ? match : `${initial} `
      )
  );
}

/** The Armenian middle stop (միջակետ) is a pause, but the voice reads it as the dot of an abbreviation. */
const MIDDLE_STOP = new RegExp(`([${LETTERS}]{2,}[»")]?)\\.(?=\\s+[«"(]?[${LOWER}])`, "g");

/** Rewrites prepared text, in reformed spelling, as it is spoken. */
export function normalizeSpeech(text: string): string {
  let spoken = text
    .replace(/[\u00A0\u2009\u202F]/g, " ")
    .replace(/\u2024/g, ".")
    .replace(/[\u2010\u2011\u058A]/g, "-")
    .replace(new RegExp(`([${LETTERS}])\``, "g"), "$1՝")
    .replace(/(\d):00(?!\d)/g, "$1")
    .replace(/(\d)[:/](?=\d)/g, `$1${GAP}`)
    .replace(/(\d)[ \t]*[-–—][ \t]*(?=\d)/g, `$1${GAP}`);
  spoken = speakAbbreviations(speakRoman(speakSigns(spoken)));
  spoken = speakNumbers(fixPunctuation(spoken));
  return spoken
    .replace(MIDDLE_STOP, "$1,")
    .replace(new RegExp(GAP, "g"), " ")
    .replace(/[ \t]{2,}/g, " ");
}
