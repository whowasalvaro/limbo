// Entry point: wires the modules together and keeps the data fresh.

import { $, state, store, toast } from "./state.js";
import { errorText, translate } from "./i18n.js";
import { dayList, placeWeek, render, setDoc } from "./views.js";
import { closeSheet, initSheets, isSheetOpen, openSheet } from "./sheet.js";
import { initAccount, openAccount } from "./account.js";
import { initSettings, openSettings } from "./settings.js";
import { dragSwitches } from "./gestures.js";

const REFRESH_MS = 5 * 60 * 1000;

// With sync on, fetch the latest copy of the file. Offline, the local copy keeps working.
async function pull({ quiet = true } = {}) {
  try {
    const doc = await store.pull();
    if (doc) { setDoc(doc); render(); }
  } catch (ex) {
    if (!quiet) toast(errorText(ex));
  }
}

// Shows an account in the top terrace, or the next renewal with null. Focus goes to the title,
// and back to where it was.
let origin = null;
function select(id, from = null) {
  if (id && !state.selected) origin = from;
  state.selected = id;
  render();
  if (id) {
    $("hero-title").focus({ preventScroll: true });
    $("app").scrollTo({ top: 0, behavior: "smooth" });
  } else {
    (origin?.isConnected ? origin : $("hero")).focus({ preventScroll: true });
  }
}

function openDay(day, from) {
  const { title, html } = dayList(day);
  $("day-title").textContent = title;
  $("day-list").innerHTML = html;
  openSheet($("day"), { from });
}

function init() {
  translate();
  setDoc(store.loadDoc());
  initSheets();
  initAccount();
  initSettings();
  dragSwitches();

  document.addEventListener("click", (e) => {
    const row = e.target.closest("[data-pick]");
    if (row) { closeSheet(); select(row.dataset.pick, $("hero")); return; }
    const day = e.target.closest("[data-open-day]");
    if (day) { openDay(Number(day.dataset.openDay), day); return; }
    const ev = e.target.closest("#app [data-id]");
    if (ev) { select(ev.dataset.id === state.selected ? null : ev.dataset.id, ev); return; }
    // Anywhere else on the page goes back to the next renewal.
    if (state.selected && e.target.closest("#app") && !e.target.closest("button:not(#show-next)")) select(null);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (isSheetOpen()) closeSheet();
    else if (state.selected) select(null);
  });
  $("edit-btn").addEventListener("click", (e) => openAccount(state.selected, e.currentTarget));
  $("add-btn").addEventListener("click", (e) => openAccount("", e.currentTarget));
  $("settings-btn").addEventListener("click", (e) => openSettings(e.currentTarget));
  $("welcome-add").addEventListener("click", (e) => openAccount("", e.currentTarget));
  $("welcome-sync").addEventListener("click", (e) => openSettings(e.currentTarget));

  render();
  addEventListener("resize", placeWeek);
  document.fonts?.ready.then(placeWeek);           // labels are measured, so place them again in the final font
  setInterval(render, 1000);
  pull({ quiet: false });
  setInterval(pull, REFRESH_MS);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) pull(); });
}

init();
