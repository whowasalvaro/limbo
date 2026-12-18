// The account sheet: weekly usage, the 5-hour window, project and reset time.

import { $, cap, esc, state, store, toast, tz } from "./state.js";
import { AppError, EMAIL_RE, FIVE_HOURS, PALETTE, checkBlock, isEmptyChange, initialOf, domainOf, blockedUntil } from "./model.js";
import { clock, formatReset, hm, instantAt, leftText, sameDay } from "./time.js";
import { FEEL, Springs, clamp, resist } from "./motion.js";
import { KNOB_LENS, canRefract, updateRefractMap } from "./lens.js";
import { errorText, strings, t } from "./i18n.js";
import { closeSheet, openSheet } from "./sheet.js";
import { nextDate, render, setDoc, snapshot } from "./views.js";

// An instant -> { day5h: 0 today or 1 tomorrow, at5h: "HH:MM" } for the 5-hour fields.
const when5h = (ms) => ({ day5h: sameDay(tz(), ms, Date.now()) ? 0 : 1, at5h: hm(tz(), ms) });

export function openAccount(email, from = null) {
  const a = email ? snapshot().find((x) => x.email === email) : null;
  if (email && !a) return;
  const soon = Date.now() + FIVE_HOURS * 1000;
  if (a) {
    const b5 = blockedUntil(a, Date.now());
    state.draft = { isNew: false, orig: a, email: a.email, day: a.day, time: a.time, project: a.project || "",
      color: a.color, removed: false, pct: a.use ? a.use.pct : 0, hasPct: !!a.use, pctDirty: false,
      b5: !!b5, ...when5h(b5 || soon), b5Dirty: false };
  } else {
    state.draft = { isNew: true, email: "", day: 0, time: "00:00", project: "",
      color: PALETTE[state.accounts.length % PALETTE.length], removed: false, pct: 0, hasPct: false, pctDirty: false,
      b5: false, ...when5h(soon), b5Dirty: false };
  }
  $("sheet-title").textContent = a ? domainOf(a.email) : t("sheet.new");
  renderDraft();
  renderDraftLive(clock(tz()));

  // On touch screens the email field is not focused: the keyboard would open mid-animation.
  const mail = state.draft.isNew && matchMedia("(pointer: fine)").matches;
  openSheet($("sheet"), { from, focus: mail ? $("sheet-body").querySelector('[data-f="email"]') : $("sheet") });
}

