# The thread laws — the single canonical statement

**Do not restate these laws anywhere. Point at this file.**

That instruction is the whole reason this file exists. Over one day, five separate findings turned
out to be manufactured by a *restatement* of a law rather than by anything wrong with a thread:

| # | Where the stale/ambiguous text lived | What it cost |
|---|---|---|
| 1 | A stale copy of the write-thread skill said "never name the brand" | A check was built enforcing a repealed rule, and 8 false findings were reported by a reviewer given that rulebook |
| 2 | `outline.mjs` planned run-up beats onto slots the listicle already owned | The operator's hardest law broken twice off one donor |
| 3 | `thread-brief.mjs` printed "hook is VERBATIM" | A reviewer penalised a correctly paraphrased hook and told the writer to restore verbatim |
| 4 | `prompts.mjs` required CTAs "built on 'This is my'" AND "sharing no opening words" | Unsatisfiable; the model was also shown the retired third-person form as its fill-in example |
| 5 | A review harness restated the ramp as "two tweets **before its criterion**" | Three tweets instead of two, which makes mold M0 unbuildable; a correct thread was rejected |

The pattern is always the same and it is worth naming, because it will happen again the moment
someone types a law into a prompt instead of linking here: **when the writer and the check disagree,
look for two orders competing for one slot before blaming the writer.** The writer almost always
obeyed something. The question is what.

---

## LAW 1 — the run-up, and the criterion that must precede the ask

The shape is three positions. It is a **two-tweet ramp**, not three:

```
    N-2   INTRODUCE   name the substance and why it belongs here
    N-1   CRITERION   what separates the version that works from the shelf junk
    N     THE PLUG    the ask
```

The criterion is what separates a real product from junk — never merely the substance's name:

- "Most ashwagandha on the shelf is raw root powder at a dose no study ever used."
- "The catch is the form. Glycinate absorbs cleanly, oxide mostly passes through."
- "High-EPA triglyceride, not the cheap ester capsules."

**THE ORDER IS ABSOLUTE: introduce, then criterion, then marker.** A criterion after the marker means
the thread sold before it justified. If you are about to write a criterion in the tweet *after* a
plug, the plug is in the wrong place: **move the plug down, not the criterion up.**

The criterion may not be the substance's first appearance — that is what position N-2 is for. It is
satisfied by the ramp, and **never by inserting a line into the hook**. Two separate agents reached
for the hook insertion and both were rejected for it: the inserted line contradicted the thread's own
body each time.

Criterion and plug must answer the **same question**. A criterion about form is followed by a plug
about form, not about dose or convenience.

**Both ramp beats RIDE the numbered items already in those slots.** Keep each item's meaning and
number and land its last line on the beat it owes. You are adding a tail, never replacing an item.

### The ramp is ONE beat, not two, in a roundup

A roundup's item tweet **is** the substance and the hook has already agitated, which is why the shape
runs two tweets per product instead of three. That single beat still owes the criterion in its final
line. `runUpIssue` takes `{ shape: 'roundup' }` for this; `discriminationIssue` has its own exemption.

Read this before quoting a ramp length: **the length comes from the outline** (`SHAPES[shape].runUp`),
never from a number typed into a prompt. Hardcoding "two" recreates the contradiction one layer up.

---

## LAW 2 — position

### The first plug

Tweet **3-4** is the proven window; a four-beat conceptual thread puts it at 5 by design and that is
also fine. Past 6 the money roughly halves — only ~5-12% of hook readers reach a plug at all. Never
adjacent to another plug. Never after the sign-off.

### The second plug

It goes **immediately before the SECOND-TO-LAST numbered point**, so two items
still follow the ask and the thread never ends on a sale. It used to sit before the LAST point, one
place later.

Why it moved, and why this one is not a guess: on the 463 two-product threads where `subid1b` tags
the second plug separately, it converts *exactly* like the first — **EPC $0.384 against $0.381, CVR
5.30% against 5.31%** — on **55% of the clicks**. Its deficit has never been persuasion; it is that
half the readers are gone by the time they reach it. A point of retention buys back clicks that
convert at the first plug's rate.

**This is the one that drifts, so write it deliberately.** The first plug's position is gated —
a draft whose opening ask starts past the window fails. The second plug's is not: nothing blocks a
hand-written thread that parks it before the final item out of habit, which is exactly how 61% of
August's *first* plugs ended up at tweet 5+ while a scoring tool watched and never objected. On a
thread too short for the second-to-last point to clear the first plug, keep the two apart — never
adjacent — and take the later slot.

If a mold names its plug slots, hit them. If hitting them would break Law 1, **add the missing ramp
tweet** rather than moving the plug.

---

## LAW 3 — what we plug

The product must be the substance **and the form** the thread argued for. If the body recommends
glycinate, the plug may not sell citrate. If a criterion calls raw root powder a lottery, no later
item may tell the reader to use raw root powder.

No body item may give away free what the plug sells.

**Two plugs never share a URL.** One link is one subid, so a shared link means the second plug earns
no attribution of its own and the reader sees the same card twice.

