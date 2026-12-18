# Add an account

## Sub-features

- The welcome screen shows while there are no accounts and offers **Add your first account**.
- The **+** button opens a new-account sheet that grows out of the button.
- Validation: missing email, invalid email, duplicate email (case-insensitive), missing time.

## How to get to it (user POV)

Empty origin: tap **Add your first account**. Otherwise tap **+** at the bottom left.

## Driving it with a browser tool

1. Click `#add-btn` (or `#welcome-add`). Wait for the sheet.
2. Fill `[data-f="email"]`, `[data-f="day"]` (0 = Monday), `[data-f="time"]`, optionally `[data-f="project"]`.
3. Click `#sheet-save`.
4. Read back `localStorage["limbo.doc"]`: the account is present with `reset` as `Ddd HH:MM`.
5. The toast reads "Account added"; the body no longer has class `empty`; the summary card shows the account.

For each validation case, save and check that the toast shows the matching `error.*` string and that the stored document did not change.

## Gotchas

- On touch devices the email field is not focused on open, by design.
- The new account's color depends on its position in the list.