function renderDraft() {
  const f = state.draft;
  const body = $("sheet-body");
  const days = strings().days;
  body.classList.toggle("removing", f.removed);
  body.innerHTML = `
    <div class="account-top editable" style="--c:${f.color}">
      <span class="icon" aria-hidden="true">${f.isNew ? "+" : esc(initialOf(f.email))}</span>
      <p class="account-email">${esc(f.isNew ? t("sheet.new") : f.email)}</p>
      <p class="account-when" id="account-when">${f.isNew ? esc(t("sheet.newHint")) : ""}</p>
      ${f.isNew ? "" : `<span class="account-left" id="account-left"></span>`}
    </div>

    <h3 class="section-title">${esc(t("sheet.weekly"))}</h3>
    <div class="group editable">
      <div class="slider-row" id="account-slider" style="--c:${f.color};--p:${f.pct}">
        <div class="slider-top">
          <span class="slider-name">${esc(t("sheet.weeklyLimit"))}</span>
          <output class="slider-val" id="account-val">${f.hasPct || f.pctDirty ? `${f.pct} %` : "—"}</output>
        </div>
        <div class="slider">
          <span class="rail" aria-hidden="true"></span>
          <span class="fill" aria-hidden="true"></span>
          <input type="range" min="0" max="100" step="1" value="${f.pct}" id="account-pct" aria-label="${esc(t("sheet.weeklyAria"))}">
          <span class="knob" aria-hidden="true"></span>
        </div>
      </div>
    </div>
    <p class="section-foot">${esc(t("sheet.weeklyFoot"))}</p>

    <h3 class="section-title">${esc(t("sheet.fiveHour"))}</h3>
    <div class="group form editable">
      <label class="field-row"><span>${esc(t("sheet.fiveHourHit"))}</span><input type="checkbox" class="switch" role="switch" id="account-5h"${f.b5 ? " checked" : ""}></label>
      <div class="field-row" id="account-5h-row"${f.b5 ? "" : " hidden"}><span>${esc(t("sheet.fiveHourReset"))}</span>
        <span class="reset-ctl">
          <select class="pill" id="account-5h-day" aria-label="${esc(t("sheet.fiveHourDay"))}">
            <option value="0"${f.day5h ? "" : " selected"}>${esc(t("sheet.today"))}</option><option value="1"${f.day5h ? " selected" : ""}>${esc(t("sheet.tomorrow"))}</option>
          </select>
          <input class="pill" type="time" id="account-5h-time" value="${f.at5h}" aria-label="${esc(t("sheet.fiveHourTime"))}">
        </span>
      </div>
    </div>
    <p class="section-foot">${esc(t("sheet.fiveHourFoot", { tz: tz() }))}</p>

    <h3 class="section-title">${esc(t("sheet.account"))}</h3>
    <div class="group form editable">
      ${f.isNew ? `<label class="field-row"><span>${esc(t("sheet.email"))}</span><input class="field bare" type="email" data-f="email" value="${esc(f.email)}" placeholder="name@example.com" autocomplete="off" spellcheck="false" autocapitalize="off"></label>` : ""}
      <label class="field-row"><span>${esc(t("sheet.project"))}</span><input class="field bare" data-f="project" value="${esc(f.project)}" placeholder="${esc(t("sheet.noProject"))}" spellcheck="false"></label>
      <div class="field-row"><span>${esc(t("sheet.reset"))}</span>
        <span class="reset-ctl">
          <select class="pill" data-f="day" aria-label="${esc(t("sheet.resetDay"))}">${days.map((d, i) => `<option value="${i}"${i === f.day ? " selected" : ""}>${esc(cap(d))}</option>`).join("")}</select>
          <input class="pill" type="time" data-f="time" value="${esc(f.time)}" aria-label="${esc(t("sheet.resetTime"))}">
        </span>
      </div>
    </div>
    <p class="section-foot">${esc(t("sheet.resetFoot", { tz: tz() }))}</p>

    ${f.isNew ? "" : `
    <div class="group">
      <button type="button" class="row-btn danger" id="account-remove">${esc(t(f.removed ? "sheet.undoRemove" : "sheet.remove"))}</button>
    </div>
    <p class="section-foot">${esc(t(f.removed ? "sheet.removeFoot" : "sheet.applyFoot"))}</p>`}`;
}

// The sheet's countdown, every second.
export function renderDraftLive(now) {
  const el = $("account-when");
  if (!el || !state.draft || state.draft.isNew) return;
  const a = snapshot(now).find((x) => x.email === state.draft.email);
  if (!a) return;
  el.textContent = nextDate(a);
  $("account-left").textContent = t("sheet.resetIn", { left: leftText(a.left) });
}

// The pending change set, or an AppError naming what is missing.
function draftChanges() {
  const f = state.draft;
  const ch = { add: [], edit: [], remove: [], usage: {} };
  const row = { email: f.email, reset: formatReset(f.day, f.time), project: f.project || null };
  if (f.removed) { ch.remove.push(f.email); return ch; }
  if (f.isNew) {
    if (!f.email) throw new AppError("emailMissing");
    if (!EMAIL_RE.test(f.email)) throw new AppError("emailInvalid", { email: f.email });
    if (state.accounts.some((a) => a.email.toLowerCase() === f.email.toLowerCase())) throw new AppError("emailTaken", { email: f.email });
  }
  if (!/^\d{2}:\d{2}$/.test(f.time)) throw new AppError("timeMissing");
  if (f.isNew) ch.add.push(row);
  else if (f.orig.day !== f.day || f.orig.time !== f.time || (f.orig.project || "") !== (f.project || "")) ch.edit.push(row);

  const u = {};
  if (f.pctDirty) u.pct = f.pct;
  if (f.b5Dirty) u.until5h = f.b5 ? checkBlock(instantAt(f.day5h, f.at5h, clock(tz())), Date.now()) : null;
  if (Object.keys(u).length) ch.usage[f.email] = u;
  return ch;
}

