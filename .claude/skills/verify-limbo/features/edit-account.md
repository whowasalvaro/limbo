# Edit or delete an account

## Sub-features

- Change the project, the reset day and the reset time.
- Delete, with **Undo delete** before saving.
- The sheet grows out of the row (or the ring) and returns into it on close.

## How to get to it (user POV)

**Accounts** tab, tap a row. Or tap the ring on the summary card.

## Driving it with a browser tool

1. Seed the fixture. Click `.row[data-account="ada@example.com"]`.
2. Change `[data-f="project"]` and `[data-f="time"]`, save, and read back the document.
3. Open it again, click `#account-remove` (label turns to **Undo delete**), save. The account is gone from the document and from `#grid`; the toast reads "Account deleted".
4. Delete every account: the welcome screen returns (`body.empty`).

## Gotchas

- While a row's sheet is open, its list slot collapses. A screenshot mid-animation shows a gap; wait for the sheet to rest.
