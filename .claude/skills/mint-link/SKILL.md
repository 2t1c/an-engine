---
name: mint-link
description: Mint a tracked Levanta link for a product on one of this clone's pages, or fill every MINT placeholder in a pasted draft. Use when someone says "mint a link", "get me a link for <product>", or pastes a draft with MINT where links go. Mints and returns; changes no copy.
---

# /mint-link: mint a tracked link, nothing else

```bash
node mint-link.mjs --asin <ASIN> --subid <subid>
```

It prints `MINTED <asin> <subid> <url>` and writes its own ledger row (`ledger.jsonl`).

- **The ASIN:** given, or looked up by name in `products.json`.
- **The subid:** `<page levantaSubidPrefix>-<slug>-<suffix>` (prefix from `config/pages.json`), under 50
  characters; `-b` for a second product in the same thread, `-c` / `-d` beyond. No page given: ask for it
  in one line.
- **The link that goes in a thread is the `https://lvnta.com/lv_...` form**, never a raw amazon.com URL:
  only the lvnta hop is counted by Levanta.
- Levanta must be reachable from where this runs (Railway or a local machine). If the call fails on the
  network, say so; never hand back a made-up or reused link.

**A draft full of `MINT`:** resolve each placeholder to the product that line argues for, mint one link
per placeholder, return the draft with the URLs in place, and leave every other character as written.

Then run `/check-links` on the new link: a link that lands on the wrong page is worse than no link.
