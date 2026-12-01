---
name: check-links
description: Verify every affiliate link in a draft or page lands on the product it is supposed to sell, and trace any link back to the draft, page, tweet and subid that owns it. Use before scheduling a monetized draft, after any hand edit to a link, or when someone asks "check these links" / "which thread does this link belong to".
---

# /check-links: does the link go where we think it goes?

"Is it a URL" and "does it return 200" both pass on a dead plug (a truncated link can land on the Amazon
homepage with a 200). The only question that matters: **follow the redirect, read the final URL, and
confirm its ASIN is the one this thread's ledger row says we sell.**

```bash
node check-links.mjs --draft <typefullyDraftId>     # one draft
node check-links.mjs --account <page>               # every unpublished draft on a page
node check-links.mjs --link https://lvnta.com/lv_x  # reverse: which thread owns this link?
node check-links.mjs --draft <id> --json            # machine-readable
```

Exit 1 means something is broken.

## What it catches, costliest first

1. **Lands on a non-product page** (storefront, search, a 404 dressed as a 200).
2. **ASIN mismatch** with the ledger: it sells a different product than the thread argues for.
3. **Missing attribution** (`maas` / `tag` / `aa_adgroupid`): the click happens, the commission does not.
4. **Borrowed link** from another draft: two threads' money merge into one subid.
5. **Trailing punctuation** glued to the URL, malformed lvnta links, bare retailer URLs.

## Reporting

Lead with the count ("14 links, 13 good, 1 broken"), then one line per broken link with the Typefully
URL of the draft that holds it, so the fix is one click away. A link that did not answer is
**unverified**, not good. `/run`'s ship step runs this on every draft; run it yourself after any hand
edit.
