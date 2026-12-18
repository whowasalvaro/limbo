// Summary card, week chart, account tiles and the account list.
// The week and the lists are built once, and again only when their order changes. Every second
// only texts and sizes update, so press states and transitions are never interrupted.

import { $, cap, esc, state, tz } from "./state.js";
import { NEAR_LIMIT, accountsOf, blockedUntil, byNextReset, byWeekday, currentUsage, initialOf, domainOf } from "./model.js";
import { DAY, WEEK, clock, hm, sameDay, split, untilReset } from "./time.js";
import { locale, strings, t } from "./i18n.js";
import { redrawRowSheet } from "./sheet.js";
import { renderDraftLive } from "./account.js";

let built = "";
let weekBuilt = "";
let heroKey = "";

export function setDoc(doc) {
  state.doc = doc;
  state.accounts = accountsOf(doc);
  if (state.selected && !state.accounts.some((a) => a.email === state.selected)) state.selected = null;
  invalidate();
}

export function invalidate() { built = ""; weekBuilt = ""; heroKey = ""; }

// Ambient light: fades the visible layer into another one with the new color.
let ambientColor = "";
export function setAmbient(color) {
  if (color === ambientColor) return;
  ambientColor = color;
  const on = document.querySelector(".ambient.on"), off = document.querySelector(".ambient:not(.on)");
  off.style.setProperty("--accent", color);
  off.classList.add("on"); on.classList.remove("on");
}

const formatters = new Map();
function dateParts(ms) {
  const k = `${locale()}|${tz()}`;
  if (!formatters.has(k)) formatters.set(k, new Intl.DateTimeFormat(locale(), { timeZone: tz(), weekday: "long", day: "numeric", month: "short" }));
  return Object.fromEntries(formatters.get(k).formatToParts(ms).map((x) => [x.type, x.value]));
}

// "Friday 11 Dec, 02:00": date of the next reset. The time is the account's, in the data's zone.
export function nextDate(a) {
  const p = dateParts(Date.now() + a.left * 1000);
  return `${cap(p.weekday)} ${p.day} ${p.month.replace(".", "")}, ${a.time}`;
}

// "14:35" if it is today, "tomorrow 01:10" otherwise.
export function backAt(ms) {
  const time = hm(tz(), ms);
  return sameDay(tz(), ms, Date.now()) ? time : t("tomorrow", { time });
}

// Every account with its countdown and current usage, in list order.
export function snapshot(now = clock(tz())) {
  return byNextReset(state.accounts.map((a) => {
    const r = untilReset(a, now);
    const use = currentUsage(a, r.elapsed, now.ms);
    return { ...a, ...r, use, spent: !!use && use.pct >= 100 };
  }));
}

export function render() {
  const empty = !state.accounts.length;
  document.body.classList.toggle("empty", empty);
  if (empty) { setAmbient("#ff9f0a"); return; }
  const now = clock(tz());
  const list = snapshot(now);
  const order = list.map((a) => `${a.email}:${+a.spent}:${a.project}:${a.color}`).join("|") + locale();
  buildWeek();
  if (built !== order) { build(list); built = order; }

  // With nothing selected, the card shows the next reset of an account that is not at 100 %.
  renderHero(list.find((a) => a.email === state.selected) || list.find((a) => !a.spent) || list[0]);
  renderWeek(now);
  renderList(list);
  if (state.draft) renderDraftLive(now);
}

function buildWeek() {
  const list = byWeekday(state.accounts);
  const { days, dayLetters } = strings();
  const key = list.map((a) => `${a.email}@${a.day}:${a.sec}:${a.color}`).join("|") + locale();
  if (key === weekBuilt) return;
  weekBuilt = key;
  $("timeline").innerHTML = `
    <div class="wk-plot">
      <div class="wk-grid">${"<div></div>".repeat(7)}</div>
      ${list.map((a) => `
        <button class="wk-lane" data-email="${esc(a.email)}" aria-label="${esc(a.email)}, ${days[a.day]} ${a.time}"
                title="${esc(a.email)} · ${cap(days[a.day])} ${a.time}">
          <span class="wk-dot" style="--c:${a.color};left:${((a.day * DAY + a.sec) / WEEK) * 100}%"></span>
        </button>`).join("")}
      <div class="wk-now" id="wk-now"></div>
    </div>
    <div class="wk-days">${dayLetters.map((d, i) => `<span data-day="${i}">${d}</span>`).join("")}</div>`;
}

