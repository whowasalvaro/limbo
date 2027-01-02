// Touch physics for switches.

import { FEEL, Springs, calm, clamp, resist } from "./motion.js";

// Switches can be dragged from side to side as well as tapped. A tap without movement is
// still resolved by the native click.
export function dragSwitches() {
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
