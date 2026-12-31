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

## Noto Sans Armenian and Noto Serif Armenian

The Windows installer can download these fonts from the ArmWriter Pro website. The files are not stored in this repository.

- Source: https://github.com/notofonts/armenian, releases `NotoSansArmenian-v2.008` and `NotoSerifArmenian-v2.008`
- Files: Regular and Bold from the `googlefonts/ttf` folders, plus each family's `OFL.txt`
- License: SIL Open Font License 1.1
- Copyright 2022 The Noto Project Authors
- The website publishes the license files next to the fonts, and the installer copies them to `font-licenses` in the ArmWriter Pro folder.

## Handjet

The Windows installer can download Handjet from the ArmWriter Pro website. The files are not stored in this repository.

- Source: https://github.com/rosettatype/handjet, as published in https://github.com/google/fonts at commit `2ec5664677c3e2fe30c5b6c21df12e50be05e200`
- Files: static Regular and Bold made from the official variable font `Handjet[ELGR,ELSH,wght].ttf`, plus `OFL.txt`
- License: SIL Open Font License 1.1
- Copyright 2018 The Handjet Project Authors
- The static files are a modified version of the variable font: unused variation data is removed and the names are set to Handjet and Handjet Bold. The license file is published with the fonts and copied by the installer.

## Piper, eSpeak NG, ONNX Runtime and the Armenian voice

The Windows installer downloads these for Read Aloud. The files are not stored in this repository. Piper runs as a separate program. Dictation also uses its copy of ONNX Runtime.

- Piper: https://github.com/rhasspy/piper, release `2023.11.14-2`, file `piper_windows_amd64.zip`
  - License: MIT
  - Full license text: [licenses/Piper-LICENSE.md](licenses/Piper-LICENSE.md)
- eSpeak NG, bundled with Piper as `espeak-ng.dll` and `espeak-ng-data`: https://github.com/rhasspy/espeak-ng
  - License: GNU GPL version 3
  - Full license text: [licenses/espeak-ng-COPYING](licenses/espeak-ng-COPYING)
- ONNX Runtime, bundled with Piper: https://github.com/microsoft/onnxruntime
  - License: MIT
  - Full license text: [licenses/onnxruntime-LICENSE.txt](licenses/onnxruntime-LICENSE.txt)
- Armenian voice `hy_AM-gor-medium`: https://huggingface.co/rhasspy/piper-voices, files `hy/hy_AM/gor/medium/hy_AM-gor-medium.onnx` and `.onnx.json`
  - Dataset: https://huggingface.co/davit312/piper-TTS-Armenian
  - License: GNU GPL version 2
  - Full license text: [licenses/GPL-2.0.txt](licenses/GPL-2.0.txt)
- The installer copies these license files to `voice\licenses` in the ArmWriter Pro folder.

## NVIDIA Armenian speech recognition

The Windows installer downloads this model if you choose Armenian dictation. The files are not stored in this repository. They are in the release `dictation-model-1`.

- Model: `stt_hy_fastconformer_hybrid_large_pc` by NVIDIA, https://huggingface.co/nvidia/stt_hy_fastconformer_hybrid_large_pc
- ONNX files by Vana-Labs: https://huggingface.co/Vana-Labs/stt-fastconformer-armenian at commit `ec92cef52199c3874681321b13853e8fe602d23f`
- License: Creative Commons Attribution 4.0 International
- Changes: Vana-Labs converted the model to ONNX with 8-bit numbers. ArmWriter Pro changed the format number in `nemo80.onnx` from 10 to 8.
- Notice, which the installer copies to `voice\licenses`: [licenses/dictation-model-NOTICE.txt](licenses/dictation-model-NOTICE.txt)

## Not included

- **Armenian Wiktionary:** `scripts/build-lexicon.mjs` can make a second dictionary from it, but that data is not in this repository or in the published add-in. See "Dictionary data" in [README.md](README.md).
- **Nayiri.com:** the pane searches dictionaries hosted on this site. Nothing from those books is included in the add-in.
