// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const documentText = vi.hoisted(() => ({ value: "" }));
vi.mock("../src/word/document", () => ({
  captureScope: async () => ({}),
  releaseScope: async () => undefined,
  readScopeText: async () => documentText.value,
}));

import { bindVoice, readAloud, speakWord, stopReading } from "../src/taskpane/voice";

const page = readFileSync("src/taskpane/taskpane.html", "utf8");
const body = page.slice(page.indexOf("<body>") + 6, page.indexOf("</body>"));

let status = "";
let copied: string[] = [];
let mayCopy = true;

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
  vi.stubGlobal("Office", { context: { platform: "PC" }, PlatformType: { PC: "PC" } });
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
  stopReading();
  document.querySelectorAll("iframe").forEach((frame) => frame.remove());
});

describe("read aloud in the pane", () => {
  it("speaks a dictionary word while the Read Aloud tab is hidden", async () => {
    expect(document.getElementById("panel-voice")!.hidden).toBe(true);
    speakWord("տուն");
    await vi.waitFor(() => expect(launched()).toEqual(["armwriter-voice:speak"]));
    expect(copied).toEqual(["տուն"]);
  });

  it("keeps the text for a second click when the first one has expired", async () => {
    mayCopy = false;
    await readAloud();
    expect(status).toContain("Press Read again");
    expect(launched()).toEqual([]);

    mayCopy = true;
    documentText.value = "";
    await readAloud();
    expect(copied).toEqual(["Բարև ձեզ։"]);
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
    expect(copied).toEqual(["Նոր տեքստ։"]);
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
