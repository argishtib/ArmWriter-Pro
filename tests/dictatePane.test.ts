// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { bindDictate, renderDictate, startDictation } from "../src/taskpane/dictate";
import { setLanguage, translatePage } from "../src/taskpane/i18n";
import { bindVoice } from "../src/taskpane/voice";

const page = readFileSync("src/taskpane/taskpane.html", "utf8");
const body = page.slice(page.indexOf("<body>") + 6, page.indexOf("</body>"));

let status = "";
let copied: string[] = [];
let mayCopy = true;

const launched = (): string[] =>
  Array.from(document.querySelectorAll("iframe")).map((frame) => frame.getAttribute("src") ?? "");
const useOffice = (platform: string): void => {
  vi.stubGlobal("Office", {
    context: { platform, requirements: { isSetSupported: () => false } },
    PlatformType: { PC: "PC" },
  });
};

beforeEach(() => {
  document.body.innerHTML = body;
  copied = [];
  mayCopy = true;
  status = "";
  useOffice("PC");
  document.execCommand = () => {
    if (mayCopy) {
      copied.push((document.activeElement as HTMLTextAreaElement).value);
    }
    return mayCopy;
  };
  bindVoice(async () => undefined, () => undefined);
  bindDictate((message) => (status = message));
  setLanguage("en");
});

const start = (): HTMLButtonElement => document.getElementById("dictate") as HTMLButtonElement;
const stop = (): HTMLButtonElement => document.getElementById("stop-dictation") as HTMLButtonElement;
const listening = (): HTMLElement => document.getElementById("dictate-listening")!;

describe("dictation in the pane", () => {
  it("copies a numbered request and starts the helper", () => {
    startDictation();
    startDictation();
    expect(copied[0]).toMatch(/^armwriter-voice:dictate#\d+#en$/);
    expect(copied[1]).not.toBe(copied[0]);
    expect(launched()).toEqual(["armwriter-voice:dictate", "armwriter-voice:dictate"]);
    expect(status).toContain("You can speak when");
    expect(listening().hidden).toBe(false);
    expect(listening().textContent).toContain("Listening");
    expect(start().classList.contains("primary")).toBe(false);
    expect(start().disabled).toBe(true);
    expect(stop().classList.contains("primary")).toBe(true);
    expect(stop().disabled).toBe(false);
  });

  it("asks for Start when Word does not count the ribbon button as a click", () => {
    document.getElementById("panel-dictate")!.hidden = false;
    mayCopy = false;
    startDictation();
    expect(launched()).toEqual([]);
    expect(status).toContain("Choose Start");
    expect(document.activeElement!.id).toBe("dictate");
    expect(listening().hidden).toBe(true);
    expect(start().classList.contains("primary")).toBe(true);
    expect(start().disabled).toBe(false);
    expect(stop().classList.contains("primary")).toBe(false);
  });

  it("stops through the clipboard, or by starting the helper if that is refused", () => {
    stop().click();
    expect(copied).toEqual(["armwriter-voice:stop"]);
    expect(launched()).toEqual([]);
    startDictation();
    stop().click();
    expect(copied[2]).toBe("armwriter-voice:stop");
    expect(listening().hidden).toBe(true);
    expect(start().classList.contains("primary")).toBe(true);
    expect(start().disabled).toBe(false);
    expect(stop().classList.contains("primary")).toBe(false);
    mayCopy = false;
    stop().click();
    expect(launched()).toEqual(["armwriter-voice:dictate", "armwriter-voice:stop"]);
  });

  it("keeps the listening look after a language change", () => {
    startDictation();
    setLanguage("hy");
    translatePage();
    renderDictate();
    expect(listening().hidden).toBe(false);
    expect(listening().textContent).toContain("Լսում է");
    expect(stop().classList.contains("primary")).toBe(true);
    expect(start().disabled).toBe(true);
    expect(stop().textContent).toBe("Կանգնեցնել");
  });

  it("says that it needs Windows", () => {
    useOffice("Mac");
    startDictation();
    expect(copied).toEqual([]);
    expect(status).toContain("needs the Windows installer");
  });
});
