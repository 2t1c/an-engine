---
name: farm
description: Read-only console for the seed farm - the seeds and their pots, which pots performed, the Harvest pool and the Seed-Eligible queue. Use when someone asks "how are the seeds doing", "show me the pots", "what can I run today", "anything seed-eligible", or before a /run picks its pots. Never writes.
---

# /farm: what the farm holds, read-only

```bash
node farm-status.mjs                 # the console: pool, watchlist, seeds and their pots, cooldowns
node farm-status.mjs --pots [seed]   # every pot, one flat list with links (optionally one seed)
node farm-status.mjs --cells [seed]  # each seed's dials read against its control
node farm-status.mjs --checkpoint    # one line: has any pot performed yet?
node farm-status.mjs --json          # machine-readable
```

How the farm works, in four lines:

- A **seed** is a proven thread made into a skeleton (`seeds/<name>/`). Only **Active** seeds take pots.
- A **pot** is a thread filled from a seed (`/pot`). It gets 3 chances; one that clears the gate
  (`laws.json` `farm`) once **performs**.
- A pot or cover that clears the full gate enters the **Harvest pool**: a proven body that can be
  reposted on another page.
- A body that keeps performing becomes **Seed-Eligible**: it can be made into a new seed. Making one is
  the operator's call.

Report what the console printed, verdict first ("3 seeds active, 11 pots, 2 performed"), then the table.
A number the console could not read is **unread**, never 0. This skill changes nothing: the gate
(`harvest-gate.mjs`, on its schedule) writes the verdicts.
