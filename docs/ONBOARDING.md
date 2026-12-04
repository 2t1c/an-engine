# Onboarding: set up your copy of the engine

This is the owner's setup guide. The fastest way through it is the guided version: open this repo in
Claude Code and type `/onboard`. Claude walks you through every step below, one at a time, and checks
each one before moving on. This page is the same thing on paper.

Plan on **2 to 3 hours**, with your phone and a payment card nearby.

## How the pieces fit

| Piece | What it does | Whose account |
| --- | --- | --- |
| X pages (3) | Where the threads are posted | Yours, X Premium on your card |
| Typefully | Schedules and publishes the threads | Yours, operator added as a team member |
| Levanta | Your affiliate links and commissions | Yours, operator gets read-only access |
| Airtable | The engine's database: swipe threads, posts, runs | Yours, operator added as a collaborator |
| Telegram | Your control room: alerts, approvals, weekly numbers | Your group and your bot, operator is admin |
| GitHub | Your private copy of the engine | Yours, operator added as a collaborator |
| Railway | Runs the scheduled jobs | Yours, operator added to the project |

**Everything is in your name.** The operator gets access, never ownership.

## The one rule about keys

**Never paste an API key into a chat, email, Telegram or a GitHub issue,** including with Claude or
the operator. Keys go in two places only:

1. **`.env`** in this repo on your computer (used during setup; git ignores it), and
2. **Railway variables** on your project (where the engine runs).

The operator reads them through Railway, so nobody has to send a key. If a key is ever pasted
somewhere else, make a new one and delete the old one.

Check which keys are set, without showing any value: `npm run secrets:status`.

## Steps

### 1. GitHub
1. Make a GitHub account if you don't have one, and turn on two-factor login.
2. Create an **empty private repository** (for example `pi-yourname`).
3. Add the operator as a collaborator with write access. The operator puts the engine into it.
4. Clone it to your computer and run `npm install`.

### 2. X pages
1. Three X accounts, each with **its own email address**. Don't reuse emails or phone numbers across pages.
2. **X Premium** on each, paid with your card.
3. Two-factor login on each.
4. Don't log into these pages on a device or network shared with other pages you don't own.

### 3. Telegram
1. Create a group and turn on **Topics**. Make six topics: Brief, Expenses, Weekly, Alerts, Posted, Fuel.
2. In Telegram, open **@BotFather**, send `/newbot`, and follow the steps. It gives you a bot token.
3. Put the token in `.env` as `TELEGRAM_BOT_TOKEN`.
4. Add the bot to your group as an **admin**, then post "hi" inside each of the six topics.
5. Run `npm run onboard -- telegram`. Copy the group id it shows (starts with `-100`) into `.env` as `TELEGRAM_CHAT_ID`.
6. Run `npm run onboard -- telegram --write`: it writes the six topic ids (and your Telegram user id, when
   you are the only person who has written in the group) into `config/engine.json`.
7. Make the operator an admin of the group.

**Any time:** `npm run onboard -- keys` tests every key in `.env` against its service and says what to fix.

### 4. Typefully
1. Create a Typefully account on a plan that includes the API (Creator or Team).
2. Connect your 3 X pages.
3. Settings, API: create a key and put it in `.env` as `TYPEFULLY_API_KEY`.
4. Invite the operator as a team member.
5. After step 7 below, run `npm run onboard -- typefully --write`. It fills each page's Typefully id into `config/pages.json`.

### 5. Airtable
1. Create an Airtable account. Use the **Team plan**: the free plan's monthly API limit is too low for the engine.
2. Create a personal access token (Builder hub, Personal access tokens) with scopes
   `data.records:read`, `data.records:write`, `schema.bases:read`, `schema.bases:write`, and access to
   **all current and future bases in your workspace**. Put it in `.env` as `AIRTABLE_PAT`.
3. Copy your workspace id: open your workspace on airtable.com; the id starts with `wsp` in the URL.
4. Run `npm run onboard -- airtable-create --workspace wspXXXXXXXXXXXXXX`. It builds the engine's five
   bases (Swipe, Registry, Clip Library, Growth, Health Tweets) with every table and field, writes
   `config/airtable.json`, and prints five lines like `XDB_BASE_ID=app...`. Put those lines in `.env`.
5. Run `npm run onboard -- airtable` to confirm every table is found.
6. Share the five bases with the operator as a collaborator (creator).

### 6. Levanta
1. In your Levanta dashboard, create an API key and put it in `.env` as `LEVANTA_API_KEY`.
2. Give the operator read-only access, so they can check the numbers.

### 7. Config
Copy each example and fill it in:
```sh
cp config/engine.example.json config/engine.json
cp config/pages.example.json config/pages.json
cp config/products.example.json config/products.json
```
- `engine.json`: your name, your time zone, posting hours.
- `pages.json`: one entry per page: handle, voice, closing line, disclaimer. Every page writes its own closing and disclaimer.
- `products.json`: the operator fills the starting shelf with you.

`npm run check:config` tells you exactly what is still missing.

### 8. Railway
1. Create a Railway account and a new project.
2. Add a service from your GitHub repo.
3. In the service's **Variables**, add every key from your `.env` (the names are listed in `.env.example`).
   The operator adds their own keys (marked "operator" in `npm run secrets:status`), among them the Jev key
   (`TYPESAFE_API_KEY` or `OPENROUTER_API_KEY`) that the engine's gate decisions read through. That key is
   the operator's and the operator pays for it; its spend is passed through under the agreement like RTs.
   Without it the daily run picks no donors, so `secrets:status` lists it until it is set.
4. Invite the operator to the project. The operator sets the job schedules.

### 9. Final check
```sh
npm run check
npm run onboard
```
Both must pass. Then tell the operator you're done: the operator loads the starter seeds, checks the
shelf on your Levanta account, sets up the job schedule and runs the first day with you
(`docs/OPERATOR.md`).

## Updates

While you work with the operator, engine updates reach your repo by themselves: every Monday a pull
request brings the latest version and merges when its check passes. Your own changes always win:
your config, your voice and style files, your experiments, and any engine file you changed yourself.
See `docs/UPSTREAM.md`.
