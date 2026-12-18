// State shared by the UI modules, and small DOM helpers.

import { createStore } from "./store.js";

export const store = createStore();

export const state = {
  doc: null,        // the data document (see model.js)
  accounts: [],     // accountsOf(doc)
  selected: null,   // email picked in the summary, or null for "next to reset"
  tab: "summary",
  draft: null,      // the account being edited in the sheet
};

export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const tz = () => state.doc.timeZone;

let toastTimer;
export function toast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("on"), 2600);
}
