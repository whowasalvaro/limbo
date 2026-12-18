// Refraction for the tab drop, the slider knob and the sheet while it is a small drop. It
// behaves like a thick glass lens:
//   - in the middle it magnifies what is underneath (factor M);
//   - toward the rim it squeezes more and more content into less space, until the very edge
//     shows what lies at the glass's own border, as on iOS.
// The screen-to-sample mapping is monotonic (Hermite with the Fritsch-Carlson condition), so it
// never folds over and leaves no trails. It only samples inside the element, which is all that
// backdrop-filter guarantees. Only Chromium accepts SVG filters in backdrop-filter; other
// browsers keep the highlights without the bending.

export const canRefract = !!navigator.userAgentData?.brands?.some((b) => /Chromium/.test(b.brand));
if (canRefract) document.documentElement.classList.add("refract");

// M = center magnification; q0 = fraction of the radius where the rim starts;
// edge = rim compression (slope > 1 shows more than fits); range = filter scale.
export const LENS = { M: 1.15, q0: 0.5, edge: 2.4, range: 32 };
export const KNOB_LENS = { M: 1.25, q0: 0.5, edge: 2.4, range: 32 };
export const SHEET_LENS = { M: 1.3, q0: 0.45, edge: 2.6, range: 32 };

const sizes = {};
export function updateRefractMap(w, h, id = "lg-refract", lens = LENS) {
  if (!canRefract) return;
  w = Math.round(w); h = Math.round(h);
  if (!w || !h || sizes[id] === `${w}x${h}`) return;
  sizes[id] = `${w}x${h}`;
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const ctx = cv.getContext("2d");
  const img = ctx.createImageData(w, h);
  const r = h / 2, cx = w / 2, cy = h / 2;
  const mag = 1 - 1 / lens.M;
  // Distance from the axis on screen (q) -> distance from the axis of what is shown (f)
  const q0 = lens.q0 * r, L = r - q0;
  const p0 = q0 / lens.M, p1 = r - 0.5, m0 = L / lens.M, m1 = lens.edge * L;
  const f = (q) => {
    if (q <= q0) return q / lens.M;
    const u = Math.min(1, (q - q0) / L), u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * m1;
  };
  const enc = (d) => Math.max(0, Math.min(255, Math.round(128 + (d / lens.range) * 255)));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5, py = y + 0.5;
      // Nearest point on the capsule's axis, and the outward normal from it
      const ax = Math.max(r, Math.min(w - r, px));
      const vx = px - ax, vy = py - cy;
      const q = Math.min(r, Math.hypot(vx, vy));
      const k = q > 0 ? (f(q) - q) / q : 1 / lens.M - 1;
      // Uniform magnification along the axis; the lens curve along the normal
      const dx = (cx - ax) * mag + vx * k;
      const dy = vy * k;
      const o = (y * w + x) * 4;
      img.data[o] = enc(dx);
      img.data[o + 1] = enc(dy);
      img.data[o + 2] = 128;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const flt = document.getElementById(id);
  const map = flt.querySelector("feImage");
  map.setAttribute("width", w); map.setAttribute("height", h);
  map.setAttribute("href", cv.toDataURL());
  flt.setAttribute("width", w); flt.setAttribute("height", h);
  flt.querySelector("feDisplacementMap").setAttribute("scale", lens.range);
}
