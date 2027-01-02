import { test } from "node:test";
import assert from "node:assert/strict";
import { DAY, clock } from "../app/js/time.js";
import { nextUp, placeDay, weekItems, whenOf } from "../app/js/week.js";

const TZ = "Europe/Madrid";
const H = 3600;
const now = clock(TZ, Date.parse("2026-12-16T20:20:00Z"));           // Wednesday 21:20 in Madrid
const acc = (id, left, more = {}) => ({ id, left, spent: false, blocked: null, ...more });
const at = (iso) => Date.parse(iso);

const claude = acc("claude", 59 * H + 40 * 60);                      // Saturday 09:00
const chatgpt = acc("chatgpt", 5 * H + 40 * 60, { spent: true });    // tomorrow 03:00
const gemini = acc("gemini", 92 * H + 40 * 60, { blocked: at("2026-12-16T22:40:00Z") });   // back today 23:40, renews Sunday 18:00
const copilot = acc("copilot", 9 * DAY);
const ids = (days) => days.map((d) => d.map((x) => `${x.a.id}:${x.kind}@${x.sec / H}`));

test("whenOf says when a usable account renews and when one that is out comes back", () => {
  assert.deepEqual(whenOf(claude, now, TZ), { out: null, left: claude.left, day: 3, sec: 9 * H, reset: { left: claude.left, day: 3, sec: 9 * H } });
  assert.equal(whenOf(chatgpt, now, TZ).out, "full");
  const g = whenOf(gemini, now, TZ);
  assert.deepEqual([g.out, g.left, g.day, g.sec], ["wait", 2 * H + 20 * 60, 0, 23 * H + 40 * 60]);
  assert.equal(g.reset.day, 4);
});

test("an account at 100 % with a temporary limit comes back at the later of the two", () => {
  const sooner = whenOf({ ...chatgpt, blocked: at("2026-12-16T21:20:00Z") }, now, TZ);
  assert.deepEqual([sooner.out, sooner.day, sooner.sec], ["full", 1, 3 * H]);
  const later = whenOf({ ...chatgpt, blocked: at("2026-12-17T05:00:00Z") }, now, TZ);
  assert.deepEqual([later.out, later.day, later.sec], ["full", 1, 6 * H]);
});

test("nextUp skips accounts that are out, however soon they come back", () => {
  assert.equal(nextUp([copilot, chatgpt, gemini, claude], now, TZ).id, "claude");
  assert.equal(nextUp([copilot, chatgpt, gemini], now, TZ).id, "copilot");
});

test("nextUp shows the first account to come back when none can be used", () => {
  assert.equal(nextUp([{ ...claude, spent: true }, chatgpt, gemini], now, TZ).id, "gemini");
  assert.equal(nextUp([], now, TZ), null);
});

test("weekItems starts today and leaves out what is a week away or more", () => {
  const days = weekItems([claude, chatgpt, gemini, copilot, acc("renewed-today", 7 * DAY - H)], now, TZ);
  assert.deepEqual(ids(days), [[`gemini:wait@${23 + 40 / 60}`], ["chatgpt:full@3"], [], ["claude:@9"], ["gemini:@18"], [], []]);
});

test("weekItems orders a day by time", () => {
  const days = weekItems([claude, acc("early", claude.left - 2 * H)], now, TZ);
  assert.deepEqual(ids(days)[3], ["early:@7", "claude:@9"]);
});

test("placeDay puts a label on the side with room", () => {
  assert.deepEqual(placeDay([{ x: 30, w: 100 }], 220), ["right"]);
  assert.deepEqual(placeDay([{ x: 215, w: 100 }], 220), ["left"]);
});

test("placeDay turns labels away from each other, or gives up", () => {
  assert.deepEqual(placeDay([{ x: 130, w: 100 }, { x: 170, w: 100 }], 400), ["left", "right"]);
  assert.deepEqual(placeDay([{ x: 20, w: 60 }, { x: 200, w: 60 }], 220), ["right", "left"]);
  assert.equal(placeDay([{ x: 30, w: 100 }, { x: 60, w: 100 }], 220), null);
  assert.equal(placeDay([{ x: 110, w: 300 }], 220), null);
});
