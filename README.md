# ArmWriter Pro

Armenian writing tools for Microsoft Word: spell checker, switch between old and new spelling, hyphenation, dictionary with synonyms, and Armenian read-aloud and dictation on Windows. Free and open source.

## Download

| Your Word | Download |
| --- | --- |
| **Windows** | **[ArmWriterPro-Setup.exe](https://github.com/argishtib/ArmWriter-Pro/releases/latest/download/ArmWriterPro-Setup.exe)** |
| **Mac** (not tested yet) | [ArmWriterPro-Mac.zip](https://github.com/argishtib/ArmWriter-Pro/releases/latest/download/ArmWriterPro-Mac.zip) |
| **Word on the web**, or an administrator | [manifest.xml](https://github.com/argishtib/ArmWriter-Pro/releases/latest/download/manifest.xml) |

Needs Word 2016 or later, or Microsoft 365, and an internet connection.

**[Open the full how-to guide](https://argishtib.github.io/ArmWriter-Pro/)**

## Install on Windows in three steps

1. Download `ArmWriterPro-Setup.exe`, save your documents and close Word.
2. Open the file and follow the steps. No administrator rights are needed. Setup downloads the Armenian voice used by Read Aloud. Tick **Armenian dictation** if you want to dictate (130 MB). You can also choose Armenian fonts: Noto Sans Armenian, Noto Serif Armenian and Handjet. Setup downloads only the families you tick. If Windows says "Windows protected your PC", choose **More info**, then **Run anyway**. The installer is not signed with a paid certificate, so Windows does not know its publisher. If your antivirus blocks the file, see [what to do](https://argishtib.github.io/ArmWriter-Pro/#antivirus).
3. Start ArmWriter Pro with its shortcut. The buttons appear at the right end of the **Home** tab. If you installed fonts, start Word again first so they appear in the font list.

![The ArmWriter Pro buttons on the Home tab](site/images/ribbon.png)

After each restart of Word, start ArmWriter Pro once with the shortcut, or choose **Home > Add-ins > ArmWriter Pro**. The buttons then stay in all documents until you close Word.

To uninstall, open **Settings > Apps > Installed apps** in Windows. Fonts installed with ArmWriter Pro stay on the computer, because documents may already use them. The guide has the steps for [Mac, Word on the web and organizations](https://argishtib.github.io/ArmWriter-Pro/#install).

## What it does

Every tool works on the selected text, or on the whole document if nothing is selected.

| Tab | What it does |
| --- | --- |
| **Orthography Switch** | Converts between the old (classical) and new (reformed) spelling. Asks about words with several possible spellings. |
| **Spell Checker** | Finds misspelled words in either spelling and suggests corrections. Has your own dictionary. |
| **Hyphenation** | Lets Word break Armenian words at the end of a line, with hidden hyphens. |
| **Dictionary** | Looks up a word in HySpell or in a Nayiri.com dictionary, and can put a HySpell synonym in your document. HySpell results are in the new orthography unless you turn that off in Settings. |
| **Read Aloud** | Speaks the selected Armenian text, or the whole document, with a local Windows voice, at a slow, normal or fast speed and in four pitches. Can pause. Reads numbers, dates and common abbreviations as words. Needs the Windows installer. |
| **Dictate** | Writes what you say in Armenian at the cursor, with punctuation. Works without internet. Needs the Windows installer with **Armenian dictation** ticked. |

<img src="site/images/spell-checker.png" width="260" alt="The Spell Checker tab"> <img src="site/images/dictionary.png" width="260" alt="The Dictionary tab">

Formatting, comments, tables and footnotes are kept, and Undo reverses a change. Proofread the result before you publish it.

## Supported versions of Word

| Word | Status |
| --- | --- |
| Word 2024 on Windows | Tested (build 16.0.20625) |
| Microsoft 365 on Windows | Expected to work, not tested |
| Word 2021 on Windows | Expected to work, not tested |
| Word 2019 and 2016 on Windows | Expected to work, not tested. The pane was tested in the Internet Explorer 11 engine these versions can use, with a stand-in for Word. |
| Word on Mac, 2016 or later | Expected to work, not tested |
| Word on the web | Expected to work, not tested |
| Word 2013 and earlier, phones and tablets | Not supported |

Limits in older versions:

- Footnotes and endnotes are only changed in versions that support WordApi 1.5.
- Word 2016 may not show the ribbon buttons. Open the pane from **Insert > My Add-ins** instead.
- Word 2016 cannot tell where the cursor is, or when a selection starts inside a word. Select whole words.
- Word 2016 and 2019 change words one at a time, which is slower in long documents.
- **Mark the text as Armenian** needs WordApiDesktop 1.3. This was tested in Word 2024 on Windows. Microsoft 365 on Windows and Word on Mac from 2025 on also have it.

## Good to know

- **Privacy:** your text stays on your computer. The program and dictionaries are loaded from GitHub. Looking up a word in HySpell reads one file of several hundred words, so GitHub does not see the word. Searching a Nayiri.com dictionary sends that one word to Nayiri.com. Read Aloud also stays on the computer: the Windows installer adds a local Armenian voice, and the text is not sent to a speech service. Dictation recognizes your speech on the computer, and the sound is never saved.
- **Read Aloud:** the voice comes with the Windows installer. Word 2016 and later, including LTS and volume-license builds, can use it. Mac and Word on the web do not include the voice in this version. The text reaches the voice through the clipboard, so Read, Speak and Stop replace what you copied before. The text stays on the clipboard until you press **Stop** or copy something else, and Windows clipboard history (Win+V), if it is on, can keep a copy. A long document may need a second click on **Read**.
- **Dictation:** this comes with the Windows installer. Press **Dictate** on the Home tab and speak. Each phrase appears after a pause of about a second, and one Undo removes it. The microphone turns off when you press **Stop**, close Word, or are silent for two minutes. In a test with 200 recordings of Armenian sentences read aloud, about 10% of the words were wrong, so read the text through. It needs about 340 MB of memory while it runs. Start and Stop replace what you copied before.
- **Antivirus programs:** the helper for Read Aloud and dictation, `ArmWriterVoice.exe`, is not signed. Norton checked it for up to a minute at its first start. Another antivirus program may block it.
- **Spell checker:** it looks at single words. It does not check grammar or notice a typing error that is another real word.
- **Underlines:** the pane can also underline misspelled words in the document where Word supports it. The Word version used for testing refused this function, so underlines are untested. The list in the pane works everywhere.
- **Track Changes:** spelling changes are tracked. Tracking is paused while hyphens are added or removed and while text is marked as Armenian, because the words do not change.
- **Dictionary:** choose HySpell or a Nayiri.com dictionary on the Dictionary tab. Aghayan is the default. A Nayiri search opens that dictionary’s own page on Nayiri.com. **Show dictionary results in New Orthography** in Settings applies to HySpell. Turn it off to see the original HySpell text.
- **Synonyms** are inserted in their base form and in the spelling of the document.
- **Your word lists** are stored on the computer you use.

Time for a 140-page document (39,200 words) on the test computer: spell check 1.4 seconds, conversion 7 seconds, hyphenation 24 seconds, removing hyphens 14 seconds.

## Accuracy of the spell checker

- The compact HySpell data gives the same answer as standard Hunspell for all 21,981 words compared. That was measured before the additions below.
- With 400 artificial typing errors in the new spelling, the right word is the first suggestion for 338 and among the first five for 389. In the old spelling it is 346 and 392. About 5% of the artificial errors were other real words, which no spell checker of this kind can notice.
- In a 57,551-word sample of Armenian Wikipedia, 3.4% of the words were lower-case words it does not know. Names are often unknown too, and can be skipped with an option.
- `data/additions/` has everyday words that HySpell lacks. **They still have to be checked by a fluent reader**, like the sample entries in `docs/`, the sentences in `tests/sentences.ts` and the Armenian labels in `src/taskpane/i18n.ts`. Corrections are welcome.

## Development

Requires Node.js 22.22.2 or later in version 22, or 24.15 or later, and Word on Windows.

```powershell
npm install
npm run certs
npm run dev-server
```

If npm reports a certificate error, run `$env:NODE_OPTIONS="--use-system-ca"` first.

Keep the server running. In another terminal, `npm start` opens Word with the add-in, and `npm stop` removes it again. If Word shows "WebView Stop On Load", choose **Cancel**.

```powershell
npm test
npm run typecheck
npm run dictionary   # rebuilds data/dictionary.txt from data/hyspell
npm run spelling     # rebuilds data/spelling from data/hyspell and data/additions
npm run lexicon      # rebuilds data/lexicon from data/hyspell and Armenian Wiktionary (downloads 40 MB once)
npm run fonts        # downloads the Armenian fonts the Windows installer can offer; needs Python with fontTools
npm run voice        # downloads Piper and the Armenian voice, and builds the Windows helper
node scripts/build-voice.mjs --dictation   # downloads the speech recognition model (130 MB)
npm run test:helper  # tests Read Aloud with the real voice; plays sound and uses the clipboard
npm run test:dictation   # tests dictation in a Word of its own, without the microphone; uses the clipboard
```

### Dictionary data

`dictionarySources` in `addin.config.json` sets which dictionaries are built into the add-in. The public version uses `["hyspell"]`: 19,232 words with 13,263 definitions and 25,042 synonyms.

`npm run lexicon` can also make a much larger dictionary from Armenian Wiktionary (166,915 words). It is not included here. Wiktionary offers its text under CC BY-SA 4.0, but about three quarters of the pages name printed dictionaries as their source, among them Aghayan (1976), the Academy of Sciences (1969), Sukiasyan (1967 and 2009) and Galstyan (2011). No record was found that their publishers agreed. Clear this up with Wiktionary's editors or a lawyer before publishing that data.

### Publishing

Every change on `main` is tested and published as the website, with the add-in under `/app`. A push of the latest code is incomplete until the matching installer release is public.

1. Set the same version in `package.json` and `manifest.xml` (for example `2.2.0` and `2.2.0.0`), and update `docs/release-notes.md`.
2. Push the change, and wait until the website is published.
3. Push a tag with that version, for example `v2.2.0`. The workflow builds the EXE, ZIP and manifest and creates the release.

If `package.json` already has a version with no GitHub release, push that version tag after the website is live. If the installer, helper, manifest or ribbon changed after that version was already released, bump the patch version first, then push `main` and the new tag.

The speech recognition model is a release of its own. It is published by pushing the tag `dictation-model-1`. If the model changes, update `DICTATION_FILES` in `scripts/build-voice.mjs`, push a tag with the next number, and change `DictationUrl` in the installer. Publish that model release before the installer tag that needs it.

To build the downloads on your own computer, install [Inno Setup 6](https://jrsoftware.org/isinfo.php) and Python with `pip install fonttools==4.62.1`, then run:

```powershell
npm run build
npm run downloads
npm run fonts
npm run voice
ISCC /DAppVersion=2.1.0 installer\ArmWriterPro.iss
```

For your own copy at another address, change `url` in `addin.config.json`. The guide and the installer contain the address as well.

## License

The program code is under the [MIT License](LICENSE). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for the data and libraries.
