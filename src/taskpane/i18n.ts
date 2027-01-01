export type Language = "en" | "hy";

const STORAGE_KEY = "armenian-orthography-language";

/** The Armenian texts still need to be checked by a fluent reader. */
const texts = {
  title: { en: "ArmWriter Pro", hy: "ArmWriter Pro" },
  language: { en: "Language", hy: "Լեզու" },
  settings: { en: "Settings", hy: "Կարգավորումներ" },
  done: { en: "Done", hy: "Պատրաստ" },
  conversion: { en: "Orthography Switch", hy: "Ուղղագրության փոխարկում" },
  scopeHint: {
    en: "Works on the selected text, or on the whole document if nothing is selected.",
    hy: "Մշակում է ընտրված տեքստը կամ ամբողջ փաստաթուղթը, եթե ոչինչ ընտրված չէ։",
  },
  convertNew: { en: "Convert to New", hy: "Դարձնել նոր" },
  convertOld: { en: "Convert to Old", hy: "Դարձնել հին" },
  hyphenation: { en: "Hyphenation", hy: "Տողադարձ" },
  hyphenHint: {
    en: "Hyphens stay hidden and appear only where a line breaks.",
    hy: "Գծիկները թաքնված են և երևում են միայն տողի վերջում։",
  },
  variant: { en: "Spelling of the text", hy: "Տեքստի ուղղագրությունը" },
  variantAuto: { en: "Detect automatically", hy: "Որոշել ինքնաշխատ" },
  variantNew: { en: "New (reformed)", hy: "Նոր" },
  variantOld: { en: "Old (classical)", hy: "Հին (դասական)" },
  hyphenate: { en: "Hyphenate", hy: "Տողադարձել" },
  removeHyphens: { en: "Remove hyphens", hy: "Հեռացնել գծիկները" },
  review: { en: "Check this word", hy: "Ստուգեք բառը" },
  reviewLeft: { en: "{n} left", hy: "Մնաց՝ {n}" },
  reviewCount: { en: "appears {n} times", hy: "հանդիպում է {n} անգամ" },
  reviewAmbiguous: { en: "This word has more than one spelling.", hy: "Այս բառն ունի մեկից ավելի գրություն։" },
  reviewUnknown: {
    en: "This word is not in the dictionary. The suggestion follows spelling rules.",
    hy: "Այս բառը բառարանում չկա։ Առաջարկը կազմված է կանոններով։",
  },
  replacement: { en: "Replace with", hy: "Փոխարինել" },
  apply: { en: "Replace", hy: "Փոխարինել" },
  skip: { en: "Skip", hy: "Բաց թողնել" },
  always: { en: "Always use this", hy: "Միշտ գրել այսպես" },
  never: { en: "Skip this word everywhere", hy: "Միշտ բաց թողնել այս բառը" },
  skipAll: { en: "Skip all remaining", hy: "Բաց թողնել մնացածը" },
  customList: { en: "My word list", hy: "Իմ բառացանկը" },
  customHint: {
    en: "These spellings come before the dictionary, also when the word has a regular ending.",
    hy: "Այս գրությունները գերադասվում են բառարանից, նաև սովորական վերջավորություններով։",
  },
  classical: { en: "Old spelling", hy: "Հին գրություն" },
  reformed: { en: "New spelling", hy: "Նոր գրություն" },
  add: { en: "Add", hy: "Ավելացնել" },
  remove: { en: "Remove", hy: "Հեռացնել" },
  transfer: { en: "Import or export", hy: "Ներմուծում և արտահանում" },
  transferHint: {
    en: "One pair per line: old spelling, a tab or comma, new spelling.",
    hy: "Յուրաքանչյուր տողում՝ մեկ զույգ. հին գրությունը, ստորակետ կամ Tab, նոր գրությունը։",
  },
  exportList: { en: "Show my list", hy: "Ցույց տալ ցանկը" },
  openFile: { en: "Open file…", hy: "Բացել ֆայլ…" },
  importList: { en: "Import this text", hy: "Ներմուծել տեքստը" },
  cancel: { en: "Cancel", hy: "Դադարեցնել" },

  tabOrthography: { en: "Orthography Switch", hy: "Ուղղագրության փոխարկում" },
  tabSpelling: { en: "Spell Checker", hy: "Ուղղագրության ստուգում" },
  tabHyphenation: { en: "Hyphenation", hy: "Տողադարձ" },
  tabDictionary: { en: "Dictionary", hy: "Բառարան" },
  tabVoice: { en: "Read Aloud", hy: "Կարդալ բարձրաձայն" },
  voiceHint: {
    en: "Speaks Armenian with the voice installed by the Windows setup. The text stays on this computer. Classical spelling is read in the new spelling, without changing the document.",
    hy: "Կարդում է հայերենը Windows-ի տեղադրիչի ձայնով։ Տեքստը մնում է այս համակարգչում։ Հին ուղղագրությունը կարդացվում է նորով, առանց փաստաթուղթը փոխելու։",
  },
  voiceClipboardHint: {
    en: "Read uses the clipboard, so it replaces what you copied before.",
    hy: "Կարդալիս օգտագործվում է սեղմատախտակը, ուստի նախկինում պատճենածը փոխարինվում է։",
  },
  voiceSpeed: { en: "Speed", hy: "Արագությունը" },
  speedSlow: { en: "Slow", hy: "Դանդաղ" },
  speedNormal: { en: "Normal", hy: "Սովորական" },
  speedFast: { en: "Fast", hy: "Արագ" },
  voiceType: { en: "Voice", hy: "Ձայնը" },
  voiceStandard: { en: "Standard", hy: "Սովորական" },
  voiceDeeper: { en: "Deeper", hy: "Ավելի թավ" },
  voiceHigher: { en: "Higher", hy: "Ավելի բարակ" },
  voiceHighest: { en: "Much higher", hy: "Շատ ավելի բարակ" },
  readAloud: { en: "Read", hy: "Կարդալ" },
  readingAloud: { en: "Reading", hy: "Կարդում է" },
  pauseReading: { en: "Pause", hy: "Դադար" },
  continueReading: { en: "Continue", hy: "Շարունակել" },
  stopReading: { en: "Stop", hy: "Կանգնեցնել" },
  speak: { en: "Speak", hy: "Արտասանել" },
  voiceReading: {
    en: "Reading. If nothing is spoken, install ArmWriter Pro with the Windows installer, which includes the Armenian voice.",
    hy: "Կարդում է։ Եթե ձայն չկա, տեղադրեք ArmWriter Pro-ն Windows-ի տեղադրիչով, որն ունի հայերեն ձայնը։",
  },
  voicePaused: { en: "Paused. Choose Continue to go on.", hy: "Կարդալը դադարեցված է։ Շարունակելու համար սեղմեք «Շարունակել»։" },
  voiceStopped: { en: "Stopped reading.", hy: "Կարդալը կանգնեցվեց։" },
  voiceNeedArmenian: { en: "There is no Armenian text to read.", hy: "Կարդալու հայերեն տեքստ չկա։" },
  voicePressAgain: {
    en: "The text is ready. Press Read again.",
    hy: "Տեքստը պատրաստ է։ Նորից սեղմեք «Կարդալ»։",
  },
  voiceCopyFailed: {
    en: "The text could not be prepared for reading. Try again.",
    hy: "Չհաջողվեց պատրաստել տեքստը կարդալու համար։ Կրկնեք։",
  },
  voiceNeedsWindows: {
    en: "Read aloud needs the Windows installer of ArmWriter Pro. It is not available on Mac or Word on the web.",
    hy: "Բարձրաձայն կարդալու համար պետք է ArmWriter Pro-ի Windows տեղադրիչը։ Այն չի աշխատում Mac-ում կամ Word on the web-ում։",
  },
  tabDictate: { en: "Dictate", hy: "Թելադրել" },
  dictateHint: {
    en: "Put the cursor in the document, choose Start and speak Armenian. Each phrase appears at the cursor after a short pause, with punctuation. Undo in Word removes a phrase.",
    hy: "Կուրսորը դրեք փաստաթղթում, սեղմեք «Սկսել» և խոսեք հայերեն։ Յուրաքանչյուր արտահայտություն կարճ դադարից հետո կետադրությամբ հայտնվում է կուրսորի տեղում։ Word-ի Undo հրամանը հեռացնում է այն։",
  },
  dictatePrivacy: {
    en: "Your speech stays on this computer and is not saved. The microphone turns off when you choose Stop, when you close Word, or after two minutes of silence.",
    hy: "Ձեր խոսքը մնում է այս համակարգչում և չի պահպանվում։ Խոսափողն անջատվում է, երբ սեղմում եք «Կանգնեցնել», փակում եք Word-ը կամ երկու րոպե չեք խոսում։",
  },
  dictateClipboardHint: {
    en: "Start and Stop use the clipboard, so they replace what you copied before.",
    hy: "«Սկսել» և «Կանգնեցնել» կոճակներն օգտագործում են սեղմատախտակը, ուստի նախկինում պատճենածը փոխարինվում է։",
  },
  startDictation: { en: "Start", hy: "Սկսել" },
  stopDictation: { en: "Stop", hy: "Կանգնեցնել" },
  dictateListening: {
    en: "Listening. Speak Armenian. Each phrase appears after a short pause.",
    hy: "Լսում է։ Խոսեք հայերեն։ Յուրաքանչյուր արտահայտություն կարճ դադարից հետո հայտնվում է։",
  },
  dictateStarted: {
    en: "Dictation was started. You can speak when Windows shows the microphone in the taskbar. The first start can take up to a minute, because antivirus programs check it. If nothing happens, run the Windows installer again and choose Armenian dictation.",
    hy: "Թելադրությունը գործարկվեց։ Կարող եք խոսել, երբ Windows-ի խնդրագոտում երևա խոսափողը։ Առաջին անգամ դա կարող է տևել մինչև մեկ րոպե, քանի որ հակավիրուսային ծրագիրը ստուգում է այն։ Եթե ոչինչ տեղի չունենա, նորից գործարկեք Windows-ի տեղադրիչը և ընտրեք հայերեն թելադրությունը։",
  },
  dictatePressStart: { en: "Choose Start to turn on the microphone.", hy: "Խոսափողը միացնելու համար սեղմեք «Սկսել»։" },
  dictateStopped: {
    en: "Dictation was stopped. The last words can still appear.",
    hy: "Թելադրությունը կանգնեցվեց։ Վերջին բառերը դեռ կարող են հայտնվել։",
  },
  dictateNeedsWindows: {
    en: "Dictation needs the Windows installer of ArmWriter Pro. It is not available on Mac or Word on the web.",
    hy: "Թելադրելու համար պետք է ArmWriter Pro-ի Windows տեղադրիչը։ Այն չի աշխատում Mac-ում կամ Word on the web-ում։",
  },
  dictionaryChoice: { en: "Dictionary", hy: "Բառարան" },
  dictHyspell: {
    en: "HySpell - Small dictionary (Western Armenian)",
    hy: "HySpell - Փոքր բառարան (արևմտահայերեն)",
  },
  dictAghayan: { en: "Nayiri - Aghayan (Eastern Armenian)", hy: "Նայիրի - Աղայան (արևելահայերեն)" },
  dictMalkhasiants: { en: "Nayiri - Malkhasiants (Eastern Armenian)", hy: "Նայիրի - Մալխասյանց (արևելահայերեն)" },
  dictAcademy: { en: "Nayiri - Academy dictionary (Eastern Armenian)", hy: "Նայիրի - Ակադեմիական բառարան (արևելահայերեն)" },
  dictDonigian: { en: "Nayiri - Donigian (Western Armenian)", hy: "Նայիրի - Տոնիկյան (արևմտահայերեն)" },
  dictSukiasyan1967: {
    en: "Nayiri - Sukiasyan synonyms 1967 (Eastern Armenian)",
    hy: "Նայիրի - Սուքիասյան, հոմանիշներ 1967 (արևելահայերեն)",
  },
  dictSukiasyan2009: {
    en: "Nayiri - Sukiasyan synonyms 2009 (Eastern Armenian)",
    hy: "Նայիրի - Սուքիասյան, հոմանիշներ 2009 (արևելահայերեն)",
  },
  nayiriOpened: {
    en: "Nayiri.com is searching «{word}» in the chosen dictionary. That one word is sent to Nayiri.com.",
    hy: "Nayiri.com կայքը փնտրում է «{word}» բառը ընտրված բառարանում։ Կայքին ուղարկվում է միայն այդ բառը։",
  },
  nayiriAgain: { en: "Search Nayiri.com again", hy: "Նորից փնտրել Nayiri.com կայքում" },
  dictNewOrthography: {
    en: "Show dictionary results in New Orthography",
    hy: "Ցույց տալ բառարանի արդյունքները նոր ուղղագրությամբ",
  },
  lookUp: { en: "Look up the word in the document", hy: "Փնտրել փաստաթղթի բառը" },
  searchLabel: { en: "Or type a word, in either spelling", hy: "Կամ գրեք բառը՝ հին կամ նոր ուղղագրությամբ" },
  search: { en: "Search", hy: "Փնտրել" },
  back: { en: "Back", hy: "Հետ" },
  synonyms: { en: "Synonyms", hy: "Հոմանիշներ" },
  related: { en: "Related words (they list this word as a synonym)", hy: "Մոտ բառեր (որոնց հոմանիշների շարքում է այս բառը)" },
  showAll: { en: "Show all {n}", hy: "Ցույց տալ բոլորը ({n})" },
  showEntry: { en: "Show", hy: "Ցույց տալ" },
  source: { en: "Source", hy: "Աղբյուր" },
  wiktionary: { en: "Armenian Wiktionary", hy: "Հայերեն Վիքիբառարան" },
  swapHint: {
    en: "Click a word to look it up. Click ⇄ to put it in the document instead of «{word}».",
    hy: "Սեղմեք բառի վրա՝ այն փնտրելու համար։ Սեղմեք ⇄՝ փաստաթղթում «{word}» բառը փոխարինելու համար։",
  },
  swapTitle: { en: "Replace «{from}» with «{to}»", hy: "«{from}» բառը փոխարինել «{to}» բառով" },
  swapped: { en: "«{from}» was replaced with «{to}».", hy: "«{from}» բառը փոխարինվեց «{to}» բառով։" },
  swapEnding: {
    en: "The new word is in its base form. Add the ending that «{word}» had, if it needs one.",
    hy: "Նոր բառը ուղիղ ձևով է։ Անհրաժեշտության դեպքում ավելացրեք «{word}» բառի վերջավորությունը։",
  },
  swapSpelling: {
    en: "The spelling of the new word was derived by rules. Please check it.",
    hy: "Նոր բառի գրությունը կազմված է կանոններով։ Ստուգեք այն։",
  },
  swapLost: {
    en: "The word in the document has changed since it was looked up. Look it up again.",
    hy: "Փաստաթղթի բառը փոխվել է։ Նորից փնտրեք այն։",
  },
  noSwap: {
    en: "This word cannot be replaced from here, because it contains tracked changes.",
    hy: "Այս բառն այստեղից հնարավոր չէ փոխարինել, քանի որ այն պարունակում է հետագծված փոփոխություններ։",
  },
  swapFailed: { en: "«{word}» could not be replaced. The text may be protected.", hy: "Չհաջողվեց փոխարինել «{word}» բառը։ Հնարավոր է՝ տեքստը պաշտպանված է։" },
  noWord: {
    en: "Put the cursor in an Armenian word or select one, then try again. You can also type a word.",
    hy: "Կուրսորը դրեք հայերեն բառի մեջ կամ ընտրեք բառը և կրկնեք։ Կարող եք նաև գրել բառը։",
  },
  notFound: { en: "«{word}» was not found.", hy: "«{word}» բառը չգտնվեց։" },
  found: { en: "Looked up: «{word}».", hy: "Փնտրված բառը՝ «{word}»։" },
  moreAt: { en: "«{word}» on Nayiri.com", hy: "«{word}» բառը Nayiri.com կայքում" },
  moreHint: {
    en: "Opens your browser and sends this one word to Nayiri.com.",
    hy: "Բացում է դիտարկիչը և Nayiri.com կայքին ուղարկում միայն այս բառը։",
  },
  malkhasiants: { en: "Malkhasiants, explanatory (1944)", hy: "Մալխասյանց, բացատրական (1944)" },
  aghayan: { en: "Aghayan, explanatory (1976)", hy: "Աղայան, բացատրական (1976)" },
  sukiasyan: { en: "Sukiasyan, synonyms (1967)", hy: "Սուքիասյան, հոմանիշներ (1967)" },
  pos_noun: { en: "noun", hy: "գոյական" },
  pos_adj: { en: "adjective", hy: "ածական" },
  pos_verb: { en: "verb", hy: "բայ" },
  pos_vt: { en: "transitive verb", hy: "ներգործական բայ" },
  pos_vi: { en: "intransitive verb", hy: "չեզոք բայ" },
  pos_vp: { en: "passive verb", hy: "կրավորական բայ" },
  pos_adv: { en: "adverb", hy: "մակբայ" },
  pos_pron: { en: "pronoun", hy: "դերանուն" },
  pos_num: { en: "numeral", hy: "թվական" },
  pos_prep: { en: "adposition", hy: "կապ" },
  pos_conj: { en: "conjunction", hy: "շաղկապ" },
  pos_interj: { en: "interjection", hy: "ձայնարկություն" },
  pos_modal: { en: "modal word", hy: "եղանակավորող բառ" },
  pos_part: { en: "particle", hy: "մասնիկ" },
  pos_name: { en: "proper name", hy: "հատուկ անուն" },
  pos_abbr: { en: "abbreviation", hy: "հապավում" },
  pos_foreign: { en: "foreign word", hy: "օտար բառ" },

  checkSpelling: { en: "Check spelling", hy: "Ստուգել ուղղագրությունը" },
  skipNames: { en: "Skip words that are probably names", hy: "Բաց թողնել հավանական անունները" },
  underline: {
    en: "Underline the words in the document (Microsoft 365 subscription only)",
    hy: "Ընդգծել բառերը փաստաթղթում (միայն Microsoft 365 բաժանորդագրությամբ)",
  },
  replaceAll: { en: "Replace all", hy: "Փոխարինել բոլորը" },
  ignore: { en: "Ignore", hy: "Անտեսել" },
  ignoreAll: { en: "Ignore all", hy: "Անտեսել բոլորը" },
  addToDictionary: { en: "Add to my dictionary", hy: "Ավելացնել իմ բառարանում" },
  showInDocument: { en: "Show in the document", hy: "Ցույց տալ փաստաթղթում" },
  stopChecking: { en: "Stop checking", hy: "Ավարտել ստուգումը" },
  redLines: { en: "Word's own red lines", hy: "Word-ի կարմիր գծերը" },
  redLinesHint: {
    en: "Word reads Armenian as English until it is marked as Armenian, and underlines every word. This removes those lines.",
    hy: "Քանի դեռ տեքստը նշված չէ որպես հայերեն, Word-ը այն ստուգում է որպես անգլերեն և ընդգծում բոլոր բառերը։ Այս կոճակը հեռացնում է այդ գծերը։",
  },
  markArmenian: { en: "Mark the text as Armenian", hy: "Նշել որպես հայերեն" },
  marked: { en: "Paragraphs marked as Armenian: {n}.", hy: "Որպես հայերեն նշված պարբերություններ՝ {n}։" },
  noUnderlines: {
    en: "This Word does not show underlines from add-ins. Use the list here.",
    hy: "Word-ի այս տարբերակը հավելումների ընդգծումներ ցույց չի տալիս։ Օգտվեք այստեղի ցանկից։",
  },
  personal: { en: "My dictionary", hy: "Իմ բառարանը" },
  personalHint: {
    en: "The spell checker accepts these words, also with their usual endings.",
    hy: "Այս բառերը համարվում են ճիշտ, նաև սովորական վերջավորություններով։",
  },
  isUnknown: { en: "This word is not in the dictionary.", hy: "Այս բառը բառարանում չկա։" },
  isOldSpelling: { en: "This word is in the old spelling.", hy: "Այս բառը հին ուղղագրությամբ է։" },
  isNewSpelling: { en: "This word is in the new spelling.", hy: "Այս բառը նոր ուղղագրությամբ է։" },
  noSuggestions: { en: "No suggestions. You can type a correction.", hy: "Առաջարկներ չկան։ Կարող եք գրել ճիշտ ձևը։" },
  checkedNew: { en: "Checked in the new spelling.", hy: "Ստուգվեց նոր ուղղագրությամբ։" },
  checkedOld: { en: "Checked in the old spelling.", hy: "Ստուգվեց հին ուղղագրությամբ։" },
  checkStopped: { en: "Stopped before the end of the text.", hy: "Դադարեցվեց մինչև տեքստի ավարտը։" },
  noMistakes: { en: "No misspelled Armenian words found.", hy: "Սխալ գրված հայերեն բառեր չգտնվեցին։" },
  namesSkipped: { en: "Probable names not checked: {n}.", hy: "Չստուգված հավանական անուններ՝ {n}։" },
  corrected: { en: "Words corrected: {n}.", hy: "Ուղղված բառեր՝ {n}։" },
  needWord: { en: "Enter an Armenian word.", hy: "Գրեք հայերեն բառ։" },
  sameWord: { en: "The word is the same. Change it, or press Ignore.", hy: "Բառը նույնն է։ Փոխեք այն կամ սեղմեք «Անտեսել»։" },
  textChanged: {
    en: "That sentence has changed since the check, so the word was left alone. Check again to be sure.",
    hy: "Նախադասությունը փոխվել է ստուգումից հետո, ուստի բառը չփոխվեց։ Նորից ստուգեք։",
  },
  savedWord: { en: "Added to your dictionary: {word}", hy: "Ավելացված է ձեր բառարանում՝ {word}" },
  shown: { en: "The word is selected in the document.", hy: "Բառն ընտրված է փաստաթղթում։" },
  notShown: {
    en: "The word is not in the main text. Look in the headers, footnotes and text boxes.",
    hy: "Բառը հիմնական տեքստում չէ։ Տեսեք էջագլուխները, ծանոթագրությունները և տեքստային դաշտերը։",
  },

  dictateBusy: {
    en: "Stop dictation before using another tool.",
    hy: "Կանգնեցրեք թելադրությունը՝ մեկ այլ գործիք օգտագործելուց առաջ։",
  },
  loading: { en: "Loading the dictionary…", hy: "Բառարանը բեռնվում է…" },
  loadFailed: { en: "The dictionary could not be loaded: {error}", hy: "Չհաջողվեց բեռնել բառարանը. {error}" },
  ready: { en: "Ready.", hy: "Պատրաստ է։" },
  working: { en: "Working…", hy: "Մշակվում է…" },
  converted: { en: "Words changed: {n}.", hy: "Փոխված բառեր՝ {n}։" },
  hyphenated: { en: "Words hyphenated: {n}.", hy: "Տողադարձված բառեր՝ {n}։" },
  hyphensRemoved: { en: "Words cleared of hyphens: {n}.", hy: "Գծիկներից մաքրված բառեր՝ {n}։" },
  toReview: { en: "Words to check: {n}.", hy: "Ստուգելու բառեր՝ {n}։" },
  skipped: { en: "Words skipped: {n}.", hy: "Բաց թողնված բառեր՝ {n}։" },
  cancelled: {
    en: "Stopped before the end. Use Undo in Word to reverse what was already changed.",
    hy: "Դադարեցվեց մինչև ավարտը։ Կատարված փոփոխությունները հետարկելու համար օգտվեք Word-ի Undo հրամանից։",
  },
  failed: { en: "Could not be changed ({n}): {list}", hy: "Չհաջողվեց փոխել ({n})՝ {list}" },
  refused: {
    en: "Word did not allow any change. The text may be protected, or the document may be open for viewing only. If the button at the top right of Word says Viewing, choose Editing there and try again.",
    hy: "Word-ը թույլ չտվեց որևէ փոփոխություն։ Հնարավոր է՝ տեքստը պաշտպանված է կամ փաստաթուղթը բացված է միայն դիտելու համար։ Եթե Word-ի վերևի աջ անկյունի կոճակի վրա գրված է Viewing, ընտրեք Editing և կրկնեք։",
  },
  cutWords: {
    en: "A word at the edge of the selection was only partly selected, so it was left alone.",
    hy: "Ընտրության եզրին գտնվող բառն ամբողջությամբ ընտրված չէր, ուստի չփոխվեց։",
  },
  trackingPaused: {
    en: "Change tracking was paused while the hidden hyphens were edited.",
    hy: "Թաքնված գծիկները մշակելիս փոփոխությունների հետագծումը դադարեցված էր։",
  },
  error: { en: "Something went wrong: {error}", hy: "Սխալ. {error}" },
  needBoth: {
    en: "Enter one Armenian word in each box.",
    hy: "Յուրաքանչյուր դաշտում գրեք մեկ հայերեն բառ։",
  },
  saved: { en: "Saved: {pair}", hy: "Պահպանված է՝ {pair}" },
  removed: { en: "Removed: {pair}", hy: "Հեռացված է՝ {pair}" },
  imported: { en: "Pairs imported: {n}. Lines not understood: {rejected}.", hy: "Ներմուծված զույգեր՝ {n}։ Չհասկացված տողեր՝ {rejected}։" },
} satisfies Record<string, Record<Language, string>>;

export type TextKey = keyof typeof texts;

let language: Language = "en";

export function initLanguage(hostLanguage: string | undefined): Language {
  const saved = localStorage.getItem(STORAGE_KEY);
  language = saved === "en" || saved === "hy" ? saved : /^hy/i.test(hostLanguage ?? "") ? "hy" : "en";
  return language;
}

export function currentLanguage(): Language {
  return language;
}

export function setLanguage(next: Language): void {
  language = next;
  localStorage.setItem(STORAGE_KEY, next);
}

export function t(key: TextKey, values: Record<string, string | number> = {}): string {
  return texts[key][language].replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ""));
}

/** Fills every element that has a data-text attribute. */
export function translatePage(): void {
  document.documentElement.lang = language;
  const nodes = document.querySelectorAll("[data-text]");
  for (let i = 0; i < nodes.length; i += 1) {
    nodes[i].textContent = t(nodes[i].getAttribute("data-text") as TextKey);
  }
}
