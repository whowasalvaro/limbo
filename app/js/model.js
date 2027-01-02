// The data document: one JSON file with every account, its reset and its usage.
// Pure functions only, so the same code runs in the browser and in `node --test`.

import { formatReset, isTimeZone, parseReset } from "./time.js";

export const VERSION = 2;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Suggestions for the service field. Any other name works too.
export const SERVICES = ["ChatGPT", "Claude", "Codex", "Cursor", "Gemini", "GitHub Copilot", "Grok", "Mistral", "Perplexity", "Windsurf"];

// An error the UI can translate: `code` is a key under "error." in i18n.js.
export class AppError extends Error {
  constructor(code, vars = {}) {
    super(code);
    this.code = code;
    this.vars = vars;
  }
}

export const emptyDoc = (timeZone) => ({ version: VERSION, timeZone, accounts: [] });

// An account is one login on one service: the same email can hold accounts on several services.
export const idOf = ({ service, email }) => `${(service || "").toLowerCase()}|${email.toLowerCase()}`;

const isInstant = (s) => typeof s === "string" && !Number.isNaN(Date.parse(s));
const text = (s) => (typeof s === "string" && s.trim() ? s.trim() : null);

// Checks a parsed document and returns a clean copy. Throws AppError("badData") on anything else.
// Version 1 files (weekly resets only, "until5h") are upgraded on the way in.
export function normalize(raw) {
  const bad = (why) => new AppError("badData", { why });
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.accounts)) throw bad("accounts");
  if (raw.version !== 1 && raw.version !== VERSION) throw bad(`version ${raw.version}`);
  if (!isTimeZone(raw.timeZone)) throw bad(`timeZone ${raw.timeZone}`);
  const seen = new Set();
  const accounts = raw.accounts.map((a, i) => {
    if (!a || typeof a.email !== "string" || !EMAIL_RE.test(a.email)) throw bad(`accounts[${i}].email`);
    const reset = parseReset(a.reset);
    if (!reset) throw bad(`accounts[${i}].reset`);
    const out = { email: a.email, service: text(a.service), reset: formatReset(reset), project: text(a.project) };
    if (seen.has(idOf(out))) throw bad(`accounts[${i}] duplicated`);
    seen.add(idOf(out));
    const u = a.usage;
    if (u && typeof u === "object") {
      const usage = {};
      if (typeof u.pct === "number" && isInstant(u.at)) Object.assign(usage, { pct: Math.max(0, Math.min(100, Math.round(u.pct))), at: u.at });
      const until = u.blockedUntil ?? u.until5h;
      if (isInstant(until)) usage.blockedUntil = until;
      if (Object.keys(usage).length) out.usage = usage;
    }
    return out;
  });
  return { version: VERSION, timeZone: raw.timeZone, accounts };
}

export function parseDoc(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { throw new AppError("badData", { why: "JSON" }); }
  return normalize(raw);
}

export const serializeDoc = (doc) => JSON.stringify(doc, null, 2) + "\n";

// Accounts ready for display: id, name, and the reset parsed.
export function accountsOf(doc) {
  const names = namesOf(doc.accounts);
  return doc.accounts.map((a, i) => ({ ...a, id: idOf(a), name: names[i], ...parseReset(a.reset) }));
}

// Usage that still counts. A value recorded before the last reset reads as 0 %.
export function currentUsage(account, elapsedSec, nowMs) {
  const u = account.usage;
  if (!u || typeof u.pct !== "number") return null;
  if (Date.parse(u.at) < nowMs - elapsedSec * 1000) return { pct: 0, at: null };
  return { pct: u.pct, at: u.at };
}

// A temporary limit (a 5-hour window, a 3-hour message cap...) is not metered, only whether it
// ran out and when the service lets you back in. After that time the account is available again.
export function blockedUntil(account, nowMs) {
  const t = Date.parse(account.usage?.blockedUntil ?? "");
  return t > nowMs ? t : null;
}

// Validates the "back at" instant typed by the user (today or tomorrow at HH:MM).
export function checkBlock(untilMs, nowMs) {
  if (untilMs === null) throw new AppError("blockMissing");
  if (untilMs <= nowMs) throw new AppError("blockPast");
  return new Date(untilMs).toISOString();
}

// Applies a change set and returns a new document. Changes are keyed by account id, so the
// same set can be replayed on a newer copy of the file after a write conflict.
//   add:     [{ email, service, reset, project }]
//   edit:    [{ id, email, service, reset, project }]   id is the account's id before the edit
//   remove:  [id]
//   usage:   { id: { pct?, blockedUntil? } }            id after the edit; null clears the block
//   timeZone
export function applyChanges(doc, ch, nowIso) {
  const removed = new Set(ch.remove ?? []);
  let accounts = doc.accounts.filter((a) => !removed.has(idOf(a))).map((a) => ({ ...a, usage: a.usage && { ...a.usage } }));
  const find = (id) => accounts.find((x) => idOf(x) === id);
  for (const e of ch.edit ?? []) {
    const a = find(e.id);
    if (a) Object.assign(a, { service: e.service || null, reset: e.reset, project: e.project || null });
  }
  for (const n of ch.add ?? []) {
    const fresh = { email: n.email, service: n.service || null, reset: n.reset, project: n.project || null };
    if (!find(idOf(fresh))) accounts.push(fresh);
  }
  for (const [id, c] of Object.entries(ch.usage ?? {})) {
    const a = find(id);
    if (!a) continue;
    const u = { ...a.usage };
    if (c.pct !== undefined) Object.assign(u, { pct: c.pct, at: nowIso });
    if (c.blockedUntil !== undefined) { if (c.blockedUntil) u.blockedUntil = c.blockedUntil; else delete u.blockedUntil; }
    a.usage = u;
  }
  accounts = accounts.map(({ usage, ...a }) => (usage && Object.keys(usage).length ? { ...a, usage } : a));
  return normalize({ version: VERSION, timeZone: ch.timeZone ?? doc.timeZone, accounts });
}

export function isEmptyChange(ch) {
  return !ch.add?.length && !ch.edit?.length && !ch.remove?.length && !Object.keys(ch.usage ?? {}).length && !ch.timeZone;
}

// "gmail.com" for "someone@gmail.com".
export const domainOf = (email) => (email.split("@")[1] || "").toLowerCase();

// What to call an account in titles: its service, or the email domain.
export const labelOf = (a) => a.service || domainOf(a.email);

// A short name for each account. Accounts that share a label also show what tells them apart:
// the project, the part of the email before the @, or the whole email. Without a service the
// label is only the email domain, so what tells them apart replaces it.
export function namesOf(accounts) {
  const labels = accounts.map(labelOf);
  const ways = [(a) => a.project, (a) => a.email.split("@")[0], (a) => a.email];
  return accounts.map((a, i) => {
    const same = accounts.filter((_, j) => labels[j].toLowerCase() === labels[i].toLowerCase());
    if (same.length === 1) return labels[i];
    const way = ways.find((w) => same.every(w) && new Set(same.map((x) => w(x).toLowerCase())).size === same.length);
    return a.service ? `${labels[i]} · ${way(a)}` : way(a);
  });
}

// Order for the lists: soonest reset first, accounts at 100 % last.
export function byNextReset(list) {
  return [...list].sort((a, b) => (a.spent - b.spent) || (a.left - b.left));
}
