import { test } from "node:test";
import assert from "node:assert/strict";
import { DAY, WEEK, chartKey, clock, formatReset, instantAt, leftText, parseReset, sameDay, untilReset, weekPositions } from "../app/js/time.js";

test("parseReset reads daily, weekly and monthly resets", () => {
  assert.deepEqual(parseReset("16:00"), { cadence: "daily", day: null, sec: 57600, time: "16:00" });
  assert.deepEqual(parseReset("Mon 16:00"), { cadence: "weekly", day: 0, sec: 57600, time: "16:00" });
  assert.deepEqual(parseReset(" sun 7:05 "), { cadence: "weekly", day: 6, sec: 7 * 3600 + 300, time: "07:05" });
  assert.deepEqual(parseReset("31 00:00"), { cadence: "monthly", day: 31, sec: 0, time: "00:00" });
  for (const bad of ["Lun 10:00", "Mon 24:00", "Mon 10:60", "0 10:00", "32 10:00", "Mon", "", null]) assert.equal(parseReset(bad), null, String(bad));
});

test("formatReset round-trips through parseReset", () => {
  for (const s of ["09:30", "Fri 02:00", "15 23:59"]) assert.equal(formatReset(parseReset(s)), s);
});

test("clock places an instant in the calendar and week of a time zone", () => {
  // Monday 2026-12-14 10:00 UTC is 11:00 in Madrid (CET, UTC+1).
  const ms = Date.UTC(2026, 11, 14, 10, 0, 0);
  assert.deepEqual(clock("Europe/Madrid", ms), { ms, y: 2026, mo: 12, d: 14, day: 0, sec: 11 * 3600, weekSec: 11 * 3600 });
  assert.equal(clock("UTC", ms).sec, 10 * 3600);
});

test("weekly resets count to the next occurrence, never zero", () => {
  const now = clock("UTC", Date.UTC(2026, 11, 14, 10, 0, 0));           // Monday 10:00
  assert.deepEqual(untilReset(parseReset("Mon 12:00"), now), { left: 7200, elapsed: WEEK - 7200 });
  assert.equal(untilReset(parseReset("Mon 10:00"), now).left, WEEK);     // resets right now: a full week left
  assert.equal(untilReset(parseReset("Sun 10:00"), now).left, 6 * DAY);
});

test("daily resets count to today or tomorrow", () => {
  const now = clock("UTC", Date.UTC(2026, 11, 14, 10, 0, 0));
  assert.deepEqual(untilReset(parseReset("12:00"), now), { left: 7200, elapsed: DAY - 7200 });
  assert.deepEqual(untilReset(parseReset("09:00"), now), { left: DAY - 3600, elapsed: 3600 });
});

test("monthly resets follow the calendar and clamp to short months", () => {
  const dec14 = clock("UTC", Date.UTC(2026, 11, 14, 10, 0, 0));
  // Next is 1 January at 00:00; the previous was 1 December at 00:00.
  assert.deepEqual(untilReset(parseReset("1 00:00"), dec14), { left: 17 * DAY + 14 * 3600, elapsed: 13 * DAY + 10 * 3600 });
  // Later this month.
  assert.equal(untilReset(parseReset("20 10:00"), dec14).left, 6 * DAY);
  // Day 31 in February lands on the 28th (2027 is not a leap year).
  const feb10 = clock("UTC", Date.UTC(2027, 1, 10, 0, 0, 0));
  const r = untilReset(parseReset("31 00:00"), feb10);
  assert.equal(r.left, 18 * DAY);                                        // 28 February
  assert.equal(r.elapsed, 10 * DAY);                                     // 31 January
});

test("weekPositions puts every reset of the current week on the chart", () => {
  const now = clock("UTC", Date.UTC(2026, 11, 16, 10, 0, 0));           // Wednesday 16 December
  assert.deepEqual(weekPositions(parseReset("Fri 02:00"), now), [4 * DAY + 2 * 3600]);
  assert.equal(weekPositions(parseReset("08:00"), now).length, 7);
  assert.deepEqual(weekPositions(parseReset("15 12:00"), now), [1 * DAY + 12 * 3600]);   // Tuesday the 15th
  assert.deepEqual(weekPositions(parseReset("1 00:00"), now), []);                        // not this week
});

test("chartKey orders daily, then weekly, then monthly", () => {
  const keys = ["10 00:00", "Tue 00:00", "23:00", "Mon 09:00"].map((s) => chartKey(parseReset(s)));
  assert.deepEqual([...keys].sort((a, b) => a - b), [keys[2], keys[3], keys[1], keys[0]]);
});

test("leftText picks the two largest units", () => {
  assert.equal(leftText(2 * DAY + 4 * 3600 + 59), "2 d 4 h");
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
