// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { conversionPlanner, hyphenationPlanner, hyphenRemovalPlanner, type Planner } from "../src/engine/plan";
import { matchParagraphs } from "../src/word/document";
import { OoxmlFragment } from "../src/word/ooxml";
import { createTestConverter } from "./helpers";

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';

function wrap(body: string, otherParts = ""): string {
  return (
    `<pkg:package xmlns:pkg="http://schemas.microsoft.com/office/2006/xmlPackage">` +
    `<pkg:part pkg:name="/word/document.xml"><pkg:xmlData><w:document ${W}><w:body>${body}<w:sectPr/></w:body></w:document></pkg:xmlData></pkg:part>` +
    `${otherParts}</pkg:package>`
  );
}

const run = (text: string, format = "") =>
  `<w:r>${format ? `<w:rPr>${format}</w:rPr>` : ""}<w:t xml:space="preserve">${text}</w:t></w:r>`;
const p = (...content: string[]) => `<w:p>${content.join("")}</w:p>`;

function rewrite(body: string, plan: Planner, otherParts = ""): string {
  const fragment = OoxmlFragment.parse(wrap(body, otherParts));
  for (const paragraph of fragment.paragraphs) {
    paragraph.apply(plan(paragraph.text, false));
  }
  return fragment.toString();
}

/** [formatting, text] of every run, with optional hyphens shown as "|". */
function runs(xml: string): Array<[string, string]> {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  return Array.from(doc.getElementsByTagName("w:r")).map((node) => {
    const format = Array.from(node.getElementsByTagName("w:rPr")[0]?.children ?? []).map((item) => item.localName).join();
    const text = Array.from(node.children)
      .map((item) => (item.localName === "softHyphen" ? "|" : item.localName === "rPr" ? "" : item.textContent))
      .join("");
    return [format, text];
  });
}

const converter = createTestConverter();
const toReformed = () => conversionPlanner(converter, "toReformed", new Map());
const hyphenate = hyphenationPlanner("eastern");
const remove = hyphenRemovalPlanner();

describe("hyphenation in Word XML", () => {
  it("writes Word's own optional hyphen element, never U+00AD or U+001F", () => {
    const xml = rewrite(p(run("կանգնել Word")), hyphenate);
    expect(runs(xml)).toEqual([["", "կանգ|նել Word"]]);
    expect(xml).not.toMatch(/[\u00AD\u001F]/);
    expect(xml.match(/<w:t xml:space="preserve">/g)).toHaveLength(2);
  });

  it("removes both its own marks and the U+00AD marks of version 1", () => {
    const own = rewrite(p(run("կանգնել")), hyphenate);
    expect(runs(rewrite(own.match(/<w:p>.*<\/w:p>/)![0], remove))).toEqual([["", "կանգնել"]]);
    expect(runs(rewrite(p(run("կանգ\u00ADնել")), remove))).toEqual([["", "կանգնել"]]);
  });

  it("replaces old marks when hyphenating again", () => {
    expect(runs(rewrite(p(run("կանգ\u00ADնել")), hyphenate))).toEqual([["", "կանգ|նել"]]);
  });

  it("leaves optional hyphens in other languages alone", () => {
    const latin = "<w:r><w:t>hy</w:t><w:softHyphen/><w:t>phen</w:t></w:r>";
    expect(runs(rewrite(p(latin, run(" կանգ\u00ADնել")), remove))).toEqual([["", "hy|phen"], ["", " կանգնել"]]);
  });

  it("hyphenates a word that is split between formats", () => {
    expect(runs(rewrite(p(run("կան", "<w:b/>"), run("գնել", "<w:i/>")), hyphenate))).toEqual([
      ["b", "կան"],
      ["i", "գ|նել"],
    ]);
  });
});

