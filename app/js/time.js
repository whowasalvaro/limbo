// Reset arithmetic in an IANA time zone. Weekdays are 0 = Monday ... 6 = Sunday.
// Like the reset times people read off their plans, all math is in wall-clock time.

export const DAY = 86400;
export const WEEK = 7 * DAY;
export const DAY_CODES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const CADENCES = ["daily", "weekly", "monthly"];

export const pad = (n) => String(n).padStart(2, "0");

// A reset as stored in the data file:
//   "16:00"      every day
//   "Mon 16:00"  every week
//   "1 16:00"    every month, on that day (clamped to the month's last day)
// -> { cadence, day, sec, time }, with day the weekday (weekly), the day of the month
// (monthly) or null (daily). Returns null if the text is not a valid reset.
export function parseReset(text) {
  const m = /^\s*(?:([A-Za-z]{3}|\d{1,2})\s+)?(\d{1,2}):(\d{2})\s*$/.exec(text ?? "");
  if (!m) return null;
  const h = Number(m[2]), min = Number(m[3]);
  if (h > 23 || min > 59) return null;
  const at = { sec: h * 3600 + min * 60, time: `${pad(h)}:${m[3]}` };
  if (m[1] === undefined) return { cadence: "daily", day: null, ...at };
  if (/^\d+$/.test(m[1])) {
    const day = Number(m[1]);
    return day >= 1 && day <= 31 ? { cadence: "monthly", day, ...at } : null;
  }
  const day = DAY_CODES.findIndex((d) => d.toLowerCase() === m[1].toLowerCase());
  return day < 0 ? null : { cadence: "weekly", day, ...at };
}

export function formatReset({ cadence, day, time }) {
  if (cadence === "daily") return time;
  if (cadence === "weekly") return `${DAY_CODES[day]} ${time}`;
  return `${day} ${time}`;
}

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

// The calendar date, weekday and time of `ms` in `timeZone`.
export function clock(timeZone, ms = Date.now()) {
  const fmt = formatter(`clock|${timeZone}`, () => new Intl.DateTimeFormat("en-GB", {
    timeZone, weekday: "short", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }));
  const p = partsOf(fmt, ms);
  const day = DAY_CODES.indexOf(p.weekday);
  const sec = Number(p.hour) * 3600 + Number(p.minute) * 60 + Number(p.second);
  return { ms, y: Number(p.year), mo: Number(p.month), d: Number(p.day), day, sec, weekSec: day * DAY + sec };
}

const daysIn = (y, mo) => new Date(Date.UTC(y, mo, 0)).getUTCDate();

// Seconds from `now` to the monthly reset k months after the current month (negative if past).
function monthlyFrom(r, now, k) {
  const y = now.y + Math.floor((now.mo - 1 + k) / 12), mo = ((now.mo - 1 + k) % 12 + 12) % 12 + 1;
  const days = (Date.UTC(y, mo - 1, Math.min(r.day, daysIn(y, mo))) - Date.UTC(now.y, now.mo - 1, now.d)) / 1000;
  return days + r.sec - now.sec;
}

// Seconds until the next reset, and seconds since the previous one.
export function untilReset(r, now) {
  if (r.cadence === "daily") {
    let left = r.sec - now.sec;
    if (left <= 0) left += DAY;
    return { left, elapsed: DAY - left };
  }
  if (r.cadence === "weekly") {
    let left = r.day * DAY + r.sec - now.weekSec;
    if (left <= 0) left += WEEK;
    return { left, elapsed: WEEK - left };
  }
  let k = 0;
  while (monthlyFrom(r, now, k) <= 0) k++;
  return { left: monthlyFrom(r, now, k), elapsed: -monthlyFrom(r, now, k - 1) };
}

// Where the resets fall in the current week (Monday 00:00 = 0), in seconds.
export function weekPositions(r, now) {
  if (r.cadence === "daily") return DAY_CODES.map((_, i) => i * DAY + r.sec);
  const { left, elapsed } = untilReset(r, now);
  return [now.weekSec - elapsed, now.weekSec + left].filter((p) => p >= 0 && p < WEEK);
}

// A stable order for the week chart: daily first, then weekly by weekday, then monthly by date.
export function chartKey(r) {
  if (r.cadence === "daily") return r.sec - DAY;
  if (r.cadence === "weekly") return r.day * DAY + r.sec;
  return WEEK + r.day * DAY + r.sec;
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
  return now.ms - (now.ms % 1000) + secs * 1000;          // lands on the minute: zone offsets are whole minutes
}
