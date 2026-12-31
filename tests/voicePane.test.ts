// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const documentText = vi.hoisted(() => ({ value: "" }));
vi.mock("../src/word/document", () => ({
  captureScope: async () => ({}),
  releaseScope: async () => undefined,
  readScopeText: async () => documentText.value,
}));

import { setLanguage, translatePage } from "../src/taskpane/i18n";
import { bindVoice, readAloud, renderVoice, speakWord, stopReading } from "../src/taskpane/voice";

const page = readFileSync("src/taskpane/taskpane.html", "utf8");
const body = page.slice(page.indexOf("<body>") + 6, page.indexOf("</body>"));

let status = "";
let copied: string[] = [];
let mayCopy = true;
let widths: number[] = [];
let canResize = true;

const perform = async (work: () => Promise<string[]>): Promise<void> => {
  status = (await work()).join("\n");
};
const launched = (): string[] =>
  Array.from(document.querySelectorAll("iframe")).map((frame) => frame.getAttribute("src") ?? "");

beforeEach(() => {
  document.body.innerHTML = body;
  localStorage.clear();
  copied = [];
  mayCopy = true;
  documentText.value = "Բարև ձեզ։";
  widths = [];
  canResize = true;
  window.innerWidth = 329;
  vi.stubGlobal("Office", {
    context: { platform: "PC", requirements: { isSetSupported: () => canResize } },
    PlatformType: { PC: "PC" },
    extensionLifeCycle: { taskpane: { setWidth: (width: number) => widths.push(width) } },
  });
  // Like a browser: only a visible text box can be selected and copied.
  document.execCommand = () => {
    const area = document.activeElement as HTMLTextAreaElement;
    if (!mayCopy || area.id !== "voice-clipboard" || area.closest("[hidden]")) {
      return false;
    }
    copied.push(area.value);
    return true;
  };
  bindVoice(perform, (message) => (status = message));
  setLanguage("en");
  stopReading();
  document.querySelectorAll("iframe").forEach((frame) => frame.remove());
  copied = [];
});

