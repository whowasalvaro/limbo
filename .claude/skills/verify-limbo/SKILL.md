---
name: verify-limbo
description: Launch the Limbo web app on its own port, drive it in a browser like a user, and capture evidence. Use before calling any user-visible change to Limbo done, or to reproduce a UI bug.
---

# Verify Limbo

Limbo is a static web app (`app/`) with no backend. A user touches one surface: the page in a browser. All state lives in that origin's `localStorage`, plus an optional JSON file on GitHub.

## Launch

Use port 8799, not 8765. `localStorage` is per origin, so a separate port keeps your runs away from the user's own data on `localhost:8765`.

```sh
PORT=8799 npm start            # PowerShell: $env:PORT=8799; npm start
```

Run it in the background and keep its process id. It is ready when it prints `Limbo on http://localhost:8799`. There is no data dir, migration or seed step: an empty origin shows the welcome screen.

In the Claude desktop app you can use `preview_start` with a `.claude/launch.json` entry that runs `node scripts/serve.js` with `PORT=8799` instead.

## Doctor

Run this first, and again whenever the page looks wrong:

```sh
node .claude/skills/verify-limbo/doctor.js 8799
```

It fails unless the port serves Limbo and the served `main.js`, `model.js` and `style.css` match this checkout. Then check the browser console: it must have no errors. A Content Security Policy violation there means new code reaches a host or inline script it may not.

## Drive

Use any browser tool that can click, type, run JavaScript in the page and take screenshots.

- Stable handles: element ids (`hero`, `hero-title`, `hero-time`, `hero-when`, `hero-used`, `edit-btn`, `show-next`, `add-btn`, `settings-btn`, `sheet-save`, `account-pct`, `account-5h`, `account-5h-day`, `account-5h-time`, `sync-repo`, `sync-path`, `sync-token`, `sync-connect`, `set-tz`, `set-lang`), `data-f="email|service|project|cadence|wday|mday|time"` on account fields, `data-id="<service>|<email>"` on the accounts of the week and on `#hero`, `data-open-day="0..6"` on a day that groups several, and `data-pick="<service>|<email>"` on the rows of Settings and of the day sheet.
- Accessible names come from `app/js/i18n.js` and change with the language. Prefer ids over names.
- Click the real controls for the behavior under test. Setting a field's value is fine, but then dispatch `input` with `bubbles: true`, because the app listens for it.
- Sheets animate with springs. Wait about 1 second after opening or closing one, or up to 3 seconds when the browser window is hidden, before you read the result.
- To start from known data, seed it as a precondition only, never as the thing under test:

  ```js
  localStorage.setItem("limbo.doc", JSON.stringify(FIXTURE)); location.reload();
  ```

  with `FIXTURE` from `fixtures/three-accounts.json`. Its usage dates are in 2099, so the usage never reads as reset.

## Evidence

A proof shows the action and the state it produced:

1. a screenshot after the action, on a narrow window (375 px wide) when layout matters, in light and in dark mode when color does;
2. the stored document, `localStorage.getItem("limbo.doc")`, read back after the action;
3. the toast text, `document.getElementById("toast").textContent`;
4. an empty error list from the browser console.

Save the document dumps and notes under `.verify/<date>-<feature>/` in the repository root (ignored by git). Screenshots go in your report.

## Cleanup

- Stop the server process you started, by its id. Never kill by process name: the user may run their own server on 8765.
- In the browser, run `Object.keys(localStorage).filter((k) => k.startsWith("limbo.")).forEach((k) => localStorage.removeItem(k))` on `localhost:8799`.
- Keep `.verify/`. Cleanup removes instances and state, never evidence.

## Feature map

[`features/README.md`](features/README.md) lists every user-facing feature and how to prove it. A change is verified when every feature it touches is driven, not just the most convenient one.