**Every commercial ask carries its link.** A sell with no link is not a weak plug — every tool here
finds plugs by scanning for tracked links, so it is invisible: it spends a tweet and the reader's
trust and earns nothing.

---

## LAW 4 — plug shape

Three beats, a blank line between each, the bare link alone on the last line, **nothing after it**.

**(a) Opener** — one of: objection · admission · failure-mode · personal-limit · form-declaration ·
conditional-usage · sourcing-question. Never open on a dose or a spec (`spec-led` is a hard fail).
Never *lead* with the brand — naming it later, in the middle beat or the CTA, is fine and often
better than a coy "the one I use". Pick the move that **fits this item**; the brief's recent-moves
list is context, not a veto.

The two openers must differ in **wording**, not merely in category label. "I kept buying X and
wondered why nothing changed" and "The hardest part was accepting the cheap bottle I had rebought for
years was wrong" are the same move in different clothes.

**(b) Middle** — name the exact relevant **form** and explain the **verified selection criterion**
that makes this product fit the preceding point. Give the reader a useful comparison or decision,
not generic benefits or invented specificity. Vary the syntax between the two middles.

First-person use, a duration or a personal outcome may appear only when it is true of the actual
account speaker and supported. None is required. Never invent a treatment result, purchase,
quotation or personal encounter to satisfy a template. A criterion-based recommendation does not
need a fictional user story. Never cure/treat/prevent, never a disease name, never an invented
number; apply LAW 7.

This editorial clarification is in force with [Thread craft](./thread-craft.md).
Existing runtime checks still apply: surface a conflict instead of fabricating copy or bypassing a gate.

**(c) CTA** — short, first person, carrying the disclosure, and built on a **recommendation verb**:
say what you DO with it, not that you own it. `This is the magnesium I use:` · `The one I take:` ·
`I buy this standardised KSM-66, 5% withanolides (#ad):` — the disclosure rides on the CTA line, then the bare link on its own line.
Use “I use/take/buy” only when true of the account speaker; a truthful recommendation can say
“I recommend comparing…” instead. The length is whatever the line has to carry; there is no word count.

`ctaStyleOf` in `unschedule-old-plugs.mjs` is the machine copy of this law and the judge scores
against it. It accepts an `I <verb>` the reader can hear a person saying (use · take · buy ·
recommend · keep · get · order · run · trust · stick with · reach for · swear by · go back to).
Three shapes are RETIRED and score as dated: the bare possessive `This is my magnesium:`
 ( — it states ownership where the reader needs an endorsement), the
third-person possessive ("Lorenzo's magnesium pick"), and `Get it here:` outside the first-party
case below.

What must differ between the two CTAs is the **tail**. When the criterion is specific, put it in
the CTA line: "I buy this standardised KSM-66, 5% withanolides" beats "This is my ashwagandha",
because the reader is holding a checklist and the line says this is the one that passes it.

**First-party exception:** our own product (gumroad/ebook) uses `Get it here:` and carries **no**
affiliate disclosure. There is no commission to disclose.

Max **280** characters, every URL counted as **23**. Leave headroom: a tweet at 279 is a
publish-time hazard.

---

## LAW 5 — the hook

Keep the promise, the structure and the specifics; **paraphrase inside the sentences**. Target
**85-90%** similarity. Above ~93% is a near-duplicate; below ~72% throws the proven asset away.
Swapping a tense and an adverb is tinkering, not paraphrase. The 85% is the floor at
publish for a cover (`laws.json` `hook.coverFloor`): between 72% and 85% only with a declared
`hookDrift` class on the spec, below 72% never. `style/cover-shape.md` carries the four drift
habits the Sep 4-6 autopsy measured and the rule that answers each.

"Hook is VERBATIM" is **repealed**. Do not restore a hook to verbatim, and do not ask a writer to.

Item 1 belongs to the outline, not the donor, and on any list it is **the list's strongest item** (below).

### The lead item

Every numbered first tweet carries it. A numbered
first tweet ends on "1. <item>", and that one line is all of the list the feed shows. Jev reads each item
alone under the hook (`lead-pull-read`). When another item beats item 1 by `laws.json`
`hook.leadItem.margin`, **the two trade places**: that item leads and item 1 takes its slot.
- **Every word is kept**, everything between keeps its tweet, and the list is renumbered.
- **Where it happens:** in the donor before the plug plan (`scripts/row-skeleton.mjs`), and in every drafts
  row, in every lane (`scripts/run-lead-item.mjs`, run first by `run-row drafts`). Code: `lead-item.mjs`.
- **Items that never lead:**
  - the last item;
  - an item carrying a link;
  - an item that shares a tweet or runs into the next item's tweet;
  - an item that opens on "Then…" or "Next…".
- **Two guards:**
  - a list Jev reads as a sequence (steps, a story, a countdown) keeps its order (`lead-order-read`);
  - an item that leans on its neighbour stays put (`lead-follow-read`).
- **At the drafts stage**, a swap may not give the canonical thread gate a new kind of issue (so a plug
  never leaves the CTA window), and a cover's hook must still clear the hook gate.
- **A swap is not a harvest edit:** a verbatim harvest is measured against its source swapped the same
  way.
