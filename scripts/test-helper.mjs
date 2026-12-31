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

async function waitForTrace(pid, what, limit = 15000) {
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

  writeClipboard(passages.join("\n\n"));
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
  check("removes the text from the clipboard", readClipboard() === "");
  check("leaves no audio and no Piper", cleaned());

  writeClipboard(long.join("\n\n"));
  let reading = start("armwriter-voice:speak-slow");
  check("sends the first passages", await waitForTrace(reading.pid, "sent 2"));
  let stop = await start("armwriter-voice:stop").done;
  run = await reading.done;
  steps = trace(run.pid).map((step) => step.what);
  check("Stop during preparation", steps.includes("stopped during preparation") && !steps.includes("play 0"), `${stop.seconds.toFixed(2)} s`);
  check("leaves no audio and no Piper", cleaned());

  writeClipboard(long.join("\n\n"));
  reading = start("armwriter-voice:speak");
  await waitForTrace(reading.pid, "play 0");
  await sleep(700);
  check("prepares at most two passages ahead", !trace(reading.pid).some((step) => step.what === "sent 3"));
  stop = await start("armwriter-voice:stop").done;
  run = await reading.done;
  check("Stop during playback", trace(run.pid).some((step) => step.what === "stopped during playback"), `${stop.seconds.toFixed(2)} s`);
  check("leaves no audio and no Piper", cleaned());

  writeClipboard(long.join("\n\n"));
  const first = start("armwriter-voice:speak");
  await waitForTrace(first.pid, "play 0");
  writeClipboard(passages.slice(0, 2).join("\n\n"));
  const second = await start("armwriter-voice:speak-fast").done;
  await first.done;
  check("a second Read ends the first", trace(first.pid).some((step) => step.what === "stopped during playback"));
  check("and is read to its end", second.code === 0 && trace(second.pid).some((step) => step.what === "played 1"));
  check("leaves no audio and no Piper", cleaned());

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
