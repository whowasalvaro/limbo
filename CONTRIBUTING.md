# Contributing

Thanks for helping. Issues and pull requests are welcome, in English or Spanish.

## Before you start

For anything larger than a bug fix, open an issue first and describe the change. Limbo aims to stay small: a new feature has to serve the main question, "when do my limits reset?".

Limbo does not accept features that connect to Claude or Anthropic services: reading usage automatically, signing in, using session or OAuth tokens, or sending messages. It also does not accept features that help get around usage limits, such as switching accounts automatically or sharing accounts. See [Fair use](README.md#fair-use).

## Set up

You need Node.js 20 or later and nothing else.

```sh
git clone https://github.com/alvaro-alvarez-redondo/limbo.git
cd limbo
npm start
```

Open <http://localhost:8765>. Edit files in `app/` and reload the page.

## Make a change

1. Keep logic in the pure modules (`time.js`, `model.js`, `github.js`, `store.js`) and cover it with a test in `test/`.
2. Put every UI string in `app/js/i18n.js`, in English and in Spanish.
3. If you change the data format, update `normalize()` in `model.js` and `docs/data-format.md` together.
4. Run `npm test` and `npm run check`.
5. Check the change in a browser, on a narrow and on a wide window. Include a screenshot in the pull request when the UI changes.

[AGENTS.md](AGENTS.md) lists the project rules and the tools that enforce them. AI coding agents read the same file.

## Add a language

Copy the `en` block in `app/js/i18n.js`, translate every value, and add the language to `LANGS`. `npm run check` fails until every key exists.

## Never commit personal data

Use `example.com` addresses in tests, fixtures, screenshots and issues. Never commit a token.
