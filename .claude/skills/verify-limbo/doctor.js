// Is the limbo instance on this port worth driving? Read-only.
//   node .claude/skills/verify-limbo/doctor.js [port]
import { readFile } from "node:fs/promises";

const port = Number(process.argv[2]) || 8799;
const base = `http://localhost:${port}`;
const fail = (msg) => { console.error(`doctor: ${msg}`); process.exit(1); };

let html;
try {
  const res = await fetch(`${base}/`);
  if (!res.ok) fail(`${base}/ answered ${res.status}`);
  html = await res.text();
} catch {
  fail(`nothing listens on ${base}. Start it with: PORT=${port} npm start`);
}
if (!html.includes("<title>limbo</title>")) fail(`${base} is not limbo`);

// The served modules must be the files in this checkout, not another copy or a stale build.
for (const f of ["js/main.js", "js/model.js", "style.css"]) {
  const served = await (await fetch(`${base}/${f}`)).text();
  const disk = await readFile(new URL(`../../../app/${f}`, import.meta.url), "utf8");
  if (served !== disk) fail(`${f} on ${base} differs from app/${f}`);
}
console.log(`doctor: ok, ${base} serves this checkout`);
