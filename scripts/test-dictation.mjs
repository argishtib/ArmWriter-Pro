// Tests dictation of the Windows helper in a Word of its own, with sentences spoken by the Read Aloud voice
// instead of the microphone. It uses the clipboard and needs Word, so it is not part of `npm test`.
// Run `npm run voice` first.
//
//   npm run test:dictation
//   node scripts/test-dictation.mjs --folder "<voice folder>"   tests an installation
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { check, finish, given, has, readClipboard, request, root, sleep, start, trace, waitForTrace, writeClipboard } from "./helper-tools.mjs";

const RATE = 16000;
const sounds = join(tmpdir(), "armwriter-dictation-test");

/* Sounds */

function wav(samples) {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + samples.length * 2, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(samples.length * 2, 40);
  return Buffer.concat([header, Buffer.from(samples.buffer)]);
}

/** Speaks each text with the installed voice, at the rate that the microphone has. */
function speak(texts) {
  const input = texts.map((text, i) => JSON.stringify({ text, output_file: `${i}.wav` })).join("\n");
  const run = spawnSync(
    join(root, "piper", "piper.exe"),
    ["--model", "hy_AM-gor-medium.onnx", "--espeak_data", "piper/espeak-ng-data", "--json-input", "--quiet"],
    { cwd: root, input: `${input}\n` }
  );
  if (run.status !== 0) {
    throw new Error(String(run.stderr));
  }
  return texts.map((_, i) => {
    const file = readFileSync(join(root, `${i}.wav`));
    rmSync(join(root, `${i}.wav`));
    const rate = file.readUInt32LE(24);
    const length = (file.length - 44) >> 1;
    const samples = new Int16Array(Math.floor((length * RATE) / rate));
    for (let n = 0; n < samples.length; n += 1) {
      const at = (n * rate) / RATE;
      const left = Math.floor(at);
      const right = Math.min(left + 1, length - 1);
      const a = file.readInt16LE(44 + left * 2);
      const b = file.readInt16LE(44 + right * 2);
      samples[n] = a + (b - a) * (at - left);
    }
    return samples;
  });
}

function save(name, parts, pauseSeconds) {
  const pause = new Int16Array(RATE * pauseSeconds);
  const all = parts.flatMap((part) => [pause, part]);
  const samples = new Int16Array(all.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of all) {
    samples.set(part, at);
    at += part.length;
  }
  const path = join(sounds, `${name}.wav`);
  writeFileSync(path, wav(samples));
  return path;
}

/* Word. One PowerShell process keeps it, so that the tests can read and change the document. */

