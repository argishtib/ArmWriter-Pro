// Tests Read Aloud of the Windows helper with the real voice. It plays sound and uses the clipboard,
// so it is not part of `npm test`. Run `npm run voice` first.
//
//   npm run test:helper
//   node scripts/test-helper.mjs --folder "<voice folder>"   tests a voice that is already installed
import { spawnSync } from "node:child_process";
import {
  check, cleaned, finish, has, helper, log, readClipboard, request, sleep, start, trace, waitForTrace, writeClipboard,
} from "./helper-tools.mjs";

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

  const answered = request(passages);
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
  check("marks the request as answered on the clipboard", readClipboard().startsWith("armwriter-voice:answered#"));
  check("leaves no audio and no Piper", cleaned());

  // Norton's isolated run leaves only the marker, because the files it writes are lost.
  run = await start("armwriter-voice:speak").done;
  check("a second run after the marker stays silent", run.code === 0 && has(run.pid, "already stopped"));

  writeClipboard(answered);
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

  const paused = request(long);
  reading = start("armwriter-voice:speak");
  await waitForTrace(reading.pid, "play 0");
  writeClipboard("armwriter-voice:pause");
  check("Pause", await waitForTrace(reading.pid, "paused", 2000));
  await sleep(9000);
  check("stays at the same place while paused", !has(reading.pid, "played 0"));
  writeClipboard(paused);
  check("Continue goes on", (await waitForTrace(reading.pid, "continued", 2000)) && (await waitForTrace(reading.pid, "played 0")));
  writeClipboard("armwriter-voice:pause");
  await waitForTrace(reading.pid, "paused");
  await sleep(300);
  writeClipboard("armwriter-voice:stop");
  await reading.done;
  check("Stop also ends a paused reading", cleaned());

  writeClipboard("armwriter-voice:pause");
  reading = start("armwriter-voice:speak");
  await sleep(8000);
  request(passages.slice(0, 1));
  run = await reading.done;
  check("a pause before the start waits for Continue", run.code === 0 && has(run.pid, "played 0"));

  const lengths = {};
  for (const voice of ["", "deeper", "higher", "highest"]) {
    request(passages.slice(2, 3), "speak", voice);
    run = await start("armwriter-voice:speak").done;
    const at = (what) => trace(run.pid).find((step) => step.what === what)?.at;
    lengths[voice || "standard"] = at("played 0") - at("play 0");
  }
  const times = Object.values(lengths);
  check("every voice speaks at about the same speed", Math.min(...times) > 0.7 * Math.max(...times), JSON.stringify(lengths));

  request(passages, "speak", "unknown");
  run = await start("armwriter-voice:speak").done;
  check("refuses an unknown voice", run.code === 1);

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
}

finish("Read Aloud");
