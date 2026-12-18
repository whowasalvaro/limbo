# Temporary limit

## Sub-features

- The **Limit reached** switch with the day (today or tomorrow) and time the account comes back.
- Validation: the time must be in the future.
- While blocked: orange dot, the row says when it comes back ("back at 14:35" or "back tomorrow at 02:00"), the tile shows the time, the ring shows `Back …`.
- After that time passes, everything returns to available without a save.

## How to get to it (user POV)

Open an account, turn on **Limit reached** under **Temporary limit**, set the time that the service shows, and save.

## Driving it with a browser tool

1. Open an account. Click `#account-block`.
2. Compute a time 2 hours from now in the document's time zone. Set `#account-block-day` (0 today, 1 tomorrow) and `#account-block-time`, dispatching `input` on each.
3. Save. The stored `usage.blockedUntil` is that instant, on the minute.
4. Check `.row-5h` text, the tile's `.icon` text and `#ring-5h`.
5. Validation: a past time must be refused with a toast, and the document must not change.
6. Turn the switch off and save: `blockedUntil` disappears.

## Gotchas

- Near midnight, "2 hours from now" is tomorrow. Compute the day, do not assume today.
- The element ids `.row-5h` and `#ring-5h` keep their historical names.
