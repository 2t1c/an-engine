# an-engine

The engine behind a licensed health-thread affiliate operation on X. A buyer owns the pages and the
accounts (every tool is in the buyer's name); the operator runs the engine for them, for a share of the profit.

**One clone per buyer.** This repository is the template. Each buyer gets a private clone
that adds its own `config/*.json` and may change anything else. While the partnership runs, engine
updates reach every clone weekly through the update bridge, and the buyer's own changes win every
collision (see [docs/UPSTREAM.md](docs/UPSTREAM.md)). New owners start with `/onboard` in Claude Code
([docs/ONBOARDING.md](docs/ONBOARDING.md)).

## What is in it

| Area | What it does | Where |
|---|---|---|
| Core code | Run helpers, gates, picker, hot list, links, farm, reach, data jobs, pointed at config | `*.mjs`, `scripts/` |
| Daily run | One brief a day, approved once, then written, gated, scheduled and read back | `/run`, `scripts/hand-run.mjs` |
| Seed farm | Pots from proven skeletons, the farm gate and console; ships with 3 seeds | `/pot`, `/farm`, `seeds/` |
| Money | CTA templates, product shelf, link minting, link checks and the sentinel | `docs/cta-templates.md`, `products.json`, `/mint-link`, `/check-links` |
| Writing rules | Thread laws, craft, glue, substance cards | `docs/` |
| Data | Airtable schema and one-command build, daily swipe copy, registry, weekly report + profit share | `schema/`, `npm run swipe-copy`, `/weekly` |
| Reach | Publish retry, RT ladder hand-off, hook clips | `docs/OPERATOR.md` |
| Ops | Telegram, sweep, Railway cron table | `/sweep`, `scripts/railway-cron.json` |
| Config + secrets | Buyer config layer, secrets contract, leftover-ID check | `config/`, `lib/` |
| Onboarding + updates | `/onboard` guided setup, operator handoff, weekly update bridge (buyer wins collisions) | `docs/ONBOARDING.md`, `docs/OPERATOR.md`, `docs/UPSTREAM.md` |

## Commands

```sh
npm test                  # unit tests
npm run check             # every gate: tests, example config, leftover ids (+ buyer config in a clone)
npm run check:config      # validate config/*.json in a buyer's clone
npm run secrets:status    # which secrets are set (never their values)
npm run check:leftovers   # no operator or other-buyer ids in tracked files
npm run onboard           # where setup stands; subcommands airtable-create | airtable | typefully | telegram | seeds
npm run engine:update     # take the latest engine release now (add -- --dry to preview)
npm run weekly-report     # last week's commissions, expenses and estimated split (-- --send posts it)
npm run swipe-copy        # the operator's health swipe into this clone's swipe base (daily on Railway)
npm run swipe-copy -- --full --until 2026-12-01   # once: the whole swipe as it stood that day
npm run brief -- next     # the next batch: brief time, reply-by, posting days
npm run settle -- --from YYYY-MM-DD --to YYYY-MM-DD [--record]   # settle a period once Levanta pays
```

Node 22 or newer. `npm ci` installs the runtime dependencies.

## Layout

```
config/   *.example.json — copied and filled in a buyer's clone (engine, pages, products, airtable)
*.mjs     the engine's modules and command-line tools (ported from the live operation)
*.json    rules and shapes (laws, molds, hooks, topics); operator data ships empty
lib/      config.mjs (load + validate), secrets.mjs (the contract), leftovers.mjs (the id check)
scripts/  command-line entry points
tests/    node:test suites
docs/     architecture, onboarding, operator handoff, writing rules
seeds/    starter seeds (skeleton, mechanics, origin)
runs/     the clone's run folders and CTA log (kept by the update bridge)
schema/   the Airtable layout airtable-create builds
.claude/skills/  /onboard /run /pot /farm /mint-link /check-links /sweep /weekly
```