- **A swap happens once:** a row is never swapped a second time, and copy the owner edited keeps the
  owner's order.
- **Every swap shows** as a "Lead item" line in the drafts packet, for information: it is not a review.
- **Evidence:** `learnings/lead-item.md`.

---

## LAW 6 — the body is the asset

Same item **count, order, numbering and density** as the donor. Never add, drop, merge or renumber. The
one change of order is the lead item swap (LAW 5), which keeps every word.

**A cover is written as a pot of its donor** (`laws.json` `farm.$coverAsPot`). The
shape above still binds; the items themselves are new, written into the donor's skeleton, and the
`dials` ticket names any hook component turned. Only a ticket that turns `count` changes the count, and the hook's promise changes with it.

**Never overwrite an item with product copy.** That is the failure the operator calls "we abolished
the body". Never leave a tweet ending mid-sentence — a trimmed tweet at 277 chars passes every length
check and is still broken.

Do not reuse one sentence construction three or more times across the body, and do not let every
tweet land at the same length. Fourteen consecutive tweets inside a 28-character band is a machine
signature, not writing.

---

## LAW 7 — compliance

No disease names, no unhedged claims, no invented statistics. **A study count or prevalence figure
inherited from the donor is still a claim you are making**: hedge it or drop it. Close with the
account's exact closing line and disclaimer.

> **Unenforced.** No gate checks this today: it is the writer's job on every cover.

---

## LAW 8 — plug budget

By body length, before plugs are spliced: **≤10 → 2 · 11-15 → 3 · >15 → up to 5**. A roundup of 3+
distinct products gets **one plug per product**. Never fewer than two.

"Exactly two plugs" is repealed — it described the old pipeline, not conversion.

---

## LAW 9 — one sentence per paragraph, and the bridge is stricter

**"Overall we don't want to stack 2 sentences together. If staccato then it's fine."**
 (.) Two full sentences in one block is a wall the eye slides off. A run of short
beats is rhythm and belongs together, so the dividing line is LENGTH, not sentence count.

This law was enforced by two gates for four days before it was written down anywhere. It is the
reason three threads on the 08-31 slate failed their first dry run.

**In the body**, a paragraph is a wall only when EVERY sentence in it clears `laws.json:
tweet.stackedMin`. `stackedSentenceIssue` gates it, `unstackParagraphs` fixes it. The verbatim hook
and the account's own closing and disclaimer are exempt — they are not ours to re-space.

**In the tweet before a plug, ANY two sentences in one paragraph fail.** There is no length floor
and no staccato exemption. `bridgeWallIssue` gates that one, on `gluedParagraphs`.

So this line is legal in a body tweet and illegal as a bridge:

```
Flat energy. Foggy afternoons. Slow recovery.
```

The asymmetry is deliberate — a bridge is the last thing read before the ask and it gets the
stricter rule — but nothing said so, and a writer who learned the length rule from the body reads
the bridge failure as a bug in the gate. The shape it exists to catch is the plug's MIDDLE beat,
which stacks the protocol sentence and the outcome sentence by habit: ten of the sixteen walls on
one early slate were exactly that.

**A plug at tweet 2 is exempt**, because its bridge would be the hook, and the hook is copied from a
donor that already earned its views. Re-spacing it is never the right fix.

---

## The operator-edit rule

"after the operator did the editing, it means the hook is ready and the
structure is okay. Other than those two, you can still make edits."

Once the operator has edited a thread (in its review draft or anywhere else), two classes of finding
are settled and ship as logged warnings:

- **The hook (LAW 5):** a cover hook under the floor, declared drift or not. The duplicate edge
  still blocks, because above it the hook is a copy of someone else's post, and so does an
  unmeasured donor.
- **The structure (LAWS 1, 2 and 4):** where the ask opens, the criterion before the ask, the heavy
  ask's own bridge tweet, the bridge landing on the plugged substance, a one-sentence bridge, an
  argued substance left unsold, and adjacent plugs.

Everything else still blocks: 280, placeholders, banned topics, em dashes, compliance (LAW 7),
links and disclosures, the disclaimer and sign-off, the plug budget (LAW 8) and readability (LAW 9).
Small fixes such as sentences stacked on one line are ours to make without asking the operator;
make them and ship.

The spec declares it with `operatorEdit: { message, at }`, where `message` is the operator's own
words. `publish-thread.mjs` settles only the two classes above (`OPERATOR_EDIT_STRUCTURE`,
`operatorEditSettlesHook`). The ledger row carries `operatorEdit` with each finding it shipped
through, so an operator-edited thread can always be told apart from one the gate passed clean.

---

## Open, and needing an operator ruling

Two numbers currently contradict each other and were **not** guessed:

- **Mold M5** requires "16-20 items", one item per tweet, landing at 21-25 tweets against a hard
  20-tweet ceiling. A mold-lane M5 write is unshippable at its documented size.
- **Mold U6** says "never pad it to 15 tweets"; `cta-audit.mjs` fails it over 12. The 12 was chosen
  unilaterally when that file was written. Whichever is right, the two must become one number.
