// One file in a GitHub repository, read and written through the REST contents API.

import { AppError } from "./model.js";

const enc = new TextEncoder();
const dec = new TextDecoder();
const fromB64 = (b) => Uint8Array.from(atob(b.replace(/\n/g, "")), (c) => c.charCodeAt(0));
const toB64 = (u) => { let s = ""; for (const x of u) s += String.fromCharCode(x); return btoa(s); };

export const REPO_RE = /^[\w.-]+\/[\w.-]+$/;
export const PATH_RE = /^[\w.-]+(\/[\w.-]+)*\.json$/;

// sync: { repo: "owner/name", path: "limbo.json", token }
export function githubFile({ repo, path, token }, fetchImpl = globalThis.fetch.bind(globalThis)) {
  const base = `https://api.github.com/repos/${repo}`;
  const url = `${base}/contents/${path.split("/").map(encodeURIComponent).join("/")}`;
  // No cache: GitHub allows caching responses for 60 s, which handed back stale shas.
  const call = (u, opts = {}) => fetchImpl(u, {
    cache: "no-store",
    ...opts,
    headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}`, "X-GitHub-Api-Version": "2022-11-28", ...opts.headers },
  });

  async function canAccess() {
    const r = await call(base);
    if (r.status === 401) throw new AppError("tokenInvalid");
    return r.ok;
  }

  // { text, sha }, or null if the file does not exist yet.
  async function read() {
    const r = await call(url);
    if (r.status === 401) throw new AppError("tokenInvalid");
    if (r.status === 404) {
      if (!(await canAccess())) throw new AppError("noAccess", { repo });
      return null;
    }
    if (r.status === 403) throw new AppError("noAccess", { repo });
    if (!r.ok) throw new AppError("http", { status: r.status });
    const j = await r.json();
    if (typeof j.sha !== "string" || typeof j.content !== "string") throw new AppError("badResponse");
    return { text: dec.decode(fromB64(j.content)), sha: j.sha };
  }

  // Reads the file, transforms it with mutate(text | null) and writes it back as one commit.
  // If another device wrote in between (409 or 422), it reads again and retries.
  async function update(mutate, message) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const cur = await read();
      const next = mutate(cur ? cur.text : null);
      if (cur && next === cur.text) return next;
      const r = await call(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, content: toB64(enc.encode(next)), ...(cur && { sha: cur.sha }) }),
      });
      if (r.ok) return next;
      if (r.status === 409 || r.status === 422) continue;
      if (r.status === 403 || r.status === 404) throw new AppError("noWrite");
      throw new AppError("http", { status: r.status });
    }
    throw new AppError("conflict");
  }

  return { canAccess, read, update };
}
