# Usage

## Sub-features

- The slider in the account sheet sets `usage.pct` and stamps `usage.at`.
- The summary ring, the tile ring and the list meter show the value; 90 % and above turn red.
- 100 % marks the account as spent: red dot, dimmed, moved to the end of the list.
- A value recorded before the last reset shows as 0 %, for daily, weekly and monthly resets.

## How to get to it (user POV)

Open an account from the **Accounts** tab or tap the ring on the summary card. Drag **Limit used** and save.

## Driving it with a browser tool

1. Seed `fixtures/three-accounts.json`.
2. Open `[data-account="github copilot|alan@example.net"]` on the **Accounts** tab.
3. Drag the knob, or set `#account-pct` and dispatch `input`. `#account-val` shows the value.
4. Click `#sheet-save`, then read back the stored document: `usage.pct` and a fresh `usage.at`.
5. Check the row's `.usage-pct` text and `.meter > span` width. Set 100 and check the row gains class `spent` and moves last.
6. For the reset rule, seed a daily account whose `usage.at` is yesterday and check the row shows `0 %`.

## Gotchas

- Dragging the knob uses pointer capture. Synthetic pointer events need `pointerId` and `button: 0`.
- Row ids are `service|email` in lowercase, with an empty service before the bar when there is none.
