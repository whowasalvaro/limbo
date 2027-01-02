import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AppError, accountsOf, applyChanges, blockedUntil, byNextReset, checkBlock, currentUsage,
  emptyDoc, idOf, isEmptyChange, labelOf, namesOf, normalize, parseDoc, serializeDoc,
} from "../app/js/model.js";

const doc = () => normalize({
  version: 2,
  timeZone: "Europe/Madrid",
  accounts: [
    { email: "a@example.com", service: "Claude", reset: "Mon 16:00", project: "thesis", usage: { pct: 40, at: "2026-12-14T10:00:00.000Z" } },
    { email: "a@example.com", service: "ChatGPT", reset: "1 00:00" },
    { email: "b@example.org", service: null, reset: "fri 2:00", project: null },
  ],
});
const CLAUDE = "claude|a@example.com", CHATGPT = "chatgpt|a@example.com", B = "|b@example.org";

test("normalize cleans valid documents", () => {
  const d = doc();
  assert.equal(d.accounts[2].reset, "Fri 02:00");
  assert.equal(d.accounts[1].project, null);
  assert.deepEqual(d.accounts.map(idOf), [CLAUDE, CHATGPT, B]);
  assert.deepEqual(parseDoc(serializeDoc(d)), d);
});

test("normalize upgrades version 1 files", () => {
  const d = normalize({ version: 1, timeZone: "UTC", accounts: [{ email: "a@b.co", reset: "Mon 10:00", usage: { until5h: "2026-12-14T12:00:00.000Z" } }] });
  assert.equal(d.version, 2);
  assert.deepEqual(d.accounts[0], { email: "a@b.co", service: null, reset: "Mon 10:00", project: null, usage: { blockedUntil: "2026-12-14T12:00:00.000Z" } });
});

test("normalize rejects broken documents with a translatable error", () => {
  const cases = [
    {},
    { version: 3, timeZone: "UTC", accounts: [] },
    { version: 2, timeZone: "Mars/Olympus", accounts: [] },
    { version: 2, timeZone: "UTC", accounts: [{ email: "nope", reset: "Mon 10:00" }] },
    { version: 2, timeZone: "UTC", accounts: [{ email: "a@b.co", reset: "Lun 10:00" }] },
    { version: 2, timeZone: "UTC", accounts: [{ email: "a@b.co", service: "X", reset: "Mon 10:00" }, { email: "A@b.co", service: "x", reset: "Tue 10:00" }] },
  ];
  for (const raw of cases) {
    assert.throws(() => normalize(raw), (e) => e instanceof AppError && e.code === "badData", JSON.stringify(raw));
  }
  assert.throws(() => parseDoc("{"), (e) => e.code === "badData");
});

test("usage recorded before the last reset reads as 0 %", () => {
  const [a] = doc().accounts;
  const now = Date.parse("2026-12-15T10:00:00.000Z");
  assert.deepEqual(currentUsage(a, 3600, now), { pct: 0, at: null });               // reset 1 h ago
  assert.deepEqual(currentUsage(a, 2 * 86400, now), { pct: 40, at: a.usage.at });   // reset 2 days ago
  assert.equal(currentUsage(doc().accounts[1], 0, now), null);
});

test("a temporary limit counts only until the account comes back", () => {
  const a = { usage: { blockedUntil: "2026-12-14T12:00:00.000Z" } };
  assert.equal(blockedUntil(a, Date.parse("2026-12-14T11:00:00Z")), Date.parse(a.usage.blockedUntil));
  assert.equal(blockedUntil(a, Date.parse("2026-12-14T12:00:01Z")), null);
});

test("checkBlock accepts only a future time", () => {
  const now = Date.parse("2026-12-14T10:00:00Z");
  assert.equal(checkBlock(now + 20 * 3600e3, now), "2026-12-15T06:00:00.000Z");
  for (const [ms, code] of [[null, "blockMissing"], [now - 1, "blockPast"]]) {
    assert.throws(() => checkBlock(ms, now), (e) => e.code === code);
  }
});

