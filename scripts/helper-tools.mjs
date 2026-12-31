// What the tests of the Windows helper share. They use the clipboard, so nothing else should be copied meanwhile.
import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DICTATION_FILES } from "./build-voice.mjs";

const voice = fileURLToPath(new URL("../installer/output/voice/", import.meta.url));
// Armenian letters in the path stand for an Armenian Windows user name.
export const testFolder = join(tmpdir(), "ArmWriter-Արգիշտի");
export const given = process.argv[2] === "--folder" ? process.argv[3] : "";
export const root = given || join(testFolder, "voice");
export const log = join(process.env.LOCALAPPDATA, "ArmWriter Pro", "voice", "voice.log");
export const helper = join(root, "ArmWriterVoice.exe");
const audio = join(root, "audio");
let failures = 0;

export function finish(name) {
  if (!given) {
    rmSync(testFolder, { recursive: true, force: true });
  }
  console.log(failures ? `${failures} failed` : `All ${name} tests passed.`);
  process.exitCode = failures ? 1 : 0;
}

export function powershell(script) {
  const full = `$ProgressPreference='SilentlyContinue'; ${script}`;
  const encoded = Buffer.from(full, "utf16le").toString("base64");
  const run = spawnSync("powershell.exe", ["-NoProfile", "-STA", "-EncodedCommand", encoded], { encoding: "utf8" });
  if (run.status !== 0) {
    throw run.error || new Error(run.stderr);
  }
  return run.stdout.trim();
}

export const readClipboard = () =>
  Buffer.from(
    powershell("$t = Get-Clipboard -Raw; if ($t) { [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($t)) }"),
    "base64"
  ).toString("utf8");

/** The text goes through a file, because a long one does not fit in a Windows command line. */
export function writeClipboard(text) {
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
export const request = (passages, command = "speak", voice = "") => {
  const text = [`armwriter-voice:${command}#${(number += 1)}${voice && `#${voice}`}`, ...passages].join("\n\n");
  writeClipboard(text);
  return text;
};

export function check(name, passed, detail = "") {
  console.log(`${passed ? "ok  " : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);
  failures += passed ? 0 : 1;
}

export function start(command, extra = {}) {
  const child = spawn(helper, [command], { env: { ...process.env, ARMWRITER_VOICE_TRACE: "1", ...extra } });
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
export const trace = (pid) =>
  lines()
    .map((line) => / trace (\d+) (\d+) (.*)$/.exec(line))
    .filter((match) => match && Number(match[2]) === pid)
    .map((match) => ({ at: Number(match[1]), what: match[3] }));

export const has = (pid, what) => trace(pid).some((line) => line.what === what);

export async function waitForTrace(pid, what, limit = 90000) {
  const end = Date.now() + limit;
  while (Date.now() < end) {
    if (trace(pid).some((line) => line.what === what)) {
      return true;
    }
    await sleep(20);
  }
  return false;
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const piperRunning = () => spawnSync("tasklist", ["/FI", "IMAGENAME eq piper.exe"], { encoding: "utf8" }).stdout.includes("piper.exe");
export const cleaned = () => !existsSync(audio) && !piperRunning();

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
  mkdirSync(join(root, "dictation"));
  for (const { name } of DICTATION_FILES) {
    copyFileSync(join(voice, "dictation", name), join(root, "dictation", name));
  }
}
