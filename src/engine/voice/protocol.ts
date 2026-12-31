export type VoiceSpeed = "slow" | "normal" | "fast";
export type VoiceCommand = "speak" | "speak-slow" | "speak-fast" | "stop";

/**
 * Reads an armwriter-voice protocol URL. Only the four fixed commands are accepted.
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
  const match = /^armwriter-voice:(?:\/\/)?(speak|speak-slow|speak-fast|stop)\/?$/i.exec(value);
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

/** What the pane copies to start a reading. The number tells the helper which requests it has read already. */
export function speechRequest(command: VoiceCommand, id: number, payload: string): string {
  return `${voiceProtocolUrl(command)}#${id}\n\n${payload}`;
}

export function speakCommand(speed: VoiceSpeed): VoiceCommand {
  return speed === "slow" ? "speak-slow" : speed === "fast" ? "speak-fast" : "speak";
}
