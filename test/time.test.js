import { test } from "node:test";
import assert from "node:assert/strict";
import { clock, formatReset, instantAt, leftText, parseReset, sameDay, untilReset, WEEK } from "../app/js/time.js";

test("parseReset reads day codes and 24-hour times", () => {
  assert.deepEqual(parseReset("Mon 16:00"), { day: 0, sec: 57600, time: "16:00" });
  assert.deepEqual(parseReset(" sun 7:05 "), { day: 6, sec: 7 * 3600 + 300, time: "07:05" });
  for (const bad of ["Lun 10:00", "Mon 24:00", "Mon 10:60", "Mon", "", null]) assert.equal(parseReset(bad), null, String(bad));
});

test("formatReset round-trips through parseReset", () => {
  const r = parseReset("Fri 02:00");
  assert.equal(formatReset(r.day, r.time), "Fri 02:00");
});

test("clock places an instant in the week of a time zone", () => {
  // Monday 2026-12-14 10:00 UTC is 11:00 in Madrid (CET, UTC+1).
  const ms = Date.UTC(2026, 11, 14, 10, 0, 0);
  assert.deepEqual(clock("Europe/Madrid", ms), { ms, day: 0, sec: 11 * 3600, weekSec: 11 * 3600 });
  assert.equal(clock("UTC", ms).sec, 10 * 3600);
});

test("untilReset counts to the next occurrence, never zero", () => {
  const now = clock("UTC", Date.UTC(2026, 11, 14, 10, 0, 0));           // Monday 10:00
  assert.deepEqual(untilReset(parseReset("Mon 12:00"), now), { left: 7200, elapsed: WEEK - 7200 });
  assert.equal(untilReset(parseReset("Mon 10:00"), now).left, WEEK);     // resets right now: a full week left
  assert.equal(untilReset(parseReset("Sun 10:00"), now).left, 6 * 86400);
});

test("leftText picks the two largest units", () => {
  assert.equal(leftText(2 * 86400 + 4 * 3600 + 59), "2 d 4 h");
  assert.equal(leftText(3 * 3600 + 12 * 60), "3 h 12 min");
  assert.equal(leftText(20), "1 min");
});

test("instantAt resolves today or tomorrow at a wall-clock time", () => {
  const ms = Date.UTC(2026, 11, 14, 22, 30, 0);
  const now = clock("UTC", ms);
  assert.equal(instantAt(0, "23:00", now), ms + 30 * 60 * 1000);
  assert.equal(instantAt(1, "01:00", now), ms + 2.5 * 3600 * 1000);
  assert.equal(instantAt(0, "", now), null);
  assert.ok(sameDay("UTC", ms, instantAt(0, "23:00", now)));
  assert.ok(!sameDay("UTC", ms, instantAt(1, "01:00", now)));
});
