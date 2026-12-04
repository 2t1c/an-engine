# Operator handoff: from an empty repo to the first scheduled day

This is the operator's checklist for one buyer. The buyer's side is `docs/ONBOARDING.md` (or `/onboard`
in Claude Code); this file is everything the operator does around it, in order. Each step ends on a check.

| # | Step | Who | Check |
|---|---|---|---|
| 1 | Make the clone | operator | `git log -1` on the buyer's `main` = the engine release |
| 2 | Open the update bridge | operator | `engine update` workflow runs green by hand |
| 3 | Buyer onboarding (accounts, keys, bases, config) | buyer | `npm run check` and `npm run onboard` pass |
| 4 | Starter data: seeds | operator | `npm run onboard -- seeds` loads 3 |
| 5 | Shelf check on the buyer's Levanta | operator | one test link per heavy product lands on its ASIN |
| 6 | Railway cron service | operator | `scripts/railway-cron.json` has 8 jobs; `--run sweep` runs green |
| 7 | Reach: RT ladder and the RT bot | operator | one test post gets its T0 |
| 8 | Hook clips (optional) | operator | `CLIPPER_URL` answers |
| 9 | Dry run, then the first day | operator | `/run --dry`, then `/run` |

## 1. Make the clone

The buyer makes an empty private repository and adds the operator with write access. Then follow
`docs/UPSTREAM.md`, *Making a buyer's clone*. Clone `main` only.

## 2. Open the update bridge

In the buyer's repository settings:

- secret `ENGINE_READ_TOKEN`: a fine-grained token made by the operator, **Contents: read** on the engine
  repository only;
- variable `ENGINE_REPO`: the engine repository as `owner/name`;
- Settings, Actions, General, Workflow permissions: tick **Allow GitHub Actions to create and approve pull
  requests** (off by default on a new repository). Without it the bridge pushes its branch and then fails at
  `gh pr create` with "Resource not accessible by integration"; the default read-only token is fine otherwise,
  since the workflow asks for its own `contents` and `pull-requests` write scopes.

Run the `engine update` workflow once by hand from the Actions tab. When the partnership ends, revoke the
token; the clone keeps working as it stands.

## 3. Buyer onboarding

The buyer runs `/onboard` (or `docs/ONBOARDING.md`) in his own name: GitHub, X pages with Premium,
Telegram group and bot, Typefully with every page connected, Airtable (`airtable-create` builds the five
bases in his workspace), Levanta API key, config, Railway project. He invites the operator into each.

Never ask the buyer for a key's value. Keys go in his `.env` and his Railway variables, nowhere else.

## 4. Starter data

```sh
npm run onboard -- seeds       # olive, peach, clover into his Seeds table, Status Active
```

- `products.json` is the starting shelf (EPC 0 everywhere, so the first weeks pick by fit, and the
  board learns his own EPC from his clicks).
- `config/about-me/about-me.json` (optional): one about-me tweet per page, `{ "accounts": { "<page id>":
  { "x": "<text>", "images": ["a.png"] } } }`, images in `config/about-me/images/`. Without the file the
  run ships without the about-me tweet.
- Writing rules the run follows: `docs/thread-laws.md`, `docs/thread-craft.md`, `docs/glue.md`,
  `docs/cta-templates.md`, `docs/substance-cards.md`.

## 5. Shelf check on the buyer's Levanta

His Levanta account must be approved for the brands on the shelf before a link to them earns. For each
product the first run will plug heavy, mint one test link and follow it:

```sh
node mint-link.mjs --asin <ASIN> --subid <page prefix>-shelfcheck
node check-links.mjs --link <the minted url>
```

A product his account cannot mint comes off the plan until he is approved for the brand.

## 6. Railway cron service

In the buyer's Railway project, add one service from his repository:

- **Start command** `node scripts/railway-cron.mjs`, **cron schedule** `5 * * * *` (hourly). `railway.json` sets
  both, so a new service picks them up; set them by hand only if the service ignores it. `railpack.json` adds
  `git` to the image: the runner clones the repository each tick, and Railpack's Node image has no git
  (without it every tick fails at `git clone ... failed (ENOENT ...)`).
- **Variables**: every key from his `.env`, plus the operator's:
  - `GH_PUSH_TOKEN`: fine-grained token **made in his GitHub account** (a fine-grained token only reaches
    repositories its owner owns), **Contents: read and write** on his repository only (the jobs push their
    logs back);
  - `CLONE_REPO`: his repository as `owner/name`;
  - `SWIPE_SOURCE_PAT`: an Airtable token from the operator's account, `data.records:read` and
    `schema.bases:read` on the operator's swipe base only; `SWIPE_SOURCE_BASE_ID`: that base.
  - `TYPESAFE_API_KEY` (or `OPENROUTER_API_KEY`): the Jev key. Every gate decision `laws.json` runs at mode
    `decide` (the donor screen at pick time, donor writeability, the hook and final reads) reads through it, and a failed
    read is never a pass: without the key `scripts/pick-donors.mjs` stops before its reads and names the key,
    instead of rejecting every donor. **Operator-paid**: the key is the operator's, its spend is a shared expense
    passed through before the split like RTs and clips (`npm run expense -- add`, `--paid-by operator`).

