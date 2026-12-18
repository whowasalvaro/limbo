import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AppError, accountsOf, applyChanges, blockedUntil, byNextReset, checkBlock, currentUsage,
  emptyDoc, initialOf, isEmptyChange, normalize, parseDoc, serializeDoc,
} from "../app/js/model.js";

const doc = () => normalize({
  version: 1,
  timeZone: "Europe/Madrid",
  accounts: [
    { email: "a@example.com", reset: "Mon 16:00", project: "thesis", usage: { pct: 40, at: "2026-12-14T10:00:00.000Z" } },
    { email: "b@example.org", reset: "fri 2:00", project: null },
  ],
});

test("normalize cleans valid documents", () => {
  const d = doc();
  assert.equal(d.accounts[1].reset, "Fri 02:00");
  assert.equal(d.accounts[1].project, null);
  assert.equal(parseDoc(serializeDoc(d)).accounts.length, 2);
});

test("normalize rejects broken documents with a translatable error", () => {
  const cases = [
    {},
    { version: 2, timeZone: "UTC", accounts: [] },
    { version: 1, timeZone: "Mars/Olympus", accounts: [] },
    { version: 1, timeZone: "UTC", accounts: [{ email: "nope", reset: "Mon 10:00" }] },
    { version: 1, timeZone: "UTC", accounts: [{ email: "a@b.co", reset: "Lun 10:00" }] },
    { version: 1, timeZone: "UTC", accounts: [{ email: "a@b.co", reset: "Mon 10:00" }, { email: "A@b.co", reset: "Tue 10:00" }] },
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

test("a 5-hour block counts only until it ends", () => {
  const a = { usage: { until5h: "2026-12-14T12:00:00.000Z" } };
  assert.equal(blockedUntil(a, Date.parse("2026-12-14T11:00:00Z")), Date.parse(a.usage.until5h));
  assert.equal(blockedUntil(a, Date.parse("2026-12-14T12:00:01Z")), null);
});

test("checkBlock accepts only the next five hours", () => {
  const now = Date.parse("2026-12-14T10:00:00Z");
  assert.equal(checkBlock(now + 3600e3, now), "2026-12-14T11:00:00.000Z");
  for (const [ms, code] of [[null, "fiveHourMissing"], [now - 1, "fiveHourPast"], [now + 6 * 3600e3, "fiveHourTooFar"]]) {
    assert.throws(() => checkBlock(ms, now), (e) => e.code === code);
  }
});

test("applyChanges adds, edits, removes and records usage", () => {
  const at = "2026-12-16T09:00:00.000Z";
  const next = applyChanges(doc(), {
    add: [{ email: "c@example.net", reset: "Wed 10:00", project: "" }],
    edit: [{ email: "B@example.org", reset: "Sat 08:30", project: "web" }],
    remove: ["a@example.com"],
    usage: { "c@example.net": { pct: 55, until5h: "2026-12-16T12:00:00.000Z" } },
  }, at);
  assert.deepEqual(next.accounts, [
    { email: "b@example.org", reset: "Sat 08:30", project: "web" },
    { email: "c@example.net", reset: "Wed 10:00", project: null, usage: { pct: 55, at, until5h: "2026-12-16T12:00:00.000Z" } },
  ]);
});

test("applyChanges is safe to replay on a copy that already has the change", () => {
  const ch = { add: [{ email: "a@example.com", reset: "Sun 00:00" }], usage: { "a@example.com": { until5h: null } } };
  const next = applyChanges(doc(), ch, "2026-12-16T09:00:00.000Z");
  assert.equal(next.accounts.length, 2);
  assert.equal(next.accounts[0].reset, "Mon 16:00");
  assert.deepEqual(next.accounts[0].usage, doc().accounts[0].usage);
});

test("applyChanges changes the time zone and rejects an invalid one", () => {
  assert.equal(applyChanges(doc(), { timeZone: "UTC" }, "").timeZone, "UTC");
  assert.throws(() => applyChanges(doc(), { timeZone: "Nowhere" }, ""), (e) => e.code === "badData");
});

test("display helpers", () => {
  const list = accountsOf(doc());
  assert.equal(list[0].color, "#0a84ff");
  assert.equal(list[1].day, 4);
  assert.equal(initialOf("x@mail.uni.edu"), "U");
  assert.equal(initialOf("x@gmail.com"), "G");
  const sorted = byNextReset([{ email: "late", left: 9, spent: false }, { email: "spent", left: 1, spent: true }, { email: "soon", left: 5, spent: false }]);
  assert.deepEqual(sorted.map((a) => a.email), ["soon", "late", "spent"]);
  assert.ok(isEmptyChange({ add: [], usage: {} }));
  assert.ok(!isEmptyChange({ timeZone: "UTC" }));
  assert.deepEqual(emptyDoc("UTC"), { version: 1, timeZone: "UTC", accounts: [] });
});