/** The copied requests without their numbers. */
const requests = (): string[] => copied.map((text) => text.replace(/#\d+/, "#"));
const readButton = (): HTMLButtonElement => document.getElementById("read-aloud") as HTMLButtonElement;
const pauseButton = (): HTMLButtonElement => document.getElementById("pause-reading") as HTMLButtonElement;

describe("read aloud in the pane", () => {
  it("speaks a dictionary word while the Read Aloud tab is hidden", async () => {
    expect(document.getElementById("panel-voice")!.hidden).toBe(true);
    speakWord("տուն");
    await vi.waitFor(() => expect(launched()).toEqual(["armwriter-voice:speak"]));
    expect(requests()).toEqual(["armwriter-voice:speak#\n\nտուն"]);
  });

  it("keeps the text for a second click when the first one has expired", async () => {
    mayCopy = false;
    await readAloud();
    expect(status).toContain("Press Read again");
    expect(launched()).toEqual([]);
    expect(readButton().disabled).toBe(false);
    expect(readButton().textContent).toBe("Read");

    mayCopy = true;
    documentText.value = "";
    await readAloud();
    expect(requests()).toEqual(["armwriter-voice:speak#\n\nԲարև ձեզ։"]);
    expect(launched()).toEqual(["armwriter-voice:speak"]);
  });

  it("does not ask for a third click", async () => {
    mayCopy = false;
    await readAloud();
    await readAloud();
    expect(status).toContain("could not be prepared");
  });

  it("forgets the waiting text after Stop", async () => {
    mayCopy = false;
    await readAloud();
    stopReading();
    mayCopy = true;
    documentText.value = "Նոր տեքստ։";
    await readAloud();
    expect(requests()).toEqual(["armwriter-voice:speak#\n\nՆոր տեքստ։"]);
  });

  it("stops through the clipboard, without starting the helper", () => {
    stopReading();
    expect(copied).toEqual(["armwriter-voice:stop"]);
    expect(launched()).toEqual([]);
  });

  it("starts the helper to stop only when the clipboard is refused", () => {
    mayCopy = false;
    stopReading();
    expect(launched()).toEqual(["armwriter-voice:stop"]);
  });

  it("pauses and continues the same reading, without starting the helper again", async () => {
    const button = pauseButton();
    expect(button.disabled).toBe(true);
    expect(readButton().disabled).toBe(false);
    expect(readButton().textContent).toBe("Read");
    await readAloud();
    expect(readButton().disabled).toBe(true);
    expect(readButton().textContent).toBe("Reading");
    expect(button.disabled).toBe(false);
    button.click();
    expect(button.textContent).toBe("Continue");
    expect(readButton().disabled).toBe(false);
    expect(readButton().textContent).toBe("Read");
    button.click();
    expect(button.textContent).toBe("Pause");
    expect(readButton().disabled).toBe(true);
    expect(readButton().textContent).toBe("Reading");
    expect(copied[1]).toBe("armwriter-voice:pause");
    expect(copied[2]).toBe(copied[0]);
    expect(launched()).toEqual(["armwriter-voice:speak"]);
    stopReading();
    expect(button.disabled).toBe(true);
    expect(readButton().disabled).toBe(false);
    expect(readButton().textContent).toBe("Read");
  });

  it("ignores another Read until Pause or Stop", async () => {
    await readAloud();
    await readAloud();
    expect(copied).toHaveLength(1);
    expect(launched()).toEqual(["armwriter-voice:speak"]);
    pauseButton().click();
    await readAloud();
    expect(copied).toHaveLength(3);
    expect(readButton().disabled).toBe(true);
    stopReading();
    await readAloud();
    expect(copied.filter((text) => text.startsWith("armwriter-voice:speak"))).toHaveLength(3);
  });

  it("keeps the Reading label after a language change", async () => {
    await readAloud();
    setLanguage("hy");
    translatePage();
    renderVoice();
    expect(readButton().textContent).toBe("Կարդում է");
    expect(readButton().disabled).toBe(true);
    expect(pauseButton().textContent).toBe("Դադար");
  });

  it("starts a new reading normally after a pause", async () => {
    await readAloud();
    document.getElementById("pause-reading")!.click();
    speakWord("տուն");
    await vi.waitFor(() => expect(copied).toHaveLength(3));
    expect(document.getElementById("pause-reading")!.textContent).toBe("Pause");
  });

  it("uses the chosen voice and remembers it", async () => {
    const voice = document.getElementById("voice-type") as HTMLSelectElement;
    voice.value = "deeper";
    voice.dispatchEvent(new Event("change"));
    await readAloud();
    expect(copied[0]).toMatch(/^armwriter-voice:speak#\d+#deeper\n\n/);
    expect(launched()).toEqual(["armwriter-voice:speak"]);
    document.body.innerHTML = body;
    bindVoice(perform, () => undefined);
    expect((document.getElementById("voice-type") as HTMLSelectElement).value).toBe("deeper");
  });

  it("gives every Read a new number", async () => {
    await readAloud();
    pauseButton().click();
    await readAloud();
    const numbers = copied.filter((text) => text.startsWith("armwriter-voice:speak")).map((text) => Number(/#(\d+)/.exec(text)![1]));
    expect(numbers[1]).toBeGreaterThan(numbers[0]);
  });

  it("widens a narrow pane, so that the permission prompt fits", async () => {
    document.getElementById("tab-voice")!.click();
    expect(widths).toEqual([500]);
    window.innerWidth = 500;
    await readAloud();
    expect(widths).toEqual([500]);
  });

  it("still reads when Word cannot widen the pane", async () => {
    canResize = false;
    await readAloud();
    expect(widths).toEqual([]);
    expect(launched()).toEqual(["armwriter-voice:speak"]);
  });

  it("uses the chosen speed everywhere and remembers it", async () => {
    const speed = document.getElementById("voice-speed") as HTMLSelectElement;
    expect(speed.value).toBe("normal");
    speed.value = "slow";
    speed.dispatchEvent(new Event("change"));
    await readAloud();
    speakWord("տուն");
    await vi.waitFor(() => expect(launched()).toEqual(["armwriter-voice:speak-slow", "armwriter-voice:speak-slow"]));

    document.body.innerHTML = body;
    bindVoice(perform, () => undefined);
    expect((document.getElementById("voice-speed") as HTMLSelectElement).value).toBe("slow");
  });
});
