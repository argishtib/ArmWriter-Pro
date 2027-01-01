// Makes the files people download, in installer/output/. Run `npm run build` first.
//
//   npm run downloads
//
// manifest.xml          for Word on the web and for administrators
// ArmWriterPro-Mac.zip  the manifest with an install script for Word on Mac
// ArmWriter Pro.docx    the start document, and ArmWriterPro.ico: both go into the Windows installer,
//                       which Inno Setup makes from installer/ArmWriterPro.iss
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createZip } from "./zip.mjs";

const root = new URL("../", import.meta.url);
const output = new URL("installer/output/", root);
const read = (path) => readFileSync(new URL(path, root));
const save = (name, content) => {
  writeFileSync(new URL(encodeURIComponent(name), output), content);
  console.log(`installer/output/${name}`);
};

if (!existsSync(new URL("dist/manifest.xml", root))) {
  throw new Error("dist/manifest.xml is missing. Run `npm run build` first.");
}
const manifest = read("dist/manifest.xml").toString();
if (manifest.includes("localhost")) {
  throw new Error("dist/manifest.xml points at the development server. Run `npm run build` again.");
}
const [, id] = /<Id>(.+?)<\/Id>/.exec(manifest);
const [, version] = /<Version>(.+?)<\/Version>/.exec(manifest);
const expected = `${JSON.parse(read("package.json")).version}.0`;
if (version !== expected) {
  throw new Error(`manifest.xml has version ${version}, but package.json needs ${expected}.`);
}

mkdirSync(output, { recursive: true });
save("manifest.xml", manifest);
save("ArmWriterPro-Mac.zip", createZip(macFiles()));
save("ArmWriter Pro.docx", createZip(startDocument()));
save("ArmWriterPro.ico", createIcon([16, 32, 80]));

function macFiles() {
  const script = (name) => read(`installer/mac/${name}`).toString().replace(/\r\n/g, "\n").split("{id}").join(id);
  return [
    { name: "ArmWriter Pro/manifest.xml", content: manifest },
    { name: "ArmWriter Pro/Install ArmWriter Pro.command", content: script("install.command"), executable: true },
    { name: "ArmWriter Pro/Uninstall ArmWriter Pro.command", content: script("uninstall.command"), executable: true },
    { name: "ArmWriter Pro/Read me first.txt", content: script("readme.txt") },
  ];
}

