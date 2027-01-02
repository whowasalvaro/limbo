// Settings sheet: the list of accounts, GitHub sync, time zone, language and backups.

import { $, esc, state, store, toast } from "./state.js";
import { AppError, emptyDoc, parseDoc, serializeDoc } from "./model.js";
import { PATH_RE, REPO_RE } from "./github.js";
import { DEFAULT_PATH } from "./store.js";
import { LANGS, errorText, langPref, setLang, t, translate } from "./i18n.js";
import { localTimeZone } from "./time.js";
import { openSheet } from "./sheet.js";
import { accountList, invalidate, render, setDoc } from "./views.js";

const zones = () => {
  const list = Intl.supportedValuesOf?.("timeZone") ?? [];
  return [...new Set([...list, state.doc.timeZone, localTimeZone()])].sort();
};

export function syncSettings() {
  $("accounts").hidden = !state.accounts.length;
  $("account-list").innerHTML = accountList();

  const sync = store.loadSync();
  $("sync-repo").value = sync?.repo ?? "";
  $("sync-path").value = sync?.path ?? "";
  $("sync-path").placeholder = DEFAULT_PATH;
  $("sync-token").value = "";
  $("sync-token").placeholder = sync ? t("settings.tokenSaved") : "github_pat_…";
  $("sync-disconnect").hidden = !sync;
  const status = $("sync-status");
  status.classList.remove("error");
  status.innerHTML = sync ? t("settings.syncOn", { repo: esc(sync.repo), path: esc(sync.path) }) : t("settings.syncFoot");

  $("set-tz").innerHTML = zones().map((z) => `<option${z === state.doc.timeZone ? " selected" : ""}>${esc(z)}</option>`).join("");
  const pref = langPref();
  $("set-lang").innerHTML = [["auto", t("settings.languageAuto")], ...Object.entries(LANGS)]
    .map(([v, label]) => `<option value="${v}"${v === pref ? " selected" : ""}>${esc(label)}</option>`).join("");
}

export function openSettings(from = $("settings-btn")) {
  syncSettings();
  openSheet($("settings"), { from });
}

async function connect() {
  const btn = $("sync-connect");
  const repo = $("sync-repo").value.trim().replace(/^https:\/\/github\.com\//, "").replace(/\.git$/, "");
  const path = $("sync-path").value.trim() || DEFAULT_PATH;
  const token = $("sync-token").value.trim() || store.loadSync()?.token || "";
  try {
    if (!REPO_RE.test(repo)) throw new AppError("repoInvalid");
    if (!PATH_RE.test(path)) throw new AppError("pathInvalid");
    if (!token) throw new AppError("tokenMissing");
    btn.disabled = true;
    const { doc, created } = await store.connect({ repo, path, token }, state.doc);
    setDoc(doc);
    render();
    syncSettings();
    toast(t(created ? "toast.created" : "toast.synced", { repo, path }));
  } catch (ex) {
    $("sync-status").classList.add("error");
    toast(errorText(ex));
  } finally {
    btn.disabled = false;
  }
}

async function changeTimeZone(timeZone) {
  try {
    setDoc(await store.commit(state.doc, { timeZone }, `Set time zone to ${timeZone}`));
    render();
  } catch (ex) {
    toast(errorText(ex));
    syncSettings();
  }
}

function download() {
  const blob = new Blob([serializeDoc(state.doc)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `limbo-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(t("toast.exported"));
}

async function restore(file) {
  try {
    const doc = parseDoc(await file.text());
    if (!confirm(t("settings.importConfirm"))) return;
    setDoc(await store.replace(doc, "Restore backup"));
    render();
    syncSettings();
    toast(t("toast.imported"));
  } catch (ex) {
    toast(errorText(ex));
  }
}

export function initSettings() {
  $("sync-connect").addEventListener("click", connect);
  $("sync-token").addEventListener("keydown", (e) => { if (e.key === "Enter") connect(); });
  $("sync-disconnect").addEventListener("click", () => {
    store.disconnect();
    syncSettings();
    toast(t("toast.disconnected"));
  });
  $("set-tz").addEventListener("change", (e) => changeTimeZone(e.target.value));
  $("set-lang").addEventListener("change", (e) => {
    setLang(e.target.value);
    translate();
    invalidate();
    syncSettings();
    render();
  });
  $("data-export").addEventListener("click", download);
  $("data-import").addEventListener("click", () => $("import-file").click());
  $("import-file").addEventListener("change", (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (file) restore(file);
  });
  $("data-forget").addEventListener("click", () => {
    if (!confirm(t("settings.forgetConfirm"))) return;
    store.forget();
    setDoc(emptyDoc(localTimeZone()));
    render();
    syncSettings();
    toast(t("toast.forgotten"));
  });
}
