import { hasArmenian } from "../engine/armenian";
import type { OrthographyConverter } from "../engine/orthography/converter";
import { speechPayload } from "../engine/voice/prepare";
import {
  PAUSE_REQUEST,
  speakCommand,
  speechRequest,
  STOP_REQUEST,
  voiceProtocolUrl,
  type VoiceCommand,
  type VoiceSpeed,
  type VoiceType,
} from "../engine/voice/protocol";
import { captureScope, readScopeText, releaseScope } from "../word/document";
import { byId, onClick } from "./dom";
import { t } from "./i18n";

type Perform = (work: () => Promise<string[]>) => Promise<void>;

const SPEED_KEY = "armenian-orthography-voice-speed";
const VOICE_KEY = "armenian-orthography-voice-type";
/** Text that waits for a second click is dropped after this time, because the document may have changed. */
const WAITING_TIME = 60000;
/** Word asks once whether the pane may open the voice helper. A narrower pane cuts off the Open button. */
const PROMPT_WIDTH = 500;

let converter: OrthographyConverter | null = null;
let perform: Perform;
let setStatus: (message: string) => void;
/** Prepared text that could not be copied, because reading a long document outlasted the click. */
let waiting: { payload: string; since: number } | null = null;
let lastRequest = 0;
/** The request that Pause and Continue are about. */
let reading = "";
let paused = false;

export function bindVoice(run: Perform, status: (message: string) => void): void {
  perform = run;
  setStatus = status;
  onClick("read-aloud", () => void readAloud());
  onClick("stop-reading", () => stopReading());
  onClick("pause-reading", () => pauseOrContinue());
  onClick("tab-voice", makeRoomForPrompt);
  rememberChoice("voice-speed", SPEED_KEY);
  rememberChoice("voice-type", VOICE_KEY);
  setReading("");
}

export function setVoiceConverter(source: OrthographyConverter): void {
  converter = source;
}

export function readAloud(): Promise<void> {
  return perform(async () => {
    if (!canUseWindowsVoice()) {
      return [t("voiceNeedsWindows")];
    }
    const ready = waiting;
    waiting = null;
    if (ready && Date.now() - ready.since < WAITING_TIME) {
      // Nothing may be awaited before this copy, so that it still belongs to the click.
      return [speakPayload(ready.payload) ? t("voiceReading") : t("voiceCopyFailed")];
    }
    const scope = await captureScope();
    let text: string;
    try {
      text = await readScopeText(scope);
    } finally {
      await releaseScope(scope);
    }
    const payload = preparePayload(text);
    if (!payload) {
      return [t("voiceNeedArmenian")];
    }
    if (speakPayload(payload)) {
      return [t("voiceReading")];
    }
    waiting = { payload, since: Date.now() };
    return [t("voicePressAgain")];
  });
}

export function speakWord(word: string): void {
  void perform(async () => {
    if (!canUseWindowsVoice()) {
      return [t("voiceNeedsWindows")];
    }
    waiting = null;
    const payload = preparePayload(word);
    if (!payload) {
      return [t("voiceNeedArmenian")];
    }
    return [speakPayload(payload) ? t("voiceReading") : t("voiceCopyFailed")];
  });
}

export function stopReading(): void {
  if (!canUseWindowsVoice()) {
    setStatus(t("voiceNeedsWindows"));
    return;
  }
  waiting = null;
  if (!copyText(STOP_REQUEST)) {
    launchVoice("stop");
  }
  setReading("");
  setStatus(t("voiceStopped"));
}

function pauseOrContinue(): void {
  if (!copyText(paused ? reading : PAUSE_REQUEST)) {
    setStatus(t("voiceCopyFailed"));
    return;
  }
  setPaused(!paused);
  setStatus(paused ? t("voicePaused") : t("voiceReading"));
}

function setReading(request: string): void {
  reading = request;
  byId<HTMLButtonElement>("pause-reading").disabled = !request;
  setPaused(false);
}

function setPaused(value: boolean): void {
  paused = value;
  const key = paused ? "continueReading" : "pauseReading";
  const button = byId("pause-reading");
  button.setAttribute("data-text", key);
  button.textContent = t(key);
}

function preparePayload(text: string): string {
  return hasArmenian(text) ? speechPayload(text, converter) : "";
}

/** Hands the text to the Windows helper. Returns false if the browser refused to copy it. */
function speakPayload(payload: string): boolean {
  const command = speakCommand(chosenSpeed());
  lastRequest = Math.max(Date.now(), lastRequest + 1);
  const voice = byId<HTMLSelectElement>("voice-type").value as VoiceType;
  const request = speechRequest(command, lastRequest, payload, voice);
  if (!copyText(request)) {
    return false;
  }
  setReading(request);
  makeRoomForPrompt();
  launchVoice(command);
  return true;
}

function canUseWindowsVoice(): boolean {
  return Office.context.platform === Office.PlatformType.PC;
}

/** Widens a narrow pane. Older Word versions cannot do this, and Word ignores more than half its window. */
function makeRoomForPrompt(): void {
  if (window.innerWidth >= PROMPT_WIDTH || !canUseWindowsVoice()) {
    return;
  }
  const supported = Office.context.requirements.isSetSupported("TaskPaneApi", "1.1");
  if (supported) {
    Office.extensionLifeCycle.taskpane.setWidth(PROMPT_WIDTH);
  }
}

function copyText(text: string): boolean {
  const area = byId<HTMLTextAreaElement>("voice-clipboard");
  const focused = document.activeElement as HTMLElement | null;
  area.value = text;
  area.focus();
  area.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    area.value = "";
    if (focused && focused.focus) {
      focused.focus();
    }
  }
}

function launchVoice(command: VoiceCommand): void {
  const frame = document.createElement("iframe");
  frame.style.display = "none";
  frame.src = voiceProtocolUrl(command);
  document.body.appendChild(frame);
  window.setTimeout(() => {
    if (frame.parentNode) {
      frame.parentNode.removeChild(frame);
    }
  }, 2000);
}

/* Speed and voice */

function chosenSpeed(): VoiceSpeed {
  return byId<HTMLSelectElement>("voice-speed").value as VoiceSpeed;
}

/** Shows the saved choice of a list, and saves it again when it changes. */
function rememberChoice(id: string, key: string): void {
  const list = byId<HTMLSelectElement>(id);
  try {
    const saved = localStorage.getItem(key);
    if (Array.from(list.options).some((option) => option.value === saved)) {
      list.value = saved as string;
    }
  } catch {
    // Keep the first choice if the saved one cannot be read.
  }
  list.addEventListener("change", () => {
    try {
      localStorage.setItem(key, list.value);
    } catch {
      // The choice still applies until the pane is closed.
    }
  });
}
