// The summary: the top terrace, which counts down to one account, and a terrace for each of the
// next seven days. The week is built only when what it shows changes. Every second only the
// countdown updates.

import { $, cap, esc, state, tz } from "./state.js";
import { accountsOf, blockedUntil, byNextReset, currentUsage } from "./model.js";
import { DAY, clock, pad, split, untilReset } from "./time.js";
import { nextUp, placeDay, weekItems, whenOf } from "./week.js";
import { locale, strings, t } from "./i18n.js";
import { renderDraftLive } from "./account.js";

let weekBuilt = "";
let week = [];                   // weekItems() of what is on screen

export function setDoc(doc) {
  state.doc = doc;
  state.accounts = accountsOf(doc);
  if (state.selected && !state.accounts.some((a) => a.id === state.selected)) state.selected = null;
  weekBuilt = "";
}

export function invalidate() { weekBuilt = ""; }

const hhmm = (sec) => `${pad(Math.floor(sec / 3600))}:${pad(Math.floor((sec % 3600) / 60))}`;
const shortDay = (day, now) => (day ? strings().daysShort[(now.day + day) % 7] : t("today"));
const dayName = (day, now) => (day ? cap(strings().days[(now.day + day) % 7]) : t("today"));

const formatters = new Map();
function dateText(ms) {
  const k = `${locale()}|${tz()}`;
  if (!formatters.has(k)) formatters.set(k, new Intl.DateTimeFormat(locale(), { timeZone: tz(), day: "numeric", month: "long" }));
  return formatters.get(k).format(ms);
}

// "Today at 23:40", "Saturday at 09:00", or "1 May at 00:00" from a week away on.
export function whenText({ left, day, sec }, now = clock(tz())) {
  return t("when", { day: day < 7 ? dayName(day, now) : dateText(now.ms + left * 1000), time: hhmm(sec) });
}

export const usedText = (a) => (a.use ? t("used", { pct: a.use.pct }) : t("used.none"));

// Every account with its countdown and current usage, in list order.
export function snapshot(now = clock(tz())) {
  return byNextReset(state.accounts.map((a) => {
    const r = untilReset(a, now);
    const use = currentUsage(a, r.elapsed, now.ms);
    return { ...a, ...r, use, spent: !!use && use.pct >= 100, blocked: blockedUntil(a, now.ms) };
  }));
}

export function render() {
  const now = clock(tz()), list = snapshot(now);
  document.body.classList.toggle("empty", !list.length);
  buildWeek(list, now);
  if (list.length) renderHero(list.find((a) => a.id === state.selected) ?? nextUp(list, now, tz()), now);
  if (state.draft) renderDraftLive(now);
}

const set = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };

function renderHero(a, now) {
  const w = whenOf(a, now, tz()), tm = split(Math.max(0, w.left)), selected = !!state.selected;
  const parts = tm.d ? [[tm.d, "d"], [tm.h, "h"]] : tm.h ? [[tm.h, "h"], [tm.m, "min"]] : [[tm.m, "min"], [tm.s, "s"]];
  set("hero-title", t(w.out ? "hero.back" : "hero.renews", { name: a.name }));
  $("hero-time").innerHTML = parts.map(([n, unit]) => `${n}<small>${unit}</small>`).join("");
  set("hero-when", whenText(w, now));
  set("hero-used", w.out === "wait" ? t("hero.paused", { used: usedText(a) }) : usedText(a));
  $("hero").style.setProperty("--p", `${a.use?.pct ?? 0}%`);
  $("hero").dataset.id = a.id;
  $("hero").disabled = selected;
  $("bar-main").hidden = selected;
  $("bar-selected").hidden = !selected;
  $("app").classList.toggle("has-sel", selected);
  for (const el of document.querySelectorAll(".ev")) el.classList.toggle("sel", el.dataset.ids.split(" ").includes(encodeURIComponent(state.selected ?? "")));
}

const KIND = { "": "ev.renews", full: "ev.full", wait: "ev.wait" };
const mark = ({ a, kind }) => `<i class="mark ${kind}" style="--p:${a.use?.pct ?? 0}%" aria-hidden="true"></i>`;
const eventText = ({ a, kind, sec }) => `${a.name}, ${usedText(a)}, ${t(KIND[kind], { time: hhmm(sec) })}`;

