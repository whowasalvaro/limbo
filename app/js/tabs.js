// Floating tab bar with a liquid drop as the active-tab indicator.

import { $, state } from "./state.js";
import { FEEL, Springs, calm, clamp, resist, springEasing } from "./motion.js";
import { LENS, canRefract, updateRefractMap } from "./lens.js";
import { t } from "./i18n.js";
import { onScroll } from "./views.js";

export const TABS = ["summary", "accounts"];
const scrollPos = {};
let drop;

export function showTab(next, { instant = false, focus = false } = {}) {
  // Tapping the current tab scrolls back to the top, as on iOS.
  if (next === state.tab && !instant) { scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" }); return; }
  const dir = Math.sign(TABS.indexOf(next) - TABS.indexOf(state.tab));
  if (dir) scrollPos[state.tab] = scrollY;
  state.tab = next;
  TABS.forEach((name, i) => {
    const panel = $(`tab-${name}`), btn = $(`t-${name}`), on = name === state.tab;
    panel.hidden = !on;
    btn.setAttribute("aria-selected", String(on));
    btn.tabIndex = on ? 0 : -1;
    if (!on) return;
    drop.go(i, instant);
    // The panel enters from the side the drop moves toward.
    if (dir && !instant) {
      panel.animate([{ transform: calm.matches ? "none" : `translateX(${dir * 2.25}rem)` }, { transform: "none" }], springEasing({ response: 0.4, damping: 0.9 }));
      panel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
    }
    if (focus) btn.focus();
  });
  $("bar-title").textContent = t(`tab.${state.tab}`);
  history.replaceState(null, "", `#${state.tab}`);
  scrollTo(0, scrollPos[state.tab] || 0);
  onScroll();
}

// The drop. On touch it swells into a lens, travels to the tab (or follows the finger)
// stretching with its speed, wobbles a little as it brakes, and settles.
//   p      position in tabs (0 = summary, 1 = accounts)
//   lift   how far it is lifted (0 to 1): size, glass and refraction follow it
//   st     stretch, deliberately underdamped: this is what makes it look liquid
//   px, py the finger's pull past the bar, in tab widths and heights. The drop reaches toward
//          it with growing resistance and bounces back on release.
function createDrop() {
  const bar = $("tabbar"), thumb = bar.querySelector(".tab-thumb");
  const tabs = [...bar.querySelectorAll(".tab")], last = tabs.length - 1;
  const lens = $("lg-refract").querySelector("feDisplacementMap");
  let g = null;                  // gesture in progress
  let handled = 0;               // when the last gesture resolved, to ignore its click
  let sx = 1, sy = 1;            // pull direction, so the bounce shrinks it instead of stretching

  const F = FEEL.drop;
  const s = new Springs({
    p: { x: TABS.indexOf(state.tab), response: 0.4, damping: F.settle },
    lift: { response: 0.3, damping: 0.84 },
    st: { response: 0.3, damping: F.wobble },
    px: {}, py: {},
  }, ({ p, lift, st, px, py }) => {
    st.to = resist(Math.abs(p.v) * 0.05, F.stretch);
    if (!g && lift.to && Math.abs(p.to - p.x) < 0.12) Object.assign(lift, { to: 0, response: 0.42, damping: 0.86 });   // nearly there: settle
    const l = lift.x, L = clamp(l, 0, 1), up = !!g || L > 0.01;       // l may overshoot 0 and 1: it bounces
    const lx = px.x * sx, ly = py.x * sy;
    // It grows only toward the finger (the far side stays put) and thins on the other axis.
    thumb.style.transform = `translate(${((p.x + px.x / 2) * 100).toFixed(2)}%, ${(py.x * 50).toFixed(2)}%) `
      + `scale(${(1 + F.w * l + st.x * 0.8 + lx - ly * 0.25).toFixed(4)}, ${(1 + F.h * l - st.x * 0.4 + ly - lx * 0.4).toFixed(4)})`;
    thumb.style.setProperty("--lift", L.toFixed(3));
    if (canRefract) lens.setAttribute("scale", (LENS.range * L).toFixed(1));
    // The highlight turns with position and direction, and brightens with speed.
    const v = clamp(p.v / 6, -1, 1);
    thumb.style.setProperty("--ha", `${(-50 + v * 45 + (p.x - 0.5) * 40).toFixed(1)}deg`);
    thumb.style.setProperty("--hv", Math.abs(v).toFixed(2));
    bar.classList.toggle("lens", up);
    const near = clamp(Math.round(p.x), 0, last);
    tabs.forEach((tab, k) => tab.classList.toggle("over", up && k === near));
  });

  const prepare = () => updateRefractMap(thumb.offsetWidth, thumb.offsetHeight);
  const at = (x) => clamp((x - g.left) / g.w - 0.5, 0, last);           // screen x -> position
  function pull(e) {
    const ox = (e.clientX - g.left) / g.w - 0.5 - at(e.clientX);
    const dy = (e.clientY - g.mid) / g.h, oy = dy - clamp(dy, -0.5, 0.5);
    if (ox) sx = Math.sign(ox);
    if (oy) sy = Math.sign(oy);
    s.to("px", resist(ox, F.pullX), { response: 0.13, damping: 0.86 });
    s.to("py", resist(oy, F.pullY), { response: 0.13, damping: 0.86 });
  }
  const letGo = () => { for (const k of ["px", "py"]) s.to(k, 0, { response: 0.4, damping: FEEL.release }); };

  bar.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    prepare();
    const r = bar.getBoundingClientRect();
    g = { id: e.pointerId, left: r.left + thumb.offsetLeft, w: thumb.offsetWidth, mid: r.top + r.height / 2, h: thumb.offsetHeight, x0: e.clientX, y0: e.clientY, moved: false };
    try { bar.setPointerCapture(e.pointerId); } catch { /* pointer already released */ }
    s.to("lift", 1, { response: 0.3, damping: 0.84 });
    s.to("p", Math.round(at(e.clientX)), { response: 0.4, damping: F.settle });
  });
  bar.addEventListener("pointermove", (e) => {
    if (!g || e.pointerId !== g.id) return;
    if (!g.moved && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 6) return;
    g.moved = true;
    s.to("p", at(e.clientX), { response: 0.13, damping: 0.86 });
    pull(e);
  });
  bar.addEventListener("pointerup", (e) => {
    if (!g || e.pointerId !== g.id) return;
    const i = Math.round(at(e.clientX)), moved = g.moved;
    g = null;
    letGo();
    handled = e.timeStamp;
    s.to("p", i, { response: 0.4, damping: F.settle });
    if (TABS[i] !== state.tab || !moved) showTab(TABS[i]);
  });
  bar.addEventListener("pointercancel", (e) => {
    if (!g || e.pointerId !== g.id) return;
    g = null;
    letGo();
    s.to("p", TABS.indexOf(state.tab), { response: 0.4, damping: F.settle });
  });
  // Without a gesture first (keyboard, screen reader) the click decides.
  bar.addEventListener("click", (e) => {
    const b = e.target.closest(".tab");
    if (b && e.timeStamp - handled > 600) showTab(b.dataset.tab);
  });

  return {
    go(i, instant) {
      if (instant) { prepare(); s.jump("p", i); return; }
      if (s.c.p.to === i) return;
      s.to("lift", 1, { response: 0.3, damping: 0.84 });
      s.to("p", i, { response: 0.4, damping: F.settle });
    },
  };
}

export function initTabs() {
  const hash = location.hash.slice(1);
  if (TABS.includes(hash)) state.tab = hash;
  drop = createDrop();
  // Arrow keys move between tabs (ARIA tablist pattern).
  $("tabbar").addEventListener("keydown", (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    showTab(TABS[(TABS.indexOf(state.tab) + d + TABS.length) % TABS.length], { focus: true });
  });
  showTab(state.tab, { instant: true });
}
