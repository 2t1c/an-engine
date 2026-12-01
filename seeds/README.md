# Starter seeds

Three proven seeds, each a skeleton (the thread's shape with closed placeholders) and its mechanics
(why it converts, what never changes, what a pot may vary). `/pot` fills a skeleton into a new thread.

| Seed | Shape |
|---|---|
| olive | buy-for-your-parents stack: the reader buys for someone else |
| peach | first-person stack, identity payoff, cross-referenced substances |
| clover | life-quality list with two substance pivots and six free items |

Load them into your Registry base once (after `npm run onboard -- airtable-create`):

```sh
npm run onboard -- seeds
```

It adds a Seeds row per folder here that your base does not have yet, with Status Active.
Seeds you mint later with `/seed-mint` live only in your Airtable.
