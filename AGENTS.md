# Agent guide

Limbo is a static web app in `app/`, written as plain ES modules. Read [README.md](README.md) for what it does and [docs/design.md](docs/design.md) for why it is built this way.

## Commands

```sh
npm start        # serve app/ on http://localhost:8765 (PORT=... to change)
npm test         # node:test suites in test/
npm run check    # every module parses; every UI string exists in every language
```

Run `npm test` and `npm run check` before you call a change done. For any change a user can see, also follow the `verify-limbo` skill in `.claude/skills/verify-limbo/`.

## Rules and what enforces them

| Rule | Enforced by |
|---|---|
| No dependencies and no build step. `app/` is deployed as is. | `package.json` has no dependencies; CI uploads `app/` unchanged. |
| `time.js`, `week.js`, `model.js`, `github.js` and `store.js` never touch the DOM. | Their tests import them in Node, which has no DOM. |
| Every UI string goes through `t()` and exists in every language. | `npm run check` |
| User-facing errors are `AppError` codes with an `error.<code>` string. | `npm run check` |
| The data document only changes through `applyChanges()` and passes `normalize()`. | `test/model.test.js`, `test/sync.test.js` |
| Nothing in the repository contains real emails, tokens or usage data. | Review. Fixtures use `example.com` addresses. |
| The app never talks to any AI service, and no feature helps get around usage limits. | The Content Security Policy in `app/index.html` allows connections only to `api.github.com`; review for the rest. See README "Fair use". |

## Where things are

- Data model and validation: `app/js/model.js`. The format is documented in `docs/data-format.md`; keep both in step.
- Time zone math: `app/js/time.js`. What the summary shows, and where: `app/js/week.js`.
- Sync: `app/js/github.js` (API) and `app/js/store.js` (local copy and sync orchestration).
- Rendering: `app/js/views.js` (top terrace, week, lists), `account.js` and `settings.js` (sheets). Colors are at the top of `app/style.css`.
- Motion: `motion.js` (springs and the `FEEL` constants), `sheet.js`, `gestures.js`. These files are tuned by feel. Change a constant only when you can see the result in a browser.

## Skills

This repository enables the [pstack](https://github.com/cursor/plugins/tree/main/pstack) plugin in `.claude/settings.json`. Claude Code offers to install it when you trust the folder. In Cursor, run `/add-plugin pstack`. These pstack skills fit the work here:

| Task | Skill |
|---|---|
| Any non-trivial change | `/pstack:poteto-mode` |
| A bug in `time.js`, `week.js`, `model.js`, `github.js` or `store.js` | `/pstack:tdd` |
| A change that crosses module boundaries | `/pstack:architect` |
| A small change whose reach is unclear | `/pstack:blast-radius` |
| A test you write or keep | `principle-test-behavior-not-implementation` |
| UI, motion or copy | `principle-experience-first` |
| Before adding code | `principle-subtract-before-you-add` |
| Before calling it done | `principle-prove-it-works`, then `verify-limbo` |
| README, docs, commit messages, PR bodies | `/pstack:technical-writing`, then `/pstack:unslop` |
| Comments in a diff | `/pstack:no-comments` |

Repository-specific skills live in `.claude/skills/`.
