# Limbo

*LIMits BOard.* A Claude account that hit its limit is in limbo until its reset. Limbo shows when each of your Claude accounts gets its usage back, so you can plan your work around your limits. It tracks the weekly limit and the 5-hour window of every account you hold, such as a personal plan and an account from your company or university.

It is a static web app with no server and no build step. Your data stays in your browser. If you want the same data on all your devices, you can sync it to a JSON file in a private GitHub repository that you own.

Limbo is an independent project. It is not affiliated with or endorsed by Anthropic. Read [Fair use](#fair-use) before you add accounts.

Each person runs their own copy. There is no shared service to sign up for.

## Get your own limbo

It takes about two minutes and a GitHub account.

1. On this repository, click **Use this template → Create a new repository**. Keep it **public**: GitHub Pages is free only for public repositories. Your data never goes into it.
2. In your new repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Open **Actions → CI → Run workflow** and run it on `main`.
4. When it finishes, open `https://<your-user>.github.io/<your-repository>/`. On a phone, add it to the home screen to use it as an app.

Your copy changes only when you decide. To bring in later improvements, run this in a clone of your copy:

```sh
git remote add upstream https://github.com/alvaro-alvarez-redondo/limbo.git
git pull upstream main --allow-unrelated-histories   # only the first time needs the flag
git push
```

You can also run limbo on your computer without GitHub Pages. See [Run it locally](#run-it-locally).

## What you see

- **Summary.** A countdown to the next weekly reset, a ring with that account's weekly usage, a week chart with every reset, and a row of account tiles. Tap a tile to focus the card on that account.
- **Accounts.** Every account with its next reset date, its project, and a usage meter. Accounts at 100 % move to the end.
- **Status dot.** Green means available. Orange means the 5-hour limit ran out, with the time it comes back. Red means the weekly limit ran out.

Limbo cannot read your usage from Claude. You enter it by hand: open an account, move the **Weekly limit** slider to the value that claude.ai shows under **Settings → Usage**, and save. A value recorded before the last weekly reset counts as 0 %.

The interface is in English and Spanish. It follows your browser language, and you can change it in **Settings**.

## Add an account

1. Tap **+**.
2. Enter the email and the day and time of the weekly reset.
3. Optional: enter a project name and the current weekly usage.
4. Tap the check mark.

Reset times use the time zone in **Settings**. It starts as your browser's time zone.

## Sync your own devices

Sync is optional and personal. It lets one person see the same data on their phone and their computer. Each person uses a private repository in their own GitHub account. Nobody shares data, and nothing is ever sent to the Limbo repository. Without sync, every browser keeps its own data.

1. Create a **private** repository on GitHub, for example `you/limbo-data`.
2. Create a [fine-grained personal access token](https://github.com/settings/personal-access-tokens/new) with access to that repository only and the permission **Contents: Read and write**.
3. In Limbo, open **Settings** and fill in **Repository**, **File** (default `limbo.json`), and **Token**.
4. Tap **Connect**.

If the file exists, Limbo loads it and replaces the data in this browser. If the file does not exist, Limbo creates it with the data in this browser. Every save after that is one commit to the file. Repeat steps 3 and 4 on each device.

## Your data and your token

- Limbo has no backend. The page talks only to `api.github.com`, and only when sync is on.
- Data and settings live in your browser's `localStorage`. **Settings → Delete data from this browser** removes them.
- The token is stored in plain text in `localStorage`, readable by anyone with access to this browser profile. Limit it to one private repository and set an expiry date. A Content Security Policy blocks scripts and connections from other origins.
- **Settings → Download backup** saves the data as JSON. **Restore backup** loads it again.

The file format is documented in [docs/data-format.md](docs/data-format.md).

## Fair use

Limbo is a planner, not a way around Anthropic's limits.

- Add only accounts you are allowed to hold under Anthropic's [Consumer Terms](https://www.anthropic.com/legal/consumer-terms) and [Usage Policy](https://www.anthropic.com/legal/aup). Typical cases are a personal plan plus an account that an organization gives you.
- Do not create accounts to get more usage, and do not share an account with another person. The Usage Policy forbids creating multiple accounts to circumvent product guardrails, and the Consumer Terms forbid sharing account access.
- Limbo never connects to Claude. It does not read your usage, sign in, or send messages. You type every value yourself, so it does no automated access to Claude.

You are responsible for how you use your accounts. Anthropic can limit, suspend, or close accounts that break its terms.

## Run it locally

You need Node.js 20 or later. There are no dependencies to install.

The workflow in `.github/workflows/ci.yml` runs the tests on every push. Once Pages is enabled, it also publishes the `app/` folder.

```sh
npm start        # serves app/ on http://localhost:8765
npm test         # unit tests for the data model, time math and sync
npm run check    # syntax and translation checks
```

## Project layout

```text
app/                 the web app, served as is
  index.html
  style.css
  js/
    main.js          entry point
    time.js          week arithmetic in a time zone        (pure, tested)
    model.js         data document and change sets         (pure, tested)
    github.js        GitHub contents API client            (tested with a fake)
    store.js         local storage and sync                (tested with a fake)
    i18n.js          English and Spanish strings
    views.js         summary, week chart and lists
    account.js       account sheet
    settings.js      settings sheet
    sheet.js         sheet physics
    tabs.js          tab bar
    gestures.js      switches and glass buttons
    motion.js        springs
    lens.js          refraction maps
test/                node:test suites
scripts/             local server and static checks
docs/                data format and design notes
```

[docs/design.md](docs/design.md) explains the main decisions. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to propose changes.

## License

[MIT](LICENSE)
