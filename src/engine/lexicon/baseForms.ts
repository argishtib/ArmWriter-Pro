import { NOUN_RULES, VERB_RULES, type Ending } from "../orthography/inflection";

/** Forms that no rule produces, in reformed spelling. */
const IRREGULAR: Record<string, string> = {};
const IRREGULAR_LIST = `
տուն: տան տանը տանն տանս տանդ տանից տնից տնով
շուն: շան շանը շանն շանից
հայր: հոր հորը հորն հորս հորդ հորից հորով
մայր: մոր մորը մորն մորս մորդ մորից մորով
եղբայր: եղբոր եղբորը եղբորն եղբորս եղբորդ եղբորից եղբորով
քույր: քրոջ քրոջը քրոջն քրոջս քրոջդ քրոջից քրոջով
մարդ: մարդիկ մարդկանց մարդկանցից մարդկանցով
տղամարդ: տղամարդիկ տղամարդկանց
անձ: անձինք անձանց
կին: կնոջ կնոջը կնոջն կնոջս կնոջդ կնոջից կնոջով կանայք կանանց կանանցից կանանցով
տեր: տիրոջ տիրոջը տիրոջից տիրոջով տյառն
աղջիկ: աղջկա աղջկան աղջկանից
սեր: սիրո սիրուց
օր: օրվա օրվան
արյուն: արյան արյունից
անուն: անվան անվանը անվամբ անունից
մահ: մահվան մահվանը մահվանից մահվամբ
ծնունդ: ծննդյան ծննդյանը
գարուն: գարնան գարնանը
աշուն: աշնան աշնանը
ձմեռ: ձմռան ձմռանը
ամառ: ամռան ամռանը
մանուկ: մանկան մանկանը
դուստր: դստեր դստերը
գալ: եկա եկար եկավ եկանք եկաք եկան եկել եկած եկող գալիս արի եկեք գալով
տալ: տվեցի տվեցիր տվեց տվեցինք տվեցիք տվեցին տվել տված տվող տալիս տուր տվեք
լալ: լացի լացիր լաց լացել լացած լալիս
ուտել: կերա կերար կերավ կերանք կերաք կերան կերել կերած կեր կերեք
անել: արեցի արեցիր արեց արեցինք արեցիք արեցին արել արած արա արեք արի
լինել: եղա եղար եղավ եղանք եղաք եղան եղել եղած լինի լինեն
տանել: տարա տարար տարավ տարանք տարաք տարան տարել տարած տար տարեք
ասել: ասաց ասացի ասացին ասա
գիտենալ: գիտեմ գիտես գիտի գիտե գիտենք գիտեք գիտեն գիտեի գիտեր գիտեին
ունենալ: ունեմ ունես ունի ունենք ունեք ունեն ունեի ունեիր ուներ ունեինք ունեիք ունեին ունեցավ
բանալ: բացի բացեց բացել բացած
`;
for (const line of IRREGULAR_LIST.trim().split("\n")) {
  const [base, forms] = line.split(": ");
  for (const form of forms.split(" ")) {
    IRREGULAR[form] = IRREGULAR[form] ? `${IRREGULAR[form]} ${base}` : base;
  }
}

export const irregularBases = (word: string): string[] =>
  Object.prototype.hasOwnProperty.call(IRREGULAR, word) ? IRREGULAR[word].split(" ") : [];

const rules = (list: string): Ending[] =>
  list
    .trim()
    .split("\n")
    .reduce<Ending[]>((all, line) => {
      const [strip, endings] = line.split(": ");
      return all.concat(endings.split(" ").map((add) => ({ strip: strip === "-" ? "" : strip, add })));
    }, []);

/**
 * Endings the converter handles elsewhere, because their spelling differs between the
 * systems. Both spellings are listed. "-" means the base form has no ending.
 */
const MORE_NOUN_RULES = rules(`
ություն: ության ությանը ությանն ությանս ությանդ ությամբ ությունից ությունների
ութիւն: ութեան ութեանը ութեանն ութեանս ութեանդ ութեամբ ութենէ ութենէն
-: ոջ վա վան ան ք է էն երէ երէն ներէ ներէն երու երուն ներու ներուն երուս երուդ ներուս ներուդ եան յան
`);
const MORE_VERB_RULES = rules(`
ել: եք եցեք եի եիր եր եինք եիք եին էի էիր էր էինք էիք էին է ե ելիս եցավ եցաւ եցար եցաք եցէք եցես
իլ: եցաւ եցար եցաք ի էի էիր էր էինք էիք էին
ալ: ա այ ացեք ացէք այի այիր ար այինք այիք ային ալիս ացավ ացաւ ացար ացաք
նալ: ցեք ցէք ցավ ցաւ ցար ցաք
նել: ա ար ավ աւ աք եք րեք
նիլ: ա ար ավ աւ աք
չել: ա ար ավ աւ աք
չիլ: ա ար աւ աք
`);

