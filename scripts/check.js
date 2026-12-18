// Static checks that tests cannot see: every module parses, and every UI string key exists in
// every language.
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const app = fileURLToPath(new URL("../app/", import.meta.url));
const js = readdirSync(`${app}js`).filter((f) => f.endsWith(".js")).map((f) => `${app}js/${f}`);
const problems = [];

for (const f of js) {
  try { execFileSync(process.execPath, ["--check", f], { stdio: "pipe" }); }
  catch (e) { problems.push(`${f}: ${e.stderr}`); }
}

globalThis.localStorage = { getItem: () => null };
const { STRINGS } = await import("../app/js/i18n.js");
const [base, ...others] = Object.keys(STRINGS);
const keys = (l) => Object.keys(STRINGS[l]).sort();
for (const l of others) {
  const a = new Set(keys(base)), b = new Set(keys(l));
  for (const k of a) if (!b.has(k)) problems.push(`i18n: "${k}" missing in ${l}`);
  for (const k of b) if (!a.has(k)) problems.push(`i18n: "${k}" missing in ${base}`);
}
for (const l of Object.keys(STRINGS)) {
  if (STRINGS[l].days.length !== 7 || STRINGS[l].dayLetters.length !== 7) problems.push(`i18n: ${l} needs 7 days`);
}

const used = new Set();
const html = readFileSync(`${app}index.html`, "utf8");
for (const m of html.matchAll(/data-i18n(?:-html)?="([\w.]+)"/g)) used.add(m[1]);
for (const m of html.matchAll(/data-i18n-attr="([^"]+)"/g)) for (const pair of m[1].split(";")) used.add(pair.split(":")[1]);
for (const f of js) {
  const src = readFileSync(f, "utf8");
  for (const m of src.matchAll(/\bt\("([\w.]+)"/g)) used.add(m[1]);
  for (const m of src.matchAll(/new AppError\("(\w+)"/g)) used.add(`error.${m[1]}`);
}
for (const k of used) if (!(k in STRINGS[base])) problems.push(`i18n: "${k}" is used but not defined`);

if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
console.log(`ok: ${js.length} modules, ${keys(base).length} strings in ${Object.keys(STRINGS).length} languages`);
