// Sheets (account and settings). A sheet is a drop: its four edges are independent springs.
// Opened from a round button (+ or settings) it is born on top of the button, with its shape,
// and each edge travels to its place. The edges that travel further take longer and bounce,
// which is what makes it stretch like a liquid. Closing runs the same path backwards.
// Opened from an account row (or the summary ring), the row itself grows and its content fades
// into the sheet's. If that account is no longer on screen when closing (it was deleted, say),
// the sheet drops out of the bottom instead.
// A sheet has two heights: mid (shared by all sheets) and full.

import { $, state } from "./state.js";
import { FEEL, Springs, calm, clamp, smooth, springEasing } from "./motion.js";
import { SHEET_LENS, canRefract, updateRefractMap } from "./lens.js";

let sheet = null;                // { el, btn, s, at: "mid" | "full", mid, held, closing, done }
const BEHIND = ["app", "welcome", "tabbar", "add-btn", "settings-btn"];
const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize);

export const isSheetOpen = () => !!sheet;

// The visible area: above the on-screen keyboard when it is open.
function screenBox() {
  const vv = visualViewport, use = vv && vv.scale < 1.02;
  return { w: document.documentElement.clientWidth, top: use ? vv.offsetTop : 0, h: use ? vv.height : innerHeight };
}

// The sheet's edges at a height. mid = height of the mid detent, in px.
function sheetBox(at, mid) {
  const scr = screenBox(), rem = remPx();
  const w = Math.min(scr.w - rem, 36 * rem), L = (scr.w - w) / 2, B = scr.top + scr.h - rem / 2;
  const top = scr.top + 2 * rem;
  return { L, R: L + w, T: at === "full" ? top : Math.max(top, B - mid), B };
}

// The mid detent is the settings sheet's natural height, capped at two thirds of the screen.
function midHeight() {
  const el = $("settings"), box = el.querySelector(".sheet-in"), was = el.hidden, css = box.style.cssText;
  const { L, R } = sheetBox("full", 0);
  el.hidden = false;
  box.style.cssText = `width:${R - L}px`;
  const h = box.offsetHeight;
  box.style.cssText = css;
  el.hidden = was;
  return Math.min(h, screenBox().h * 0.66);
}

// The element the sheet was born from, as it is now: the list is rebuilt on save and on reorder.
function liveOrigin(from) {
  if (!from) return null;
  const el = from.matches(".row") ? document.querySelector(`.row[data-account="${CSS.escape(from.dataset.account)}"]`) : from;
  const r = el?.getBoundingClientRect();
  return r && r.width && r.bottom > 0 && r.top < innerHeight ? el : null;
}

// What shows inside the drop as it is born: the button's icon, or a copy of the row or ring.
function glyphOf(from, glass, empty = false) {
  if (!from) return "";
  if (glass) return from.querySelector("svg").cloneNode(true);
  const c = from.cloneNode(true);
  for (const n of [c, ...c.querySelectorAll("[id]")]) n.removeAttribute("id");
  c.removeAttribute("data-account");
  if (!empty) c.classList.remove("out");
  c.style.cssText += `;opacity:1;width:${from.offsetWidth}px;height:${from.offsetHeight}px`;
  return c;
}

export function openSheet(el, { from = null, focus = el } = {}) {
  if (sheet?.el === el && !sheet.closing) return;
  sheet?.done();                                   // finish a sheet that was still closing
  const mid = midHeight(), box = sheetBox("mid", mid);
  el.hidden = false;
  el.querySelector(".sheet-body").scrollTop = 0;
  const b = from?.getBoundingClientRect(), off = box.B - box.T + 24;
  const start = b ? { L: b.left, R: b.right, T: b.top, B: b.bottom } : { ...box, T: box.T + off, B: box.B + off };
  const glass = !!from?.matches(".glass");
  const glyph = el.querySelector(".sheet-glyph");
  glyph.replaceChildren(glyphOf(from, glass));
  glyph.classList.toggle("copy", !glass);
  glyph.classList.toggle("pinned", !!from?.matches(".ring"));
  glyph.inert = true;
  // The ring empties while the card opens: the original and its copy, together.
  if (from?.matches(".ring")) {
    const copy = glyph.firstElementChild;
    getComputedStyle(copy.querySelector(".ring-value")).strokeDasharray;   // commit the full state so it transitions
    for (const r of [from, copy]) r.classList.add("out");
  }

  const s = new Springs(Object.fromEntries(Object.entries(start).map(([k, x]) => [k, { x, to: x }])),
    (c) => drawSheet(sh, c), { eps: 0.3, onRest: () => restSheet(sh) });
  const sh = sheet = {
    el, btn: from, glass, round: !!from?.matches(".ring"), s, at: "mid", mid, ref: box, rem: remPx(), held: false, closing: false,
    bead: from ? { w: from.offsetWidth, h: from.offsetHeight } : null,
    home: b && { x: b.left, y: b.top },
    done() {
      cancelAnimationFrame(s.raf); s.raf = 0;
      el.classList.remove("moving", "dragging", "lens");
      el.hidden = true;
      fillSpot(from); fillSpot(sh.btn);
      if (sheet === sh) sheet = null;
    },
  };
  el.classList.add("moving");
  if (glass) from.classList.add("morphed");
  document.body.classList.add("sheet-open");
  BEHIND.forEach((id) => { $(id).inert = true; });
  s.onFrame(s.c);
  goSheet("mid", 0, !!from);
  focus.focus({ preventScroll: true });
}