test("applyChanges adds, edits, removes and records usage by account id", () => {
  const at = "2026-12-16T09:00:00.000Z";
  const next = applyChanges(doc(), {
    add: [{ email: "c@example.net", service: "Gemini", reset: "08:00", project: "" }],
    edit: [{ id: B, email: "b@example.org", service: "Cursor", reset: "15 08:30", project: "web" }],
    remove: [CLAUDE],
    usage: { "gemini|c@example.net": { pct: 55, blockedUntil: "2026-12-16T12:00:00.000Z" }, "cursor|b@example.org": { pct: 10 } },
  }, at);
  assert.deepEqual(next.accounts, [
    { email: "a@example.com", service: "ChatGPT", reset: "1 00:00", project: null },
    { email: "b@example.org", service: "Cursor", reset: "15 08:30", project: "web", usage: { pct: 10, at } },
    { email: "c@example.net", service: "Gemini", reset: "08:00", project: null, usage: { pct: 55, at, blockedUntil: "2026-12-16T12:00:00.000Z" } },
  ]);
});

test("the same email can hold accounts on several services, but not twice on one", () => {
  const d = applyChanges(doc(), { add: [{ email: "a@example.com", service: "Gemini", reset: "Mon 00:00" }] }, "");
  assert.equal(d.accounts.length, 4);
  assert.throws(() => applyChanges(doc(), { edit: [{ id: CHATGPT, email: "a@example.com", service: "Claude", reset: "1 00:00" }] }, ""), (e) => e.code === "badData");
});

test("applyChanges is safe to replay on a copy that already has the change", () => {
  const ch = { add: [{ email: "a@example.com", service: "Claude", reset: "Sun 00:00" }], usage: { [CLAUDE]: { blockedUntil: null } } };
  const next = applyChanges(doc(), ch, "2026-12-16T09:00:00.000Z");
  assert.equal(next.accounts.length, 3);
  assert.equal(next.accounts[0].reset, "Mon 16:00");
  assert.deepEqual(next.accounts[0].usage, doc().accounts[0].usage);
});

test("applyChanges changes the time zone and rejects an invalid one", () => {
  assert.equal(applyChanges(doc(), { timeZone: "UTC" }, "").timeZone, "UTC");
  assert.throws(() => applyChanges(doc(), { timeZone: "Nowhere" }, ""), (e) => e.code === "badData");
});

test("display helpers", () => {
  const list = accountsOf(doc());
  assert.equal(list[1].cadence, "monthly");
  assert.equal(list[2].day, 4);
  assert.equal(labelOf(list[2]), "example.org");
  const sorted = byNextReset([{ id: "late", left: 9, spent: false }, { id: "spent", left: 1, spent: true }, { id: "soon", left: 5, spent: false }]);
  assert.deepEqual(sorted.map((a) => a.id), ["soon", "late", "spent"]);
  assert.ok(isEmptyChange({ add: [], usage: {} }));
  assert.ok(!isEmptyChange({ timeZone: "UTC" }));
  assert.deepEqual(emptyDoc("UTC"), { version: 2, timeZone: "UTC", accounts: [] });
});

test("accounts that share a service are named by what tells them apart", () => {
  const a = (service, email, project = null) => ({ service, email, project });
  assert.deepEqual(namesOf([a("Claude", "ada@example.com"), a("ChatGPT", "ada@example.com")]), ["Claude", "ChatGPT"]);
  assert.deepEqual(namesOf([a("Claude", "ada@example.com", "thesis"), a("claude", "ada@example.org", "web")]), ["Claude · thesis", "claude · web"]);
  assert.deepEqual(namesOf([a("Claude", "ada@example.com", "thesis"), a("Claude", "alan@example.com")]), ["Claude · ada", "Claude · alan"]);
  assert.deepEqual(namesOf([a("Claude", "ada@example.com"), a("Claude", "ada@example.org")]), ["Claude · ada@example.com", "Claude · ada@example.org"]);
  assert.deepEqual(namesOf([a(null, "ada@example.com"), a(null, "alan@example.com"), a(null, "zoe@example.org")]), ["ada", "alan", "example.org"]);
});
