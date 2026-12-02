---
name: weekly
description: The weekly numbers and the profit-share settlement - views, clicks, orders and commission per page for a week, and the settlement statement for a paid-out period. Use when someone asks "how did the week go", "weekly report", "send the report", "settle December", or "what do we each get".
---

# /weekly: the week's numbers and the split

## The weekly report

```bash
npm run weekly-report                         # last Monday-Sunday week, printed
npm run weekly-report -- --week 2026-12-07    # a given week (its Monday)
npm run weekly-report -- --send               # ...and posted to the Telegram weekly topic
npm run weekly-report -- --no-views           # skip the X views read
```

Views are each page's threads posted that week (first tweet, read on X when the report runs).
Commission is the owner's Levanta account by sale date; expenses are the approved rows of
`books/expenses.jsonl`. The net and the split are an **estimate** until Levanta pays out, and Levanta
settles a day or two late, so a Monday report undercounts Sunday.

Railway posts it every Monday (`--send`). Run it by hand for any other week.

## Settling a period

Run once Levanta has paid out for the period's sales:

```bash
npm run settle -- --from 2026-12-01 --to 2026-12-31            # the statement, printed
npm run settle -- --from 2026-12-01 --to 2026-12-31 --record   # ...and appended to books/settlements.jsonl
```

The rules (the operator's share, which costs come off first, the carry of a loss) are in
`lib/books.mjs` and follow the signed agreement. `--record` is a bookkeeping write: show the printed
statement to both parties first, then record it and commit `books/`.

## Expenses

**Log every cost when it is incurred** with `npm run expense -- add --category rt --amount 24 --paid-by operator --rts 12 --note "T2 on <page>"`.
It appends the row below and posts it to the group's expense topic (`telegram.topics.expenses`).
RT boosts and other per-thread spend are shared expenses the operator pays and bills monthly
(agreement 3.3A): on the 1st, `npm run expense -- month --month <last month> --send` posts the total
the owner pays the operator; he then recovers it from commissions before the split.


One JSON line per cost in `books/expenses.jsonl`:

```json
{"date":"2026-12-03","category":"typefully","amount":29,"paidBy":"owner","approved":true,"note":"December plan"}
```

`category` is one of rt, buffer, xPremium, typefully, airtable, ai, hosting, pages, other; `paidBy` is
owner or operator (whoever paid is reimbursed before the split). An `rt` row also carries `rts`, the
number of RTs it bought, so the report shows the week's RT count and the cost per RT against the agreed
price list. Only `approved: true` rows count, and
a cost the agreement does not list needs both parties' yes before it is approved. A malformed row is
reported, never guessed at.