function commitMessage(ch) {
  const parts = [];
  if (ch.add.length) parts.push(`Add ${ch.add.map((a) => a.email).join(", ")}`);
  if (ch.remove.length) parts.push(`Remove ${ch.remove.join(", ")}`);
  if (ch.edit.length) parts.push(`Edit ${ch.edit.map((a) => a.email).join(", ")}`);
  const used = Object.keys(ch.usage);
  if (used.length) parts.push(`Update usage of ${used.join(", ")}`);
  return parts.join("; ");
}

async function save() {
  if (!state.draft) return;
  const btn = $("sheet-save");
  let ch;
  try { ch = draftChanges(); } catch (ex) { toast(errorText(ex)); return; }
  if (isEmptyChange(ch)) { closeSheet(); return; }

  btn.disabled = true; btn.classList.add("busy"); btn.setAttribute("aria-label", t("saving"));
  try {
    setDoc(await store.commit(state.doc, ch, commitMessage(ch)));
    render();                                  // before closing, so the sheet returns to the updated row
    closeSheet();
    toast(t(ch.remove.length ? "toast.removed" : ch.add.length ? "toast.added" : "toast.saved"));
  } catch (ex) {
    console.error("Save:", ex);
    toast(errorText(ex));
  } finally {
    btn.disabled = false; btn.classList.remove("busy"); btn.setAttribute("aria-label", t("save"));
  }
}

// Slider knob. The gesture belongs to this code, not to the native input: with the pointer
// captured, the value comes from the horizontal position only, so the finger can leave the
// track and keep moving (Safari's native slider stopped following it). The input stays for
// keyboard and screen readers. While dragged, the knob is real glass refracting the track.
let knobDrag = null;
let knobMove = null;             // { wrap, s, sx, sy }: knob springs (position, lift, stretch)
function knobSprings(wrap, value) {
  const row = wrap.closest(".slider-row"), knob = wrap.querySelector(".knob");
  const lens = $("lg-refract-knob").querySelector("feDisplacementMap");
  return new Springs({
    p: { x: value, response: 0.12, damping: 0.9 },
    lift: { response: 0.3, damping: 0.84 },
    st: { response: 0.28, damping: FEEL.knob.wobble },
    px: {}, py: {},                // the finger's pull off the track, in knob widths and heights
  }, ({ p, lift, st, px, py }) => {
    st.to = resist(Math.abs(p.v) * 0.0009, FEEL.knob.stretch);
    const l = lift.x, L = clamp(l, 0, 1);
    row.style.setProperty("--p", clamp(p.x, 0, 100).toFixed(2));
    const lx = px.x * knobMove.sx, ly = py.x * knobMove.sy;
    knob.style.transform = `translate(${(px.x * 50).toFixed(2)}%, ${(py.x * 50).toFixed(2)}%) `
      + `scale(${(1 + FEEL.knob.w * l + st.x + lx - ly * 0.25).toFixed(4)}, ${(1 + FEEL.knob.h * l - st.x * 0.4 + ly - lx * 0.4).toFixed(4)})`;
    knob.style.setProperty("--lift", L.toFixed(3));
    const v = clamp(p.v / 250, -1, 1);
    knob.style.setProperty("--ha", `${(-50 + v * 45).toFixed(1)}deg`);
    knob.style.setProperty("--hv", Math.abs(v).toFixed(2));
    if (canRefract) lens.setAttribute("scale", (KNOB_LENS.range * L).toFixed(1));
    wrap.classList.toggle("dragging", lift.to > 0 || L > 0.25);
  });
}
function setSliderFrom(e) {
  const d = knobDrag, span = Math.max(1, d.rect.width - d.kw), x = e.clientX - d.rect.left - d.grab;
  const pct = clamp(x / span, 0, 1) * 100;
  knobMove.s.to("p", pct);       // the knob moves continuously; the value in steps of 1
  // Past either end (or above and below) it stretches toward the finger.
  const ox = (x - clamp(x, 0, span)) / d.kw, dy = (e.clientY - d.mid) / d.kh, oy = dy - clamp(dy, -0.5, 0.5);
  if (ox) knobMove.sx = Math.sign(ox);
  if (oy) knobMove.sy = Math.sign(oy);
  knobMove.s.to("px", resist(ox, FEEL.knob.pullX), { response: 0.13, damping: 0.86 });
  knobMove.s.to("py", resist(oy, FEEL.knob.pullY), { response: 0.13, damping: 0.86 });
  const v = Math.round(pct);
  if (v !== Number(d.inp.value)) {
    d.inp.value = v;
    d.inp.dispatchEvent(new Event("input", { bubbles: true }));
  }
}
function endKnobDrag(e) {
  if (!knobDrag || (e && e.pointerId !== undefined && e.pointerId !== knobDrag.id)) return;
  knobMove.s.to("p", Number(knobDrag.inp.value));
  knobMove.s.to("lift", 0);
  for (const k of ["px", "py"]) knobMove.s.to(k, 0, { response: 0.38, damping: FEEL.release });
  knobDrag = null;
}

