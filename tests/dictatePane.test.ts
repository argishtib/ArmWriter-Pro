// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { bindDictate, startDictation } from "../src/taskpane/dictate";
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
});

describe("dictation in the pane", () => {
  it("copies a numbered request and starts the helper", () => {
    startDictation();
    startDictation();
    expect(copied[0]).toMatch(/^armwriter-voice:dictate#\d+#en$/);
    expect(copied[1]).not.toBe(copied[0]);
    expect(launched()).toEqual(["armwriter-voice:dictate", "armwriter-voice:dictate"]);
    expect(status).toContain("You can speak when");
  });

  it("asks for Start when Word does not count the ribbon button as a click", () => {
    document.getElementById("panel-dictate")!.hidden = false;
    mayCopy = false;
    startDictation();
    expect(launched()).toEqual([]);
    expect(status).toContain("Choose Start");
    expect(document.activeElement!.id).toBe("dictate");
  });

  it("stops through the clipboard, or by starting the helper if that is refused", () => {
    const stop = document.getElementById("stop-dictation")!;
    stop.click();
    expect(copied).toEqual(["armwriter-voice:stop"]);
    expect(launched()).toEqual([]);
    mayCopy = false;
    stop.click();
    expect(launched()).toEqual(["armwriter-voice:stop"]);
  });

  it("says that it needs Windows", () => {
    useOffice("Mac");
    startDictation();
    expect(copied).toEqual([]);
    expect(status).toContain("needs the Windows installer");
  });
});
