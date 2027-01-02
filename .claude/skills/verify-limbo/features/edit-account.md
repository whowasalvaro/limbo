# Edit or delete an account

## Sub-features

- Change the service, the project, the reset cadence, day and time. Usage stays with the account when its service changes.
- Delete, with **Undo delete** before saving.
- The account stays in the top terrace after saving, even if its service changed.

## How to get to it (user POV)

Tap an account in the week, in Settings or in the top terrace, then **Edit**.

## Driving it with a browser tool

1. Seed the fixture. Open `#settings-btn`, click `[data-pick="claude|ada@example.com"]`, then `#edit-btn`.
2. Change `[data-f="service"]`, `[data-f="project"]` and `[data-f="time"]`, save, and read back the document: the fields changed and `usage` is still there.
3. Open it again, click `#account-remove` (label turns to **Undo delete**), save. The account is gone from the document and from `#week`; the toast reads "Account deleted".
4. Delete every account: the welcome screen returns (`body.empty`).

## Gotchas

- The account's id changes with its service. Read it back from the document.
