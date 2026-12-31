// Puts the website together in site/_build/: the guide from site/ and the add-in from dist/ in app/.
// Run `npm run build` first.
//
//   npm run site
import { cpSync, existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const site = join(root, "site");
const dist = join(root, "dist");
const output = join(site, "_build");

if (!existsSync(join(dist, "taskpane.html"))) {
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
console.log("site/_build is ready.");
