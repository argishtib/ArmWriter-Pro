// Downloads the official open-source Armenian fonts, keeps Regular and Bold, and writes the
// files the website publishes and the hashes the Windows installer checks.
//
//   npm run fonts
//
// Needs Python with fontTools, to make static Handjet files from the official variable font.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readZip, zipFile } from "./unzip.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = join(root, "installer", "output", "fonts");
const generated = join(root, "installer", "output", "fonts.generated.iss");

export const FONT_FAMILIES = [
  {
    id: "notoSans",
    title: "Noto Sans Armenian",
    zip: {
      url: "https://github.com/notofonts/armenian/releases/download/NotoSansArmenian-v2.008/NotoSansArmenian-v2.008.zip",
      sha256: "eab89b99e134177ca6a3f9f0412a7cb812aafceb13175d686b4c45cb237f64ac",
    },
    files: [
      { zipPath: "NotoSansArmenian/googlefonts/ttf/NotoSansArmenian-Regular.ttf", name: "NotoSansArmenian-Regular.ttf", install: "Noto Sans Armenian" },
      { zipPath: "NotoSansArmenian/googlefonts/ttf/NotoSansArmenian-Bold.ttf", name: "NotoSansArmenian-Bold.ttf", install: "Noto Sans Armenian Bold" },
      { zipPath: "OFL.txt", name: "NotoSansArmenian-OFL.txt", license: true },
    ],
  },
  {
    id: "notoSerif",
    title: "Noto Serif Armenian",
    zip: {
      url: "https://github.com/notofonts/armenian/releases/download/NotoSerifArmenian-v2.008/NotoSerifArmenian-v2.008.zip",
      sha256: "b21c198a4c76ae598a304decefb3b5c2a4c2d4c3ae226728eff359185f291c6f",
    },
    files: [
      { zipPath: "NotoSerifArmenian/googlefonts/ttf/NotoSerifArmenian-Regular.ttf", name: "NotoSerifArmenian-Regular.ttf", install: "Noto Serif Armenian" },
      { zipPath: "NotoSerifArmenian/googlefonts/ttf/NotoSerifArmenian-Bold.ttf", name: "NotoSerifArmenian-Bold.ttf", install: "Noto Serif Armenian Bold" },
      { zipPath: "OFL.txt", name: "NotoSerifArmenian-OFL.txt", license: true },
    ],
  },
  {
    id: "handjet",
    title: "Handjet",
    downloads: [
      {
        url: "https://raw.githubusercontent.com/google/fonts/2ec5664677c3e2fe30c5b6c21df12e50be05e200/ofl/handjet/Handjet%5BELGR%2CELSH%2Cwght%5D.ttf",
        sha256: "9262749e8bb0b73ebcae0e20428689c3c59576eebeb6c4e1020300d2d41bdf4d",
        name: "Handjet-VF.ttf",
      },
      {
        url: "https://raw.githubusercontent.com/google/fonts/2ec5664677c3e2fe30c5b6c21df12e50be05e200/ofl/handjet/OFL.txt",
        sha256: "934a45d3b43276e1f857301e9cb07e00b829cca3d0c13e8e6f8c6790dd6c8a2c",
        name: "Handjet-OFL.txt",
        license: true,
      },
    ],
    files: [
      { name: "Handjet-Regular.ttf", install: "Handjet" },
      { name: "Handjet-Bold.ttf", install: "Handjet Bold" },
      { name: "Handjet-OFL.txt", license: true },
    ],
  },
];

const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");

async function download(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not download ${url}: ${response.status}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

function python() {
  for (const command of ["python", "python3"]) {
    const result = spawnSync(command, ["-c", "import fontTools"], { encoding: "utf8" });
    if (result.status === 0) {
      return command;
    }
  }
  throw new Error("Building fonts needs Python with fontTools. Install it with: pip install fonttools==4.62.1");
}

function instantiateHandjet(variableFont) {
  const command = python();
  const work = mkdtempSync(join(tmpdir(), "armwriter-handjet-"));
  const vf = join(work, "Handjet-VF.ttf");
  writeFileSync(vf, variableFont);
  const result = spawnSync(
    command,
    [join(root, "scripts", "instantiate-handjet.py"), vf, join(output, "Handjet-Regular.ttf"), join(output, "Handjet-Bold.ttf")],
    { encoding: "utf8" }
  );
  rmSync(work, { recursive: true, force: true });
  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || "Handjet could not be converted to static fonts.");
  }
}

function defineName(file) {
  return file.replace(/[^A-Za-z0-9]/g, "_");
}

export async function buildFonts() {
  rmSync(output, { recursive: true, force: true });
  mkdirSync(output, { recursive: true });
  mkdirSync(dirname(generated), { recursive: true });

  const published = [];

  for (const family of FONT_FAMILIES) {
    if (family.zip) {
      const archive = await download(family.zip.url);
      if (sha256(archive) !== family.zip.sha256) {
        throw new Error(`${family.title} download does not match the pinned SHA-256.`);
      }
      const files = readZip(archive);
      for (const file of family.files) {
        writeFileSync(join(output, file.name), zipFile(files, file.zipPath));
      }
    } else {
      for (const item of family.downloads) {
        const content = await download(item.url);
        if (item.sha256 && sha256(content) !== item.sha256) {
          throw new Error(`${item.name} does not match the pinned SHA-256.`);
        }
        if (item.name === "Handjet-VF.ttf") {
          instantiateHandjet(content);
        } else {
          writeFileSync(join(output, item.name), content);
        }
      }
    }

    for (const file of family.files) {
      const content = readFileSync(join(output, file.name));
      published.push({ ...file, family: family.id, sha256: sha256(content), size: content.length });
      console.log(`installer/output/fonts/${file.name}`);
    }
  }

  const lines = [
    "; Generated by scripts/build-fonts.mjs. Do not edit.",
    "#define FontHashesReady",
    ...published.map((file) => `#define Hash_${defineName(file.name)} "${file.sha256}"`),
    ...published.map((file) => `#define Size_${defineName(file.name)} ${file.size}`),
  ];
  writeFileSync(generated, `${lines.join("\n")}\n`);
  console.log("installer/output/fonts.generated.iss");
  return published;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await buildFonts();
}