// Sends the edges to a height. v = finger velocity in px/s, which the spring continues.
function goSheet(at, v = 0, birth = false) {
  const sh = sheet, box = sheetBox(at, sh.mid), c = sh.s.c;
  sh.at = at;
  sh.ref = sheetBox("mid", sh.mid);
  sh.el.querySelector(".grabber").setAttribute("aria-expanded", String(at === "full"));
  sh.el.classList.add("moving");
  sizeInner(sh, "full");
  for (const k of "LRTB") {
    const far = clamp(Math.abs(box[k] - c[k].x) / 420, 0, 1);
    sh.s.to(k, box[k], { response: (birth ? 0.36 : 0.3) + 0.2 * far, damping: k === "T" ? (birth ? FEEL.sheet.birth : FEEL.sheet.move) : 0.94 });   // the top edge carries the bounce
  }
  if (v) c.T.v = v;
}

// Content size: the full height while moving, the real one once at rest.
function sizeInner(sh, at) {
  const b = sheetBox(at, sh.mid), box = sh.el.querySelector(".sheet-in");
  box.style.width = `${b.R - b.L}px`;
  box.style.height = `${b.B - b.T}px`;
}

function drawSheet(sh, { L, R, T, B }) {
  const { el, bead, ref, rem } = sh, w0 = Math.max(1, R.x - L.x), h = Math.max(1, B.x - T.x);
  const W = ref.R - ref.L, H = ref.B - ref.T;
  // g: how much it has grown, from button (0) to card (1). A row is already nearly as wide as the card.
  const grown = (now, a, b) => (Math.abs(b - a) < 40 ? 1 : (now - a) / (b - a));
  const g = bead ? clamp(Math.min(grown(w0, bead.w, W), grown(h, bead.h, H)), 0, 1) : 1;
  // Bounce with volume: overshooting in height makes it narrower; undershooting makes it wider.
  const over = sh.closing ? 0 : clamp((T.to - T.x) * 0.3, -6, 12) * smooth(g, 0.85, 1), w = w0 - 2 * over;
  // Halfway from circle to card it is rounder still; a row goes from nearly square to card.
  const r = Math.min(w / 2, h / 2, (sh.glass ? 2.125 + FEEL.sheet.bulge * Math.sin(Math.PI * Math.sqrt(g)) : sh.round ? 2.875 - 0.75 * g : 1 + 1.125 * smooth(g, 0, 0.3)) * rem);
  el.style.transform = `translate(${(L.x + over).toFixed(2)}px, ${T.x.toFixed(2)}px)`;
  el.style.width = `${w.toFixed(2)}px`;
  el.style.height = `${h.toFixed(2)}px`;
  el.style.borderRadius = `${r.toFixed(2)}px`;
  el.style.setProperty("--solid", sh.glass ? (0.12 + 0.88 * smooth(g, 0.06, 0.36)).toFixed(3) : 1);
  // First stretch: a lens that bends and blurs what is behind, fading as it turns opaque.
  const lens = sh.glass ? 1 - smooth(g, 0.16, 0.36) : 0;
  el.classList.toggle("lens", lens > 0);
  if (lens > 0) {
    const fog = 2 + 10 * smooth(g, 0.08, 0.32);
    if (canRefract) bendSheet(w, h, lens, fog); else el.style.setProperty("--bb", `${fog.toFixed(1)}px`);
  }
  el.style.setProperty("--bead", sh.glass ? (1 - smooth(g, 0, 0.5)).toFixed(3) : 0);
  const copy = bead ? 1 - smooth(g, 0.02, sh.glass ? 0.22 : 0.46) : 0;
  const glyph = el.querySelector(".sheet-glyph");
  glyph.style.opacity = copy.toFixed(3);
  // The ring's copy does not travel with the card: it stays pinned over the original while the
  // card opens and closes around it. If it travelled, two rings would show at once.
  if (sh.round && sh.btn && copy > 0) glyph.firstElementChild.style.transform = `translate(${(sh.home.x - L.x - over).toFixed(2)}px, ${(sh.home.y - T.x).toFixed(2)}px)`;
  if (sh.btn && !sh.glass) leaveSpot(sh, g);
  // The content appears blurred and comes into focus as the card reaches its size.
  const box = el.querySelector(".sheet-in"), in0 = sh.glass ? 0.34 : 0.16, on = smooth(g, in0, 0.95), blur = 18 * (1 - smooth(g, 0.5, 0.97));
  box.style.opacity = smooth(g, in0, 0.78).toFixed(3);
  box.style.filter = blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : "";
  box.style.transform = `translateX(-50%) scale(${((0.9 + 0.1 * on) * (1 - (2 * over) / W)).toFixed(4)})`;
  if (sh.closing && sh.btn && g < 0.004 && Math.abs(L.x - L.to) + Math.abs(T.x - T.to) < 3) landSheet(sh);
}

