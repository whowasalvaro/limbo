# Limbo

*LIMits BOard.* An AI account that hit its usage limit is in limbo until it resets. Limbo shows when each of your AI subscriptions gets its usage back, so you can plan your work around your limits.

It works with any service that limits usage: ChatGPT, Claude, Gemini, GitHub Copilot, Cursor, Perplexity and others. Each account has a service, a reset that repeats every day, week or month, the share of the limit you have used, and an optional temporary limit, such as a 5-hour window or a 3-hour message cap.

It is a static web app with no server and no build step. Your data stays in your browser. If you want the same data on all your devices, you can sync it to a JSON file in a private GitHub repository that you own.

Limbo is an independent project. It is not affiliated with or endorsed by any AI provider. Read [Fair use](#fair-use) before you add accounts.

Each person runs their own copy. There is no shared service to sign up for.

## Get your own limbo

It takes about two minutes and a GitHub account.

1. On this repository, click **Use this template → Create a new repository**. Keep it **public**: GitHub Pages is free only for public repositories. Your data never goes into it.
2. In your new repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Open **Actions → CI → Run workflow** and run it on `main`.
4. When it finishes, open `https://<your-user>.github.io/<your-repository>/`. On a phone, add it to the home screen to use it as an app.

Your copy changes only when you decide. To bring in later improvements, run this in a clone of your copy:

```sh
git remote add upstream https://github.com/whowasalvaro/limbo.git
git pull upstream main --allow-unrelated-histories   # only the first time needs the flag
git push
```

You can also run limbo on your computer without GitHub Pages. See [Run it locally](#run-it-locally).

## What you see

The page is a stack of terraces that go down into the week.

- **The top terrace** counts down to the next renewal among the accounts you can use now. It skips accounts that are out. If all of them are out, it shows the first one to come back.
- **The next seven days** follow, one terrace each, starting today. Every account sits on the day it renews, earlier hours to the left. If a day has more than fits, tap it to see the list.
- **Tap an account** to see it in the top terrace and edit it.
- **Settings** lists every account, including those that renew a week away or later and do not appear in the calendar.

The mark next to each account shows its state:

| Mark | State |
|---|---|
| A circle that fills with use, name in bold | You can use it. The time is its next renewal. |
| A full circle with a bar across | 100 % used. The time is when it comes back. |
| A pause sign | A temporary limit ran out. The time is when it comes back. |

Limbo cannot read your usage from any service. You enter it by hand: tap an account, tap **Edit**, move the **Limit used** slider to the value your plan's usage page shows, and save. A value recorded before the last reset counts as 0 %.

The interface is in English and Spanish. It follows your browser language, and you can change it in **Settings**.

## Add an account

1. Tap **+** at the top right.
2. Enter the email and the service. The same email can hold accounts on several services.
3. Choose how often the main limit resets (every day, week or month) and when.
4. Optional: enter a project name and the current usage.
5. Tap the check mark.

Reset times use the time zone in **Settings**. It starts as your browser's time zone. A monthly reset on day 29, 30 or 31 moves to the last day of shorter months.

When a service tells you to come back later, open the account, tap **Edit**, turn on **Limit reached** under **Temporary limit**, and enter the time it gives you.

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

Limbo is a planner, not a way around anyone's limits.

- Add only accounts you are allowed to hold under each provider's terms. Typical cases are personal plans on different services, plus accounts that an organization gives you.
- Do not create accounts to get more usage, and do not share an account with another person. Most providers forbid both. For example, Anthropic's [Usage Policy](https://www.anthropic.com/legal/aup) forbids creating multiple accounts to circumvent product guardrails, and OpenAI's [Terms of Use](https://openai.com/policies/terms-of-use/) forbid sharing account credentials.
- Limbo never connects to any AI service. It does not read your usage, sign in, or send messages. You type every value yourself, so it does no automated access.

You are responsible for how you use your accounts. Providers can limit, suspend, or close accounts that break their terms.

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
    week.js          what the summary shows, and where     (pure, tested)
    model.js         data document and change sets         (pure, tested)
    github.js        GitHub contents API client            (tested with a fake)
    store.js         local storage and sync                (tested with a fake)
    i18n.js          English and Spanish strings
    views.js         top terrace, week and lists
    account.js       account sheet
    settings.js      settings sheet
    sheet.js         sheet physics
    gestures.js      switches
    motion.js        springs
  fonts/             Instrument Sans, under the SIL Open Font License
test/                node:test suites
scripts/             local server and static checks
docs/                data format and design notes
```

[docs/design.md](docs/design.md) explains the main decisions. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to propose changes.

## License

[MIT](LICENSE)
