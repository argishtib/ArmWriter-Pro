import { describe, expect, it } from "vitest";
import { chunkSpeech, convertSpeechSpelling, prepareSpeechText, speechPayload } from "../src/engine/voice/prepare";
import { normalizeSpeech, numberWords, ordinalWords } from "../src/engine/voice/normalize";
import { dictationRequest, parseVoiceProtocol, speakCommand, voiceProtocolUrl } from "../src/engine/voice/protocol";
import { createTestConverter } from "./helpers";
import { sentences } from "./sentences";

const converter = createTestConverter();

describe("speech text prep", () => {
  it("removes Word hyphen marks and keeps Armenian punctuation", () => {
    expect(prepareSpeechText("կա\u001Fնգնել։\nԲարև\u00AD:")).toBe("կանգնել։\nԲարև։");
  });

  it("converts classical spelling for speech only", () => {
    const { classical, reformed } = sentences[0];
    expect(convertSpeechSpelling(classical, converter)).toBe(reformed);
    expect(prepareSpeechText(classical, converter)).toBe(reformed);
    expect(prepareSpeechText(reformed, converter)).toBe(reformed);
  });

  it("splits sentences so a long reading can be stopped", () => {
    expect(chunkSpeech("Բարև։ Ինչպե՞ս ես։")).toEqual(["Բարև։", "Ինչպե՞ս ես։"]);
    expect(chunkSpeech("Բարև։\nԻնչպե՞ս ես։", 8)).toEqual(["Բարև։", "Ինչպե՞ս", "ես։"]);
    const long = `${"բառ ".repeat(80)}վերջ։`;
    const chunks = chunkSpeech(long, 40);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length <= 40)).toBe(true);
  });

  it("builds a clipboard payload from the prepared chunks", () => {
    expect(speechPayload("կա\u001Fնգնել։ Բարև։", converter)).toBe("կանգնել։\n\nԲարև։");
  });

  it("starts with one sentence and then joins short ones", () => {
    const chunks = chunkSpeech("Մեկ։ Երկու։ Երեք։ Չորս։");
    expect(chunks).toEqual(["Մեկ։", "Երկու։ Երեք։ Չորս։"]);
  });

  it("does not end a sentence inside a number, after an initial or in lower case", () => {
    expect(chunkSpeech("Ա word.com բառ։")).toEqual(["Ա word.com բառ։"]);
    expect(chunkSpeech("Սա տող. շարունակություն։")).toHaveLength(1);
    expect(chunkSpeech("Նա եկավ. Հետո գնաց։")).toHaveLength(2);
    expect(chunkSpeech("«Բարև։» Նա գնաց։")).toEqual(["«Բարև։»", "Նա գնաց։"]);
  });

  it("pauses after a heading that has no full stop", () => {
    expect(chunkSpeech("Գլուխ առաջին\nԱյսօր արև է։")).toEqual(["Գլուխ առաջին։", "Այսօր արև է։"]);
  });

  it("divides a long sentence after a comma", () => {
    const chunks = chunkSpeech(`${"բառ ".repeat(15)}բառ, ${"տող ".repeat(20)}վերջ։`);
    expect(chunks[0]).toMatch(/բառ,$/);
    expect(chunks[1]).toMatch(/^տող/);
  });
});

describe("numbers in speech", () => {
  it.each([
    [0, "զրո"],
    [10, "տասը"],
    [11, "տասնըմեկ"],
    [12, "տասներկու"],
    [25, "քսանհինգ"],
    [100, "հարյուր"],
    [101, "հարյուր մեկ"],
    [1000, "հազար"],
    [1995, "հազար ինը հարյուր իննըսունհինգ"],
    [2020, "երկու հազար քսան"],
    [1250000, "մեկ միլիոն երկու հարյուր հիսուն հազար"],
    [3000000001, "երեք միլիարդ մեկ"],
  ])("%d is %s", (value, words) => {
    expect(numberWords(value)).toBe(words);
  });

  it.each([
    [1, "առաջին"],
    [2, "երկրորդ"],
    [4, "չորրորդ"],
    [5, "հինգերորդ"],
    [9, "իններորդ"],
    [10, "տասներորդ"],
    [12, "տասներկուերորդ"],
    [21, "քսանմեկերորդ"],
    [100, "հարյուրերորդ"],
  ])("ordinal %d is %s", (value, words) => {
    expect(ordinalWords(value)).toBe(words);
  });

  it.each([
    ["3.5", "երեք ամբողջ հինգ տասնորդական"],
    ["3,25", "երեք ամբողջ քսանհինգ հարյուրերորդական"],
    ["1 250 000 մարդ", "մեկ միլիոն երկու հարյուր հիսուն հազար մարդ"],
    ["1\u00A0250\u00A0000", "մեկ միլիոն երկու հարյուր հիսուն հազար"],
    ["1,250,000", "մեկ միլիոն երկու հարյուր հիսուն հազար"],
    ["5,000 դրամ", "հինգ հազար դրամ"],
    ["10 2000", "տասը երկու հազար"],
    ["05.10.2020", "հինգ տասը երկու հազար քսան"],
    ["007", "զրո զրո յոթ"],
    ["5-րդ դասարան", "հինգերորդ դասարան"],
    ["5րդ դասարանում", "հինգերորդ դասարանում"],
    ["2-րդը", "երկրորդը"],
    ["1-ին հարկ", "առաջին հարկ"],
    ["մայիսի 1-ին", "մայիսի մեկին"],
    ["մայիսի 5-ին", "մայիսի հինգին"],
    ["մայիսի 2-ին", "մայիսի երկուսին"],
    ["9-ից 10-ը", "իննից տասը"],
    ["5-ամյա, 10-ամյա, 25-ամյա", "հնգամյա, տասնամյա, քսանհինգամյա"],
    ["5-ա դասարան", "հինգ ա դասարան"],
    ["20%", "քսան տոկոս"],
    ["20 %-ով", "քսան տոկոսով"],
    ["500 ֏", "հինգ հարյուր դրամ"],
    ["500֏-ի", "հինգ հարյուր դրամի"],
    ["$5 մլն", "հինգ միլիոն դոլար"],
    ["100 €-ով", "հարյուր եվրոյով"],
    ["ժամը 10:30", "ժամը տասը երեսուն"],
    ["ժամը 10:00-ին", "ժամը տասին"],
    ["5-10 րոպե", "հինգ տասը րոպե"],
    ["№ 5", "համար հինգ"],
    ["H2O, Windows11", "H2O, Windows11"],
    ["XX դարում", "քսաներորդ դարում"],
    ["XIX-XX դդ.", "տասնիններորդ քսաներորդ դարեր"],
    ["IV-րդ գլուխ", "չորրորդ գլուխ"],
  ])("%s", (text, spoken) => {
    expect(normalizeSpeech(text)).toBe(spoken);
  });
});