/** An .ico file is a list of PNG pictures. */
function createIcon(sizes) {
  const images = sizes.map((size) => read(`assets/icon-${size}.png`));
  const head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(sizes.length, 4);
  let offset = head.length;
  images.forEach((image, i) => {
    const at = 6 + 16 * i;
    head.writeUInt8(sizes[i], at);
    head.writeUInt8(sizes[i], at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(image.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += image.length;
  });
  return Buffer.concat([head, ...images]);
}

/**
 * Word only shows the buttons of an add-in installed this way after it was opened once in a session.
 * Opening this document does that, for all documents, without adding anything to the user's own files.
 */
function startDocument() {
  const xml = (body) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${body}`;
  const office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const packageRels = "http://schemas.openxmlformats.org/package/2006/relationships";
  const relation = (rid, type, target) => `<Relationship Id="${rid}" Type="${type}" Target="${target}"/>`;
  const relations = (...items) => xml(`<Relationships xmlns="${packageRels}">${items.join("")}</Relationships>`);
  const type = (name, value) => `<Override PartName="${name}" ContentType="${value}"/>`;

  const paragraph = (text, { size = 22, bold = false, color = "2B2118", after = 120, lang = "en-US" } = {}) => {
    const format = `${bold ? "<w:b/>" : ""}<w:color w:val="${color}"/><w:sz w:val="${size}"/><w:lang w:val="${lang}"/>`;
    return `<w:p><w:pPr><w:spacing w:after="${after}"/></w:pPr><w:r><w:rPr>${format}</w:rPr><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
  };
  const heading = (text) => paragraph(text, { size: 28, bold: true, color: "7A1F2B" });
  const armenian = (text) => paragraph(text, { size: 26, lang: "hy-AM" });
  const body = [
    paragraph("ArmWriter Pro", { size: 44, bold: true, color: "7A1F2B" }),
    paragraph("ArmWriter Pro is loading. Its buttons appear at the right end of the Home tab in a few seconds."),
    paragraph("If a small ArmWriter Pro pane opens, you can close it. The buttons stay on the Home tab."),
    heading("Work on your own document"),
    paragraph("Open or create your document now. The buttons stay available in all documents until you close Word. You can close this page."),
    paragraph("Next time, start from the ArmWriter Pro shortcut again, or in Word choose Home > Add-ins > ArmWriter Pro."),
    heading("Try it"),
    paragraph("This page is for reading only, so first copy the line below into a new document (Ctrl+N)."),
    armenian("Մեր դպրոծը մեծ է։ Հայոց պատմությունը հին է։"),
    paragraph("1. Choose Check Spelling. It finds the misspelled word and suggests the correct one. Choose Replace."),
    paragraph("2. Choose Convert to Old, and then Convert to New."),
    paragraph("3. Put the cursor in a word and choose Look Up."),
    paragraph("The full guide is at https://argishtib.github.io/ArmWriter-Pro/", { color: "6D5D4E", size: 20 }),
  ].join("");

  return [
    {
      name: "[Content_Types].xml",
      content: xml(
        `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
          `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
          `<Default Extension="xml" ContentType="application/xml"/>` +
          type("/word/document.xml", "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml") +
          type("/word/styles.xml", "application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml") +
          type("/word/settings.xml", "application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml") +
          type("/word/webextensions/taskpanes.xml", "application/vnd.ms-office.webextensiontaskpanes+xml") +
          type("/word/webextensions/webextension.xml", "application/vnd.ms-office.webextension+xml") +
          type("/docProps/core.xml", "application/vnd.openxmlformats-package.core-properties+xml") +
          type("/docProps/app.xml", "application/vnd.openxmlformats-officedocument.extended-properties+xml") +
          `</Types>`
      ),
    },
    {
      name: "_rels/.rels",
      content: relations(
        relation("rId1", `${office}/officeDocument`, "word/document.xml"),
        relation("rId2", "http://schemas.microsoft.com/office/2011/relationships/webextensiontaskpanes", "word/webextensions/taskpanes.xml"),
        relation("rId3", "http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties", "docProps/core.xml"),
        relation("rId4", `${office}/extended-properties`, "docProps/app.xml")
      ),
    },
    {
      name: "word/document.xml",
      content: xml(
        `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}` +
          `<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>` +
          `</w:body></w:document>`
      ),
    },
    {
      name: "word/_rels/document.xml.rels",
      content: relations(
        relation("rId1", `${office}/styles`, "styles.xml"),
        relation("rId2", `${office}/settings`, "settings.xml")
      ),
    },
    {
      name: "word/styles.xml",
      content: xml(
        `<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
          `<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>` +
          `<w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults>` +
          `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>` +
          `</w:styles>`
      ),
    },
    {
      name: "word/settings.xml",
      content: xml(
        `<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
          `<w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat>` +
          `</w:settings>`
      ),
    },
    {
      name: "docProps/core.xml",
      content: xml(
        `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ` +
          `xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>ArmWriter Pro</dc:title></cp:coreProperties>`
      ),
    },
    {
      name: "docProps/app.xml",
      content: xml(
        `<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">` +
          `<Application>ArmWriter Pro</Application></Properties>`
      ),
    },
    {
      name: "word/webextensions/taskpanes.xml",
      content: xml(
        `<wetp:taskpanes xmlns:wetp="http://schemas.microsoft.com/office/webextensions/taskpanes/2010/11">` +
          `<wetp:taskpane dockstate="right" visibility="1" width="350" row="1">` +
          `<wetp:webextensionref xmlns:r="${office}" r:id="rId1"/></wetp:taskpane></wetp:taskpanes>`
      ),
    },
    {
      name: "word/webextensions/_rels/taskpanes.xml.rels",
      content: relations(relation("rId1", "http://schemas.microsoft.com/office/2011/relationships/webextension", "webextension.xml")),
    },
    {
      name: "word/webextensions/webextension.xml",
      content: xml(
        `<we:webextension xmlns:we="http://schemas.microsoft.com/office/webextensions/webextension/2010/11" id="{${id}}">` +
          `<we:reference id="${id}" version="${version}" store="developer" storeType="Registry"/>` +
          `<we:alternateReferences/><we:properties/><we:bindings/></we:webextension>`
      ),
    },
  ];
}
