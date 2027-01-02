# Settings

## Sub-features

- Accounts: every account with its usage and its next moment. Tapping one closes the sheet and shows it in the top terrace.
- Time zone: changes `timeZone` in the document; reset times are reinterpreted, not moved.
- Language: Automatic, English or Español. Stored per browser in `localStorage["limbo.lang"]`.
- Download backup, restore backup, and delete data from this browser (both ask for confirmation).

## How to get to it (user POV)

Tap the settings button at the top right.

## Driving it with a browser tool

1. Open `#settings-btn`.
2. Set `#set-lang` to `es` and dispatch `change`. The sheet, the title of the top terrace and the day names switch to Spanish.
3. Set `#set-tz` to `UTC` and dispatch `change`. The stored `timeZone` is `UTC` and the countdown changes by the zone offset.
4. Backup: click `#data-export` and check that a `limbo-YYYY-MM-DD.json` download starts. Restore: set a file on `#import-file`.
5. Delete: click `#data-forget`, accept the dialog, and check that `limbo.doc` and `limbo.sync` are gone.

## Gotchas

- Restore and delete use `window.confirm`. Accept it with your tool's dialog handling, or the action does nothing.
