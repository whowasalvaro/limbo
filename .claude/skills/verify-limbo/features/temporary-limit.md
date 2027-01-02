# Temporary limit

## Sub-features

- The **Limit reached** switch with the day (today or tomorrow) and time the account comes back.
- Validation: the time must be in the future.
- While blocked: a pause mark on the day and hour it comes back, besides its next renewal. In the top terrace, "… is back in" and "Paused". The top terrace does not choose it on its own while another account can be used.
- After that time passes, everything returns to available without a save.

## How to get to it (user POV)

Tap an account, tap **Edit**, turn on **Limit reached** under **Temporary limit**, set the time that the service shows, and save.

## Driving it with a browser tool

1. Open an account. Click `#account-block`.
2. Compute a time 2 hours from now in the document's time zone. Set `#account-block-day` (0 today, 1 tomorrow) and `#account-block-time`, dispatching `input` on each.
3. Save. The stored `usage.blockedUntil` is that instant, on the minute.
4. Check `#hero-title`, `#hero-when`, `#hero-used` and the `.mark.wait` in the week.
5. Validation: a past time must be refused with a toast, and the document must not change.
6. Turn the switch off and save: `blockedUntil` disappears.

## Gotchas

- Near midnight, "2 hours from now" is tomorrow. Compute the day, do not assume today.
