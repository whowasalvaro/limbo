# GitHub sync

## Sub-features

- Connect: validates `owner/name`, a `.json` path and a token, then adopts the remote file or creates it from local data.
- With sync on, every save is one commit; conflicts retry on the newer file.
- The app pulls the file on load, every 5 minutes, and when the tab becomes visible.
- Turn off sync keeps the local data.

## How to get to it (user POV)

**Settings → Sync your devices**, or **Sync your devices** on the welcome screen.

## Driving it with a browser tool

Logic and error paths are covered without network by `node --test test/sync.test.js`, which fakes the contents API. Run it first.

An end-to-end run needs a private test repository and a fine-grained token from the user. Never use the user's real data repository, and never create a repository or token yourself.

1. Fill `#sync-repo`, `#sync-path` and `#sync-token`; click `#sync-connect`.
2. Evidence: the toast ("Created … in …" or "Synced with …"), `localStorage["limbo.sync"]` present, and the file's latest commit on GitHub.
3. Save a usage change; the file gains one commit whose message names the account.
4. Bad token: the toast reads "The token is not valid or has expired." and `limbo.sync` stays absent.

## Gotchas

- If no test repository and token are available, report this feature as not verified end to end and say which unit tests covered it.