// When the list is rebuilt, the account open in the sheet must stay out of it.
export function redrawRowSheet() {
  if (sheet?.btn?.matches(".row")) drawSheet(sheet, sheet.s.c);
}

// The account leaves with the card but leaves no hole: the list closes behind it and opens
// again to receive it. The ring stays gray and empty, like the mold it came from.
function leaveSpot(sh, g) {
  if (sh.round) {
    // It refills when the card is almost the ring again, original and copy together, so the
    // fill carries on without a jump when the card disappears.
    if (!sh.full && sh.closing && g < 0.35) {
      sh.full = true;
      for (const r of [sh.btn, sh.el.querySelector(".sheet-glyph .ring")]) r?.classList.remove("out");
    }
    return;
  }
  if (!sh.btn.isConnected) sh.btn = liveOrigin(sh.btn) || sh.btn;
  const li = sh.btn.closest("li");
  sh.btn.style.opacity = 0;
  li.classList.add("gone");
  li.style.height = `${(sh.bead.h * (1 - smooth(g, 0.04, 0.62))).toFixed(1)}px`;
}
function fillSpot(btn) {
  if (!btn) return;
  btn.classList.remove("morphed", "out");
  btn.style.opacity = "";
  const li = btn.closest("li");
  if (li) { li.classList.remove("gone"); li.style.height = ""; }
}

// Fits the lens to the drop's size: the same map, stretched, and a proportional displacement.
function bendSheet(w, h, k, fog) {
  const bent = $("lg-refract-sheet");
  updateRefractMap(54, 54, "lg-refract-sheet", SHEET_LENS);
  for (const n of [bent, bent.querySelector("feImage")]) { n.setAttribute("width", w.toFixed(1)); n.setAttribute("height", h.toFixed(1)); }
  bent.querySelector("feDisplacementMap").setAttribute("scale", ((SHEET_LENS.range * Math.min(w, h)) / 54 * k).toFixed(1));
  bent.querySelector("feGaussianBlur").setAttribute("stdDeviation", fog.toFixed(1));
}

function restSheet(sh) {
  if (sh.held) return;
  if (sh.closing) { landSheet(sh); return; }
  sizeInner(sh, sh.at);
  sh.el.classList.remove("moving");
}

// It is the button again: swap in the button, which takes the hit with a small bounce.
function landSheet(sh) {
  sh.done();
  if (sh.btn && sh.glass && !calm.matches) sh.btn.animate([{ transform: "scale(0.96)" }, { transform: "none" }], springEasing({ response: 0.34, damping: 0.74 }));
}

