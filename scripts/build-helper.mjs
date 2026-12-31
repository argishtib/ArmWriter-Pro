// Compiles the Windows read-aloud helper with the .NET Framework C# compiler.
//
//   node scripts/build-helper.mjs
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const source = join(root, "helper", "ArmWriterVoice.cs");
const outputDir = join(root, "installer", "output", "voice");
const output = join(outputDir, "ArmWriterVoice.exe");

function compiler() {
  const windir = process.env.WINDIR || "C:\\Windows";
  const candidates = [
    join(windir, "Microsoft.NET", "Framework64", "v4.0.30319", "csc.exe"),
    join(windir, "Microsoft.NET", "Framework", "v4.0.30319", "csc.exe"),
  ];
  return candidates.find((path) => existsSync(path));
}

export function buildHelper() {
  const csc = compiler();
  if (!csc) {
    throw new Error("Building the voice helper needs the .NET Framework C# compiler (csc.exe).");
  }
  mkdirSync(outputDir, { recursive: true });
  const result = spawnSync(
    csc,
    ["/nologo", "/target:winexe", "/r:System.Windows.Forms.dll", `/out:${output}`, source],
    { encoding: "utf8" }
  );
  if (result.status !== 0) {
    throw new Error(result.stdout || result.stderr || "ArmWriterVoice.exe could not be compiled.");
  }
  console.log("installer/output/voice/ArmWriterVoice.exe");
  return output;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  buildHelper();
}
