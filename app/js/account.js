// The account sheet: service, reset schedule, usage, temporary limit and project.

import { $, cap, esc, state, store, toast, tz } from "./state.js";
import { AppError, EMAIL_RE, PALETTE, SERVICES, blockedUntil, checkBlock, idOf, initialOf, isEmptyChange, labelOf } from "./model.js";
import { CADENCES, clock, formatReset, hm, instantAt, leftText, sameDay } from "./time.js";
import { FEEL, Springs, clamp, resist } from "./motion.js";
import { KNOB_LENS, canRefract, updateRefractMap } from "./lens.js";
import { errorText, strings, t } from "./i18n.js";
import { closeSheet, openSheet } from "./sheet.js";
import { nextDate, render, setDoc, snapshot } from "./views.js";

// An instant -> { blockDay: 0 today or 1 tomorrow, blockAt: "HH:MM" } for the temporary-limit fields.
const whenBack = (ms) => ({ blockDay: sameDay(tz(), ms, Date.now()) ? 0 : 1, blockAt: hm(tz(), ms) });

export function openAccount(id, from = null) {
  const a = id ? snapshot().find((x) => x.id === id) : null;
  if (id && !a) return;
  const later = Date.now() + 3 * 3600e3;
  if (a) {
    const b = blockedUntil(a, Date.now());
    state.draft = { isNew: false, orig: a, email: a.email, service: a.service || "", cadence: a.cadence,
      wday: a.cadence === "weekly" ? a.day : 0, mday: a.cadence === "monthly" ? a.day : 1, time: a.time, project: a.project || "",
      color: a.color, removed: false, pct: a.use ? a.use.pct : 0, hasPct: !!a.use, pctDirty: false,
      blocked: !!b, ...whenBack(b || later), blockDirty: false };
  } else {
    state.draft = { isNew: true, email: "", service: "", cadence: "weekly", wday: 0, mday: 1, time: "00:00", project: "",
      color: PALETTE[state.accounts.length % PALETTE.length], removed: false, pct: 0, hasPct: false, pctDirty: false,
      blocked: false, ...whenBack(later), blockDirty: false };
  }
  $("sheet-title").textContent = a ? labelOf(a) : t("sheet.new");
  renderDraft();
  renderDraftLive(clock(tz()));

  // On touch screens the email field is not focused: the keyboard would open mid-animation.
  const mail = state.draft.isNew && matchMedia("(pointer: fine)").matches;
  openSheet($("sheet"), { from, focus: mail ? $("sheet-body").querySelector('[data-f="email"]') : $("sheet") });
}

const option = (value, label, selected) => `<option value="${value}"${selected ? " selected" : ""}>${esc(label)}</option>`;

