export type VoiceSpeed = "slow" | "normal" | "fast";
/** One Armenian voice at four pitches. */
export type VoiceType = "standard" | "deeper" | "higher" | "highest";
export type VoiceCommand = "speak" | "speak-slow" | "speak-fast" | "stop" | "dictate";

/**
 * Reads an armwriter-voice protocol URL. Only the five fixed commands are accepted.
 * Paths, query strings and other verbs are refused. helper/ArmWriterVoice.cs has the same rules.
 */
export function parseVoiceProtocol(raw: string): VoiceCommand | null {
  if (!raw) {
    return null;
  }
  let value = raw.trim();
  if (value.length >= 2 && value.charAt(0) === '"' && value.charAt(value.length - 1) === '"') {
    value = value.slice(1, -1).trim();
  }
  const match = /^armwriter-voice:(?:\/\/)?(speak|speak-slow|speak-fast|stop|dictate)\/?$/i.exec(value);
  if (!match) {
    return null;
  }
  return match[1].toLowerCase() as VoiceCommand;
}

export function voiceProtocolUrl(command: VoiceCommand): string {
  return "armwriter-voice:" + command;
}

/** What the pane copies to stop a reading. The helper watches the clipboard, so nothing has to be started. */
export const STOP_REQUEST = voiceProtocolUrl("stop");

/** What the pane copies to pause. To go on, it copies the same speechRequest again. */
export const PAUSE_REQUEST = "armwriter-voice:pause";

/** What the pane copies to start a reading. The number tells the helper which requests it has read already. */
export function speechRequest(command: VoiceCommand, id: number, payload: string, voice: VoiceType = "standard"): string {
  const suffix = voice === "standard" ? "" : `#${voice}`;
  return `${voiceProtocolUrl(command)}#${id}${suffix}\n\n${payload}`;
}

/** What the pane copies to start a dictation. The helper shows its messages in this language. */
export function dictationRequest(id: number, language: "en" | "hy"): string {
  return `${voiceProtocolUrl("dictate")}#${id}#${language}`;
}

export function speakCommand(speed: VoiceSpeed): VoiceCommand {
  return speed === "slow" ? "speak-slow" : speed === "fast" ? "speak-fast" : "speak";
}
