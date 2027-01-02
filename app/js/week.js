// What the summary shows: the next renewal, and the seven days that start today.
// Accounts come from snapshot() in views.js: { left, spent, blocked, ... }. No DOM here.

import { DAY, clock } from "./time.js";

const dateOf = (c) => Date.UTC(c.y, c.mo - 1, c.d) / 1000;

// The next thing that happens to an account: { out, left, day, sec, reset }.
//   out    null if it can be used, "full" if its limit is used up, "wait" during a temporary limit
//   left   seconds until it renews or, if it is out, until it can be used again
//   day    days from today, and sec the second of that day, in `timeZone`
//   reset  the same { left, day, sec } for the main reset
export function whenOf(a, now, timeZone) {
  const reset = { left: a.left, day: Math.floor((now.sec + a.left) / DAY), sec: (now.sec + a.left) % DAY };
  const out = a.spent ? "full" : a.blocked ? "wait" : null;
  let next = reset;
  if (a.blocked) {
    const c = clock(timeZone, a.blocked);
    const block = { left: (a.blocked - now.ms) / 1000, day: (dateOf(c) - dateOf(now)) / DAY, sec: c.sec };
    if (!a.spent || block.left > reset.left) next = block;
  }
  return { out, ...next, reset };
}

// The account to show first: the next to renew among those you can use now. With none, the
// first one to come back.
export function nextUp(list, now, timeZone) {
  const usable = list.filter((a) => !a.spent && !a.blocked);
  const left = (a) => whenOf(a, now, timeZone).left;
  return (usable.length ? usable : list).reduce((best, a) => (best && left(best) <= left(a) ? best : a), null);
}

// Seven lists, one per day from today, of { a, kind, sec } in order of time. Each account shows
// only its next renewal; during a temporary limit it also shows when it comes back.
export function weekItems(list, now, timeZone) {
  const days = Array.from({ length: 7 }, () => []);
  for (const a of list) {
    const w = whenOf(a, now, timeZone);
    days[w.day]?.push({ a, kind: w.out ?? "", sec: w.sec });
    if (w.out === "wait") days[w.reset.day]?.push({ a, kind: "", sec: w.reset.sec });
  }
  for (const d of days) d.sort((x, y) => x.sec - y.sec);
  return days;
}

// Labels sit beside their mark, on either side. Given each mark's center `x` and its label's
// width `w` in a track `width` wide, returns "right" or "left" for each one so that nothing
// overlaps, or null if they do not fit. `items` come in order of x.
export function placeDay(items, width, { mark = 22, gap = 10, between = 8 } = {}) {
  const r = mark / 2;
  const place = (i, from) => {
    if (i === items.length) return [];
    const { x, w } = items[i], sides = x <= width / 2 ? ["right", "left"] : ["left", "right"];
    for (const side of sides) {
      const start = side === "right" ? x - r : x - r - gap - w, end = side === "right" ? x + r + gap + w : x + r;
      if (start < from || end > width + r) continue;
      const rest = place(i + 1, end + between);
      if (rest) return [side, ...rest];
    }
    return null;
  };
  return place(0, -r);
}
