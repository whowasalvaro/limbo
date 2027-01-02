// Spring physics shared by every moving part.

export const calm = matchMedia("(prefers-reduced-motion: reduce)");
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// Rubber band: follows 1:1 at first, then resists more and more, never beyond max.
export const resist = (o, max) => (max * o) / (Math.abs(o) + max);

// The feel of all motion in one place. It should feel alive without drawing attention.
// damping 1 = no bounce, 0.8 = one barely visible bounce, below 0.6 = jelly.
export const FEEL = {
  knob: { w: 0.3, h: 0.26, stretch: 0.16, wobble: 0.66, pullX: 0.16, pullY: 0.08 },   // slider knob
  release: 0.74,                                   // damping when anything is let go
  sheet: 0.88,                                     // damping of a sheet's top edge
  switchPull: 6,
};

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
