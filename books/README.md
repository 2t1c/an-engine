# Books

The owner's partnership books. Engine updates never change this folder.

- `expenses.jsonl`: one approved (or pending) expense per line, in USD:
  `{"date":"2026-12-03","category":"rt","amount":24,"paidBy":"owner","approved":true,"note":"T2 on kim"}`
  Categories: rt, buffer, xPremium, typefully, airtable, ai, hosting, pages, other. `paidBy`: owner or operator.
  An expense counts only once `approved` is true (both sides agreed in writing).
- `settlements.jsonl`: written by `npm run settle -- --record`, one line per settled period, with what carries forward.

`npm run weekly-report` reads both, with the owner's Levanta account.