function buildWeek(list, now) {
  const next = weekItems(list, now, tz());
  const key = JSON.stringify([locale(), now.day, next.map((d) => d.map(({ a, kind, sec }) => [a.id, a.name, a.use?.pct, kind, sec]))]);
  if (key === weekBuilt) return;
  weekBuilt = key;
  week = next;
  $("week").innerHTML = week.map((items, i) => `
    <section class="day"><h2 aria-label="${esc(dayName(i, now))}">${esc(shortDay(i, now))}</h2><div class="track" data-day="${i}"></div></section>`).join("");
  placeWeek();
}

// Each renewal sits at its hour, from left (00:00) to right (24:00). The labels are measured to
// choose their side. Renewals too close for that go in a row, and if they do not fit in one
// either, they share a button with their names or, at least, the first one.
export function placeWeek() {
  const stacked = matchMedia("(max-width: 19em)").matches;       // very large text: style.css makes it a list
  document.querySelectorAll(".track").forEach((track) => {
    const items = week[track.dataset.day];
    if (!items?.length) return;
    track.classList.remove("in-row");
    track.innerHTML = items.map((x) => `<button type="button" class="ev ${x.kind ? "out" : ""}" data-id="${esc(x.a.id)}" data-ids="${encodeURIComponent(x.a.id)}"
      style="--x:${(x.sec / DAY) * 100}%" aria-label="${esc(eventText(x))}">${mark(x)}<span class="label"><b>${esc(x.a.name)}</b><span>${hhmm(x.sec)}</span></span></button>`).join("");
    if (stacked) return;
    const width = track.clientWidth, els = [...track.children];
    const at = items.map((x, i) => ({ x: (x.sec / DAY) * width, w: Math.ceil(els[i].querySelector(".label").getBoundingClientRect().width) }));
    const sides = placeDay(at, width);
    if (sides) { els.forEach((el, i) => el.classList.toggle("left", sides[i] === "left")); return; }
    if (items.length === 1) { els[0].classList.add("wide"); return; }    // one long name: the whole track, cut short
    if (at.reduce((sum, { w }) => sum + w + 32 + 20, -20) <= width) { track.classList.add("in-row"); return; }
    const names = els.reduce((sum, el) => sum + el.querySelector("b").getBoundingClientRect().width + 26 + 8, 10);
    const [name, rest] = names <= width ? [items.map((x) => x.a.name).join(", "), ""] : [items[0].a.name, t("more", { n: items.length - 1 })];
    const ids = [...new Set(items.map((x) => encodeURIComponent(x.a.id)))].join(" ");
    track.innerHTML = `<button type="button" class="ev wide ${items[0].kind ? "out" : ""}" data-open-day="${track.dataset.day}" data-ids="${ids}" aria-haspopup="dialog" aria-label="${esc(items.map(eventText).join("; "))}">
      <span class="marks">${items.slice(0, 4).map(mark).join("")}</span><span class="label"><b>${esc(name)}</b><span>${esc(rest)}</span></span></button>`;
  });
}

const accountRow = (x, right) => `
  <li><button type="button" class="account-row" data-pick="${esc(x.a.id)}">${mark(x)}
    <span class="account-row-main"><b>${esc(x.a.name)}</b><span>${esc(x.a.email)}</span></span>
    <span class="account-row-side"><span>${esc(usedText(x.a))}</span><span>${esc(right)}</span></span></button></li>`;

// Every account, for Settings. It is the only place that lists the ones a week away or more.
export function accountList() {
  const now = clock(tz());
  return snapshot(now).map((a) => {
    const w = whenOf(a, now, tz());
    return accountRow({ a, kind: w.out ?? "" }, whenText(w, now));
  }).join("");
}

export const dayList = (day) => ({
  title: dayName(day, clock(tz())),
  html: week[day].map((x) => accountRow(x, t(`short.${x.kind || "renews"}`, { time: hhmm(x.sec) }))).join(""),
});
