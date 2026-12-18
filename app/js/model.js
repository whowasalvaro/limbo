// The data document: one JSON file with every account, its weekly reset and its usage.
// Pure functions only, so the same code runs in the browser and in `node --test`.

import { DAY, formatReset, isTimeZone, parseReset } from "./time.js";

export const VERSION = 1;
export const NEAR_LIMIT = 90;
export const FIVE_HOURS = 5 * 3600;
export const PALETTE = ["#0a84ff", "#ff9f0a", "#30d158", "#bf5af2", "#ff375f", "#64d2ff", "#ffd60a", "#5e5ce6"];
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// An error the UI can translate: `code` is a key under "error." in i18n.js.
export class AppError extends Error {
  constructor(code, vars = {}) {
    super(code);
    this.code = code;
    this.vars = vars;
  }
}

export const emptyDoc = (timeZone) => ({ version: VERSION, timeZone, accounts: [] });

const isInstant = (s) => typeof s === "string" && !Number.isNaN(Date.parse(s));

// Checks a parsed document and returns a clean copy. Throws AppError("badData") on anything else.
export function normalize(raw) {
  const bad = (why) => new AppError("badData", { why });
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.accounts)) throw bad("accounts");
  if (raw.version !== VERSION) throw bad(`version ${raw.version}`);
  if (!isTimeZone(raw.timeZone)) throw bad(`timeZone ${raw.timeZone}`);
  const seen = new Set();
  const accounts = raw.accounts.map((a, i) => {
    if (!a || typeof a.email !== "string" || !EMAIL_RE.test(a.email)) throw bad(`accounts[${i}].email`);
    if (seen.has(a.email.toLowerCase())) throw bad(`accounts[${i}].email duplicated`);
    seen.add(a.email.toLowerCase());
    const reset = parseReset(a.reset);
    if (!reset) throw bad(`accounts[${i}].reset`);
    const out = { email: a.email, reset: formatReset(reset.day, reset.time), project: typeof a.project === "string" && a.project.trim() ? a.project.trim() : null };
    const u = a.usage;
    if (u && typeof u === "object") {
      const usage = {};
      if (typeof u.pct === "number" && isInstant(u.at)) Object.assign(usage, { pct: Math.max(0, Math.min(100, Math.round(u.pct))), at: u.at });
      if (isInstant(u.until5h)) usage.until5h = u.until5h;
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

// Accounts ready for display: reset parsed, and a stable color by position.
export const accountsOf = (doc) => doc.accounts.map((a, i) => ({ ...a, ...parseReset(a.reset), color: PALETTE[i % PALETTE.length] }));

// Usage that still counts. A value recorded before the last weekly reset reads as 0 %.
export function currentUsage(account, elapsedSec, nowMs) {
  const u = account.usage;
  if (!u || typeof u.pct !== "number") return null;
  if (Date.parse(u.at) < nowMs - elapsedSec * 1000) return { pct: 0, at: null };
  return { pct: u.pct, at: u.at };
}

// The 5-hour limit is not metered, only whether it ran out and until when. Once that time
// passes the account is available again: the next 5-hour window starts with the next message.
export function blockedUntil(account, nowMs) {
  const t = Date.parse(account.usage?.until5h ?? "");
  return t > nowMs ? t : null;
}

// Validates a 5-hour reset instant typed by the user (today or tomorrow at HH:MM).
export function checkBlock(untilMs, nowMs) {
  if (untilMs === null) throw new AppError("fiveHourMissing");
  if (untilMs <= nowMs) throw new AppError("fiveHourPast");
  if (untilMs - nowMs > (FIVE_HOURS + 60) * 1000) throw new AppError("fiveHourTooFar");
  return new Date(untilMs).toISOString();
}

// Applies a change set and returns a new document. Changes are keyed by email, so the same
// set can be replayed on a newer copy of the file after a write conflict.
//   add:     [{ email, reset, project }]
//   edit:    [{ email, reset, project }]
//   remove:  [email]
//   usage:   { email: { pct?, until5h? } }   until5h null clears the 5-hour block
//   timeZone
export function applyChanges(doc, ch, nowIso) {
  const key = (e) => e.toLowerCase();
  const removed = new Set((ch.remove ?? []).map(key));
  let accounts = doc.accounts.filter((a) => !removed.has(key(a.email))).map((a) => ({ ...a, usage: a.usage && { ...a.usage } }));
  for (const e of ch.edit ?? []) {
    const a = accounts.find((x) => key(x.email) === key(e.email));
    if (a) Object.assign(a, { reset: e.reset, project: e.project || null });
  }
  for (const n of ch.add ?? []) {
    if (!accounts.some((x) => key(x.email) === key(n.email))) accounts.push({ email: n.email, reset: n.reset, project: n.project || null });
  }
  for (const [email, c] of Object.entries(ch.usage ?? {})) {
    const a = accounts.find((x) => key(x.email) === key(email));
    if (!a) continue;
    const u = { ...a.usage };
    if (c.pct !== undefined) Object.assign(u, { pct: c.pct, at: nowIso });
    if (c.until5h !== undefined) { if (c.until5h) u.until5h = c.until5h; else delete u.until5h; }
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

// Icon letter: the first letter of the label before the top-level domain ("U" for mail.uni.edu).
export function initialOf(email) {
  const labels = domainOf(email).split(".");
  return (labels.at(-2) || labels[0] || "?").charAt(0).toUpperCase();
}

// Order for the lists: soonest reset first, accounts at 100 % last.
export function byNextReset(list) {
  return [...list].sort((a, b) => (a.spent - b.spent) || (a.left - b.left));
}

// Order for the week chart: Monday to Sunday by reset time. It ignores usage, so the chart
// never reshuffles when an account hits 100 %.
export const byWeekday = (list) => [...list].sort((a, b) => (a.day * DAY + a.sec) - (b.day * DAY + b.sec));
