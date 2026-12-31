# Third-party notices

ArmWriter Pro redistributes the following third-party materials.

## HySpell dictionaries and conversion maps

- Source: https://github.com/hyspell/HySpell_3.0.1
- Original files: `data/hyspell/`
- Derived files, which are the ones published with the add-in:
  - `data/spelling/`: the Hunspell dictionaries `hy-r` (new spelling) and `hy-c` (old spelling), rearranged by `scripts/build-spelling.mjs`. Everyday words, names and endings from `data/additions/`, which were written for ArmWriter Pro and are not part of HySpell, are added.
  - `data/dictionary.txt`: the word maps `CRLexMap.dic` and `RCLexMap.dic` combined and compressed by `scripts/build-dictionary.mjs`
  - `data/lexicon/hyspell/`: the dictionary `SmallArmDic.txt`, rearranged by `scripts/build-lexicon.mjs`
  - `data/suffixes-to-reformed.txt` and `data/suffixes-to-classical.txt`: copies of `CRFlexMap.dic` and `RCFlexMap.dic`
- License: MIT
- Copyright (c) 2017 hyspell.com
- Full license text: [licenses/HySpell-LICENSE.md](licenses/HySpell-LICENSE.md) and [licenses/HySpell-Dictionaries-LICENSE.txt](licenses/HySpell-Dictionaries-LICENSE.txt)

## vankatum

- Source: https://github.com/lobotomoe/vankatum
- License: MIT
- Full license text: [licenses/vankatum-LICENSE](licenses/vankatum-LICENSE)

## core-js and whatwg-fetch

Included in the published scripts so that they run in Internet Explorer 11.

- Sources: https://github.com/zloirock/core-js and https://github.com/JakeChampion/fetch
- License: MIT
- Full license texts: [licenses/core-js-LICENSE](licenses/core-js-LICENSE) and [licenses/whatwg-fetch-LICENSE](licenses/whatwg-fetch-LICENSE)

## Not included

- **Armenian Wiktionary:** `scripts/build-lexicon.mjs` can make a second dictionary from it, but that data is not in this repository or in the published add-in. See "Dictionary data" in [README.md](README.md).
- **Nayiri.com:** the pane links to this site. Nothing from it is included.