describe("abbreviations and punctuation in speech", () => {
  it.each([
    ["2020 թ. մայիսի 5-ին", "երկու հազար քսան թվականի մայիսի հինգին"],
    ["Ծնվել է 1995 թ. Երևանում։", "Ծնվել է հազար ինը հարյուր իննըսունհինգ թվականին Երևանում։"],
    ["2020թ-ին", "երկու հազար քսան թվականին"],
    ["2020 թ.-ի", "երկու հազար քսան թվականի"],
    ["1990-1995 թթ.", "հազար ինը հարյուր իննըսուն հազար ինը հարյուր իննըսունհինգ թվականներին"],
    ["մ.թ.ա. 5-րդ դարում", "մեր թվարկությունից առաջ հինգերորդ դարում"],
    ["Մրգեր, օր. խնձոր", "Մրգեր, օրինակ խնձոր"],
    ["Լավ օր. Հետո", "Լավ օր. Հետո"],
    ["25 կմ. հեռու", "քսանհինգ կիլոմետր հեռու"],
    ["25 կմ. Հետո", "քսանհինգ կիլոմետր. Հետո"],
    ["100 մ² տուն", "հարյուր քառակուսի մետր տուն"],
    ["5 մլն դրամ", "հինգ միլիոն դրամ"],
    ["5 մարդ, 3 գիրք", "հինգ մարդ, երեք գիրք"],
    ["տե՛ս էջ 25, նկ. 3", "տե՛ս էջ քսանհինգ, նկար երեք"],
    ["պրոֆ. Հ. Թումանյան", "պրոֆեսոր Հ Թումանյան"],
    ["Հ. Հ. Թումանյան", "Հ Հ Թումանյան"],
    ["Նա եկավ: Հետո գնաց:", "Նա եկավ։ Հետո գնաց։"],
    ["Պետք է՝ հաց: ջուր", "Պետք է՝ հաց, ջուր"],
    ["Նա եկավ․ հետո գնաց", "Նա եկավ, հետո գնաց"],
    ["Նա եկավ` հետո", "Նա եկավ՝ հետո"],
    ["Նա եկավ... հետո գնաց… Վերջ", "Նա եկավ, հետո գնաց։ Վերջ"],
    ["Ինչպե՞ս ես։ Ի՜նչ լավ է։ Եկե՛ք։", "Ինչպե՞ս ես։ Ի՜նչ լավ է։ Եկե՛ք։"],
    ["Հայաստան և այլն", "Հայաստան և այլն"],
  ])("%s", (text, spoken) => {
    expect(normalizeSpeech(text)).toBe(spoken);
  });

  it("keeps a decimal and an abbreviation in one passage", () => {
    expect(chunkSpeech(prepareSpeechText("Սկիզբ։ Աճը 3.5 տոկոս է 2020 թ. Հայաստանում։"))).toHaveLength(2);
  });
});

describe("voice protocol", () => {
  it.each(["armwriter-voice:speak", "armwriter-voice://speak", "ARMWRITER-VOICE:STOP/", '"armwriter-voice:stop"'])(
    "accepts %s",
    (url) => {
      expect(parseVoiceProtocol(url)).toBe(url.toLowerCase().includes("stop") ? "stop" : "speak");
    }
  );

  it.each([
    "",
    "armwriter-voice:run",
    "armwriter-voice:speak?x=1",
    "armwriter-voice://speak/path",
    "armwriter-voice:speak --model x",
    "armwriter-voice:speak-",
    "armwriter-voice:speak-slowly",
    "armwriter-voice:speak-slow?x=1",
    "https://example.com",
    "armwriter-voice:",
  ])("refuses %j", (url) => {
    expect(parseVoiceProtocol(url)).toBeNull();
  });

  it.each(["speak-slow", "speak-fast", "dictate"])("accepts %s", (command) => {
    expect(parseVoiceProtocol(`armwriter-voice:${command}`)).toBe(command);
  });

  it("has one command for each speed", () => {
    expect([speakCommand("slow"), speakCommand("normal"), speakCommand("fast")]).toEqual(["speak-slow", "speak", "speak-fast"]);
  });

  it("asks for a dictation in one line", () => {
    expect(dictationRequest(5, "hy")).toBe("armwriter-voice:dictate#5#hy");
  });

  it("builds protocol URLs", () => {
    expect(voiceProtocolUrl("speak")).toBe("armwriter-voice:speak");
    expect(voiceProtocolUrl("stop")).toBe("armwriter-voice:stop");
  });
});
