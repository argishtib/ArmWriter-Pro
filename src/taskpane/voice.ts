import { detectSpelling, hasArmenian } from "../engine/armenian";
import type { OrthographyConverter } from "../engine/orthography/converter";
import { speechPayload } from "../engine/voice/prepare";
import {
  PAUSE_REQUEST,
  speakCommand,
  speechRequest,
  STOP_REQUEST,
  type VoiceSpeed,
  type VoiceType,
} from "../engine/voice/protocol";
import { captureScope, readScopeText, releaseScope } from "../word/document";
import { byId, onClick } from "./dom";
import { t } from "./i18n";
import { canUseHelper, copyText, launchHelper, makeRoomForPrompt, nextRequestNumber } from "./windowsHelper";

type Perform = (work: () => Promise<string[]>) => Promise<void>;

const SPEED_KEY = "armenian-orthography-voice-speed";
const VOICE_KEY = "armenian-orthography-voice-type";
/** Text that waits for a second click is dropped after this time, because the document may have changed. */
const WAITING_TIME = 60000;

let converter: OrthographyConverter | null = null;
let perform: Perform;
let setStatus: (message: string) => void;
let ensureConverter: (() => Promise<unknown>) | null = null;
/** Prepared text that could not be copied, because reading a long document outlasted the click. */
let waiting: { payload: string; since: number } | null = null;
/** The request that Pause and Continue are about. */
let reading = "";
let paused = false;

export function bindVoice(run: Perform, status: (message: string) => void, ensure?: () => Promise<unknown>): void {
  perform = run;
  setStatus = status;
  ensureConverter = ensure ?? null;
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
  if (isReadingLocked()) {
    return Promise.resolve();
  }
  return perform(async () => {
    if (!canUseHelper()) {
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
    await loadConverterIfClassical(text);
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
    await loadConverterIfClassical(word);
    if (!canUseHelper()) {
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
  if (!canUseHelper()) {
    setStatus(t("voiceNeedsWindows"));
    return;
  }
  waiting = null;
  if (!copyText(STOP_REQUEST)) {
    launchHelper("stop");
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

/** Without a request there is nothing to pause. */
export function setReading(request: string): void {
  reading = request;
  setPaused(false);
}

function setPaused(value: boolean): void {
  paused = value;
  renderVoice();
}

/** True while speech is going on, so Read cannot start another reading. */
function isReadingLocked(): boolean {
  return Boolean(reading) && !paused;
}

export function isReading(): boolean {
  return Boolean(reading);
}

/** Restores the Read and Pause buttons after a reading change, a busy spell, or a language change. */
export function renderVoice(): void {
  const locked = isReadingLocked();
  const read = byId<HTMLButtonElement>("read-aloud");
  const readKey = locked ? "readingAloud" : "readAloud";
  read.setAttribute("data-text", readKey);
  read.textContent = t(readKey);
  read.disabled = locked;
  const pause = byId<HTMLButtonElement>("pause-reading");
  const pauseKey = paused ? "continueReading" : "pauseReading";
  pause.setAttribute("data-text", pauseKey);
  pause.textContent = t(pauseKey);
  pause.disabled = !reading;
}

function preparePayload(text: string): string {
  return hasArmenian(text) ? speechPayload(text, converter) : "";
}

/** The Eastern Armenian voice only needs the conversion dictionary for classical spelling. */
async function loadConverterIfClassical(text: string): Promise<void> {
  if (ensureConverter && detectSpelling(text) === "classical") {
    await ensureConverter();
  }
}

/** Hands the text to the Windows helper. Returns false if the browser refused to copy it. */
function speakPayload(payload: string): boolean {
  const command = speakCommand(chosenSpeed());
  const voice = byId<HTMLSelectElement>("voice-type").value as VoiceType;
  const request = speechRequest(command, nextRequestNumber(), payload, voice);
  if (!copyText(request)) {
    return false;
  }
  setReading(request);
  makeRoomForPrompt();
  launchHelper(command);
  return true;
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