export function initAccount() {
  const body = $("sheet-body");
  body.addEventListener("input", (e) => {
    const f = state.draft;
    if (!f) return;
    const el = e.target;
    if (el.id === "account-pct") {
      f.pct = Number(el.value);
      f.pctDirty = true;
      if (!knobDrag) { knobMove = null; $("account-slider").style.setProperty("--p", el.value); }   // keyboard
      $("account-val").textContent = `${el.value} %`;
      return;
    }
    if (el.id === "account-5h") {
      f.b5 = el.checked; f.b5Dirty = true;
      $("account-5h-row").hidden = !el.checked;
      return;
    }
    if (el.id === "account-5h-time") { f.at5h = el.value; f.b5Dirty = true; return; }
    if (el.id === "account-5h-day") { f.day5h = Number(el.value); f.b5Dirty = true; return; }
    const field = el.dataset.f;
    if (!field) return;
    f[field] = field === "day" ? Number(el.value) : el.value.trim();
    if (field === "email") body.querySelector(".account-email").textContent = f.email || t("sheet.new");
  });

  body.addEventListener("click", (e) => {
    if (e.target.matches('input[type="time"]')) { try { e.target.showPicker(); } catch { /* no native picker */ } return; }
    if (!e.target.closest("#account-remove")) return;
    state.draft.removed = !state.draft.removed;
    renderDraft();
    renderDraftLive(clock(tz()));
    $("account-remove").focus();
  });

  body.addEventListener("pointerdown", (e) => {
    const wrap = e.target.closest(".slider");
    if (!wrap || e.button !== 0) return;
    e.preventDefault();
    const inp = wrap.querySelector('input[type="range"]'), knob = wrap.querySelector(".knob");
    const rect = wrap.getBoundingClientRect(), kw = knob.offsetWidth;
    const kx = rect.left + knob.offsetLeft;
    // Grabbing the knob keeps the grab point (no jump); touching the track sends the knob there.
    const onKnob = e.clientX >= kx - 8 && e.clientX <= kx + kw + 8;
    const grab = onKnob ? e.clientX - kx : kw / 2;
    try { wrap.setPointerCapture(e.pointerId); } catch { /* pointer already released */ }
    inp.focus({ preventScroll: true });
    updateRefractMap(kw, knob.offsetHeight, "lg-refract-knob", KNOB_LENS);
    if (knobMove?.wrap !== wrap) knobMove = { wrap, sx: 1, sy: 1, s: knobSprings(wrap, Number(inp.value)) };
    knobMove.s.to("lift", 1);
    knobDrag = { id: e.pointerId, inp, rect, kw, kh: knob.offsetHeight, mid: rect.top + rect.height / 2, grab };
    setSliderFrom(e);
  });
  body.addEventListener("pointermove", (e) => {
    if (knobDrag && e.pointerId === knobDrag.id) setSliderFrom(e);
  });
  // On iOS, keep the native slider and the sheet's scroll from taking over the touch.
  body.addEventListener("touchstart", (e) => {
    if (e.target.closest(".slider")) e.preventDefault();
  }, { passive: false });
  addEventListener("pointerup", endKnobDrag);
  addEventListener("pointercancel", endKnobDrag);

  $("sheet-save").addEventListener("click", save);
}
