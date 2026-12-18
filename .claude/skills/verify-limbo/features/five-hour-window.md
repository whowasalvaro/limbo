# 5-hour window

## Sub-features

- The **Limit reached** switch with a reset day (today or tomorrow) and time.
- Validation: the time must be in the future and at most 5 hours away.
- While blocked: orange dot, the row says when it comes back, the tile shows the time, the ring shows `5 h · HH:MM`.
- After that time passes, everything returns to available without a save.

## How to get to it (user POV)

Open an account, turn on **Limit reached**, set the time that claude.ai shows, and save.

## Driving it with a browser tool

1. Open an account. Click `#account-5h`.
2. Compute a time 2 hours from now in the document's time zone. Set `#account-5h-day` (0 today, 1 tomorrow) and `#account-5h-time`, dispatching `input` on each.
3. Save. The stored `usage.until5h` is that instant, on the minute.
4. Check `.row-5h` text, the tile's `.icon` text and `#ring-5h`.
5. Validation: a past time and a time 6 hours ahead must each be refused with a toast, and the document must not change.
6. Turn the switch off and save: `until5h` disappears.

## Gotchas

- Near midnight, "2 hours from now" is tomorrow. Compute the day, do not assume today.
