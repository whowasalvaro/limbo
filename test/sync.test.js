// The GitHub file and the store, against an in-memory fake of the contents API.

import { test } from "node:test";
import assert from "node:assert/strict";
import { githubFile } from "../app/js/github.js";
import { createStore } from "../app/js/store.js";
import { normalize, serializeDoc } from "../app/js/model.js";

const b64 = (s) => Buffer.from(s, "utf8").toString("base64");
const unb64 = (s) => Buffer.from(s, "base64").toString("utf8");

// A repository with one optional file. `conflicts` makes that many PUTs fail with 409 after
// another writer changed the file.
function fakeGitHub({ text = null, token = "good", writable = true, conflicts = 0 } = {}) {
  const repo = { text, sha: text === null ? null : "s0", n: 0, puts: [] };
  const res = (status, body) => ({ status, ok: status >= 200 && status < 300, json: async () => body });
  const fetch = async (url, opts = {}) => {
    if (opts.headers.Authorization !== `Bearer ${token}`) return res(401, {});
    if (url === "https://api.github.com/repos/me/data") return res(200, {});
    if (!url.startsWith("https://api.github.com/repos/me/data/contents/")) return res(404, {});
    if (!opts.method) return repo.text === null ? res(404, {}) : res(200, { sha: repo.sha, content: b64(repo.text) });
    const body = JSON.parse(opts.body);
    repo.puts.push(body);
    if (!writable) return res(403, {});
    if (conflicts-- > 0) { repo.sha = `other${repo.n++}`; return res(409, {}); }
    if ((body.sha ?? null) !== repo.sha) return res(422, {});
    repo.text = unb64(body.content);
    repo.sha = `s${++repo.n}`;
    return res(200, {});
  };
  return { repo, fetch };
}

const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};

const sync = { repo: "me/data", path: "limbo.json", token: "good" };
const docA = normalize({ version: 2, timeZone: "UTC", accounts: [{ email: "a@x.io", service: "Claude", reset: "Mon 10:00" }] });

test("read returns null for a missing file and the text otherwise", async () => {
  assert.equal(await githubFile(sync, fakeGitHub().fetch).read(), null);
  const { fetch } = fakeGitHub({ text: "ñ\n" });
  assert.deepEqual(await githubFile(sync, fetch).read(), { text: "ñ\n", sha: "s0" });
});

test("update retries on a write conflict and keeps the other writer's change", async () => {
  const gh = fakeGitHub({ text: "1", conflicts: 2 });
  const out = await githubFile(sync, gh.fetch).update((t) => `${t}+1`, "msg");
  assert.equal(out, "1+1");
  assert.equal(gh.repo.text, "1+1");
  assert.equal(gh.repo.puts.length, 3);
});

test("errors carry codes the UI can translate", async () => {
  await assert.rejects(githubFile({ ...sync, token: "bad" }, fakeGitHub().fetch).read(), (e) => e.code === "tokenInvalid");
  await assert.rejects(githubFile({ ...sync, repo: "me/other" }, fakeGitHub().fetch).read(), (e) => e.code === "noAccess");
  await assert.rejects(githubFile(sync, fakeGitHub({ text: "x", writable: false }).fetch).update(() => "y", "m"), (e) => e.code === "noWrite");
  await assert.rejects(githubFile(sync, fakeGitHub({ text: "x", conflicts: 9 }).fetch).update((t) => `${t}!`, "m"), (e) => e.code === "conflict");
});

test("without sync, commit saves in local storage only", async () => {
  const gh = fakeGitHub();
  const storage = memory();
  const store = createStore(storage, gh.fetch);
  const doc = await store.commit(docA, { usage: { "claude|a@x.io": { pct: 30 } } }, "m");
  assert.equal(doc.accounts[0].usage.pct, 30);
  assert.deepEqual(store.loadDoc(), doc);
  assert.equal(gh.repo.puts.length, 0);
});

test("connect uploads local data when the file does not exist", async () => {
  const gh = fakeGitHub();
  const store = createStore(memory(), gh.fetch);
  const { doc, created } = await store.connect(sync, docA);
  assert.ok(created);
  assert.deepEqual(doc, docA);
  assert.equal(gh.repo.text, serializeDoc(docA));
});

test("connect adopts an existing remote file, then commits go to it", async () => {
  const remote = normalize({ version: 2, timeZone: "Europe/Madrid", accounts: [{ email: "r@x.io", reset: "Tue 09:00" }] });
  const gh = fakeGitHub({ text: serializeDoc(remote) });
  const store = createStore(memory(), gh.fetch);
  const { doc, created } = await store.connect(sync, docA);
  assert.ok(!created);
  assert.deepEqual(doc, remote);
  const next = await store.commit(doc, { add: [{ email: "n@x.io", reset: "Sun 23:00" }] }, "Add n@x.io");
  assert.deepEqual(next.accounts.map((a) => a.email), ["r@x.io", "n@x.io"]);
  assert.equal(gh.repo.puts.at(-1).message, "Add n@x.io");
  assert.deepEqual(JSON.parse(gh.repo.text), next);
});

test("a failed connect leaves sync off", async () => {
  const store = createStore(memory(), fakeGitHub().fetch);
  await assert.rejects(store.connect({ ...sync, token: "bad" }, docA), (e) => e.code === "tokenInvalid");
  assert.equal(store.loadSync(), null);
});
