---
name: run
description: The daily health-thread run for this clone's pages - read the hot list once, pick donors (and seed pots) and products for every active page, put ONE brief in front of the operator, and once it is approved write, gate, draft, mint, schedule and read back the whole day in one pass. Use when someone says "do the run", "run tomorrow", "fill tomorrow", "continue the run", or names a run id (R2026-12-05). --dry rehearses without writing.
---

# /run: one day of threads, one approval

The operator approves **one brief**. Everything after it (writing, gates, drafts, hook media, links,
scheduling, readback, logging) runs in one pass without asking again.

## Done means

Every slot on the approved brief is either:

- **scheduled**: Typefully read it back with the approved copy, every tracked link landed on its product
  (`check-links`), and the CTA log has its row; or
- **named in the report** as held or empty, with the reason.

Anything not read back from a provider is **unverified**, never "fine".

## Where things live

| What | Where |
|---|---|
| Pages, voice, closing, disclaimer, Typefully set | `config/pages.json` |
| Posting window, time zone, posts per page per day | `config/engine.json` `posting`, `buyer.timezone` |
| Product shelf (ASIN, title, EPC, fits) | `products.json` |
| Run work folder | `runs/R<date>/` (commit it: a cloud session forgets everything else) |
| CTA test log | `runs/cta-log.json` (`CTA_LOG` moves it) |
| About-me tweet per page (optional) | `config/about-me/about-me.json` + `images/` |
| Writing rules | `docs/thread-laws.md`, `docs/thread-craft.md`, `docs/glue.md`, `docs/cta-templates.md` |
| Seeds and substance facts | `seeds/<name>/`, `docs/substance-cards.md` |

`WORK = runs/R<date>`, `DAY = <date>` (the posting day).

## The day

1. **Intake (read-only).** `npm run secrets:status` (every key the run needs is set),
   `node scripts/deps-check.mjs` (exit 1 means `npm install` first). Read the active pages, the shelf,
   yesterday's report and any open question.
2. **Hot list, once, live.** `node scripts/hotlist.mjs --out WORK [--hours 48] [--top 45]`, then
   `node scripts/hotlist.mjs bodies <tweetId>... --out WORK` for the heads you might cover. Then the proven
   pool: `node scripts/pick-donors.mjs DAY --out WORK` (writes `WORK/picker-DAY.json` and each body to
   `WORK/donors/<recId>.txt`; never run it twice). If the swipe is more than ~12 h old, say so.
3. **Pick.** One thread per active page per day (`posting.threadsPerPagePerDay`). For each page:
   - a **cover** of a hot or proven donor (big, recent, on the page's niche), or a **pot** of a seed
     (`/pot`; pots earned 2-3x covers per view on the origin system, so give seeds a share every day);
   - a heavy and a light product from `products.json` that fit the hook, heavy = best EPC that fits;
     supplements only, and a new product must be Prime / ships from Amazon before it enters;
   - a slot inside the posting window, most of them in the heavy cluster, about 30 min apart.
   Then write the plug plan per page into `WORK/plug-plan.json` (shape in the header of `plug-plan.mjs`)
   and run `node plug-plan.mjs check WORK` until it is clean.
4. **Brief = the one stop.** One packet readable in a minute: per page the donor (link, views, age) or
   seed, the hook angle, heavy and light products, the slot in the operator's time zone, then the plug
   plan block (`node plug-plan.mjs brief WORK`). Put anything you are unsure of on the brief as a
   question. **Wait for the operator's words**; edits to the brief are its approval.
5. **Write** to the approved plug plan, word for word on titles, hand-off and duration. A fresh body for
   every cover on the donor's structure and style: hook at 80%+ of the donor, body overlap with the donor
   at most 10%, the day's threads kept apart from each other. Two CTAs per thread, heavy then light, from
   `docs/cta-templates.md`. Every page ends on its own `closing` and `disclaimer` from `config/pages.json`.
   Write `WORK/rows.json` and one gate spec per thread in `WORK/drafts/X<MMDD>-<page>.json`
   (formats: header of `scripts/hand-run.mjs`).
6. **Gate.** `node scripts/hand-run.mjs check --work WORK --date DAY [--shared]` until every row is ✓.
   Fix your copy, never the gate. `--shared` names the phrases two threads share.
7. **Drafts.** `node scripts/hand-run.mjs prepare --work WORK --review WORK/review --date DAY` makes the
   `[REVIEW]` drafts in each page's Typefully set, puts hook media on tweet 1 (no body media) and the
   about-me tweet second to last when the file exists. Check every `NO HOOK MEDIA` line it prints.
8. **Ship.** `node scripts/hand-run.mjs ship --work WORK --review WORK/review --date DAY` mints the
   Levanta links, puts them in, mirrors to Threads, schedules each row at its slot, swaps to Geniuslink
   when configured, reads every draft back, follows every link to its product and appends the CTA log.
   `--dry` first if anything changed since the brief. Levanta minting runs where the API is reachable
   (Railway or a local machine); a sandbox that cannot reach it gets `UNVERIFIED`, never a guess.
9. **Commit** `runs/R<date>/` and `runs/cta-log.json` to this repo.
10. **Report** (below).

## Stop only for

1. the brief, until the operator answers;
2. a choice the brief did not cover: a swap outside it, a new product, an extra page, a rule change;
3. a gate that will not pass after two honest rewrites (hold that row, ship the rest).

## Report

- **Verdict first**: "N of M scheduled, K held".
- A table: page · slot (operator's time zone) · donor or seed · heavy / light · draft link · status.
- Held rows with the reason, and everything **unverified**.
- One line on what the next run should change, if anything.

## Never

- Schedule anything the brief did not approve, or outside the posting window.
- Reuse an earlier body or another page's copy as a shortcut.
- Put a product the page has never been approved for on a plug, or a non-Prime product.
- Print or paste an API key.
