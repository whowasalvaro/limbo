# Data format

Limbo keeps all data in one JSON document. The same document is stored in `localStorage["limbo.doc"]`, in the synced GitHub file, and in backups. `normalize()` in [`app/js/model.js`](../app/js/model.js) is the authoritative validator.

## Example

```json
{
  "version": 1,
  "timeZone": "Europe/Madrid",
  "accounts": [
    {
      "email": "ada@example.com",
      "reset": "Mon 16:00",
      "project": "thesis",
      "usage": {
        "pct": 62,
        "at": "2026-12-18T11:49:24.340Z",
        "until5h": "2026-12-18T13:49:00.000Z"
      }
    },
    {
      "email": "grace@example.org",
      "reset": "Fri 02:00",
      "project": null
    }
  ]
}
```

## Fields

| Field | Type | Meaning |
|---|---|---|
| `version` | number | Format version. Always `1`. |
| `timeZone` | string | IANA time zone in which every `reset` is read. |
| `accounts` | array | Accounts in display order. Order sets each account's color. |
| `accounts[].email` | string | Account email. Unique, case-insensitive. |
| `accounts[].reset` | string | Weekly reset as `Ddd HH:MM`, with `Ddd` one of `Mon` `Tue` `Wed` `Thu` `Fri` `Sat` `Sun`. |
| `accounts[].project` | string or null | Free text shown next to the account. |
| `accounts[].usage.pct` | number | Weekly usage, 0 to 100, as entered by the user. |
| `accounts[].usage.at` | string | ISO 8601 instant when `pct` was entered. If it is before the last weekly reset, the app shows 0 %. |
| `accounts[].usage.until5h` | string | ISO 8601 instant when a spent 5-hour window comes back. Absent when the window is available. |

`usage` is optional, and so is each of its fields, but `pct` and `at` go together.

## Writes

Every save is a change set (`applyChanges()` in `model.js`) keyed by email: accounts to add, edit, and remove, usage updates, and an optional new time zone. With sync on, the app reads the latest file, applies the change set, and writes it back with the file's `sha`. If another device wrote in between, GitHub rejects the write and the app retries up to three times on the newer copy.
