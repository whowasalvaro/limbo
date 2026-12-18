// Week arithmetic in an IANA time zone. Days are 0 = Monday ... 6 = Sunday.

export const DAY = 86400;
export const WEEK = 7 * DAY;
export const DAY_CODES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const pad = (n) => String(n).padStart(2, "0");

// "Mon 16:00" -> { day: 0, sec: 57600, time: "16:00" }, or null if it is not a valid reset.
export function parseReset(text) {
  const m = /^\s*([A-Za-z]{3})\s+(\d{1,2}):(\d{2})\s*$/.exec(text ?? "");
  if (!m) return null;
  const day = DAY_CODES.findIndex((d) => d.toLowerCase() === m[1].toLowerCase());
  const h = Number(m[2]), min = Number(m[3]);
  if (day < 0 || h > 23 || min > 59) return null;
  return { day, sec: h * 3600 + min * 60, time: `${pad(h)}:${m[3]}` };
}

export const formatReset = (day, time) => `${DAY_CODES[day]} ${time}`;

export function isTimeZone(tz) {
  try { new Intl.DateTimeFormat("en", { timeZone: tz }); return typeof tz === "string" && tz.length > 0; }
  catch { return false; }
}

export const localTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

const cache = new Map();
function formatter(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}
const partsOf = (fmt, ms) => Object.fromEntries(fmt.formatToParts(ms).map((x) => [x.type, x.value]));

// Where in the week `ms` falls, in `timeZone`.
export function clock(timeZone, ms = Date.now()) {
  const fmt = formatter(`clock|${timeZone}`, () => new Intl.DateTimeFormat("en-GB", {
    timeZone, weekday: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }));
  const p = partsOf(fmt, ms);
  const day = DAY_CODES.indexOf(p.weekday);
  const sec = Number(p.hour) * 3600 + Number(p.minute) * 60 + Number(p.second);
  return { ms, day, sec, weekSec: day * DAY + sec };
}

// Seconds until the next weekly reset, and seconds since the previous one.
export function untilReset({ day, sec }, now) {
  let left = day * DAY + sec - now.weekSec;
  if (left <= 0) left += WEEK;
  return { left, elapsed: WEEK - left };
}

export const split = (sec) => ({
  d: Math.floor(sec / DAY),
  h: Math.floor((sec % DAY) / 3600),
  m: Math.floor((sec % 3600) / 60),
  s: Math.floor(sec % 60),
});

// "2 d 4 h", "3 h 12 min", "8 min"
export function leftText(sec) {
  const t = split(sec);
  if (t.d) return `${t.d} d ${t.h} h`;
  if (t.h) return `${t.h} h ${t.m} min`;
  return `${Math.max(1, t.m)} min`;
}

// "HH:MM" of `ms` in `timeZone`.
export function hm(timeZone, ms) {
  const fmt = formatter(`hm|${timeZone}`, () => new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }));
  return fmt.format(ms);
}

export function sameDay(timeZone, a, b) {
  const fmt = formatter(`day|${timeZone}`, () => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }));
  return fmt.format(a) === fmt.format(b);
}

// The instant of "today or tomorrow (dayOffset 0 or 1) at HH:MM" in `timeZone`, given `now`.
export function instantAt(dayOffset, time, now) {
  const m = /^(\d{2}):(\d{2})$/.exec(time ?? "");
  if (!m) return null;
  const secs = dayOffset * DAY + Number(m[1]) * 3600 + Number(m[2]) * 60 - now.sec;
  return now.ms - (now.ms % 1000) + secs * 1000;          // on the minute: offsets are whole minutes
}