// Usage ring around the tile icon: a rounded square that starts at the top center.
// pathLength 100 makes the dash length the percentage.
const TILE_RING_D = "M26 2.5H36A13.5 13.5 0 0 1 49.5 16V36A13.5 13.5 0 0 1 36 49.5H16A13.5 13.5 0 0 1 2.5 36V16A13.5 13.5 0 0 1 16 2.5Z";
const TILE_RING_SVG = `<svg viewBox="0 0 52 52" aria-hidden="true"><path class="tr-track" d="${TILE_RING_D}"/><path class="tr-value" pathLength="100" d="${TILE_RING_D}"/></svg>`;

function build(list) {
  $("grid").innerHTML = list.map((a) => `
    <li>
      <button type="button" class="row" style="--c:${a.color}" data-account="${esc(a.email)}" title="${esc(t("openAccount", { email: a.email }))}">
        <span class="icon-wrap" aria-hidden="true"><span class="icon">${esc(initialOf(a.email))}</span><span class="dot"></span></span>
        <span class="row-main">
          <span class="row-title">${esc(a.email)}</span>
          <span class="row-sub"><span class="row-date"></span> · ${a.project ? `<span class="project">${esc(a.project)}</span>` : esc(t("noProject"))}</span>
          <span class="row-5h"></span>
          <span class="usage"><span class="meter"><span></span></span><span class="usage-pct"></span></span>
        </span>
      </button>
    </li>`).join("");

  $("tiles").innerHTML = list.map((a) => `
    <button type="button" class="tile" style="--c:${a.color}" data-email="${esc(a.email)}" title="${esc(a.email)}">
      <span class="tile-ring">${TILE_RING_SVG}<span class="icon" aria-hidden="true" data-letter="${esc(initialOf(a.email))}">${esc(initialOf(a.email))}</span><span class="dot" aria-hidden="true"></span></span>
    </button>`).join("");
  $("count").textContent = list.length;
  redrawRowSheet();          // an account open in the sheet stays out of the rebuilt list
}

function renderHero(a) {
  const tm = split(a.left);
  const parts = tm.d ? [[tm.d, "d"], [tm.h, "h"], [tm.m, "min"]] : [[tm.h, "h"], [tm.m, "min"], [tm.s, "s"]];
  const isSel = a.email === state.selected;
  const u = a.use;
  const key = `${a.email}|${isSel}|${a.project}|${locale()}`;
  const body = $("hero-body");
  if (key !== heroKey) {
    body.innerHTML = `
      <p class="widget-caption">${isSel ? `${esc(domainOf(a.email))} <button type="button" data-clear>${esc(t("hero.showNext"))}</button>` : esc(t("hero.next"))}</p>
      <p class="widget-time"></p>
      <p class="widget-sub"><strong>${esc(a.email)}</strong><br>
        <span class="hero-when"></span></p>`;
    body.classList.remove("enter");
    void body.offsetWidth;                  // restarts the entrance animation
    if (heroKey) body.classList.add("enter");
    heroKey = key;
  }
  body.querySelector(".widget-time").innerHTML = parts.map(([n, unit]) => `${n}<small>${unit}</small>`).join("");
  body.querySelector(".hero-when").textContent = nextDate(a);
  // A spent 5-hour window shows under the ring, so the card keeps its height when switching.
  const b5 = blockedUntil(a, Date.now());
  $("ring-5h").textContent = b5 ? t("fiveHour.short", { time: backAt(b5) }) : "";

  $("hero").style.setProperty("--c", a.color);
  setAmbient(a.color);
  const ring = $("ring");
  ring.dataset.account = a.email;
  ring.setAttribute("aria-label", `${u ? t("ring.used", { pct: u.pct }) : t("ring.noData")}${b5 ? t("ring.blocked", { time: backAt(b5) }) : ""}${t("ring.open", { email: a.email })}`);
  ring.style.setProperty("--c", u && u.pct >= NEAR_LIMIT ? "var(--red)" : a.color);
  ring.classList.toggle("empty", !u);
  ring.classList.toggle("zero", !u || u.pct === 0);
  ring.style.setProperty("--p", u ? u.pct : 0);
  $("ring-pct").textContent = u ? `${u.pct}%` : "—";
}

