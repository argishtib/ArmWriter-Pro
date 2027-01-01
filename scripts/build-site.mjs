// Puts the website together in site/_build/: the guide from site/ and the add-in from dist/ in app/.
// Run `npm run build` first.
//
//   npm run site
import { cpSync, existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildFonts } from "./build-fonts.mjs";
import { buildVoice } from "./build-voice.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const site = join(root, "site");
const dist = join(root, "dist");
const output = join(site, "_build");

if (!existsSync(join(dist, "taskpane.html")) || !existsSync(join(dist, "startup.html"))) {
  throw new Error("dist/ is missing. Run `npm run build` first.");
}
if (readFileSync(join(dist, "manifest.xml"), "utf8").includes("localhost")) {
  throw new Error("dist/ was built for the development server. Run `npm run build` again.");
}

rmSync(output, { recursive: true, force: true });
for (const name of readdirSync(site)) {
  if (name !== "_build") {
    cpSync(join(site, name), join(output, name), { recursive: true });
  }
}
cpSync(dist, join(output, "app"), { recursive: true });
await buildFonts();
cpSync(join(root, "installer", "output", "fonts"), join(output, "fonts"), { recursive: true });
await buildVoice();
// The dictation model is a release on GitHub, because it is too large for the website.
cpSync(join(root, "installer", "output", "voice"), join(output, "voice"), {
  recursive: true,
  filter: (path) => basename(path) !== "dictation",
});
console.log("site/_build is ready.");
