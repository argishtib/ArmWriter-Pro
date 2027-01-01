import { dictationRequest, STOP_REQUEST } from "../engine/voice/protocol";
import { byId, onClick } from "./dom";
import { currentLanguage, t } from "./i18n";
import { setReading } from "./voice";
import { canUseHelper, copyText, launchHelper, makeRoomForPrompt, nextRequestNumber } from "./windowsHelper";

let setStatus: (message: string) => void;
let dictating = false;

export function bindDictate(status: (message: string) => void): void {
  setStatus = status;
  dictating = false;
  onClick("stop-dictation", stopDictation);
  onClick("tab-dictate", makeRoomForPrompt);
  renderDictate();
}

export function isDictating(): boolean {
  return dictating;
}

/** Restores the listening line and the main button after a language change. */
export function renderDictate(): void {
  const listening = byId("dictate-listening");
  listening.hidden = !dictating;
  listening.textContent = t("dictateListening");
  byId<HTMLButtonElement>("dictate").disabled = dictating;
  byId("dictate").classList.toggle("primary", !dictating);
  byId("stop-dictation").classList.toggle("primary", dictating);
}

/** Nothing may be awaited before the copy, so that it still belongs to the click. */
export function startDictation(): void {
  if (!canUseHelper()) {
    setStatus(t("dictateNeedsWindows"));
    return;
  }
  if (!copyText(dictationRequest(nextRequestNumber(), currentLanguage()))) {
    // The ribbon button opens this pane, and Word may not count that as a click in the pane.
    setStatus(t("dictatePressStart"));
    byId("dictate").focus();
    return;
  }
  setReading("");
  makeRoomForPrompt();
  launchHelper("dictate");
  dictating = true;
  renderDictate();
  setStatus(t("dictateStarted"));
}

export function stopDictation(): void {
  if (!canUseHelper()) {
    setStatus(t("dictateNeedsWindows"));
    return;
  }
  if (!copyText(STOP_REQUEST)) {
    launchHelper("stop");
  }
  dictating = false;
  renderDictate();
  setStatus(t("dictateStopped"));
}
