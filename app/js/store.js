// Where the document lives. Always in this browser; with sync on, the GitHub file is the
// source of truth and this browser keeps a copy for instant start and offline reading.

import { AppError, applyChanges, emptyDoc, normalize, parseDoc, serializeDoc } from "./model.js";
import { githubFile } from "./github.js";
import { localTimeZone } from "./time.js";

const DOC_KEY = "limbo.doc";
const SYNC_KEY = "limbo.sync";
export const DEFAULT_PATH = "limbo.json";

export function createStore(storage = globalThis.localStorage, fetchImpl) {
  const read = (k) => { try { return JSON.parse(storage.getItem(k)); } catch { return null; } };
  const remote = (sync) => githubFile(sync, fetchImpl);

  function loadDoc() {
    try { return normalize(read(DOC_KEY)); } catch { return emptyDoc(localTimeZone()); }
  }
  const saveDoc = (doc) => { storage.setItem(DOC_KEY, JSON.stringify(doc)); return doc; };

  function loadSync() {
    const s = read(SYNC_KEY);
    return s && s.repo && s.token ? { path: DEFAULT_PATH, ...s } : null;
  }

  return {
    loadDoc,
    loadSync,

    // Applies `changes` locally, or on the latest remote copy when sync is on.
    async commit(doc, changes, message) {
      const sync = loadSync();
      const now = new Date().toISOString();
      if (!sync) return saveDoc(applyChanges(doc, changes, now));
      const text = await remote(sync).update((cur) => serializeDoc(applyChanges(cur === null ? doc : parseDoc(cur), changes, now)), message);
      return saveDoc(parseDoc(text));
    },

    // The remote copy, or null when sync is off or the file does not exist.
    async pull() {
      const sync = loadSync();
      if (!sync) return null;
      const cur = await remote(sync).read();
      return cur && saveDoc(parseDoc(cur.text));
    },

    // Turns sync on. An existing remote file replaces the local data; otherwise the local
    // data is uploaded to create it. Returns { doc, created }.
    async connect(sync, doc) {
      const file = remote(sync);
      if (!(await file.canAccess())) throw new AppError("noAccess", { repo: sync.repo });
      const cur = await file.read();
      const next = cur ? parseDoc(cur.text) : parseDoc(await file.update((t) => t ?? serializeDoc(doc), `Create ${sync.path}`));
      storage.setItem(SYNC_KEY, JSON.stringify(sync));
      return { doc: saveDoc(next), created: !cur };
    },

    disconnect() { storage.removeItem(SYNC_KEY); },

    // Replaces all data, here and in the synced file.
    async replace(doc, message) {
      const next = normalize(doc);
      const sync = loadSync();
      if (sync) await remote(sync).update(() => serializeDoc(next), message);
      return saveDoc(next);
    },

    forget() { storage.removeItem(DOC_KEY); storage.removeItem(SYNC_KEY); },
  };
}