function renderDraft() {
  const f = state.draft;
  const body = $("sheet-body");
  const days = strings().days;
  body.classList.toggle("removing", f.removed);
  body.innerHTML = `
    <div class="account-top editable" style="--c:${f.color}">
      <span class="icon" aria-hidden="true">${f.isNew ? "+" : esc(initialOf(f.orig))}</span>
      <p class="account-email">${esc(f.isNew ? t("sheet.new") : f.email)}</p>
      <p class="account-when" id="account-when">${f.isNew ? esc(t("sheet.newHint")) : ""}</p>
      ${f.isNew ? "" : `<span class="account-left" id="account-left"></span>`}
    </div>

    <h3 class="section-title">${esc(t("sheet.usage"))}</h3>
    <div class="group editable">
      <div class="slider-row" id="account-slider" style="--c:${f.color};--p:${f.pct}">
        <div class="slider-top">
          <span class="slider-name">${esc(t("sheet.usageLimit"))}</span>
          <output class="slider-val" id="account-val">${f.hasPct || f.pctDirty ? `${f.pct} %` : "—"}</output>
        </div>
        <div class="slider">
          <span class="rail" aria-hidden="true"></span>
          <span class="fill" aria-hidden="true"></span>
          <input type="range" min="0" max="100" step="1" value="${f.pct}" id="account-pct" aria-label="${esc(t("sheet.usageAria"))}">
          <span class="knob" aria-hidden="true"></span>
        </div>
      </div>
    </div>
    <p class="section-foot">${esc(t("sheet.usageFoot"))}</p>

    <h3 class="section-title">${esc(t("sheet.block"))}</h3>
    <div class="group form editable">
      <label class="field-row"><span>${esc(t("sheet.blockHit"))}</span><input type="checkbox" class="switch" role="switch" id="account-block"${f.blocked ? " checked" : ""}></label>
      <div class="field-row" id="account-block-row"${f.blocked ? "" : " hidden"}><span>${esc(t("sheet.blockBack"))}</span>
        <span class="reset-ctl">
          <select class="pill" id="account-block-day" aria-label="${esc(t("sheet.blockDay"))}">
            ${option(0, t("sheet.today"), !f.blockDay)}${option(1, t("sheet.tomorrow"), f.blockDay)}
          </select>
          <input class="pill" type="time" id="account-block-time" value="${f.blockAt}" aria-label="${esc(t("sheet.blockTime"))}">
        </span>
      </div>
    </div>
    <p class="section-foot">${esc(t("sheet.blockFoot", { tz: tz() }))}</p>

    <h3 class="section-title">${esc(t("sheet.account"))}</h3>
    <div class="group form editable">
      ${f.isNew ? `<label class="field-row"><span>${esc(t("sheet.email"))}</span><input class="field bare" type="email" data-f="email" value="${esc(f.email)}" placeholder="name@example.com" autocomplete="off" spellcheck="false" autocapitalize="off"></label>` : ""}
      <label class="field-row"><span>${esc(t("sheet.service"))}</span><input class="field bare" data-f="service" list="service-list" value="${esc(f.service)}" placeholder="${esc(t("sheet.servicePlaceholder"))}" autocomplete="off" spellcheck="false"></label>
      <label class="field-row"><span>${esc(t("sheet.project"))}</span><input class="field bare" data-f="project" value="${esc(f.project)}" placeholder="${esc(t("sheet.noProject"))}" spellcheck="false"></label>
      <label class="field-row"><span>${esc(t("sheet.repeats"))}</span>
        <select class="pill" data-f="cadence" aria-label="${esc(t("sheet.repeats"))}">${CADENCES.map((c) => option(c, t(`cadence.${c}`), c === f.cadence)).join("")}</select>
      </label>
      <div class="field-row"><span>${esc(t("sheet.reset"))}</span>
        <span class="reset-ctl">
          <select class="pill" data-f="wday" aria-label="${esc(t("sheet.resetDay"))}"${f.cadence === "weekly" ? "" : " hidden"}>${days.map((d, i) => option(i, cap(d), i === f.wday)).join("")}</select>
          <select class="pill" data-f="mday" aria-label="${esc(t("sheet.monthDay"))}"${f.cadence === "monthly" ? "" : " hidden"}>${Array.from({ length: 31 }, (_, i) => option(i + 1, t("sheet.dayN", { n: i + 1 }), i + 1 === f.mday)).join("")}</select>
          <input class="pill" type="time" data-f="time" value="${esc(f.time)}" aria-label="${esc(t("sheet.resetTime"))}">
        </span>
      </div>
    </div>
    <datalist id="service-list">${SERVICES.map((x) => `<option value="${esc(x)}">`).join("")}</datalist>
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
  const a = snapshot(now).find((x) => x.id === state.draft.orig.id);
  if (!a) return;
  el.textContent = nextDate(a);
  $("account-left").textContent = t("sheet.resetIn", { left: leftText(a.left) });
}

// The pending change set, or an AppError naming what is missing.
function draftChanges() {
  const f = state.draft;
  const ch = { add: [], edit: [], remove: [], usage: {} };
  if (f.removed) { ch.remove.push(f.orig.id); return ch; }
  if (f.isNew) {
    if (!f.email) throw new AppError("emailMissing");
    if (!EMAIL_RE.test(f.email)) throw new AppError("emailInvalid", { email: f.email });
  }
  if (!/^\d{2}:\d{2}$/.test(f.time)) throw new AppError("timeMissing");
  const day = f.cadence === "weekly" ? f.wday : f.cadence === "monthly" ? f.mday : null;
  const row = { email: f.email, service: f.service || null, reset: formatReset({ cadence: f.cadence, day, time: f.time }), project: f.project || null };
  const id = idOf(row);
  if (state.accounts.some((a) => a.id === id && a.id !== f.orig?.id)) throw new AppError("accountTaken", { email: f.email, service: labelOf(row) });
  if (f.isNew) ch.add.push(row);
  else if (id !== f.orig.id || row.reset !== f.orig.reset || row.project !== (f.orig.project || null)) ch.edit.push({ id: f.orig.id, ...row });

  const u = {};
  if (f.pctDirty) u.pct = f.pct;
  if (f.blockDirty) u.blockedUntil = f.blocked ? checkBlock(instantAt(f.blockDay, f.blockAt, clock(tz())), Date.now()) : null;
  if (Object.keys(u).length) ch.usage[id] = u;
  return ch;
}

function commitMessage(ch) {
  const name = (r) => (r.service ? `${r.service} ${r.email}` : r.email);
  const parts = [];
  if (ch.add.length) parts.push(`Add ${ch.add.map(name).join(", ")}`);
  if (ch.remove.length) parts.push(`Remove ${ch.remove.map((id) => id.replace("|", " ").trim()).join(", ")}`);
  if (ch.edit.length) parts.push(`Edit ${ch.edit.map(name).join(", ")}`);
  const used = Object.keys(ch.usage);
  if (used.length) parts.push(`Update usage of ${used.map((id) => id.replace("|", " ").trim()).join(", ")}`);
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
    if (el.id === "account-block") {
      f.blocked = el.checked; f.blockDirty = true;
      $("account-block-row").hidden = !el.checked;
      return;
    }
    if (el.id === "account-block-time") { f.blockAt = el.value; f.blockDirty = true; return; }
    if (el.id === "account-block-day") { f.blockDay = Number(el.value); f.blockDirty = true; return; }
    const field = el.dataset.f;
    if (!field) return;
    f[field] = field === "wday" || field === "mday" ? Number(el.value) : el.value.trim();
    if (field === "email") body.querySelector(".account-email").textContent = f.email || t("sheet.new");
    if (field === "cadence") {
      body.querySelector('[data-f="wday"]').hidden = f.cadence !== "weekly";
      body.querySelector('[data-f="mday"]').hidden = f.cadence !== "monthly";
    }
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