function renderWeek(now) {
  $("wk-now").style.left = `${(now.weekSec / WEEK) * 100}%`;
  document.querySelectorAll(".wk-days span").forEach((el) => el.classList.toggle("today", Number(el.dataset.day) === now.day));
  $("timeline").classList.toggle("has-sel", !!state.selected);
  document.querySelectorAll(".wk-lane").forEach((el) => el.classList.toggle("sel", el.dataset.email === state.selected));
}

function renderList(list) {
  $("tiles").classList.toggle("has-sel", !!state.selected);
  const nowMs = Date.now();
  for (const a of list) {
    const row = document.querySelector(`.row[data-account="${CSS.escape(a.email)}"]`);
    const tile = document.querySelector(`.tile[data-email="${CSS.escape(a.email)}"]`);
    if (!row || !tile) continue;
    const u = a.use;
    const full = !!u && u.pct >= NEAR_LIMIT;
    row.classList.toggle("spent", a.spent);
    tile.classList.toggle("spent", a.spent);
    const b5 = a.spent ? null : blockedUntil(a, nowMs);
    row.classList.toggle("blocked", !!b5);
    tile.classList.toggle("blocked", !!b5);
    const back = b5 ? backAt(b5) : "";
    const r5 = row.querySelector(".row-5h");
    const t5 = b5 ? t("fiveHour.row", { time: back }) : "";
    if (r5.textContent !== t5) r5.textContent = t5;
    const tn = tile.querySelector(".icon");
    const tt = b5 ? hm(tz(), b5) : tn.dataset.letter;
    if (tn.textContent !== tt) tn.textContent = tt;
    tile.classList.toggle("sel", a.email === state.selected);
    tile.setAttribute("aria-pressed", String(a.email === state.selected));
    document.querySelector(`.wk-lane[data-email="${CSS.escape(a.email)}"]`)?.classList.toggle("spent", a.spent);

    const date = nextDate(a);
    const rd = row.querySelector(".row-date");
    if (rd.textContent !== date) rd.textContent = date;
    // Real width, not scaleX: scaling squashed the round cap flat.
    row.querySelector(".meter > span").style.width = u && u.pct > 0 ? `max(0.3125rem, ${u.pct}%)` : "0";
    row.querySelector(".meter").classList.toggle("full", full);
    row.querySelector(".usage-pct").textContent = u ? `${u.pct} %` : "—";
    row.querySelector(".usage").title = u ? t("usage.title", { pct: u.pct }) : t("ring.noData");

    const ring = tile.querySelector(".tile-ring");
    ring.style.setProperty("--p", u ? u.pct : 0);
    ring.classList.toggle("empty", !u || u.pct === 0);   // no usage: not even the cap dot
    ring.style.setProperty("--m", full ? "var(--red)" : a.color);
    const status = a.spent ? t("state.spent") : b5 ? t("state.blocked", { time: back }) : t("state.ok");
    tile.setAttribute("aria-label", t("tile.label", { email: a.email, state: status, usage: u ? t("ring.used", { pct: u.pct }) : t("ring.noData"), date }));
    row.setAttribute("aria-label", t("row.label", { email: a.email, state: status }));
  }
}

// Large title -> compact title with a scroll-edge effect, as on iOS.
export function onScroll() {
  const h1 = document.querySelector(`#tab-${state.tab} h1`);
  if (h1) $("bar").classList.toggle("on", h1.getBoundingClientRect().bottom < 56);
}
