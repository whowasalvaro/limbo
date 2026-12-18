// Touch physics for switches and glass buttons.

import { FEEL, Springs, calm, clamp, resist } from "./motion.js";

// Switches can be dragged from side to side as well as tapped. A tap without movement is
// still resolved by the native click.
function dragSwitches() {
  let d = null, swallow = null, swallowAt = 0;
  document.addEventListener("pointerdown", (e) => {
    const sw = e.target.closest?.(".switch");
    if (!sw || e.button !== 0) return;
    const knobW = parseFloat(getComputedStyle(sw, "::before").width) || 37;
    const travel = sw.clientWidth - 4 - knobW;
    const start = sw.checked ? travel : 0;
    d = { sw, id: e.pointerId, x0: e.clientX, start, pos: start, travel, knobW, moved: false };
    try { sw.setPointerCapture(e.pointerId); } catch { /* pointer already released */ }
  });
  document.addEventListener("pointermove", (e) => {
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x0;
    if (!d.moved && Math.abs(dx) < 4) return;
    d.moved = true;
    const to = d.start + dx;
    d.pos = clamp(to, 0, d.travel);
    const pull = calm.matches ? 0 : resist(to - d.pos, FEEL.switchPull);   // px it stretches toward the finger
    d.sw.classList.add("dragging");
    d.sw.style.setProperty("--kx", `${(d.pos + pull / 2).toFixed(2)}px`);
    d.sw.style.setProperty("--kw", (Math.abs(pull) / d.knobW).toFixed(3));
    d.sw.classList.toggle("on-preview", d.pos > d.travel / 2);
  });
  const end = (e) => {
    if (!d || e.pointerId !== d.id) return;
    const x = d;
    d = null;
    if (!x.moved) return;
    const on = x.pos > x.travel / 2;
    x.sw.classList.remove("dragging", "on-preview");
    x.sw.style.removeProperty("--kx"); x.sw.style.removeProperty("--kw");
    // The click that follows the drag must not toggle it again.
    swallow = x.sw; swallowAt = e.timeStamp;
    if (on !== x.sw.checked) {
      x.sw.checked = on;
      x.sw.dispatchEvent(new Event("input", { bubbles: true }));
      x.sw.dispatchEvent(new Event("change", { bubbles: true }));
    }
  };
  document.addEventListener("pointerup", end);
  document.addEventListener("pointercancel", end);
  document.addEventListener("click", (e) => { if (e.target === swallow && e.timeStamp - swallowAt < 400) e.preventDefault(); swallow = null; }, true);
}

// Glass buttons (+, settings, close, save): while held they are a drop stuck to the finger.
// They grow, trail behind with resistance, stretch that way and glow where touched; released,
// they bounce back. Releasing near the button presses it; releasing far away cancels.
function jellyButtons() {
  const NEAR = 56;               // px outside the button where a release still counts as a press
  const made = new WeakMap();
  let g = null, ghostAt = -1e9;

  function springs(el) {
    if (made.has(el)) return made.get(el);
    const fab = el.matches(".add-fab, .settings-fab"), wide = el.matches(".btn");
    const max = fab ? FEEL.button.fab : wide ? FEEL.button.wide : FEEL.button.small;
    const s = new Springs({ x: {}, y: {}, grow: {} }, ({ x, y, grow }) => {
      const d = Math.hypot(x.x, y.x), k = (d / max) * (wide ? 0.02 : FEEL.button.stretch);
      const ux = d ? x.x / d : 0, uy = d ? y.x / d : 0, G = 1 + grow.x;
      // Stretch by k along the pull and thin by k/2 across it.
      const a = G * (1 - k / 2 + 1.5 * k * ux * ux), b = G * 1.5 * k * ux * uy, c = G * (1 - k / 2 + 1.5 * k * uy * uy);
      el.style.transform = `matrix(${a.toFixed(4)}, ${b.toFixed(4)}, ${b.toFixed(4)}, ${c.toFixed(4)}, ${x.x.toFixed(2)}, ${y.x.toFixed(2)})`;
    }, { eps: 0.004, onRest: () => { if (g?.el !== el) { el.style.transform = ""; el.classList.remove("jelly"); } } });
    const o = { s, max };
    made.set(el, o);
    return o;
  }
  const glow = (el, e, r) => {
    el.style.setProperty("--x", `${e.clientX - r.left}px`);
    el.style.setProperty("--y", `${e.clientY - r.top}px`);
  };
  function release() {
    const { el, o } = g;
    g = null;
    for (const k of ["x", "y"]) o.s.to(k, 0, { response: 0.4, damping: FEEL.release });
    o.s.to("grow", 0, { response: 0.4, damping: FEEL.release });
    el.classList.remove("held");
  }

  document.addEventListener("pointerdown", (e) => {
    ghostAt = -1e9;
    const el = e.target.closest(".glass.interactive");
    if (!el || el.disabled || e.button !== 0 || g) return;
    const r = el.getBoundingClientRect();
    glow(el, e, r);
    if (calm.matches) return;
    const o = springs(el);
    g = { el, o, r, id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false };
    el.classList.add("jelly", "held");
    o.s.to("grow", (parseFloat(getComputedStyle(el).getPropertyValue("--grow")) || 1.1) - 1, { response: 0.26, damping: 0.8 });
    try { el.setPointerCapture(e.pointerId); } catch { /* pointer already released */ }
  });
  document.addEventListener("pointermove", (e) => {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x0, dy = e.clientY - g.y0, d = Math.hypot(dx, dy);
    if (!g.moved && d < 5) return;
    g.moved = true;
    const f = resist(d, g.o.max) / d;
    g.o.s.to("x", dx * f, { response: 0.14, damping: 0.8 });
    g.o.s.to("y", dy * f, { response: 0.14, damping: 0.8 });
    glow(g.el, e, g.r);
  });
  document.addEventListener("pointerup", (e) => {
    if (!g || e.pointerId !== g.id) return;
    const { el, r, moved } = g;
    release();
    if (!moved) return;                                       // a plain tap: the click handles it
    // The browser may or may not send its own click after a move: decide here, ignore theirs.
    ghostAt = e.timeStamp;
    const out = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom));
    if (out <= NEAR) el.click();
  });
  document.addEventListener("pointercancel", (e) => { if (g && e.pointerId === g.id) release(); });
  document.addEventListener("click", (e) => {
    if (!e.isTrusted || e.timeStamp - ghostAt > 450) return;
    ghostAt = -1e9;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
}

export function initGestures() {
  dragSwitches();
  jellyButtons();
}
