// Turns manifest.xml, which points at the development server, into the manifest for a web address.
const DEV_URL = "https://localhost:3000";

/** Checks the address and returns it without a trailing slash. */
function readAddress(value) {
  const help = 'Set "url" in addin.config.json to the HTTPS address that will host the dist folder, for example "https://example.com/armenian".';
  if (!value) {
    throw new Error(`The add-in has no web address yet. ${help}`);
  }
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`"${value}" is not a web address. ${help}`);
  }
  if (url.protocol !== "https:" || url.search || url.hash) {
    throw new Error(`"${value}" cannot be used. Office only loads add-ins over HTTPS. ${help}`);
  }
  return url.href.replace(/\/+$/, "");
}

function createManifest(template, address) {
  const base = readAddress(address);
  const { origin } = new URL(base);
  return template
    .split(`<AppDomain>${DEV_URL}</AppDomain>`)
    .join(`<AppDomain>${origin}</AppDomain>`)
    .split(DEV_URL)
    .join(base.replace(/&/g, "&amp;"));
}

/** The dictionaries to include: a list, or names separated by commas. */
function readSources(value) {
  const names = (Array.isArray(value) ? value : String(value).split(",")).map((name) => name.trim()).filter(Boolean);
  const unknown = names.filter((name) => !["wiktionary", "hyspell"].includes(name));
  if (names.length === 0 || unknown.length > 0) {
    throw new Error(`"dictionarySources" in addin.config.json must list "hyspell" or "wiktionary", not "${unknown.join()}".`);
  }
  return names;
}

module.exports = { createManifest, readAddress, readSources };
