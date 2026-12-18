# Data format

Limbo keeps all data in one JSON document. The same document is stored in `localStorage["limbo.doc"]`, in the synced GitHub file, and in backups. `normalize()` in [`app/js/model.js`](../app/js/model.js) is the authoritative validator.

## Example

```json
{
  "version": 2,
  "timeZone": "Europe/Madrid",
  "accounts": [
    {
      "email": "ada@example.com",
      "service": "Claude",
      "reset": "Mon 16:00",
      "project": "thesis",
      "usage": {
        "pct": 62,
        "at": "2026-12-18T11:49:24.340Z",
        "blockedUntil": "2026-12-18T13:49:00.000Z"
      }
    },
    {
      "email": "ada@example.com",
      "service": "ChatGPT",
      "reset": "03:00",
      "project": null
    },
    {
      "email": "grace@example.org",
      "service": "GitHub Copilot",
      "reset": "1 00:00",
      "project": null,
      "usage": { "pct": 35, "at": "2026-12-18T09:00:00.000Z" }
    }
  ]
}
```

## Fields

| Field | Type | Meaning |
|---|---|---|
| `version` | number | Format version. `2`. |
| `timeZone` | string | IANA time zone in which every `reset` is read. |
| `accounts` | array | Accounts in display order. Order sets each account's color. |
| `accounts[].email` | string | Email of the login. |
| `accounts[].service` | string or null | Name of the service, such as `ChatGPT` or `Claude`. Free text. |
| `accounts[].reset` | string | When the main limit resets. See [Resets](#resets). |
| `accounts[].project` | string or null | Free text shown next to the account. |
| `accounts[].usage.pct` | number | Share of the main limit used, 0 to 100, as entered by the user. |
| `accounts[].usage.at` | string | ISO 8601 instant when `pct` was entered. If it is before the last reset, the app shows 0 %. |
| `accounts[].usage.blockedUntil` | string | ISO 8601 instant when a temporary limit ends, such as a 5-hour window. Absent when the account is available. |

`usage` is optional, and so is each of its fields, but `pct` and `at` go together.

An account is identified by its service and email together, compared without case. The same email can hold accounts on several services, but only one per service.

## Resets

| Text | Cadence | Meaning |
|---|---|---|
| `16:00` | daily | Every day at 16:00. |
| `Mon 16:00` | weekly | Every Monday at 16:00. Days are `Mon` `Tue` `Wed` `Thu` `Fri` `Sat` `Sun`. |
| `1 16:00` | monthly | Day 1 of every month at 16:00. Days 29 to 31 move to the last day of shorter months. |

Times use 24 hours and the document's `timeZone`.

## Version 1

Version 1 had weekly resets only, no `service`, and named the temporary limit `until5h`. `normalize()` still reads it and upgrades it to version 2. The next save writes version 2.

## Writes

Every save is a change set (`applyChanges()` in `model.js`) keyed by account id: accounts to add, edit, and remove, usage updates, and an optional new time zone. With sync on, the app reads the latest file, applies the change set, and writes it back with the file's `sha`. If another device wrote in between, GitHub rejects the write and the app retries up to three times on the newer copy.
