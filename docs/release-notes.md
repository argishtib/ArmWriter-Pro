**[Installation and how-to guide](https://argishtib.github.io/ArmWriter-Pro/)**

| Your Word | Download |
| --- | --- |
| Windows | `ArmWriterPro-Setup.exe` |
| Mac (not tested yet) | `ArmWriterPro-Mac.zip` |
| Word on the web, or an administrator | `manifest.xml` |

Needs Word 2016 or later, or Microsoft 365, and an internet connection.

The Windows installer is not signed, so Windows may say "Windows protected your PC". Choose **More info**, then **Run anyway**. After installing, start ArmWriter Pro with its shortcut once each time you start Word.

## Fixed in 2.1.1

- Word no longer loads an unused hidden page when ArmWriter Pro starts. Run the installer again, then start Word with the ArmWriter Pro shortcut.

## New in 2.1

- Dictation: press **Dictate** on the Home tab, speak Armenian, and the text appears at the cursor with punctuation. It works without internet, and your speech stays on the computer. Tick **Armenian dictation** in the Windows installer (130 MB).
- Convert to New and Convert to Old are now in the **Orthography** menu on the Home tab.
- The Dictionary tab can also search the dictionaries on Nayiri.com.

- The Windows installer can download optional Armenian fonts: Noto Sans Armenian, Noto Serif Armenian and Handjet. You choose the families, and the Ready page lists them before anything is installed.
- Read Aloud can speak the selected Armenian text, or the whole document, on Windows. The Windows installer downloads a local voice. The text stays on the computer. Word 2016 and later, including LTS builds, can use it. Mac and Word on the web do not include this voice yet.
- Read Aloud has a slow, normal and fast speed, also used by Speak in the Dictionary, four pitches, and a Pause button. It reads numbers, years, percentages, amounts in drams and common abbreviations as Armenian words.
- Read Aloud and dictation use the clipboard, so they replace what you copied before.

## Fixed in 2.0.1

- The pane now says so when Word does not allow changes, for example in a document that is open for viewing only
- One correction next to locked text no longer fails without a message
- The start page has an example that works

## New in 2.0

- The add-in is now called ArmWriter Pro
- Spell checker for the old and the new spelling, with suggestions and your own dictionary
- Dictionary and thesaurus with about 19,000 words
- Four tabs: Orthography Switch, Spell Checker, Hyphenation and Dictionary
- Windows installer and Mac package

## Known limits

- Tested in Word 2024 on Windows. Other versions from Word 2016 on, including Microsoft 365, are expected to work.
- In a test with 200 recordings, dictation got about 10% of the words wrong. Read the text through.
- Read Aloud and dictation have not been tested in Word 2016 or 2019. An antivirus program may block their helper, `ArmWriterVoice.exe`, because it is not signed.
- The words used for numbers and abbreviations in Read Aloud still have to be checked by a fluent reader.
- The words added to the HySpell spelling data and the Armenian labels still have to be checked by a fluent reader.
