// Spring physics shared by every moving part.

export const calm = matchMedia("(prefers-reduced-motion: reduce)");
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// Rubber band: follows 1:1 at first, then resists more and more, never beyond max.
export const resist = (o, max) => (max * o) / (Math.abs(o) + max);
export const smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// The feel of all motion in one place. It should read as liquid without drawing attention.
// damping 1 = no bounce, 0.8 = one barely visible bounce, below 0.6 = jelly.
export const FEEL = {
  drop: { w: 0.2, h: 0.4, settle: 0.84, stretch: 0.2, wobble: 0.66, pullX: 0.22, pullY: 0.1 },   // tab bar drop
  knob: { w: 0.3, h: 0.26, stretch: 0.16, wobble: 0.66, pullX: 0.16, pullY: 0.08 },              // slider knob
  button: { fab: 12, small: 6, wide: 4, stretch: 0.1 },                                          // px a held button follows the finger
  release: 0.74,                                   // damping when anything is let go
  sheet: { birth: 0.8, move: 0.88, bulge: 3 },
  switchPull: 6,
};

// Spring -> { duration, easing } for the Web Animations API, which runs on the compositor.
// v0 is the initial velocity in distances per second, so an animation continues a flick.
export function springEasing({ response = 0.36, damping = 1, v0 = 0 } = {}) {
  const w = (2 * Math.PI) / response, a = damping * w, under = damping < 1;
  const wd = under ? w * Math.sqrt(1 - damping * damping) : 0;
  const B = under ? (a - v0) / wd : w - v0;
  const y = (t) => 1 - Math.exp(-a * t) * (under ? Math.cos(wd * t) + B * Math.sin(wd * t) : 1 + B * t);
  const T = under ? Math.log((1 + Math.abs(B)) * 1000) / a : 9.2 / w;
  const n = Math.max(24, Math.ceil(T * 60));
  const pts = Array.from({ length: n + 1 }, (_, i) => (i === 0 ? 0 : i === n ? 1 : +y((T * i) / n).toFixed(4)));
  return { duration: T * 1000, easing: CSS.supports("transition-timing-function", "linear(0, 1)") ? `linear(${pts.join(", ")})` : "cubic-bezier(0.2, 0.9, 0.3, 1)" };
}

// Live springs for things that follow the finger. Each channel chases its target (`to`) and
// keeps its velocity, so it can be redirected mid-flight without a jump. The loop runs only
// while something moves, with a fixed physics step so 60 Hz and 120 Hz screens feel the same.
export class Springs {
  constructor(channels, onFrame, { eps = 0.002, onRest = null } = {}) {
    this.c = {};
    for (const [k, o] of Object.entries(channels)) this.c[k] = { x: 0, v: 0, to: o.x ?? 0, response: 0.35, damping: 1, ...o };
    Object.assign(this, { onFrame, eps, onRest });
    this.raf = 0;
    this.step = this.step.bind(this);
  }
  to(k, to, opts) { Object.assign(this.c[k], { to }, opts); this.kick(); }
  jump(k, x) { Object.assign(this.c[k], { x, to: x, v: 0 }); this.kick(); }
  kick() { if (!this.raf) { this.last = 0; this.raf = requestAnimationFrame(this.step); } }
  step(t) {
    const dt = this.last ? Math.min(0.05, (t - this.last) / 1000) : 1 / 60;
    this.last = t;
    const n = Math.max(1, Math.round(dt * 480)), h = dt / n;
    const all = Object.values(this.c);
    for (const s of all) {
      if (calm.matches) { s.x = s.to; s.v = 0; continue; }
      const w = (2 * Math.PI) / s.response;
      for (let i = 0; i < n; i++) { s.v += (w * w * (s.to - s.x) - 2 * s.damping * w * s.v) * h; s.x += s.v * h; }
    }
    this.onFrame(this.c);                          // may retarget channels, such as the stretch
    const moving = all.some((s) => Math.abs(s.to - s.x) > this.eps || Math.abs(s.v) > this.eps * 10);
    if (moving) { this.raf = requestAnimationFrame(this.step); return; }
    this.raf = 0;
    for (const s of all) { s.x = s.to; s.v = 0; }
    this.onFrame(this.c);
    this.onRest?.();
  }
}
