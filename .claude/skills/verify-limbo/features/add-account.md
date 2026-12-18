# Add an account

## Sub-features

- The welcome screen shows while there are no accounts and offers **Add your first account**.
- The **+** button opens a new-account sheet that grows out of the button.
- Service: free text with suggestions. The same email can hold accounts on several services.
- Reset cadence: every day, every week (weekday), or every month (day 1 to 31).
- Validation: missing email, invalid email, an email that already has an account on that service, missing time.

## How to get to it (user POV)

Empty origin: tap **Add your first account**. Otherwise tap **+** at the bottom left.

## Driving it with a browser tool

1. Click `#add-btn` (or `#welcome-add`). Wait for the sheet.
2. Fill `[data-f="email"]` and `[data-f="service"]`. Set `[data-f="cadence"]` to `daily`, `weekly` or `monthly`; check that only the matching day control is visible (`[data-f="wday"]` for weekly, `[data-f="mday"]` for monthly). Set the day and `[data-f="time"]`.
3. Click `#sheet-save`.
4. Read back `localStorage["limbo.doc"]`: the account has `service` and `reset` as `HH:MM`, `Ddd HH:MM` or `D HH:MM`.
5. The toast reads "Account added"; the body no longer has class `empty`; the row shows the service before the date.

Add the same email on a second service: it must succeed. Add it again on the same service: the toast must show `error.accountTaken` and the document must not change.

## Gotchas

- On touch devices the email field is not focused on open, by design.
- The new account's color depends on its position in the list.
