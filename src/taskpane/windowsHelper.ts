import { voiceProtocolUrl, type VoiceCommand } from "../engine/voice/protocol";
import { byId } from "./dom";

/* How the pane reaches the Windows helper (helper/ArmWriterVoice.cs): it copies a request and opens a link. */

/** Word asks once whether the pane may open the helper. A narrower pane cuts off the Open button. */
const PROMPT_WIDTH = 500;

let lastNumber = 0;

/** The helper answers every number only once. */
export function nextRequestNumber(): number {
  lastNumber = Math.max(Date.now(), lastNumber + 1);
  return lastNumber;
}

export function canUseHelper(): boolean {
  return Office.context.platform === Office.PlatformType.PC;
}

/** Widens a narrow pane. Older Word versions cannot do this, and Word ignores more than half its window. */
export function makeRoomForPrompt(): void {
  if (window.innerWidth >= PROMPT_WIDTH || !canUseHelper()) {
    return;
  }
  const supported = Office.context.requirements.isSetSupported("TaskPaneApi", "1.1");
  if (supported) {
    Office.extensionLifeCycle.taskpane.setWidth(PROMPT_WIDTH);
  }
}

export function copyText(text: string): boolean {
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
    area.blur();
    if (focused && focused !== area && focused.focus) {
      focused.focus();
    }
  }
}

export function launchHelper(command: VoiceCommand): void {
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
