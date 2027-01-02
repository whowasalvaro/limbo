# Summary and week

## Sub-features

- The top terrace shows the next renewal among the accounts that can be used. If all are out, the first one to come back.
- Seven day terraces, starting today. Each account is on the day and hour of its next renewal.
- Accounts of a day too close to each other go in a row; if they do not fit, they share a button that opens a list.
- Tapping an account shows it in the top terrace with **Edit**. Tapping it again, the close button, Escape or anywhere else goes back.
- With very large text, each day becomes a list.

## How to get to it (user POV)

It is the page.

## Driving it with a browser tool

1. Seed a document with an account at 100 % that renews first. `#hero-title` must name another one.
2. Click `.ev[data-id]`: `#bar-selected` shows, the focus is on `#hero-title`, and the other accounts shrink to their mark. Press Escape: the focus returns.
3. Seed three accounts on the same day. On a 375 px window, `[data-open-day]` shows. Click it, then a row: the sheet closes and the top terrace shows that account.
4. Repeat at 1280 px wide and in dark mode.

## Gotchas

- What renews a week away or later, or renewed earlier today, is not in the week. It is in Settings.
- The time decides everything here. To get the same picture every time, fix the page's clock.
