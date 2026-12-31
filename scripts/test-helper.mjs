// Tests the Windows read-aloud helper with the real voice. It plays sound and uses the clipboard,
// so it is not part of `npm test`. Run `npm run voice` first.
//
//   npm run test:helper
//   node scripts/test-helper.mjs --folder "<voice folder>"   tests a voice that is already installed
import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const voice = fileURLToPath(new URL("../installer/output/voice/", import.meta.url));
// Armenian letters in the path stand for an Armenian Windows user name.
const testFolder = join(tmpdir(), "ArmWriter-Արգիշտի");
const given = process.argv[2] === "--folder" ? process.argv[3] : "";
const root = given || join(testFolder, "voice");
const log = join(process.env.LOCALAPPDATA, "ArmWriter Pro", "voice", "voice.log");
const helper = join(root, "ArmWriterVoice.exe");
const audio = join(root, "audio");
let failures = 0;

function powershell(script) {
  const full = `$ProgressPreference='SilentlyContinue'; ${script}`;
  const encoded = Buffer.from(full, "utf16le").toString("base64");
  const run = spawnSync("powershell.exe", ["-NoProfile", "-STA", "-EncodedCommand", encoded], { encoding: "utf8" });
  if (run.status !== 0) {
    throw run.error || new Error(run.stderr);
  }
  return run.stdout.trim();
}

const readClipboard = () =>
  Buffer.from(
    powershell("$t = Get-Clipboard -Raw; if ($t) { [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($t)) }"),
    "base64"
  ).toString("utf8");

/** The text goes through a file, because a long one does not fit in a Windows command line. */
function writeClipboard(text) {
  const file = join(tmpdir(), "armwriter-clipboard.txt");
  writeFileSync(file, text, "utf8");
  try {
    powershell(`Set-Clipboard -Value ([IO.File]::ReadAllText('${file}'))`);
  } finally {
    rmSync(file, { force: true });
  }
}

let number = Date.now();
/** Copies a request the way the pane does. */
const request = (passages, command = "speak") =>
  writeClipboard([`armwriter-voice:${command}#${(number += 1)}`, ...passages].join("\n\n"));

