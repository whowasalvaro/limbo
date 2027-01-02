# Usage

## Sub-features

- The slider in the account sheet sets `usage.pct` and stamps `usage.at`.
- The bar of the top terrace and the mark of the account show the value.
- 100 % marks the account as used up: a full mark with a bar across, name in regular weight, last in the list of Settings, and skipped by the top terrace.
- A value recorded before the last reset shows as 0 %, for daily, weekly and monthly resets.

## How to get to it (user POV)

Tap an account, then **Edit**. Drag **Limit used** and save.

## Driving it with a browser tool

1. Seed `fixtures/three-accounts.json`.
2. Open `#settings-btn`, click `[data-pick="github copilot|alan@example.net"]`, then `#edit-btn`.
3. Drag the knob, or set `#account-pct` and dispatch `input`. `#account-val` shows the value.
4. Click `#sheet-save`, then read back the stored document: `usage.pct` and a fresh `usage.at`.
5. Check `#hero-used` and the width of `.meter i`. Set 100 and check `#hero-title` says "is back in".
6. For the reset rule, seed a daily account whose `usage.at` is yesterday and check `#hero-used` says "0% used".

## Gotchas

- Dragging the knob uses pointer capture. Synthetic pointer events need `pointerId` and `button: 0`.
- Row ids are `service|email` in lowercase, with an empty service before the bar when there is none.
