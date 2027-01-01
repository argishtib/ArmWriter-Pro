/* The Armenian guide text still needs to be checked by a fluent reader. */
(function () {
  const STORAGE_KEY = "armwriter-guide-language";
  const texts = {
    title: {
      en: "ArmWriter Pro: Armenian writing tools for Microsoft Word",
      hy: "ArmWriter Pro. հայերեն գրելու գործիքներ Microsoft Word-ի համար",
    },
    description: {
      en: "Free Armenian spell checker, old and new spelling conversion, hyphenation and dictionary for Microsoft Word.",
      hy: "Անվճար հայերեն ուղղագրության ստուգիչ, հին և նոր ուղղագրության փոխարկում, տողադարձ և բառարան Microsoft Word-ի համար։",
    },
    language: { en: "Language", hy: "Լեզու" },
    h1: { en: "Armenian writing tools for Microsoft Word", hy: "Հայերեն գրելու գործիքներ Microsoft Word-ի համար" },
    lead: {
      en: "Check spelling, switch between the old and new orthography, hyphenate, look up words, dictate, and read Armenian aloud without leaving your document. Free and open source.",
      hy: "Ստուգեք ուղղագրությունը, փոխարկեք հին և նոր ուղղագրությունը, տողադարձեք, փնտրեք բառեր, թելադրեք և կարդացեք հայերենը բարձրաձայն՝ առանց փաստաթղթից դուրս գալու։ Անվճար և բաց կոդով։",
    },
    downloadWindows: { en: "Download for Windows", hy: "Ներբեռնել Windows-ի համար" },
    downloadMac: { en: "Download for Mac", hy: "Ներբեռնել Mac-ի համար" },
    latestVersion: { en: "Latest version:", hy: "Վերջին տարբերակը՝" },
    note: {
      en: 'Needs Word 2016 or later, or Microsoft 365, and an internet connection. <a href="#word-versions">Which versions are supported?</a>',
      hy: 'Պետք է Word 2016 կամ ավելի նոր տարբերակ, կամ Microsoft 365, և ինտերնետ կապ։ <a href="#word-versions">Ո՞ր տարբերակներն են աջակցվում։</a>',
    },
    navLabel: { en: "On this page", hy: "Այս էջում" },
    navFeatures: { en: "Features", hy: "Հնարավորություններ" },
    navInstall: { en: "Install", hy: "Տեղադրում" },
    navUse: { en: "How to use", hy: "Ինչպես օգտվել" },
    navWord: { en: "Word versions", hy: "Word-ի տարբերակներ" },
    navVersions: { en: "Versions", hy: "Տարբերակներ" },
    navUpdate: { en: "Update and uninstall", hy: "Թարմացում և հեռացում" },
    navProblems: { en: "Problems", hy: "Խնդիրներ" },
    navPrivacy: { en: "Privacy", hy: "Գաղտնիություն" },
    featuresIntro: {
      en: 'Every tool works on the <b>selected text</b>, or on the <b>whole document</b> if nothing is selected. The steps are in <a href="#use">How to use</a>.',
      hy: 'Յուրաքանչյուր գործիք աշխատում է <b>ընտրված տեքստի</b> վրա, կամ <b>ամբողջ փաստաթղթի</b> վրա, եթե ոչինչ ընտրված չէ։ Քայլերը գրված են <a href="#use">Ինչպես օգտվել</a> բաժնում։',
    },
    featSpellName: { en: "Spell Checker", hy: "Ուղղագրության ստուգում" },
    featOrthoName: { en: "Orthography Switch", hy: "Ուղղագրության փոխարկում" },
    featHyphenName: { en: "Hyphenation", hy: "Տողադարձ" },
    featDictName: { en: "Dictionary", hy: "Բառարան" },
    featReadName: { en: "Read Aloud", hy: "Կարդալ բարձրաձայն" },
    featDictateName: { en: "Dictate", hy: "Թելադրել" },
    featSpell: {
      en: '<a href="#spell-checker"><b>Spell Checker</b></a>. Finds misspelled words in the old or the new spelling and suggests corrections. You can add words to your own dictionary.',
      hy: '<a href="#spell-checker"><b>Ուղղագրության ստուգում</b></a>. Գտնում է սխալ գրված բառերը հին կամ նոր ուղղագրությամբ և առաջարկում ուղղումներ։ Կարող եք բառեր ավելացնել ձեր բառարանում։',
    },
    featOrtho: {
      en: '<a href="#orthography"><b>Orthography Switch</b></a>. Converts between the old (classical) and new (reformed) spelling, and asks about words with several possible spellings.',
      hy: '<a href="#orthography"><b>Ուղղագրության փոխարկում</b></a>. Փոխարկում է հին (դասական) և նոր ուղղագրության միջև և հարցնում այն բառերի մասին, որոնք ունեն մեկից ավելի գրություն։',
    },
    featHyphen: {
      en: '<a href="#hyphenation"><b>Hyphenation</b></a>. Lets Word break Armenian words at the end of a line, with hidden hyphens.',
      hy: '<a href="#hyphenation"><b>Տողադարձ</b></a>. Թույլ է տալիս Word-ին հայերեն բառերը կոտրել տողի վերջում՝ թաքնված գծիկներով։',
    },
    featDict: {
      en: '<a href="#dictionary"><b>Dictionary</b></a>. Looks up a word in HySpell or in a Nayiri.com dictionary. HySpell shows meanings and synonyms for about 19,000 words, and can put a synonym in your document.',
      hy: '<a href="#dictionary"><b>Բառարան</b></a>. Փնտրում է բառը HySpell-ում կամ Nayiri.com-ի բառարանում։ HySpell-ը ցույց է տալիս մոտ 19,000 բառի իմաստներն ու հոմանիշները և կարող է հոմանիշը դնել ձեր փաստաթղթում։',
    },
    featRead: {
      en: '<a href="#read-aloud"><b>Read Aloud</b></a>. Speaks the selected Armenian text, or the whole document, with a local Windows voice.',
      hy: '<a href="#read-aloud"><b>Կարդալ բարձրաձայն</b></a>. Կարդում է ընտրված հայերեն տեքստը կամ ամբողջ փաստաթուղթը՝ Windows-ի տեղային ձայնով։',
    },
    featDictate: {
      en: '<a href="#dictate"><b>Dictate</b></a>. Writes what you say in Armenian at the cursor, with punctuation. Works on Windows, without internet.',
      hy: '<a href="#dictate"><b>Թելադրել</b></a>. Գրում է ձեր ասած հայերենը կուրսորի տեղում՝ կետադրությամբ։ Աշխատում է Windows-ում, առանց ինտերնետի։',
    },
    install1: {
      en: '<strong>Download</strong> <a href="https://github.com/argishtib/ArmWriter-Pro/releases/latest/download/ArmWriterPro-Setup.exe">ArmWriterPro-Setup.exe</a>, then save your documents and close Word.',
      hy: '<strong>Ներբեռնեք</strong> <a href="https://github.com/argishtib/ArmWriter-Pro/releases/latest/download/ArmWriterPro-Setup.exe">ArmWriterPro-Setup.exe</a> ֆայլը, ապա պահեք ձեր փաստաթղթերը և փակեք Word-ը։',
    },
    install2: {
      en: '<strong>Open the file</strong> and follow the steps. No administrator rights are needed. If Windows says “Windows protected your PC”, choose <b>More info</b>, then <b>Run anyway</b>. <a href="#smartscreen">Why does this appear?</a> If your antivirus blocks the file, see <a href="#antivirus">what to do</a>.',
      hy: '<strong>Բացեք ֆայլը</strong> և հետևեք քայլերին։ Ադմինիստրատորի իրավունք պետք չէ։ Եթե Windows-ը գրում է «Windows protected your PC», ընտրեք <b>More info</b>, ապա <b>Run anyway</b>։ <a href="#smartscreen">Ինչո՞ւ է սա երևում։</a> Եթե հակավիրուսը արգելափակում է ֆայլը, տեսեք <a href="#antivirus">ինչ անել</a>։',
    },
    install3: {
      en: "<strong>Armenian fonts, if you want them.</strong> Tick <b>Install Armenian fonts for Word</b>, then choose Noto Sans Armenian, Noto Serif Armenian or Handjet. The Ready page lists the families you chose. Setup downloads only those fonts. Start Word again afterwards so they appear in the font list. This needs Windows 10 version 1803 or later.",
      hy: "<strong>Հայերեն տառատեսակներ, եթե ցանկանում եք։</strong> Նշեք <b>Install Armenian fonts for Word</b>, ապա ընտրեք Noto Sans Armenian, Noto Serif Armenian կամ Handjet։ Ready էջը ցույց է տալիս ձեր ընտրած ընտանիքները։ Տեղադրիչը ներբեռնում է միայն այդ տառատեսակները։ Հետո նորից բացեք Word-ը, որպեսզի դրանք երևան տառատեսակների ցանկում։ Դրա համար պետք է Windows 10-ի 1803 կամ ավելի նոր տարբերակ։",
    },
    install4: {
      en: "<strong>Voice and dictation, from version 2.1.0 on.</strong> Setup downloads the voice used by <b>Read Aloud</b>. Tick <b>Armenian dictation</b> if you want to dictate. This downloads another 130 MB.",
      hy: "<strong>Ձայն և թելադրություն՝ 2.1.0 տարբերակից սկսած։</strong> Տեղադրիչը ներբեռնում է <b>Read Aloud</b>-ի ձայնը։ Նշեք <b>Armenian dictation</b>, եթե ցանկանում եք թելադրել։ Դա ներբեռնում է ևս 130 ՄԲ։",
    },
    install5: {
      en: "<strong>Start ArmWriter Pro</strong> with its shortcut on the desktop or in the Start menu. A short start page opens in Word, and the buttons appear at the right end of the <b>Home</b> tab.",
      hy: "<strong>Գործարկեք ArmWriter Pro-ն</strong> աշխատասեղանի կամ Start ընտրացանկի դյուրանցումով։ Word-ում բացվում է կարճ մեկնարկային էջ, և կոճակները երևում են <b>Home</b> ներդիրի աջ ծայրում։",
    },
    altRibbon: {
      en: "The ArmWriter Pro buttons on the Home tab: ArmWriter Pro, Orthography, Check Spelling, Hyphenation, Look Up and Dictate",
      hy: "ArmWriter Pro-ի կոճակները Home ներդիրում՝ ArmWriter Pro, Orthography, Check Spelling, Hyphenation, Look Up և Dictate",
    },
    installTip: {
      en: "<b>Each time you restart Word</b>, start ArmWriter Pro once: use the shortcut, or in Word choose <b>Home &gt; Add-ins &gt; ArmWriter Pro</b>. The buttons then stay in all your documents until you close Word.",
      hy: "<b>Ամեն անգամ, երբ նորից եք բացում Word-ը</b>, մեկ անգամ գործարկեք ArmWriter Pro-ն. օգտվեք դյուրանցումից, կամ Word-ում ընտրեք <b>Home &gt; Add-ins &gt; ArmWriter Pro</b>։ Կոճակները հետո մնում են բոլոր փաստաթղթերում, մինչև փակեք Word-ը։",
    },
    macIntro: {
      en: 'The Mac package has not been tested on a Mac yet. Please <a href="https://github.com/argishtib/ArmWriter-Pro/issues">tell us</a> how it goes.',
      hy: 'Mac-ի փաթեթը դեռ չի փորձարկվել Mac-ում։ Խնդրում ենք <a href="https://github.com/argishtib/ArmWriter-Pro/issues">գրել մեզ</a>, թե ինչպես անցավ։',
    },
    mac1: {
      en: 'Download <a href="https://github.com/argishtib/ArmWriter-Pro/releases/latest/download/ArmWriterPro-Mac.zip">ArmWriterPro-Mac.zip</a> and open it. Open Word once, then quit it.',
      hy: 'Ներբեռնեք <a href="https://github.com/argishtib/ArmWriter-Pro/releases/latest/download/ArmWriterPro-Mac.zip">ArmWriterPro-Mac.zip</a> ֆայլը և բացեք այն։ Մեկ անգամ բացեք Word-ը, ապա փակեք։',
    },
    mac2: {
      en: "Hold <b>Control</b>, click <b>Install ArmWriter Pro.command</b> and choose <b>Open</b>. If macOS refuses, open <b>System Settings &gt; Privacy &amp; Security</b> and choose <b>Open Anyway</b>.",
      hy: "Սեղմած պահեք <b>Control</b>, սեղմեք <b>Install ArmWriter Pro.command</b> և ընտրեք <b>Open</b>։ Եթե macOS-ը մերժում է, բացեք <b>System Settings &gt; Privacy &amp; Security</b> և ընտրեք <b>Open Anyway</b>։",
    },
    mac3: {
      en: "Start Word and choose <b>Home &gt; Add-ins &gt; ArmWriter Pro</b>.",
      hy: "Բացեք Word-ը և ընտրեք <b>Home &gt; Add-ins &gt; ArmWriter Pro</b>։",
    },
    macManual: {
      en: "To install by hand instead, copy <code>manifest.xml</code> from the package into <code>~/Library/Containers/com.microsoft.Word/Data/Documents/wef</code>. Create the <code>wef</code> folder if it is missing.",
      hy: "Ձեռքով տեղադրելու համար փաթեթից պատճենեք <code>manifest.xml</code> ֆայլը <code>~/Library/Containers/com.microsoft.Word/Data/Documents/wef</code> պանակ։ Եթե <code>wef</code> պանակը չկա, ստեղծեք այն։",
    },
    webSummary: { en: "Word on the web", hy: "Word on the web" },
    web1: {
      en: 'Download <a href="https://github.com/argishtib/ArmWriter-Pro/releases/latest/download/manifest.xml" download>manifest.xml</a>. If your browser shows the text instead, save the page as <code>manifest.xml</code>.',
      hy: 'Ներբեռնեք <a href="https://github.com/argishtib/ArmWriter-Pro/releases/latest/download/manifest.xml" download>manifest.xml</a> ֆայլը։ Եթե դիտարկիչը փոխարենը ցույց է տալիս տեքստը, պահեք էջը որպես <code>manifest.xml</code>։',
    },
    web2: {
      en: "Open a document in Word on the web and choose <b>Home &gt; Add-ins &gt; More Add-ins</b>.",
      hy: "Բացեք փաստաթուղթ Word on the web-ում և ընտրեք <b>Home &gt; Add-ins &gt; More Add-ins</b>։",
    },
    web3: {
      en: "Under <b>My Add-ins</b>, choose <b>Upload My Add-in</b> and pick the file.",
      hy: "<b>My Add-ins</b> բաժնում ընտրեք <b>Upload My Add-in</b> և ընտրեք ֆայլը։",
    },
    webNote: {
      en: "You may have to do this again in another browser. Some work and school accounts do not allow it.",
      hy: "Հնարավոր է՝ սա կրկնեք այլ դիտարկիչում։ Որոշ աշխատանքային և դպրոցական հաշիվներ դա չեն թույլատրում։",
    },
    orgSummary: { en: "A whole organization", hy: "Ամբողջ կազմակերպություն" },
    orgBody: {
      en: 'A Microsoft 365 administrator can upload <a href="https://github.com/argishtib/ArmWriter-Pro/releases/latest/download/manifest.xml" download>manifest.xml</a> in the <b>Microsoft 365 admin center</b>, under <b>Settings &gt; Integrated apps</b>. The buttons then appear in Word for everyone chosen there, without the once-per-session step.',
      hy: 'Microsoft 365-ի ադմինիստրատորը կարող է վերբեռնել <a href="https://github.com/argishtib/ArmWriter-Pro/releases/latest/download/manifest.xml" download>manifest.xml</a> ֆայլը <b>Microsoft 365 admin center</b>-ում, <b>Settings &gt; Integrated apps</b> բաժնում։ Կոճակները հետո երևում են Word-ում այն բոլորի համար, ում ընտրել են այնտեղ, առանց յուրաքանչյուր աշխատաշրջանում մեկ անգամ գործարկելու քայլի։',
    },
    useTitle: { en: "How to use it", hy: "Ինչպես օգտվել" },
    useIntro: {
      en: "Every tool works on the <b>selected text</b>, or on the <b>whole document</b> if nothing is selected. Use the buttons on the Home tab, or open the pane with <b>ArmWriter Pro</b> and pick a tab. The pane is available in English and Armenian.",
      hy: "Յուրաքանչյուր գործիք աշխատում է <b>ընտրված տեքստի</b> վրա, կամ <b>ամբողջ փաստաթղթի</b> վրա, եթե ոչինչ ընտրված չէ։ Օգտվեք Home ներդիրի կոճակներից, կամ բացեք վահանակը <b>ArmWriter Pro</b>-ով և ընտրեք ներդիր։ Վահանակը հասանելի է անգլերեն և հայերեն։",
    },
    altSpell: {
      en: "The Spell Checker tab with a misspelled word, a suggestion and the Replace and Ignore buttons",
      hy: "Ուղղագրության ստուգման ներդիրը՝ սխալ գրված բառով, առաջարկով և Replace ու Ignore կոճակներով",
    },
    spell1: {
      en: "Choose <b>Check Spelling</b>. The pane finds out whether the text uses the old or the new spelling. You can also set this yourself in <b>Settings</b>.",
      hy: "Ընտրեք <b>Check Spelling</b>։ Վահանակը պարզում է՝ տեքստը հին է, թե նոր ուղղագրությամբ։ Կարող եք դա նաև ինքներդ սահմանել <b>Settings</b>-ում։",
    },
    spell2: {
      en: "For each word, pick a suggestion or type the correction. Then choose <b>Replace</b>, or <b>Replace all</b> to correct it everywhere.",
      hy: "Յուրաքանչյուր բառի համար ընտրեք առաջարկը կամ գրեք ուղղումը։ Ապա ընտրեք <b>Replace</b>, կամ <b>Replace all</b>՝ այն ամենուր ուղղելու համար։",
    },
    spell3: {
      en: "If the word is correct, choose <b>Ignore</b> or <b>Ignore all</b>. <b>Add to my dictionary</b> accepts it from now on, also with its usual endings.",
      hy: "Եթե բառը ճիշտ է, ընտրեք <b>Ignore</b> կամ <b>Ignore all</b>։ <b>Add to my dictionary</b>-ն այսուհետ ընդունում է այն, նաև սովորական վերջավորություններով։",
    },
    spellShow: {
      en: "<b>Show in the document</b> selects the word in your text.",
      hy: "<b>Show in the document</b>-ը ընտրում է բառը ձեր տեքստում։",
    },
    spellSettings: {
      en: "To open <b>Settings</b>, click the gear at the top right of the pane. There you can choose the spelling of the text, skip words that are probably names, and turn underlines in the document on or off, if your Word can show them.",
      hy: "<b>Settings</b> բացելու համար սեղմեք վահանակի վերևի աջ անկյունի ատամնանիվը։ Այնտեղ կարող եք ընտրել տեքստի ուղղագրությունը, բաց թողնել հավանական անունները և միացնել կամ անջատել փաստաթղթի ընդգծումները, եթե ձեր Word-ը կարող է դրանք ցույց տալ։",
    },
    spellRed: {
      en: "Does Word underline every Armenian word in red? It is checking them as English. Choose <b>Mark the text as Armenian</b> to stop that. This button needs a recent version of Word on Windows or on a Mac. If Word then offers proofing tools for Armenian, you can choose <b>Don’t show again</b>.",
      hy: "Word-ը կարմիրով ընդգծո՞ւմ է ամեն հայերեն բառ։ Այն դրանք ստուգում է որպես անգլերեն։ Դա դադարեցնելու համար ընտրեք <b>Mark the text as Armenian</b>։ Այս կոճակի համար պետք է Word-ի նոր տարբերակ Windows-ում կամ Mac-ում։ Եթե Word-ը հետո առաջարկում է հայերենի ստուգման գործիքներ, կարող եք ընտրել <b>Don’t show again</b>։",
    },
    spellLimit: {
      en: "The checker looks at single words. It does not check grammar, and it does not notice a typing error that happens to be another real word.",
      hy: "Ստուգիչը նայում է առանձին բառերին։ Այն չի ստուգում քերականությունը և չի նկատում տպագրական սխալ, որը պատահաբար այլ իրական բառ է։",
    },
    altOrtho: {
      en: "The Orthography Switch tab asking about one word",
      hy: "Ուղղագրության փոխարկման ներդիրը, որը հարցնում է մեկ բառի մասին",
    },
    ortho1: {
      en: "Open the <b>Orthography</b> menu and choose <b>Convert to New</b> or <b>Convert to Old</b>.",
      hy: "Բացեք <b>Orthography</b> ընտրացանկը և ընտրեք <b>Convert to New</b> կամ <b>Convert to Old</b>։",
    },
    ortho2: {
      en: "Words with one clear spelling are changed at once. The pane asks about words that have several possible spellings or are not in its dictionary.",
      hy: "Մեկ հստակ գրություն ունեցող բառերը փոխվում են անմիջապես։ Վահանակը հարցնում է այն բառերի մասին, որոնք ունեն մի քանի հնարավոր գրություն կամ չկան նրա բառարանում։",
    },
    ortho3: {
      en: "Pick or type the spelling and choose <b>Replace</b>. <b>Always use this</b> also saves it in your word list. <b>Skip this word everywhere</b> leaves the word alone from now on.",
      hy: "Ընտրեք կամ գրեք գրությունը և ընտրեք <b>Replace</b>։ <b>Always use this</b>-ը նաև պահում է այն ձեր բառացանկում։ <b>Skip this word everywhere</b>-ը այսուհետ բառը թողնում է անփոփոխ։",
    },
    orthoKeep: {
      en: "Your formatting, comments, tables and footnotes are kept. Proofread the result before you publish it.",
      hy: "Ձևաչափումը, մեկնաբանությունները, աղյուսակները և ծանոթագրությունները պահպանվում են։ Հրապարակելուց առաջ կարդացեք արդյունքը։",
    },
    altHyphen: {
      en: "The Hyphenation tab with the Hyphenate and Remove hyphens buttons",
      hy: "Տողադարձի ներդիրը՝ Hyphenate և Remove hyphens կոճակներով",
    },
    hyphen1: {
      en: "Choose <b>Hyphenation &gt; Hyphenate</b>. Word can then break Armenian words at the end of a line.",
      hy: "Ընտրեք <b>Hyphenation &gt; Hyphenate</b>։ Word-ը հետո կարող է հայերեն բառերը կոտրել տողի վերջում։",
    },
    hyphen2: {
      en: "To undo this later, choose <b>Hyphenation &gt; Remove Hyphens</b>.",
      hy: "Հետո սա չեղարկելու համար ընտրեք <b>Hyphenation &gt; Remove Hyphens</b>։",
    },
    hyphenNote: {
      en: "The hyphens are hidden and only appear where a line breaks. If you see marks inside words, Word is showing hidden characters: press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>8</kbd> to hide them.",
      hy: "Գծիկները թաքնված են և երևում են միայն այնտեղ, որտեղ տողը կոտրվում է։ Եթե բառերի մեջ նշաններ եք տեսնում, Word-ը ցույց է տալիս թաքնված նիշերը. դրանք թաքցնելու համար սեղմեք <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>8</kbd>։",
    },
    altDict: {
      en: "The Dictionary tab showing HySpell synonyms of the word գեղեցիկ, with Speak and buttons to put a synonym in the document",
      hy: "Բառարանի ներդիրը, որը ցույց է տալիս գեղեցիկ բառի HySpell հոմանիշները, Speak կոճակը և հոմանիշը փաստաթղթում դնելու կոճակները",
    },
    dict1: {
      en: "Choose the dictionary, then put the cursor in a word and choose <b>Look Up</b>, or type a word. Both spellings work. Aghayan on Nayiri.com is the default.",
      hy: "Ընտրեք բառարանը, ապա կուրսորը դրեք բառի մեջ և ընտրեք <b>Look Up</b>, կամ գրեք բառը։ Երկու ուղղագրությունն էլ աշխատում է։ Լռելյայն ընտրված է Աղայանը Nayiri.com-ում։",
    },
    dict2: {
      en: "For HySpell, click a synonym to look it up, or <b>⇄</b> to put it in your document.",
      hy: "HySpell-ի դեպքում սեղմեք հոմանիշի վրա՝ այն փնտրելու համար, կամ <b>⇄</b>՝ այն ձեր փաստաթղթում դնելու համար։",
    },
    dictNote: {
      en: "A Nayiri.com dictionary opens that book’s own search page, the same search as on Nayiri.com, and sends only that one word. HySpell results are shown in the new orthography. To see the original HySpell text, turn off <b>Show dictionary results in New Orthography</b> in Settings. Synonyms are inserted in their basic form, so add the ending yourself if the word had one. HySpell has about 19,000 words. <b>Speak</b> reads the looked-up word aloud on Windows.",
      hy: "Nayiri.com-ի բառարանը բացում է այդ գրքի սեփական որոնման էջը՝ նույն որոնումը, ինչ Nayiri.com-ում, և ուղարկում է միայն այդ մեկ բառը։ HySpell-ի արդյունքները ցույց են տրվում նոր ուղղագրությամբ։ HySpell-ի բնօրինակ տեքստը տեսնելու համար Settings-ում անջատեք <b>Show dictionary results in New Orthography</b>։ Հոմանիշները դրվում են իրենց հիմնական ձևով, ուստի եթե բառն ուներ վերջավորություն, ավելացրեք այն ինքներդ։ HySpell-ն ունի մոտ 19,000 բառ։ <b>Speak</b>-ը Windows-ում բարձրաձայն կարդում է փնտրված բառը։",
    },
    altRead: {
      en: "The Read Aloud tab with Speed, Voice, Read, Pause and Stop",
      hy: "Բարձրաձայն կարդալու ներդիրը՝ Speed, Voice, Read, Pause և Stop դաշտերով ու կոճակներով",
    },
    read1: {
      en: "Open the <b>Read Aloud</b> tab. Choose <b>Read</b> to speak the selected text, or the whole document if nothing is selected.",
      hy: "Բացեք <b>Read Aloud</b> ներդիրը։ Ընտրեք <b>Read</b>՝ ընտրված տեքստը կարդալու համար, կամ ամբողջ փաստաթուղթը, եթե ոչինչ ընտրված չէ։",
    },
    read2: {
      en: "Choose <b>Pause</b> to interrupt the reading, or <b>Stop</b> to end it.",
      hy: "Կարդալը ընդհատելու համար ընտրեք <b>Pause</b>, կամ ավարտելու համար՝ <b>Stop</b>։",
    },
    read3: {
      en: "Set the <b>Speed</b> and the <b>Voice</b>. It is one voice in four pitches. Speak in the Dictionary uses the same settings.",
      hy: "Սահմանեք <b>Speed</b>-ը և <b>Voice</b>-ը։ Դա մեկ ձայն է՝ չորս բարձրությամբ։ Բառարանի Speak-ը օգտագործում է նույն կարգավորումները։",
    },
    readNote: {
      en: "This needs the Windows installer, which downloads a local Armenian voice. Word 2016 and later can use it, including LTS and volume-license builds. The text stays on the computer. Classical spelling is read in the new spelling, without changing the document. Mac and Word on the web do not include this voice yet.",
      hy: "Դրա համար պետք է Windows-ի տեղադրիչը, որը ներբեռնում է տեղային հայերեն ձայն։ Word 2016-ը և ավելի նոր տարբերակները կարող են օգտվել դրանից, ներառյալ LTS և ծավալային արտոնագրով տարբերակները։ Տեքստը մնում է համակարգչում։ Դասական ուղղագրությունը կարդացվում է նոր ուղղագրությամբ՝ առանց փաստաթուղթը փոխելու։ Mac-ը և Word on the web-ը դեռ չունեն այս ձայնը։",
    },
    readClip: {
      en: "Reading uses the clipboard, so it replaces what you copied before. If the pane says that the text is ready, press <b>Read</b> again. This can happen with a long document.",
      hy: "Կարդալիս օգտագործվում է սեղմատախտակը, ուստի նախկինում պատճենածը փոխարինվում է։ Եթե վահանակը գրում է, որ տեքստը պատրաստ է, նորից սեղմեք <b>Read</b>։ Սա կարող է պատահել երկար փաստաթղթի դեպքում։",
    },
    altDictate: {
      en: "The Dictate tab with the Start and Stop buttons",
      hy: "Թելադրելու ներդիրը՝ Start և Stop կոճակներով",
    },
    dictate1: {
      en: "Put the cursor where the text should appear, and choose <b>Dictate</b> on the Home tab. If the pane asks for it, choose <b>Start</b>.",
      hy: "Կուրսորը դրեք այնտեղ, որտեղ պետք է երևա տեքստը, և Home ներդիրում ընտրեք <b>Dictate</b>։ Եթե վահանակը խնդրում է, ընտրեք <b>Start</b>։",
    },
    dictate2: {
      en: "Speak Armenian when Windows shows the microphone in the taskbar. Each phrase appears after a pause of about a second, with punctuation.",
      hy: "Խոսեք հայերեն, երբ Windows-ը խնդրագոտում ցույց է տալիս խոսափողը։ Յուրաքանչյուր արտահայտություն մոտ մեկ վայրկյան դադարից հետո երևում է կետադրությամբ։",
    },
    dictate3: {
      en: "Choose <b>Stop</b> in the pane. One Undo in Word removes one phrase.",
      hy: "Վահանակում ընտրեք <b>Stop</b>։ Word-ի մեկ Undo-ն հեռացնում է մեկ արտահայտություն։",
    },
    dictateNote: {
      en: "This needs the Windows installer with <b>Armenian dictation</b> ticked. If you did not tick it, run Setup again. Your speech is recognized on your computer and never saved. The microphone also turns off when you close Word, or after two minutes of silence.",
      hy: "Դրա համար պետք է Windows-ի տեղադրիչը՝ նշված <b>Armenian dictation</b>-ով։ Եթե չեք նշել, նորից գործարկեք տեղադրիչը։ Ձեր խոսքը ճանաչվում է ձեր համակարգչում և երբեք չի պահվում։ Խոսափողն անջատվում է նաև, երբ փակում եք Word-ը, կամ երկու րոպե լռությունից հետո։",
    },
    dictateAccuracy: {
      en: "In a test with 200 recordings of sentences read aloud, about 10% of the words were wrong, so read the text through. The first start can take up to a minute, because antivirus programs check the program. Starting and stopping use the clipboard, so they replace what you copied before.",
      hy: "Բարձրաձայն կարդացված 200 նախադասության փորձարկման մեջ բառերի մոտ 10%-ը սխալ էր, ուստի կարդացեք տեքստը մինչև վերջ։ Առաջին գործարկումը կարող է տևել մինչև մեկ րոպե, որովհետև հակավիրուսային ծրագրերը ստուգում են ծրագիրը։ Գործարկելն ու կանգնեցնելն օգտագործում են սեղմատախտակը, ուստի նախկինում պատճենածը փոխարինվում է։",
    },
    undoTip: {
      en: "<b>Changed your mind?</b> Use Undo in Word (<kbd>Ctrl</kbd>+<kbd>Z</kbd>). With Track Changes on, spelling changes are tracked like your own.",
      hy: "<b>Միտքներդ փոխեցի՞ք։</b> Օգտվեք Word-ի Undo-ից (<kbd>Ctrl</kbd>+<kbd>Z</kbd>)։ Երբ Track Changes-ը միացված է, ուղղագրության փոփոխությունները հետագծվում են ձեր սեփական փոփոխությունների պես։",
    },
    wordTitle: { en: "Supported versions of Word", hy: "Word-ի աջակցվող տարբերակներ" },
    colStatus: { en: "Status", hy: "Կարգավիճակ" },
    colKnow: { en: "Good to know", hy: "Իմանալու բան" },
    row2024: { en: "Word 2024 on Windows", hy: "Word 2024 Windows-ում" },
    row365: { en: "Microsoft 365 on Windows", hy: "Microsoft 365 Windows-ում" },
    row2021: { en: "Word 2021 on Windows", hy: "Word 2021 Windows-ում" },
    row2019: { en: "Word 2019 and 2016 on Windows", hy: "Word 2019 և 2016 Windows-ում" },
    rowMac: { en: "Word on Mac, 2016 or later", hy: "Word Mac-ում, 2016 կամ ավելի նոր" },
    row2013: { en: "Word 2013 and earlier", hy: "Word 2013 և ավելի հին" },
    rowPhone: { en: "Word on phones and tablets", hy: "Word հեռախոսներում և պլանշետներում" },
    tested: { en: "Tested", hy: "Փորձարկված" },
    expected: { en: "Expected to work, not tested", hy: "Պետք է աշխատի, չի փորձարկվել" },
    unsupported: { en: "Not supported", hy: "Չի աջակցվում" },
    know2024: {
      en: "Everything on this page was tested here, except underlines in the document, which this version did not show.",
      hy: "Այս էջի ամեն ինչ փորձարկվել է այստեղ, բացի փաստաթղթի ընդգծումներից, որոնք այս տարբերակը ցույց չտվեց։",
    },
    know365: {
      en: "Underlines in the document may appear here. This version has not been tested.",
      hy: "Փաստաթղթի ընդգծումները կարող են երևալ այստեղ։ Այս տարբերակը չի փորձարկվել։",
    },
    know2019: {
      en: "Slower in long documents. Footnotes may be left unchanged. In Word 2016, select the whole word before <b>Look Up</b>, and open the pane from <b>Insert &gt; My Add-ins</b> if there are no buttons.",
      hy: "Երկար փաստաթղթերում ավելի դանդաղ է։ Ծանոթագրությունները կարող են մնալ անփոփոխ։ Word 2016-ում <b>Look Up</b>-ից առաջ ընտրեք ամբողջ բառը, և եթե կոճակներ չկան, վահանակը բացեք <b>Insert &gt; My Add-ins</b>-ից։",
    },
    knowMac: { en: "Uses the Mac package.", hy: "Օգտագործում է Mac-ի փաթեթը։" },
    knowWeb: { en: "Uses <code>manifest.xml</code>.", hy: "Օգտագործում է <code>manifest.xml</code>։" },
    know2013: {
      en: "These versions lack the functions ArmWriter Pro needs.",
      hy: "Այս տարբերակները չունեն այն գործառույթները, որոնք պետք են ArmWriter Pro-ին։",
    },
    seeVersion: {
      en: "To see your version, open Word and choose <b>File &gt; Account</b>. On a Mac, choose <b>Word &gt; About Microsoft Word</b>.",
      hy: "Ձեր տարբերակը տեսնելու համար բացեք Word-ը և ընտրեք <b>File &gt; Account</b>։ Mac-ում ընտրեք <b>Word &gt; About Microsoft Word</b>։",
    },
    currentDownload: {
      en: 'The current download is <b data-download-version>2.1.1</b>. The files are on the <a href="https://github.com/argishtib/ArmWriter-Pro/releases">GitHub releases</a> page.',
      hy: 'Ընթացիկ ներբեռնումը <b data-download-version>2.1.1</b> է։ Ֆայլերը գտնվում են <a href="https://github.com/argishtib/ArmWriter-Pro/releases">GitHub releases</a> էջում։',
    },
    v211a: {
      en: "Word no longer loads an unused hidden page when ArmWriter Pro starts. Run the installer again, then start Word with the ArmWriter Pro shortcut.",
      hy: "ArmWriter Pro-ն սկսելիս Word-ն այլևս չի բեռնում չօգտագործվող թաքնված էջ։ Նորից գործարկեք տեղադրիչը, ապա Word-ը բացեք ArmWriter Pro-ի դյուրանցումով։",
    },
    v21Body: {
      en: "Run the new installer to get the voice, dictation and the new buttons.",
      hy: "Գործարկեք նոր տեղադրիչը՝ ձայնը, թելադրությունը և նոր կոճակները ստանալու համար։",
    },
    v21Dictate: {
      en: "Dictate: speak Armenian, and the text appears at the cursor in Word. It is an optional choice in the Windows installer.",
      hy: "Թելադրել. խոսեք հայերեն, և տեքստը երևում է Word-ում՝ կուրսորի տեղում։ Սա Windows-ի տեղադրիչի ընտրովի տարբերակ է։",
    },
    v21Ortho: {
      en: "Convert to New and Convert to Old are now in the Orthography menu on the Home tab.",
      hy: "Convert to New և Convert to Old այժմ գտնվում են Home ներդիրի Orthography ընտրացանկում։",
    },
    v21Nayiri: {
      en: "The Dictionary tab can also search the dictionaries on Nayiri.com.",
      hy: "Բառարանի ներդիրը կարող է նաև փնտրել Nayiri.com-ի բառարաններում։",
    },
    v21Fonts: {
      en: "The Windows installer can download optional Armenian fonts: Noto Sans Armenian, Noto Serif Armenian and Handjet. You choose the families, and Setup downloads only those.",
      hy: "Windows-ի տեղադրիչը կարող է ներբեռնել ընտրովի հայերեն տառատեսակներ՝ Noto Sans Armenian, Noto Serif Armenian և Handjet։ Դուք ընտրում եք ընտանիքները, և տեղադրիչը ներբեռնում է միայն դրանք։",
    },
    v21Read: {
      en: "Read Aloud can speak the selected Armenian text, or the whole document, on Windows. The Windows installer downloads a local voice. The text stays on the computer.",
      hy: "Կարդալ բարձրաձայնը Windows-ում կարող է կարդալ ընտրված հայերեն տեքստը կամ ամբողջ փաստաթուղթը։ Windows-ի տեղադրիչը ներբեռնում է տեղային ձայն։ Տեքստը մնում է համակարգչում։",
    },
    v201a: {
      en: "The pane now says so when Word does not allow changes, for example in a document that is open for viewing only.",
      hy: "Վահանակն այժմ այդ մասին գրում է, երբ Word-ը թույլ չի տալիս փոփոխություններ, օրինակ՝ միայն դիտելու համար բացված փաստաթղթում։",
    },
    v201b: {
      en: "One correction next to locked text no longer fails without a message.",
      hy: "Կողպված տեքստի կողքի մեկ ուղղումն այլևս չի ձախողվում առանց հաղորդագրության։",
    },
    v201c: { en: "The start page has an example that works.", hy: "Մեկնարկային էջն ունի աշխատող օրինակ։" },
    v200a: { en: "The add-in is now called ArmWriter Pro.", hy: "Հավելումն այժմ կոչվում է ArmWriter Pro։" },
    v200b: {
      en: "Spell checker for the old and the new spelling, with suggestions and your own dictionary.",
      hy: "Ուղղագրության ստուգիչ հին և նոր ուղղագրության համար՝ առաջարկներով և ձեր սեփական բառարանով։",
    },
    v200c: {
      en: "Dictionary and thesaurus with about 19,000 words.",
      hy: "Բառարան և հոմանիշների բառարան՝ մոտ 19,000 բառով։",
    },
    v200d: {
      en: "Four tabs: Orthography Switch, Spell Checker, Hyphenation and Dictionary.",
      hy: "Չորս ներդիր՝ Ուղղագրության փոխարկում, Ուղղագրության ստուգում, Տողադարձ և Բառարան։",
    },
    v200e: { en: "Windows installer and Mac package.", hy: "Windows-ի տեղադրիչ և Mac-ի փաթեթ։" },
    updateBody: {
      en: '<b>Updates</b> to the tools and dictionaries arrive by themselves, because Word loads them from this website. If a new version changes the buttons in Word, download and run the installer again. Your word lists are kept. See <a href="#versions">what is new</a>.',
      hy: 'Գործիքների և բառարանների <b>թարմացումները</b> գալիս են ինքնուրույն, որովհետև Word-ը դրանք բեռնում է այս կայքից։ Եթե նոր տարբերակը փոխում է Word-ի կոճակները, նորից ներբեռնեք և գործարկեք տեղադրիչը։ Ձեր բառացանկերը պահպանվում են։ Տեսեք <a href="#versions">ինչն է նոր</a>։',
    },
    uninstallWin: {
      en: "<b>Uninstall on Windows:</b> close Word, open <b>Settings &gt; Apps &gt; Installed apps</b>, find ArmWriter Pro and choose <b>Uninstall</b>. Armenian fonts installed with it stay on the computer, because documents may already use them.",
      hy: "<b>Հեռացում Windows-ում.</b> փակեք Word-ը, բացեք <b>Settings &gt; Apps &gt; Installed apps</b>, գտեք ArmWriter Pro-ն և ընտրեք <b>Uninstall</b>։ Դրա հետ տեղադրված հայերեն տառատեսակները մնում են համակարգչում, որովհետև փաստաթղթերը կարող են արդեն օգտագործել դրանք։",
    },
    uninstallMac: {
      en: "<b>Uninstall on a Mac:</b> run <b>Uninstall ArmWriter Pro.command</b> from the package.",
      hy: "<b>Հեռացում Mac-ում.</b> փաթեթից գործարկեք <b>Uninstall ArmWriter Pro.command</b>։",
    },
    docsSafe: { en: "Your documents are not affected.", hy: "Ձեր փաստաթղթերը չեն փոխվում։" },
    problemsTitle: { en: "Common problems", hy: "Հաճախ հանդիպող խնդիրներ" },
    probSmart: { en: "Windows says “Windows protected your PC”", hy: "Windows-ը գրում է «Windows protected your PC»" },
    probSmartBody: {
      en: 'The installer is not signed with a paid certificate, so Windows does not know its publisher. Download it only from this page or from its <a href="https://github.com/argishtib/ArmWriter-Pro/releases">GitHub releases</a>, then choose <b>More info</b> and <b>Run anyway</b>. On a computer managed by your work or school this may be blocked. Ask your administrator to install it with <code>manifest.xml</code> instead.',
      hy: 'Տեղադրիչը վճարովի վկայագրով ստորագրված չէ, ուստի Windows-ը չի ճանաչում դրա հրատարակչին։ Ներբեռնեք այն միայն այս էջից կամ դրա <a href="https://github.com/argishtib/ArmWriter-Pro/releases">GitHub releases</a> էջից, ապա ընտրեք <b>More info</b> և <b>Run anyway</b>։ Աշխատանքի կամ դպրոցի կողմից կառավարվող համակարգչում սա կարող է արգելափակվել։ Խնդրեք ձեր ադմինիստրատորին փոխարենը տեղադրել այն <code>manifest.xml</code>-ով։',
    },
    probAv: { en: "My antivirus blocks or removes the installer", hy: "Իմ հակավիրուսը արգելափակում կամ հեռացնում է տեղադրիչը" },
    probAvBody: {
      en: "Norton has blocked the installer, and other antivirus programs may do the same. Windows may then say “Windows cannot access the specified device, path, or file”. The installer is new and not signed with a paid certificate, which can cause a false alarm. Do not turn off your antivirus. Check the file first:",
      hy: "Norton-ը արգելափակել է տեղադրիչը, և այլ հակավիրուսային ծրագրեր կարող են անել նույնը։ Windows-ը հետո կարող է գրել «Windows cannot access the specified device, path, or file»։ Տեղադրիչը նոր է և վճարովի վկայագրով ստորագրված չէ, ինչը կարող է կեղծ ահազանգ առաջացնել։ Մի անջատեք ձեր հակավիրուսը։ Նախ ստուգեք ֆայլը.",
    },
    probAv1: {
      en: 'If the file is still in your Downloads folder, open <b>PowerShell</b> from the Start menu and run <code>Get-FileHash "$HOME\\Downloads\\ArmWriterPro-Setup.exe"</code>',
      hy: 'Եթե ֆայլը դեռ ձեր Downloads պանակում է, Start ընտրացանկից բացեք <b>PowerShell</b>-ը և գործարկեք <code>Get-FileHash "$HOME\\Downloads\\ArmWriterPro-Setup.exe"</code>',
    },
    probAv2: {
      en: 'Compare the result with the <b>sha256</b> value next to ArmWriterPro-Setup.exe on the <a href="https://github.com/argishtib/ArmWriter-Pro/releases/latest">release page</a>. Capital and small letters do not matter.',
      hy: 'Արդյունքը համեմատեք ArmWriterPro-Setup.exe-ի կողքի <b>sha256</b> արժեքի հետ <a href="https://github.com/argishtib/ArmWriter-Pro/releases/latest">թողարկման էջում</a>։ Մեծ և փոքր տառերը նշանակություն չունեն։',
    },
    probAv3: {
      en: "If the values differ, delete the file. If they match, you have the file we published, and you can report a false alarm to the maker of your antivirus.",
      hy: "Եթե արժեքները տարբերվում են, ջնջեք ֆայլը։ Եթե համընկնում են, դուք ունեք մեր հրապարակած ֆայլը, և կարող եք կեղծ ահազանգի մասին հայտնել ձեր հակավիրուսի արտադրողին։",
    },
    probAv4: {
      en: 'If the file was already removed, or you are not sure, leave it blocked. You can use ArmWriter Pro in <a href="#web">Word on the web</a>, which needs no installer.',
      hy: 'Եթե ֆայլն արդեն հեռացվել է, կամ վստահ չեք, թողեք այն արգելափակված։ Կարող եք օգտվել ArmWriter Pro-ից <a href="#web">Word on the web</a>-ում, որի համար տեղադրիչ պետք չէ։',
    },
    probButtons: { en: "The buttons are not on the Home tab", hy: "Կոճակները չկան Home ներդիրում" },
    probButtons1: {
      en: "Start ArmWriter Pro once after each start of Word: use its shortcut, or choose <b>Home &gt; Add-ins</b> and click <b>ArmWriter Pro</b>, listed under <b>Developer Add-ins</b>. If it is not listed, close all Word windows and use the shortcut.",
      hy: "Word-ի յուրաքանչյուր գործարկումից հետո մեկ անգամ գործարկեք ArmWriter Pro-ն. օգտվեք դրա դյուրանցումից, կամ ընտրեք <b>Home &gt; Add-ins</b> և սեղմեք <b>ArmWriter Pro</b>, որը գրված է <b>Developer Add-ins</b> բաժնում։ Եթե այն ցանկում չկա, փակեք Word-ի բոլոր պատուհանները և օգտվեք դյուրանցումից։",
    },
    probButtons2: {
      en: "This extra step exists because the installer uses a Word setting that Microsoft intends for testing add-ins. It disappears if ArmWriter Pro is installed by an administrator or, one day, from Microsoft Marketplace.",
      hy: "Այս լրացուցիչ քայլը կա, որովհետև տեղադրիչն օգտագործում է Word-ի մի կարգավորում, որը Microsoft-ը նախատեսել է հավելումներ փորձարկելու համար։ Այն անհետանում է, եթե ArmWriter Pro-ն տեղադրում է ադմինիստրատորը կամ, մի օր, Microsoft Marketplace-ը։",
    },
    probEmpty: { en: "The pane stays empty or shows an error", hy: "Վահանակը մնում է դատարկ կամ ցույց է տալիս սխալ" },
    probEmptyBody: {
      en: 'Check your internet connection, and that <a href="app/taskpane.html">this address</a> is not blocked on your network. Then close the pane and open it again.',
      hy: 'Ստուգեք ձեր ինտերնետ կապը, և որ <a href="app/taskpane.html">այս հասցեն</a> արգելափակված չէ ձեր ցանցում։ Ապա փակեք վահանակը և նորից բացեք։',
    },
    probHang: { en: "Word will not let me select text or move the cursor", hy: "Word-ը թույլ չի տալիս ընտրել տեքստ կամ տեղափոխել կուրսորը" },
    probHangBody: {
      en: "Close the ArmWriter Pro pane. If the document still does not respond, close Word and start it again with the ArmWriter Pro shortcut. Install the latest version if you have not done so already.",
      hy: "Փակեք ArmWriter Pro-ի վահանակը։ Եթե փաստաթուղթը դեռ չի արձագանքում, փակեք Word-ը և նորից բացեք այն ArmWriter Pro-ի դյուրանցումով։ Տեղադրեք վերջին տարբերակը, եթե դեռ չեք արել։",
    },
    probNoChange: { en: "Nothing changes when I choose Replace or Convert", hy: "Ոչինչ չի փոխվում, երբ ընտրում եմ Replace կամ Convert" },
    probNoChangeBody: {
      en: "The document may be open for viewing only. If the button at the top right of Word says <b>Viewing</b>, click it and choose <b>Editing</b>. If the document is protected, choose <b>Review &gt; Restrict Editing</b> to see what is allowed.",
      hy: "Փաստաթուղթը կարող է բացված լինել միայն դիտելու համար։ Եթե Word-ի վերևի աջ կոճակի վրա գրված է <b>Viewing</b>, սեղմեք այն և ընտրեք <b>Editing</b>։ Եթե փաստաթուղթը պաշտպանված է, ընտրեք <b>Review &gt; Restrict Editing</b>՝ տեսնելու, թե ինչ է թույլատրված։",
    },
    probMisspell: { en: "A correct word is reported as misspelled", hy: "Ճիշտ բառը նշվում է որպես սխալ գրված" },
    probMisspellBody: {
      en: 'Choose <b>Add to my dictionary</b>. Names and new words are often missing. If a common word is missing, please <a href="https://github.com/argishtib/ArmWriter-Pro/issues">report it</a>, so that everyone gets it.',
      hy: 'Ընտրեք <b>Add to my dictionary</b>։ Անուններն ու նոր բառերը հաճախ բացակայում են։ Եթե սովորական բառ է բացակայում, խնդրում ենք <a href="https://github.com/argishtib/ArmWriter-Pro/issues">հայտնել</a>, որպեսզի բոլորը ստանան այն։',
    },
    probUnderline: { en: "The words are not underlined in my document", hy: "Բառերն իմ փաստաթղթում ընդգծված չեն" },
    probUnderlineBody: {
      en: "Only some versions of Microsoft 365 let add-ins underline words, and we have not been able to test this. The list in the pane works in all versions.",
      hy: "Միայն Microsoft 365-ի որոշ տարբերակներ են թույլ տալիս հավելումներին ընդգծել բառերը, և մենք չենք կարողացել սա փորձարկել։ Վահանակի ցանկն աշխատում է բոլոր տարբերակներում։",
    },
    probLists: { en: "My word lists are missing on another computer", hy: "Իմ բառացանկերը չկան այլ համակարգչում" },
    probListsBody: {
      en: "They are stored on the computer where you made them. For the list of spelling pairs, use <b>Import or export</b> in the Orthography Switch tab.",
      hy: "Դրանք պահվում են այն համակարգչում, որտեղ ստեղծել եք։ Ուղղագրության զույգերի ցանկի համար օգտվեք Ուղղագրության փոխարկման ներդիրի <b>Import or export</b>-ից։",
    },
    probMore: {
      en: 'Something else? <a href="https://github.com/argishtib/ArmWriter-Pro/issues">Report a problem on GitHub</a>, with your version of Word and what you did.',
      hy: 'Այլ բա՞ն։ <a href="https://github.com/argishtib/ArmWriter-Pro/issues">Հայտնեք խնդրի մասին GitHub-ում</a>՝ նշելով Word-ի ձեր տարբերակը և ինչ արեցիք։',
    },
    priv1: {
      en: "Your text stays on your computer. It is not sent to us or to anyone else, and there is no account and no tracking.",
      hy: "Ձեր տեքստը մնում է ձեր համակարգչում։ Այն չի ուղարկվում մեզ կամ որևէ մեկին, և չկա հաշիվ ու հետևում։",
    },
    priv2: {
      en: "If you use Read Aloud, the Windows installer downloads a local Armenian voice. The text to be spoken stays on your computer.",
      hy: "Եթե օգտվում եք Կարդալ բարձրաձայնից, Windows-ի տեղադրիչը ներբեռնում է տեղային հայերեն ձայն։ Կարդացվելիք տեքստը մնում է ձեր համակարգչում։",
    },
    priv3: {
      en: "If you dictate, your speech is recognized on your computer. The sound is never saved or sent anywhere. The microphone is on only between Start and Stop, and turns off by itself after two minutes of silence.",
      hy: "Եթե թելադրում եք, ձեր խոսքը ճանաչվում է ձեր համակարգչում։ Ձայնը երբեք չի պահվում և ոչ մի տեղ չի ուղարկվում։ Խոսափողը միացված է միայն Start-ի և Stop-ի միջև, և երկու րոպե լռությունից հետո ինքն իրեն անջատվում է։",
    },
    priv4: {
      en: "The program and its dictionaries are loaded from GitHub, and Microsoft’s add-in library from Microsoft. Like any website, they see your internet address. When you look up a word, GitHub sees which part of the alphabet was read, but not the word.",
      hy: "Ծրագիրը և դրա բառարանները բեռնվում են GitHub-ից, իսկ Microsoft-ի հավելումների գրադարանը՝ Microsoft-ից։ Ինչպես ցանկացած կայք, դրանք տեսնում են ձեր ինտերնետ հասցեն։ Երբ փնտրում եք բառ, GitHub-ը տեսնում է, թե այբուբենի որ մասն է կարդացվել, բայց ոչ բառը։",
    },
    priv5: {
      en: "If you choose Armenian fonts in the Windows installer, those font files are downloaded from this website. GitHub then sees that the files were read, and your internet address.",
      hy: "Եթե Windows-ի տեղադրիչում ընտրում եք հայերեն տառատեսակներ, այդ ֆայլերը ներբեռնվում են այս կայքից։ GitHub-ը հետո տեսնում է, որ ֆայլերը կարդացվել են, և ձեր ինտերնետ հասցեն։",
    },
    priv6: {
      en: "The Windows installer also downloads the Armenian voice files from this website, and the dictation files from GitHub if you choose dictation. GitHub then sees that those files were read, and your internet address.",
      hy: "Windows-ի տեղադրիչը նաև ներբեռնում է հայերեն ձայնի ֆայլերն այս կայքից, և թելադրության ֆայլերը GitHub-ից, եթե ընտրում եք թելադրություն։ GitHub-ը հետո տեսնում է, որ այդ ֆայլերը կարդացվել են, և ձեր ինտերնետ հասցեն։",
    },
    priv7: {
      en: "If you search a Nayiri.com dictionary, or click a Nayiri.com link, that one word is sent to Nayiri.com.",
      hy: "Եթե փնտրում եք Nayiri.com-ի բառարանում, կամ սեղմում Nayiri.com-ի հղումը, այդ մեկ բառն ուղարկվում է Nayiri.com։",
    },
    priv8: {
      en: "Your word lists and settings are stored on your computer only.",
      hy: "Ձեր բառացանկերն ու կարգավորումները պահվում են միայն ձեր համակարգչում։",
    },
    footer1: {
      en: 'ArmWriter Pro is free software under the <a href="app/LICENSE.txt">MIT License</a>. The spelling and dictionary data is based on <a href="https://github.com/hyspell/HySpell_3.0.1">HySpell</a>. <a href="https://github.com/argishtib/ArmWriter-Pro/blob/main/THIRD_PARTY_NOTICES.md">Credits and licenses</a> · <a href="https://github.com/argishtib/ArmWriter-Pro">Source code</a>',
      hy: 'ArmWriter Pro-ն անվճար ծրագիր է <a href="app/LICENSE.txt">MIT License</a>-ով։ Ուղղագրության և բառարանի տվյալները հիմնված են <a href="https://github.com/hyspell/HySpell_3.0.1">HySpell</a>-ի վրա։ <a href="https://github.com/argishtib/ArmWriter-Pro/blob/main/THIRD_PARTY_NOTICES.md">Շնորհակալություններ և արտոնագրեր</a> · <a href="https://github.com/argishtib/ArmWriter-Pro">Սկզբնական կոդ</a>',
    },
    footer2: {
      en: "Microsoft and Word are trademarks of Microsoft. ArmWriter Pro is not made or endorsed by Microsoft.",
      hy: "Microsoft-ը և Word-ը Microsoft-ի ապրանքանիշեր են։ ArmWriter Pro-ն պատրաստված կամ հաստատված չէ Microsoft-ի կողմից։",
    },
  };

  const FALLBACK_VERSION = "2.1.1";
  const LATEST_RELEASE_URL = "https://api.github.com/repos/argishtib/ArmWriter-Pro/releases/latest";
  let downloadVersion = FALLBACK_VERSION;

  function savedLanguage() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === "hy" ? "hy" : "en";
    } catch (error) {
      return "en";
    }
  }

  function versionFromTag(tag) {
    const version = String(tag || "").replace(/^v/i, "");
    return /^\d+\.\d+\.\d+$/.test(version) ? version : "";
  }

  function fillDownloadVersion() {
    document.querySelectorAll("[data-download-version]").forEach((node) => {
      node.textContent = downloadVersion;
    });
  }

  function loadLatestVersion() {
    fetch(LATEST_RELEASE_URL, { headers: { Accept: "application/vnd.github+json" } })
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((release) => {
        const version = versionFromTag(release && release.tag_name);
        if (!version) return;
        downloadVersion = version;
        fillDownloadVersion();
      })
      .catch(() => {
        // Keep the last known download version already on the page.
      });
  }

  function apply(lang) {
    const language = lang === "hy" ? "hy" : "en";
    document.documentElement.lang = language;
    document.title = texts.title[language];
    const description = document.querySelector('meta[name="description"]');
    const ogTitle = document.querySelector('meta[property="og:title"]');
    const ogDescription = document.querySelector('meta[property="og:description"]');
    if (description) description.setAttribute("content", texts.description[language]);
    if (ogTitle) ogTitle.setAttribute("content", texts.title[language]);
    if (ogDescription) ogDescription.setAttribute("content", texts.description[language]);

    document.querySelectorAll("[data-i18n]").forEach((node) => {
      const entry = texts[node.getAttribute("data-i18n")];
      if (entry) node.textContent = entry[language];
    });
    document.querySelectorAll("[data-i18n-html]").forEach((node) => {
      const entry = texts[node.getAttribute("data-i18n-html")];
      if (entry) node.innerHTML = entry[language];
    });
    document.querySelectorAll("[data-i18n-alt]").forEach((node) => {
      const entry = texts[node.getAttribute("data-i18n-alt")];
      if (entry) node.setAttribute("alt", entry[language]);
    });
    document.querySelectorAll("[data-i18n-aria]").forEach((node) => {
      const entry = texts[node.getAttribute("data-i18n-aria")];
      if (entry) node.setAttribute("aria-label", entry[language]);
    });

    const group = document.getElementById("language");
    if (group) {
      group.querySelectorAll("[data-lang]").forEach((option) => {
        const selected = option.getAttribute("data-lang") === language;
        option.setAttribute("aria-checked", selected ? "true" : "false");
        option.tabIndex = selected ? 0 : -1;
      });
    }
    try {
      localStorage.setItem(STORAGE_KEY, language);
    } catch (error) {
      // The choice still applies until the page is closed.
    }
    fillDownloadVersion();
  }

  const group = document.getElementById("language");
  if (group) {
    const options = Array.from(group.querySelectorAll("[data-lang]"));
    group.addEventListener("click", (event) => {
      const option = event.target.closest("[data-lang]");
      if (!option || option.getAttribute("aria-checked") === "true") return;
      apply(option.getAttribute("data-lang"));
    });
    group.addEventListener("keydown", (event) => {
      const current = options.indexOf(document.activeElement);
      if (current < 0) return;
      let next = current;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (current + 1) % options.length;
      else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (current - 1 + options.length) % options.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = options.length - 1;
      else return;
      event.preventDefault();
      options[next].focus();
      apply(options[next].getAttribute("data-lang"));
    });
  }
  apply(savedLanguage());
  loadLatestVersion();
})();