The schedule is `scripts/railway-cron.json` (UTC), each job a workflow in `.github/workflows`:

| Job | When (UTC) | What |
|---|---|---|
| publish-retry | hourly | a post that failed on X is retried twice, then Telegram |
| link-sentinel | 03, 11, 19 | every tracked link on live and scheduled posts; a dead one is re-minted |
| registry-sync | 16:30 daily | posts, views, links and revenue into Published Content |
| harvest-gate | 17:20 daily | pots and covers judged against the farm gate |
| sweep | 01:00 daily | every check; Telegram only on a critical finding |
| swipe-copy | 22:00 daily | the operator's health swipe into his swipe base (`npm run swipe-copy`) |
| weekly-report | Monday 02:00 | last week's views, clicks, orders, commission and split, to Telegram |
| expense-month | 1st, 02:00 | last month's shared-expense bill to the expense topic (`npm run expense -- month --last`) |

**Delivery snapshot (once, at handover):** the agreement gives the buyer the full swipe as it stood on a
set day, all niches. Run it once with the source pair set:
`npm run swipe-copy -- --full --until 2026-12-01` (`--dry` first prints the counts). The daily job then
keeps the health part current. When the operator's base can't be read (API cap, plan), hand over a snapshot
file instead and run `npm run swipe-copy -- --from <file> --dry`, then without `--dry`: it needs only his
`AIRTABLE_PAT` and `XDB_BASE_ID`.

Check: `node scripts/railway-cron.mjs --list` prints what runs this hour; `--run swipe-copy` runs one
job now.

## 7. Reach

- **RT ladder**: the boosts stay on the operator's n8n. Add his pages to the ladder there with their own
  lane, and his Telegram group as the place its pings go.
- **RT bot**: each buyer gets **his own instance** of the operator's RT bot (the `genius-rt-bot`
  repository), hosted by the operator as a second Railway service: a new bot from @BotFather,
  `TELEGRAM_ORIGIN_GROUP_ID` = his Telegram group, `TELEGRAM_ADMIN_IDS` = the operator, its own
  `WEBHOOK_SECRET`, and the vendor groups his budget pays for. Then set `RT_BOT_URL` (that service's URL)
  and `RT_BOT_WEBHOOK_SECRET` (its `WEBHOOK_SECRET`) in his Railway variables so a scheduled post's T0 fires.
  The RT bot may run on the engine's own `TELEGRAM_BOT_TOKEN` (one bot for RTs and the command center).
  Then the brief goes out with ✅ Approve / ✏️ Request changes buttons and the bot records the answer
  (`GET /brief-status`), because Telegram gives a token's updates to one poller only. The bot needs
  that endpoint: a copy of `genius-rt-bot` from before it has none, and `brief.mjs status` says so.
- RT spend is a cost under the agreement: log each one when it is bought with `npm run expense -- add`
  (category `rt`, `--paid-by operator`, `--rts` the number of RTs bought). It lands in
  `books/expenses.jsonl` and in the group's expense topic (`telegram.topics.expenses`: make a topic named
  Expenses and put its id there). On the 1st the expense-month job posts last month's bill to the owner
  (agreement 3.3A); commit `books/expenses.jsonl` after each `add`, since the job reads `main`. The weekly report shows every RT and its cost, and the
  settlement takes it off before the split. Bill RTs at the agreed price list (Schedule B), not the
  vendors' public rates.

## 8. Hook clips (optional)

The clipper is operator-hosted. Set `CLIPPER_URL` and `CLIPPER_SERVICE_KEY` in his Railway variables.
Without them the run puts the donor's own media on the hook instead of a fresh clip.

## 9. Dry run, then the first day

In a Claude Code session on his repository:

1. `npm run check`, `npm run secrets:status`, `npm run onboard`: all pass. `secrets:status` must show one of
   the Jev keys set (`NONE TYPESAFE_API_KEY / OPENROUTER_API_KEY` means the donor screen cannot read).
2. `/run --dry` for tomorrow: the brief comes out, nothing is written.
3. `/run`: the batch's brief goes to the buyer's Telegram (`node scripts/brief.mjs send`; set
   `telegram.ownerUserId` and `telegram.topics.brief` in his `config/engine.json` first); once it is
   approved (his "ok" or ✅ Approve tap, or no answer by the reply time), the day is written, gated, scheduled and
   read back. Commit `runs/`.
4. The next Monday the weekly report arrives in his Telegram group. Settle a period with
   `npm run settle` once Levanta has paid it out (`/weekly`).
