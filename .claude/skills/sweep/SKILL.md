---
name: sweep
description: Run every check the engine has across all active pages in one pass - links, CTA quality, scheduling, tracking - and report what needs fixing. Use when someone says "sweep the accounts", "check everything", "is anything broken", "audit the queue", or before a big push. Read-only until the operator approves one batch of fixes.
---

# /sweep: is anything broken?

```bash
node sweep.mjs --dry          # every check, no writes, no Telegram
node sweep.mjs --dry --slow   # plus the slow craft pass (minutes)
node sweep.mjs --json --dry   # machine-readable
```

- A step that did not finish is **unchecked**, never passing. Say which ones and why (usually a missing
  key: `npm run secrets:status`).
- Report: verdict line ("clean", or "4 findings, 1 critical"), then a table of findings, most severe
  first, each with the page, the draft link and the fix.
- Then offer **one** batch of fixes and wait for the operator's yes. Never unschedule, delete or edit a
  draft on your own.
- The scheduled sweep on Railway runs `node sweep.mjs --alert-critical` and pings Telegram only on a
  critical finding.