const NOUNS = NOUN_RULES.concat(MORE_NOUN_RULES).filter(({ add }) => add.length > 0);
const VERBS = VERB_RULES.concat(MORE_VERB_RULES);

const CONSONANT_END = /[^աեէըիոօուև]$/;

/** The stressed vowel can change when an ending follows: սիրտ-սրտի, լույս-լուսի, սենյակ-սենեկի. */
function restoreVowel(stem: string): string[] {
  const forms: string[] = [];
  if (!CONSONANT_END.test(stem)) {
    return forms;
  }
  for (const back of [1, 2]) {
    const at = stem.length - back;
    if (at < 1 || !CONSONANT_END.test(stem.slice(0, at)) || /[աեէըիոօու]/.test(stem.slice(at))) {
      continue;
    }
    for (const vowel of ["ի", "ու"]) {
      forms.push(stem.slice(0, at) + vowel + stem.slice(at));
    }
  }
  const swap = (from: RegExp, to: string) => {
    if (from.test(stem)) {
      forms.push(stem.replace(from, to));
    }
  };
  swap(/ու([^աեէըիոօու]{1,2})$/, "ույ$1");
  swap(/ու([^աեէըիոօու]{1,2})$/, "ոյ$1");
  swap(/ի([^աեէըիոօու]{1,2})$/, "ե$1");
  swap(/ի([^աեէըիոօու]{1,2})$/, "է$1");
  swap(/ե([^աեէըիոօու]{1,2})$/, "յա$1");
  swap(/ե([^աեէըիոօու]{1,2})$/, "եա$1");
  return forms;
}

function stripEndings(word: string, list: Ending[], add: (form: string, stem: string, rule: Ending) => void): void {
  for (const rule of list) {
    const stem = word.slice(0, word.length - rule.add.length);
    if (stem.length >= 2 && word.endsWith(rule.add)) {
      add(stem + rule.strip, stem, rule);
    }
  }
}

export interface BaseForms {
  /** Forms with regular endings, the most likely first. */
  regular: string[];
  /** Active verbs of passives, and verbs written together with չ or կ. Tried when nothing else is found. */
  fallback: string[];
}

/** Possible base forms. Most of them are not words: the caller keeps those the lexicon has. */
export function baseForms(word: string): BaseForms {
  const nouns: string[] = [];
  const changed: string[] = [];
  const verbs: string[] = [];
  const passives: string[] = [];
  const prefixed: string[] = [];
  const collectVerbs = (form: string, target: string[]) =>
    stripEndings(form, VERBS, (base) => {
      target.push(base);
      // The passive is often not listed: գրվել -> գրել.
      const active = base.replace(/(?:վ|ու)(ել|իլ)$/, "ել");
      if (active !== base && active.length > 3) {
        passives.push(active);
      }
    });

  stripEndings(word, NOUNS, (base, stem, rule) => {
    nouns.push(base);
    if (!rule.strip) {
      changed.push(...restoreVowel(stem));
      // The glide before a vowel is not part of the word: կատվի, լեզվի; երեխայի, կղզիների.
      if (/յ$/.test(stem)) {
        nouns.push(stem.slice(0, -1));
      }
      if (/[վւ]$/.test(stem)) {
        nouns.push(stem.replace(/[վւ]$/, "ու"));
      }
      if (/ու$/.test(stem)) {
        nouns.push(stem);
      }
    }
  });
  collectVerbs(word, verbs);
  const passive = word.replace(/(?:վ|ու)(ել|իլ)$/, "ել");
  if (passive !== word && passive.length > 3) {
    passives.push(passive);
  }
  if (/^[չկ]../.test(word)) {
    const rest = word.slice(1);
    prefixed.push(...(word.charAt(0) === "չ" ? [rest] : []));
    collectVerbs(rest, prefixed);
  }
  if (/^ամ[եէ]նա.../.test(word)) {
    nouns.push(word.slice(5));
  }

  const verbFirst = /(ում|ել|եմ|ես|ենք|եք|ած|եց|եցի|եցին)$/.test(word);
  const distinct = (list: string[]) => list.filter((form, i) => form !== word && list.indexOf(form) === i);
  return {
    regular: distinct(verbFirst ? verbs.concat(nouns, changed) : nouns.concat(verbs, changed)),
    fallback: distinct(passives.concat(prefixed)),
  };
}