export function closeSheet({ instant = false, v = 0 } = {}) {
  const sh = sheet;
  if (!sh || sh.closing) { if (instant) sh?.done(); return; }
  state.draft = null;
  document.body.classList.remove("sheet-open");
  BEHIND.forEach((id) => { $(id).inert = false; });
  if (instant) { sh.done(); return; }
  sh.closing = true;
  sh.btn = liveOrigin(sh.btn);
  if (!sh.btn) sh.bead = null;
  else if (!sh.glass) {                            // it returns with the row's current data and size
    sh.bead = { w: sh.btn.offsetWidth, h: sh.btn.offsetHeight };
    sh.el.querySelector(".sheet-glyph").replaceChildren(glyphOf(sh.btn, false, sh.round));   // the ring returns empty and fills at the end
  }
  if (sh.glass) sh.btn?.classList.add("morphed");
  sh.el.classList.add("moving");
  sizeInner(sh, "full");
  const c = sh.s.c;
  if (sh.btn) {
    const b = sh.btn.getBoundingClientRect();
    sh.home = { x: b.left, y: b.top };
    const to = { L: b.left, R: b.right, T: b.top, B: b.bottom };
    for (const k of "LRTB") sh.s.to(k, to[k], { response: 0.32 + 0.1 * clamp(Math.abs(to[k] - c[k].x) / 420, 0, 1), damping: 0.95 });
  } else {
    const off = innerHeight + 24 - c.T.x;
    for (const k of "TB") sh.s.to(k, c[k].x + off, { response: 0.4, damping: 1 });
    c.B.v = v;
  }
  c.T.v = v;
  sh.btn?.focus({ preventScroll: true });
}

// Expands the sheet so the on-screen keyboard leaves room for the field.
export function expandSheet() {
  if (sheet && !sheet.closing) goSheet("full");
}

// The window resized or the keyboard appeared: move the sheet into place.
function refitSheet() {
  if (!sheet || sheet.closing || sheet.held) return;
  const box = sheetBox(sheet.at, sheet.mid), c = sheet.s.c;
  if ([..."LRTB"].every((k) => Math.abs(c[k].to - box[k]) < 1)) return;
  goSheet(sheet.at);
}

export function initSheets() {
  $("scrim").addEventListener("click", () => closeSheet());
  document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => closeSheet()));

  // Drag from the grabber or the header: up expands, down collapses and, further, closes.
  // The top edge follows the finger 1:1; on release it goes to the height the flick points at.
  document.querySelectorAll(".sheet").forEach((el) => {
    let d = null, tapped = -1e9;
    el.addEventListener("pointerdown", (e) => {
      if (sheet?.el !== el || sheet.closing || e.button !== 0) return;
      if (!e.target.closest(".grabber, .sheet-head") || e.target.closest("button:not(.grabber)")) return;
      const { T, B } = sheet.s.c;
      d = { id: e.pointerId, y0: e.clientY, T0: T.x, B0: B.x, hist: [[e.timeStamp, e.clientY]], moved: false, grabber: !!e.target.closest(".grabber") };
      try { el.setPointerCapture(e.pointerId); } catch { /* pointer already released */ }
      el.classList.add("dragging");
    });
    el.addEventListener("pointermove", (e) => {
      if (!d || e.pointerId !== d.id || !sheet) return;
      const dy = e.clientY - d.y0;
      if (!d.moved) {
        if (Math.abs(dy) < 5) return;
        d.moved = sheet.held = true;
        d.box = sheetBox("mid", sheet.mid); d.top = sheetBox("full", sheet.mid).T;
        el.classList.add("moving");
        sizeInner(sheet, "full");
      }
      let top = d.T0 + dy;
      if (top < d.top) { const x = d.top - top; top = d.top - (x * 60) / (x + 110); }      // elastic stop
      sheet.s.jump("T", top);
      sheet.s.jump("B", d.box.B + Math.max(0, top - d.box.T));       // below mid, the whole sheet moves down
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
        if (g.grabber && e.type === "pointerup") { tapped = e.timeStamp; goSheet(sheet.at === "full" ? "mid" : "full"); }
        return;
      }
      const [t0, p0] = g.hist[0], [t1, p1] = g.hist[g.hist.length - 1];
      const v = t1 > t0 && e.timeStamp - t1 < 80 ? ((p1 - p0) / (t1 - t0)) * 1000 : 0;   // px/s
      const aim = sheet.s.c.T.x + v * 0.18;
      if (aim > g.box.T + (g.box.B - g.box.T) * 0.3) closeSheet({ v });
      else goSheet(aim < (g.top + g.box.T) / 2 ? "full" : "mid", v);
    };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    // With a keyboard or screen reader, the grabber is a button.
    el.querySelector(".grabber").addEventListener("click", (e) => {
      if (e.timeStamp - tapped > 600 && sheet?.el === el && !sheet.closing) goSheet(sheet.at === "full" ? "mid" : "full");
    });
    // Typing on a touch screen expands the sheet to make room for the keyboard.
    el.addEventListener("focusin", (e) => {
      if (sheet?.el === el && e.target.matches("input.field") && matchMedia("(pointer: coarse)").matches) expandSheet();
    });
  });

  visualViewport?.addEventListener("resize", refitSheet);
  visualViewport?.addEventListener("scroll", refitSheet);
  addEventListener("resize", refitSheet);
}