function check(name, passed, detail = "") {
  console.log(`${passed ? "ok  " : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);
  failures += passed ? 0 : 1;
}

function start(command) {
  const child = spawn(helper, [command], { env: { ...process.env, ARMWRITER_VOICE_TRACE: "1" } });
  const run = { pid: child.pid, started: Date.now(), done: null };
  run.done = new Promise((resolve) =>
    child.on("exit", (code) => {
      run.seconds = (Date.now() - run.started) / 1000;
      run.code = code;
      resolve(run);
    })
  );
  return run;
}

const lines = () => (existsSync(log) ? readFileSync(log, "utf8").split(/\r?\n/).filter(Boolean) : []);
const trace = (pid) =>
  lines()
    .map((line) => / trace (\d+) (\d+) (.*)$/.exec(line))
    .filter((match) => match && Number(match[2]) === pid)
    .map((match) => ({ at: Number(match[1]), what: match[3] }));

const has = (pid, what) => trace(pid).some((line) => line.what === what);

async function waitForTrace(pid, what, limit = 90000) {
  const end = Date.now() + limit;
  while (Date.now() < end) {
    if (trace(pid).some((line) => line.what === what)) {
      return true;
    }
    await sleep(20);
  }
  return false;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const piperRunning = () => spawnSync("tasklist", ["/FI", "IMAGENAME eq piper.exe"], { encoding: "utf8" }).stdout.includes("piper.exe");
const cleaned = () => !existsSync(audio) && !piperRunning();

if (!given) {
  prepareFolder();
}

function prepareFolder() {
  rmSync(testFolder, { recursive: true, force: true });
  mkdirSync(root, { recursive: true });
  // The built file itself, not a new build: antivirus programs judge every build as a new program.
  for (const name of ["ArmWriterVoice.exe", "hy_AM-gor-medium.onnx", "hy_AM-gor-medium.onnx.json"]) {
    copyFileSync(join(voice, name), join(root, name));
  }
  // The same unpacking as in the installer.
  powershell(
    `Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::ExtractToDirectory('${join(voice, "piper_windows_amd64.zip")}', '${root}')`
  );
}

const before = readClipboard();
const passages = ["Բարև ձեզ։", "Այսօր եղանակը շատ լավ է։", "Երևանը Հայաստանի մայրաքաղաքն է։", "Ցտեսություն։"];
const long = Array(6).fill("Երևանը Հայաստանի մայրաքաղաքն է, և այնտեղ ապրում է ավելի քան մեկ միլիոն մարդ։");

try {
  for (const [url, expected] of [
    ["armwriter-voice:speak", "speak"],
    ["armwriter-voice:speak-slow", "speak-slow"],
    ["ARMWRITER-VOICE://SPEAK-FAST/", "speak-fast"],
    ['"armwriter-voice:stop"', "stop"],
    ["armwriter-voice:run", ""],
    ["armwriter-voice:speak-", ""],
    ["armwriter-voice:speak-slow --model x", ""],
    ["armwriter-voice:speak?speed=2", ""],
    ["https://example.com", ""],
  ]) {
    const run = spawnSync(helper, ["--parse", url], { encoding: "utf8" });
    check(`parse ${url}`, run.stdout.trim() === expected && run.status === (expected ? 0 : 1));
  }

  request(passages);
  let run = await start("armwriter-voice:speak").done;
  let steps = trace(run.pid);
  const plays = steps.filter((step) => /^play \d/.test(step.what));
  const gaps = plays.slice(1).map((play, i) => play.at - steps.find((step) => step.what === `played ${i}`).at);
  check("reads every passage", run.code === 0 && plays.length === passages.length, `${run.seconds.toFixed(1)} s`);
  if (plays.length === 0) {
    throw new Error("Nothing was read. An antivirus program may have blocked or isolated the helper. See " + log);
  }
  check("starts within 4 seconds", plays[0].at - steps[0].at < 4000, `${plays[0].at - steps[0].at} ms after Piper starts`);
  check("no gap between passages", gaps.every((gap) => gap < 100), `${gaps.join(", ")} ms`);
  check("leaves the text on the clipboard for a second run", readClipboard().includes(passages[0]));
  check("leaves no audio and no Piper", cleaned());

  run = await start("armwriter-voice:speak").done;
  check("a late start does not read the same request again", run.code === 0 && has(run.pid, "already read") && !has(run.pid, "play 0"));

  request(long, "speak-slow");
  let reading = start("armwriter-voice:speak-slow");
  check("sends the first passages", await waitForTrace(reading.pid, "sent 2"));
  let stop = await start("armwriter-voice:stop").done;
  run = await reading.done;
  check("the stop link ends a reading", trace(run.pid).some((step) => /^stopped/.test(step.what)), `${stop.seconds.toFixed(2)} s`);
  check("leaves no audio and no Piper", cleaned());

  request(long);
  reading = start("armwriter-voice:speak");
  await waitForTrace(reading.pid, "play 0");
  await sleep(700);
  check("prepares at most two passages ahead", !trace(reading.pid).some((step) => step.what === "sent 3"));
  writeClipboard("armwriter-voice:stop");
  const stoppedAt = Date.now();
  run = await reading.done;
  check("Stop through the clipboard", has(run.pid, "stopped during playback"), `ended ${Date.now() - stoppedAt} ms after the copy`);
  check("removes the stop marker", readClipboard() === "");
  check("leaves no audio and no Piper", cleaned());

  writeClipboard("armwriter-voice:stop");
  run = await start("armwriter-voice:speak").done;
  check("a start that comes after Stop stays silent", run.code === 0 && has(run.pid, "already stopped"));

  request(long);
  const first = start("armwriter-voice:speak");
  await waitForTrace(first.pid, "play 0");
  request(passages.slice(0, 2), "speak-fast");
  const second = await start("armwriter-voice:speak-fast").done;
  await first.done;
  check("a second Read ends the first", has(first.pid, "stopped during playback"));
  check("and the running helper reads it to its end", second.code === 0 && has(first.pid, "played 1") && !has(second.pid, "play 0"));
  check("leaves no audio and no Piper", cleaned());

  writeClipboard(passages.join("\n\n"));
  run = await start("armwriter-voice:speak").done;
  check("refuses Armenian text that the pane did not send", run.code === 1);

  writeClipboard("Only English");
  run = await start("armwriter-voice:speak").done;
  check("refuses text without Armenian", run.code === 1);
  check("and leaves it on the clipboard", readClipboard().trim() === "Only English");
} finally {
  if (before) {
    writeClipboard(before);
  }
  if (!given) {
    rmSync(testFolder, { recursive: true, force: true });
  }
}

console.log(failures ? `${failures} failed` : "All helper tests passed.");
process.exitCode = failures ? 1 : 0;
