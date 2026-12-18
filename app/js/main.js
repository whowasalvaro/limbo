// Entry point: wires the modules together and keeps the data fresh.

import { $, state, store, toast } from "./state.js";
import { errorText, translate } from "./i18n.js";
import { onScroll, render, setDoc } from "./views.js";
import { initTabs } from "./tabs.js";
import { closeSheet, initSheets, isSheetOpen } from "./sheet.js";
import { initAccount, openAccount } from "./account.js";
import { initSettings, openSettings } from "./settings.js";
import { initGestures } from "./gestures.js";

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

function select(email) {
  state.selected = state.selected === email ? null : email;   // tapping again clears it
  render();
}

function init() {
  translate();
  setDoc(store.loadDoc());
  initTabs();
  initSheets();
  initAccount();
  initSettings();
  initGestures();

  document.addEventListener("click", (e) => {
    const acc = e.target.closest("[data-account]");
    if (acc) { openAccount(acc.dataset.account, acc); return; }
    const target = e.target.closest("#tab-summary [data-email], #tab-summary [data-clear]");
    if (!target) return;
    if (target.hasAttribute("data-clear")) { state.selected = null; render(); return; }
    select(target.dataset.email);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (isSheetOpen()) closeSheet();
    else if (state.selected) { state.selected = null; render(); }
  });
  $("settings-btn").addEventListener("click", (e) => openSettings(e.currentTarget));
  $("welcome-add").addEventListener("click", () => openAccount("", $("add-btn")));
  $("welcome-sync").addEventListener("click", () => openSettings());
  addEventListener("scroll", onScroll, { passive: true });

  render();
  setInterval(render, 1000);
  pull({ quiet: false });
  setInterval(pull, REFRESH_MS);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) pull(); });
}

init();
