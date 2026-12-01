---
name: pot
description: Write ONE pot - a thread filled from an Active seed's skeleton (seeds/<name>/skeleton.md) - for a page, gate it and ship it inside the day's run. Use when someone says "write a pot", "fill the olive skeleton", "give <page> a clover pot", names a seed with an angle, or when /run gives a page a pot slot.
---

# /pot: fill a skeleton, ship it, let the numbers judge

A pot is a new thread written into a proven skeleton. The skeleton and its mechanics are the spec;
the only writing is the filling. A pot that restructures the thread is a new thread, not a pot.

## 1. Load the seed

- `seeds/<name>/skeleton.md` (the beats, the closed placeholder vocabulary, the gates each tweet meets),
  `seeds/<name>/mechanics.md` (why it converts, what NEVER changes), `seeds/<name>/origin.json`
  (the thread it came from; `pot-gate.mjs` reads its hook shape).
- The Seeds row in Airtable (`npm run onboard -- seeds` loaded the starter three): its record id and
  `Version` stamp the pot. Status must be **Active** (or Approved). A Proposed or Dormant seed takes
  no pots.

## 2. Fill it

- **Fill only the placeholders the skeleton declares.** Invent no new ones. The mechanics' NEVER CHANGE
  line is law.
- Substances come from a card in `docs/substance-cards.md`; a card that does not fit the seed's frame
  honestly is the wrong card. Products come from `products.json` and must match the substance named in
  that item: never a magnesium link under a creatine point.
- Get each plug's substance terms before writing its bridge (the gate reads the bridge for them):
  `node -e "import('./checks.mjs').then(m=>console.log(m.substanceTermsFor({asin:'<ASIN>',title:'<FULL TITLE>'})))"`
  Pass the **full** title.
- Write to be skimmed: one sentence per line, blank line between, every bridge closes on "But".
- `{CLOSING}` and `{DISCLAIMER}` become the page's own `closing` and `disclaimer` from
  `config/pages.json`. `{LINK}` / `{LINK2}` stay as `{{LINK}}` / `{{LINK2}}` until ship mints them.
- Read it through once as a reader before gating: does every item deliver, and does each plug arrive as
  the answer to what the line before it asked? (`docs/glue.md`, LAW G3.)

## 3. Ship it in the run

A pot ships through `/run` like any other row. In `runs/R<date>/rows.json` the row also carries:

```json
{ "potOf": "olive", "seedRecId": "recXXXXXXXXXXXXXX", "seedVersion": 2, "dials": [] }
```

`dials` lists what you deliberately changed from the seed's home cell (`{ "dial": "topic", "from": "...",
"to": "..." }`); an empty list is a control pot. Then `hand-run.mjs check` gates it as a pot (seed
origin, not a donor), `prepare` titles the draft `[Pot·olive]`, and `ship` logs it as `lane: pot` so the
farm reads it against its seed.

Outside a run, gate a single pot spec with `node pot-gate.mjs <file>.json`.

## Never

- Change a seed's structure, its asks' positions or its count lines (clover's "six of the eight") to fit
  a product.
- Use a Proposed or Dormant seed.
- Add a third ask to a two-ask seed without the operator's yes.