describe("conversion in Word XML", () => {
  it("converts a word split across runs and keeps each letter's format", () => {
    expect(runs(rewrite(p(run("Հայ", "<w:b/>"), run("երէն", "<w:i/>")), toReformed()))).toEqual([
      ["b", "Հայ"],
      ["i", "երեն"],
    ]);
    // ու + է become վ + ե, across the boundary between two formats.
    expect(runs(rewrite(p(run("նո", "<w:b/>"), run("ւէր", "<w:i/>")), toReformed()))).toEqual([
      ["b", "նվ"],
      ["i", "եր"],
    ]);
  });

  it("does not join words from neighbouring table cells", () => {
    const cell = (text: string) => `<w:tc>${p(run(text))}</w:tc>`;
    const xml = rewrite(`<w:tbl><w:tr>${cell("Հայերէն")}${cell("թիւ")}</w:tr></w:tbl>`, toReformed());
    expect(runs(xml)).toEqual([["", "Հայերեն"], ["", "թիվ"]]);
  });

  it("never touches field codes or tracked deletions", () => {
    const xml = rewrite(
      p(
        '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText>QUOTE "թիւ"</w:instrText></w:r>',
        '<w:r><w:fldChar w:fldCharType="separate"/></w:r>',
        run("թիւ"),
        '<w:r><w:fldChar w:fldCharType="end"/></w:r>',
        '<w:del w:id="1" w:author="a"><w:r><w:delText>լոյս</w:delText></w:r></w:del>',
        '<w:moveFrom w:id="2" w:author="a"><w:r><w:t>քոյր</w:t></w:r></w:moveFrom>',
        `<w:ins w:id="3" w:author="a">${run(" լոյս")}</w:ins>`
      ),
      toReformed()
    );
    expect(xml).toContain('<w:instrText>QUOTE "թիւ"</w:instrText>');
    expect(xml).toContain("<w:delText>լոյս</w:delText>");
    expect(xml).toContain("<w:t>քոյր</w:t>");
    expect(runs(xml).map(([, text]) => text)).toContain("թիվ");
    expect(runs(xml).map(([, text]) => text)).toContain(" լույս");
  });

  it("only changes the document body, not other parts of the package", () => {
    const notes = `<pkg:part pkg:name="/word/footnotes.xml"><pkg:xmlData><w:footnotes ${W}>${p(run("թիւ"))}</w:footnotes></pkg:xmlData></pkg:part>`;
    expect(runs(rewrite(p(run("թիւ")), toReformed(), notes))).toEqual([["", "թիվ"], ["", "թիւ"]]);
  });

  it("gives a converted word new break marks if it had marks", () => {
    const word = "<w:r><w:t>նու</w:t><w:softHyphen/><w:t>էր</w:t></w:r>";
    expect(runs(rewrite(p(word), toReformed()))).toEqual([["", "նվեր"]]);
  });

  it("leaves a paragraph untouched when nothing needs to change", () => {
    const body = p(run("Մարդը գիրք կարդաց։"));
    expect(rewrite(body, toReformed())).toContain(body);
  });
});

describe("paragraph model", () => {
  const model = (body: string) => OoxmlFragment.parse(wrap(body));

  it("marks paragraphs that must not be replaced as a whole", () => {
    const paragraphs = model(
      p(run("պարզ")) +
        p("<w:pPr><w:sectPr/></w:pPr>", run("բաժին")) +
        `<w:sdt><w:sdtContent>${p(run("դաշտ"))}</w:sdtContent></w:sdt>` +
        p('<w:r><w:fldChar w:fldCharType="begin"/></w:r>') +
        p(run("ցանկ")) +
        p('<w:r><w:fldChar w:fldCharType="end"/></w:r>') +
        p(run("վերջ"))
    ).paragraphs;
    expect(paragraphs.map((item) => item.isDelicate)).toEqual([false, true, true, true, true, true, false]);
  });

  it("keeps text boxes out of the main paragraph list", () => {
    const fragment = model(p(run("դուրս"), `<w:r><w:pict><w:txbxContent>${p(run("ներս"))}</w:txbxContent></w:pict></w:r>`));
    expect(fragment.mainParagraphs).toHaveLength(1);
    expect(fragment.paragraphs[1].inTextBox).toBe(true);
    expect(fragment.paragraphs[0].text).not.toContain("ներս");
  });

  it("pairs with Word's paragraphs, allowing for the empty one Word appends", () => {
    const models = model(p(run("մեկ")) + p(run("երկու")) + p()).mainParagraphs;
    expect(matchParagraphs(models, [{ text: "մեկ" }, { text: "երկու" }])).toHaveLength(2);
    expect(matchParagraphs(models, [{ text: "երկու" }, { text: "մեկ" }])).toBeNull();
  });

  it("maps offsets past deleted text", () => {
    const [paragraph] = model(p(run("ա "), "<w:del><w:r><w:delText>բբ </w:delText></w:r></w:del>", run("գ"))).paragraphs;
    expect(paragraph.text).toBe("ա գ");
    expect(paragraph.searchableText).toBe("ա բբ գ");
    expect(paragraph.toSearchable(2)).toBe(5);
  });
});
