import { dictationRequest, STOP_REQUEST } from "../engine/voice/protocol";
import { byId, onClick } from "./dom";
import { currentLanguage, t } from "./i18n";
import { setReading } from "./voice";
import { canUseHelper, copyText, launchHelper, makeRoomForPrompt, nextRequestNumber } from "./windowsHelper";

let setStatus: (message: string) => void;

export function bindDictate(status: (message: string) => void): void {
  setStatus = status;
  onClick("stop-dictation", stopDictation);
  onClick("tab-dictate", makeRoomForPrompt);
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
  setStatus(t("dictateStarted"));
}

function stopDictation(): void {
  if (!canUseHelper()) {
    setStatus(t("dictateNeedsWindows"));
    return;
  }
  if (!copyText(STOP_REQUEST)) {
    launchHelper("stop");
  }
  setStatus(t("dictateStopped"));
}
