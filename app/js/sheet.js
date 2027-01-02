// Sheets (account, day and settings). A sheet is one more terrace that rises from the bottom.
// Its top edge is a spring: it can be dragged, flicked or redirected at any moment.
// A sheet has two heights: mid (its own, up to two thirds of the screen) and full.

import { $, state } from "./state.js";
import { FEEL, Springs } from "./motion.js";

let sheet = null;                // { el, from, s, at: "mid" | "full", mid, held, closing }
const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize);

export const isSheetOpen = () => !!sheet && !sheet.closing;

// The visible area: above the on-screen keyboard when it is open.
function screenBox() {
  const vv = visualViewport, use = vv && vv.scale < 1.02;
  return { top: use ? vv.offsetTop : 0, h: use ? vv.height : innerHeight };
}

// Where the top edge rests at each height, and the bottom of the screen.
function stops(mid) {
  const scr = screenBox(), bottom = scr.top + scr.h;
  const full = scr.top + 2 * remPx();
  return { bottom, full, mid: Math.max(full, bottom - mid) };
}

function naturalHeight(el) {
  el.style.height = "auto";
  return Math.min(el.offsetHeight, screenBox().h * 0.66);
}

export function openSheet(el, { from = null, focus = el } = {}) {
  if (sheet?.el === el && !sheet.closing) return;
  if (sheet) finish(sheet);                        // one that was still open or closing
  el.hidden = false;
  el.querySelector(".sheet-body").scrollTop = 0;
  const mid = naturalHeight(el), start = stops(mid).bottom;
  const sh = sheet = { el, from, mid, at: "mid", held: false, closing: false };
  sh.s = new Springs({ T: { x: start } }, ({ T }) => draw(sh, T.x), { eps: 0.3, onRest: () => { if (sh.closing) finish(sh); } });
  document.body.classList.add("sheet-open");
  $("app").inert = true;
  draw(sh, start);
  goSheet("mid");
  focus.focus({ preventScroll: true });
}

// Above mid the sheet grows; below it, the whole sheet moves down.
function draw(sh, top) {
  const s = stops(sh.mid);
  sh.el.style.height = `${(s.bottom - Math.min(top, s.mid)).toFixed(1)}px`;
  sh.el.style.transform = `translateY(${top.toFixed(1)}px)`;
}

// Sends the sheet to a height. v = finger velocity in px/s, which the spring continues.
function goSheet(at, v = 0) {
  sheet.at = at;
  sheet.el.querySelector(".grabber").setAttribute("aria-expanded", String(at === "full"));
  sheet.s.to("T", stops(sheet.mid)[at], { response: 0.38, damping: FEEL.sheet });
  if (v) sheet.s.c.T.v = v;
}

function finish(sh) {
  cancelAnimationFrame(sh.s.raf);
  sh.el.classList.remove("dragging");
  sh.el.hidden = true;
  if (sheet === sh) sheet = null;
}

export function closeSheet({ v = 0 } = {}) {
  const sh = sheet;
  if (!sh || sh.closing) return;
  state.draft = null;
  sh.closing = true;
  document.body.classList.remove("sheet-open");
  $("app").inert = false;
  sh.s.to("T", stops(sh.mid).bottom + 24, { response: 0.36, damping: 1 });
  sh.s.c.T.v = v;
  if (sh.from?.isConnected) sh.from.focus({ preventScroll: true });
}

// The window resized or the keyboard appeared: move the sheet into place.
function refitSheet() {
  if (isSheetOpen() && !sheet.held) goSheet(sheet.at);
}

export function initSheets() {
  $("scrim").addEventListener("click", () => closeSheet());
  document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => closeSheet()));

  // Drag from the grabber or the header: up expands, down collapses and, further, closes.
  // The top edge follows the finger 1:1; on release it goes to the height the flick points at.
  document.querySelectorAll(".sheet").forEach((el) => {
    let d = null, tapped = -1e9;
    const toggle = () => goSheet(sheet.at === "full" ? "mid" : "full");
    el.addEventListener("pointerdown", (e) => {
      if (sheet?.el !== el || sheet.closing || e.button !== 0) return;
      if (!e.target.closest(".grabber, .sheet-head") || e.target.closest("button:not(.grabber)")) return;
      d = { id: e.pointerId, y0: e.clientY, top0: sheet.s.c.T.x, hist: [[e.timeStamp, e.clientY]], moved: false, grabber: !!e.target.closest(".grabber") };
      try { el.setPointerCapture(e.pointerId); } catch { /* pointer already released */ }
      el.classList.add("dragging");
    });
    el.addEventListener("pointermove", (e) => {
      if (!d || e.pointerId !== d.id || !sheet) return;
      const dy = e.clientY - d.y0;
      if (!d.moved) {
        if (Math.abs(dy) < 5) return;
        d.moved = sheet.held = true;
      }
      const { full } = stops(sheet.mid);
      let top = d.top0 + dy;
      if (top < full) { const x = full - top; top = full - (x * 60) / (x + 110); }      // elastic stop
      sheet.s.jump("T", top);
      d.hist.push([e.timeStamp, e.clientY]);
      while (d.hist.length > 2 && e.timeStamp - d.hist[0][0] > 90) d.hist.shift();
    });
    const end = (e) => {
      if (!d || e.pointerId !== d.id) return;
      const g = d; d = null;
      el.classList.remove("dragging");
      if (!sheet || sheet.el !== el || sheet.closing) return;
      sheet.held = false;
      if (!g.moved) {
        if (g.grabber && e.type === "pointerup") { tapped = e.timeStamp; toggle(); }
        return;
      }
      const [t0, p0] = g.hist[0], [t1, p1] = g.hist[g.hist.length - 1];
      const v = t1 > t0 && e.timeStamp - t1 < 80 ? ((p1 - p0) / (t1 - t0)) * 1000 : 0;   // px/s
      const aim = sheet.s.c.T.x + v * 0.18, s = stops(sheet.mid);
      if (aim > s.mid + (s.bottom - s.mid) * 0.3) closeSheet({ v });
      else goSheet(aim < (s.full + s.mid) / 2 ? "full" : "mid", v);
    };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    // With a keyboard or screen reader, the grabber is a button.
    el.querySelector(".grabber").addEventListener("click", (e) => {
      if (e.timeStamp - tapped > 600 && sheet?.el === el && !sheet.closing) toggle();
    });
    // Typing on a touch screen expands the sheet to make room for the keyboard.
    el.addEventListener("focusin", (e) => {
      if (sheet?.el === el && !sheet.closing && e.target.matches("input.field") && matchMedia("(pointer: coarse)").matches) goSheet("full");
    });
  });

  visualViewport?.addEventListener("resize", refitSheet);
  visualViewport?.addEventListener("scroll", refitSheet);
  addEventListener("resize", refitSheet);
}
