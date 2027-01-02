# Design notes

These notes explain why Limbo is built the way it is. They are for contributors who want to change something structural.

## Local first, with optional sync

The first version was a private dashboard. A build step encrypted the data with a password and published it on GitHub Pages, and the page decrypted it in the browser. That design needs one deployment per person, a repository secret, and the data in the same repository as the code. None of that works for a public project.

Limbo now separates the app from the data, and each person runs their own copy. The repository is a GitHub template: a person creates their own public copy and publishes it with GitHub Pages. Their data lives in their browser, and optionally in a file in a separate private repository of theirs. No copy ever sees anyone else's data, and no repository with code holds data.

There is no shared deployment on purpose. The sync token lives in the browser storage of the site that runs the app, so whoever controls that site's code could read it. With their own copy, each person runs only code they can inspect, and updates only when they choose.

GitHub is the sync backend because the target users already have accounts there, a fine-grained token can be scoped to one repository, and every change becomes a commit they can inspect or revert. The contents API also gives optimistic concurrency for free through the file `sha`.

## Any service, three cadences

Limbo started for one provider, with weekly resets and a 5-hour window. Providers differ: some reset daily, some monthly, and short caps last from one hour to a day. The data model therefore has a free-text `service`, a reset that is daily, weekly or monthly, and a generic temporary limit that stores only the time the account comes back. That covers the plans we know without a table of providers to keep up to date.

## One file, one commit per save

The private version kept accounts in a Markdown table and usage in a separate JSON file. Saving an account with new usage wrote two files in two commits, and a failure between them left the data half-updated. One JSON document makes every save atomic and lets `normalize()` validate the whole state in one place.

## No build step and no dependencies

The app is plain ES modules served as files. Anyone can read the code that runs, fork it, and host it on GitHub Pages without a toolchain. Tests use `node:test`, so `npm test` works on a fresh clone with no install.

The modules that hold the logic (`time.js`, `week.js`, `model.js`, `github.js`, `store.js`) do not touch the DOM. That boundary keeps them testable in Node. The UI modules read shared state from `state.js` and render it.

## GitHub Pages

The app is a static page, so GitHub Pages is enough: it is free for public repositories, deploys from the same workflow that runs the tests, and needs no other account. A server would only add a place where tokens could leak. The deploy job runs only when Pages is enabled, so a fresh copy of the template does not start with a failed run.

## The week as a descent

The page answers two questions: what renews next, and when does the rest come back. The top terrace answers the first. The seven terraces below answer the second, one per day, and going down means going forward in time. The name comes from Dante's *Inferno*, a descent through levels; the shape is the only reference to it.

- **Days start today, not on Monday**, so no space goes to days that have passed. Each account shows only its next renewal.
- **Every day has the same height.** A day with more accounts than fit groups them in one button. The top terrace takes all the extra space. On short screens the days shrink to 44 px before the page scrolls.
- **Nothing floats over the calendar.** A floating **+** would cover late renewals of the last day, so the actions are in the top terrace.
- **State never depends on color.** Marks differ in shape and names in weight, because the background changes with every day.
- **Renewals a week away or more are only in Settings.** A weekday would be ambiguous for them.

Text has a contrast of at least 4.5:1 on its terrace, and targets measure 48 px, or 44 px on the shortest screens. Check both when you change a color or a size. At night the days dim and the top terrace does not. With very large text the days become lists.

The font is served from `app/fonts/`, because the Content Security Policy allows no other origin.

## Motion

Sheets and the usage slider run on springs (`motion.js`) that keep their velocity, so a gesture can be interrupted or redirected without a jump. Values that tune the feel live in `FEEL`.

Reduced motion and increased contrast are honored in `style.css` and in `Springs`, which jumps straight to its target when reduced motion is on.

## Logo

In Dante's *Inferno*, Limbo is the first and outermost circle of a pit, where souls wait suspended. The logo is that pit seen from above: the white outer ring is Limbo, the dot in its gap is a suspended soul, and the darker circles are the ones below. The terraces of the summary follow the same idea.

`app/icon.svg` is the source. The PNG files are the same drawing without the rounded corners (`rx`), because each system applies its own mask. Everything stays inside the central 80 % that maskable icons keep.