function openWord() {
  const script = `
    $ErrorActionPreference = 'Stop'
    Add-Type 'using System; using System.Runtime.InteropServices; public static class Win { [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p); }'
    while ($line = [Console]::In.ReadLine()) {
      try { $result = 'ok ' + (Invoke-Expression ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($line)))) }
      catch { $result = 'error ' + $_ }
      [Console]::Out.WriteLine([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($result)))
    }`;
  const shell = spawn("powershell.exe", ["-NoProfile", "-STA", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")]);
  const answers = [];
  createInterface({ input: shell.stdout }).on("line", (line) => answers.shift()?.(Buffer.from(line, "base64").toString("utf8")));
  const ask = async (command) => {
    const answer = new Promise((resolve) => answers.push(resolve));
    shell.stdin.write(`${Buffer.from(command, "utf8").toString("base64")}\n`);
    const text = await answer;
    if (!text.startsWith("ok ")) {
      throw new Error(`Word: ${text}\n${command}`);
    }
    return text.slice(3);
  };
  ask.end = () => shell.stdin.end();
  return ask;
}

const word = openWord();
let wordProcess = "";

async function startWord() {
  wordProcess = await word(`
    $app = New-Object -ComObject Word.Application; $app.DisplayAlerts = 0
    $doc = $app.Documents.Add(); $app.Visible = $true; $app.WindowState = 2
    $id = 0; [void][Win]::GetWindowThreadProcessId([IntPtr]$app.ActiveWindow.Hwnd, [ref]$id); $id`);
}

const documentText = () => word("$doc.Content.Text");
/** Replaces the text of the document and selects the characters from start to end. */
const setDocument = (text, from, to = from) =>
  word(`$doc.Content.Text = '${text}'.Replace('|', [string][char]13); $doc.Range(${from}, ${to}).Select()`);

const dictate = (sound, language = "en") => {
  request([], "dictate", language);
  return start("armwriter-voice:dictate", { ARMWRITER_VOICE_SOUND: sound, ARMWRITER_VOICE_WORD: wordProcess });
};
const typed = (run) => trace(run.pid).filter((step) => step.what === "typed").length;

async function waitForPhrases(run, count) {
  const end = Date.now() + 90000;
  while (typed(run) < count && Date.now() < end) {
    await sleep(50);
  }
  return typed(run) >= count;
}

async function stop(run) {
  writeClipboard("armwriter-voice:stop");
  return run.done;
}

const letters = (text) => text.toLowerCase().replace(/եւ/g, "և").replace(/[^ա-և ]/g, " ").trim().split(/\s+/);
/** How many of the spoken words were written. */
const share = (spoken, written) => {
  const found = letters(written);
  const wanted = letters(spoken);
  return wanted.filter((item) => found.includes(item)).length / wanted.length;
};

const before = readClipboard();
const sentences = ["Բարև ձեզ, ես գրում եմ այս տեքստը իմ ձայնով։", "Երևանը Հայաստանի մայրաքաղաքն է։"];
const long =
  "Երևանը Հայաստանի մայրաքաղաքն է և այնտեղ ապրում է ավելի քան մեկ միլիոն մարդ " +
  "որոնց մեծ մասը աշխատում է քաղաքի կենտրոնում և ամեն օր գնում է աշխատանքի ավտոբուսով կամ մետրոյով " +
  "իսկ երեկոյան նրանք հանդիպում են իրենց ընկերների հետ և քայլում են քաղաքի հին փողոցներով։";

try {
  mkdirSync(sounds, { recursive: true });
  const [first, second, unbroken] = speak([...sentences, long]);
  const both = save("both", [first, second], 1.5);
  const one = save("one", [second], 0.5);
  const joined = save("joined", [unbroken, unbroken], 0.05);
  const nothing = save("nothing", [], 0);
  await startWord();

  await setDocument("", 0);
  let run = dictate(both);
  check("the microphone is on before the model is loaded", await waitForTrace(run.pid, "listening"));
  check("types each phrase after its pause", await waitForPhrases(run, 2));
  check("shows its state in the status bar", has(run.pid, "state shown"));
  check("goes on listening", !trace(run.pid).some((step) => step.what.startsWith("ending")));
  const stopped = Date.now();
  await stop(run);
  check("Stop", run.code === 0 && has(run.pid, "ending: stopped"), `ended ${Date.now() - stopped} ms after the copy began`);
  let text = await documentText();
  const steps = trace(run.pid);
  const at = (what) => steps.find((step) => step.what === what)?.at;
  check("writes the spoken words", share(sentences.join(" "), text) > 0.8, text.trim());
  check("no space at the start and one between the phrases", /^\S/.test(text) && !/ {2}/.test(text) && /[։.] \S/.test(text));
  check("the model loads within 10 seconds", at("model ready") - at("listening") < 10000, `${at("model ready") - at("listening")} ms`);
  check("removes the requests from the clipboard", readClipboard() === "");
  check("marks the text as Armenian", (await word("$doc.Content.LanguageID")) === "1067");
  const phrase = /^[^։]+։/.exec(text)?.[0];
  await word("[void]$doc.Undo(1)");
  text = await documentText();
  check("one Undo removes the last phrase only", text.trim() === phrase, text.trim());

  await setDocument("Առաջին երկրորդ", 0, 6);
  run = dictate(one, "hy");
  await waitForPhrases(run, 1);
  await stop(run);
  text = await documentText();
  check("keeps selected text and adds the spaces", /^Առաջին \S.*\S երկրորդ/.test(text), text.trim());

  await setDocument("Առաջին։|Երկրորդ։", 0, 8);
  run = dictate(one);
  await waitForPhrases(run, 1);
  await stop(run);
  text = await documentText();
  check("stays in the selected paragraph", /^Առաջին։ [^\r]+\rԵրկրորդ։/.test(text), text.trim().replace(/\r/g, " | "));

  await setDocument("", 0);
  run = dictate(joined);
  await waitForPhrases(run, 2);
  await sleep(1500);
  await stop(run);
  text = await documentText();
  check("speech without a pause is cut and joined again", share(long, text) > 0.8 && typed(run) >= 2, `${typed(run)} pieces: ${text.trim()}`);

  await setDocument("", 0);
  run = dictate(both);
  await waitForPhrases(run, 1);
  request([], "dictate", "en");
  const again = await start("armwriter-voice:dictate", { ARMWRITER_VOICE_WORD: wordProcess }).done;
  check("a second Start does not interrupt", again.code === 0 && has(again.pid, "already being read") && (await waitForPhrases(run, 2)));
  request(["Բարև ձեզ։"]);
  const reading = await start("armwriter-voice:speak").done;
  await run.done;
  check("Read ends the dictation", has(run.pid, "ending: stopped") && has(run.pid, "played 0") && reading.code === 0);

  run = dictate(one);
  await waitForTrace(run.pid, "listening");
  await stop(run);
  check("Stop while the model is loading", run.code === 0);

  run = await dictate(nothing).done;
  check("reports a blocked microphone", run.code === 1 && has(run.pid, "problem microphone"));

  await setDocument("", 0);
  run = await dictate(one).done;
  check("turns the microphone off after two minutes of silence", run.code === 0 && has(run.pid, "ending: silence") && typed(run) === 1);

  await word("$doc.Content.Text = ''; $doc.Protect(3)");
  run = await dictate(one).done;
  check("reports a protected document", run.code === 1 && has(run.pid, "problem word-copied"));
  check("and leaves the words on the clipboard", share(sentences[1], readClipboard()) > 0.7);
  await word("$doc.Unprotect()");

  if (!given) {
    renameSync(join(root, "dictation"), join(root, "dictation-away"));
    run = await dictate(one).done;
    renameSync(join(root, "dictation-away"), join(root, "dictation"));
    check("reports that dictation is not installed", run.code === 1 && has(run.pid, "problem missing"));
  }

  run = dictate(both);
  await waitForPhrases(run, 1);
  await word("$doc.Saved = $true; $doc = $null; $app.Quit([ref]0); $app = $null; [GC]::Collect(); [GC]::WaitForPendingFinalizers()");
  await run.done;
  check("ends when Word is closed", run.code === 0 && has(run.pid, "ending: Word was closed"));
  await sleep(5000);
  const left = spawnSync("tasklist", ["/FI", `PID eq ${wordProcess}`], { encoding: "utf8" }).stdout;
  check("and lets Word close", !left.includes("WINWORD"));
} finally {
  await word("if ($app) { $doc.Saved = $true; $app.Quit([ref]0) }").catch(() => undefined);
  word.end();
  if (existsSync(sounds)) {
    rmSync(sounds, { recursive: true, force: true });
  }
  if (before) {
    writeClipboard(before);
  }
}

finish("dictation");
