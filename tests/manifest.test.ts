import { describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript build script
import { createManifest, readSources } from "../scripts/manifest.js";
import { read } from "./helpers";

const template = read("manifest.xml");

describe("manifest for a web address", () => {
  it("replaces every development address, keeping the subfolder", () => {
    const manifest: string = createManifest(template, "https://example.com/armenian/");
    expect(manifest).not.toContain("localhost");
    expect(manifest).toContain("<AppDomain>https://example.com</AppDomain>");
    expect(manifest).toContain("<SourceLocation DefaultValue=\"https://example.com/armenian/taskpane.html\"/>");
    expect(manifest).toContain('"https://example.com/armenian/taskpane.html?action=convert-new"');
    expect(manifest).not.toContain("armenian//");
  });

  it.each(["", "example.com", "http://example.com", "https://example.com/?a=1"])("refuses %j", (address) => {
    expect(() => createManifest(template, address)).toThrow(/addin\.config\.json/);
  });

  it("only accepts known dictionary sources", () => {
    expect(readSources(["hyspell"])).toEqual(["hyspell"]);
    expect(readSources("wiktionary, hyspell")).toEqual(["wiktionary", "hyspell"]);
    expect(() => readSources("")).toThrow(/dictionarySources/);
    expect(() => readSources(["other"])).toThrow(/other/);
  });

  it("has a ribbon button for every action, with its text and icons", () => {
    const actions = [...template.matchAll(/\?action=([\w-]+)/g)].map((match) => match[1]);
    expect(actions).toEqual(["convert-new", "convert-old", "check-spelling", "hyphenate", "remove-hyphens", "look-up", "dictate"]);
    // Word shows at most six controls of an add-in on the Home tab.
    expect(template.match(/<Control /g)).toHaveLength(6);
    for (const name of ["ArmWriter Pro", "<Id>479e0870-c04f-4784-9d66-4c7580ade72c</Id>", '<Set Name="WordApi"/>']) {
      expect(template).toContain(name);
    }
    const ids = new Set([...template.matchAll(/<bt:\w+ id="([^"]+)"/g)].map((match) => match[1]));
    for (const [, resid] of template.matchAll(/resid="([^"]+)"/g)) {
      expect(ids).toContain(resid);
    }
    // Every ribbon button opens the pane, so Word does not need a hidden commands page.
    expect(template).not.toContain("FunctionFile");
    expect(template).not.toContain("commands.html");
    expect(template).toContain("<SourceLocation DefaultValue=\"https://localhost:3000/taskpane.html\"/>");
  });
});
