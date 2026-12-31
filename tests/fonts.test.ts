import { describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript build script
import { FONT_FAMILIES } from "../scripts/build-fonts.mjs";
// @ts-expect-error plain JavaScript helper
import { readZip, zipFile } from "../scripts/unzip.mjs";
// @ts-expect-error plain JavaScript helper
import { createZip } from "../scripts/zip.mjs";
import { read } from "./helpers";

const installer = read("installer/ArmWriterPro.iss");

describe("Armenian fonts for the Windows installer", () => {
  it("offers the three open-source families", () => {
    expect(FONT_FAMILIES.map((family: { title: string }) => family.title)).toEqual([
      "Noto Sans Armenian",
      "Noto Serif Armenian",
      "Handjet",
    ]);
    expect(installer).toContain("Install Armenian fonts for Word");
    expect(installer).toContain("Noto Sans Armenian");
    expect(installer).toContain("Noto Serif Armenian");
    expect(installer).toContain("Handjet");
    expect(installer).toContain('#define FontUrl Site + "fonts/"');
    expect(installer).toContain("{#FontUrl}");
    expect(installer).toContain("UpdateReadyMemo");
  });

  it("pins a SHA-256 for every upstream download", () => {
    for (const family of FONT_FAMILIES as Array<{
      zip?: { sha256: string };
      downloads?: Array<{ sha256: string }>;
    }>) {
      if (family.zip) {
        expect(family.zip.sha256).toMatch(/^[0-9a-f]{64}$/);
      }
      for (const item of family.downloads ?? []) {
        expect(item.sha256).toMatch(/^[0-9a-f]{64}$/);
      }
    }
  });

  it("reads files back from a ZIP archive", () => {
    const zip = createZip([
      { name: "OFL.txt", content: "license" },
      { name: "folder/font.ttf", content: "font" },
    ]);
    const files = readZip(zip);
    expect(zipFile(files, "OFL.txt").toString()).toBe("license");
    expect(zipFile(files, "folder/font.ttf").toString()).toBe("font");
  });
});
