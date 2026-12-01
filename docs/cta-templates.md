# CTA templates

The fill-in version of the plug: the heavy CTA (3 tweets), the light CTA (2 tweets), variants by thread
type, and a slot bank per product. `plug-lint.mjs` enforces every rule here that a machine can read, and
`hand-run.mjs` runs it at check, prepare and ship.

**How to use.** Pick the heavy product and the light product, copy the templates, fill the slots from the
bank, then reword the free text per page. The fixed words stay ("Which X?", "But most", "Here's the ... on
the back to check: ↓", "If you're looking to ... look for ...", the close); the rest is reworded so no two
pages share sentences (limit 10% overlap). Count every tweet: under 280 with the link counted as 23, the
light plug around 250.

**Never fill a slot you have not checked.** A `credential` goes in only if the exact product's label or
Amazon listing shows it; recheck on the live listing when you mint. Every risk, mechanism and stat must be
true for that form. No dose numbers in a plug, no disease names, no "treats/cures", no felt result in the
persona's voice, no `#ad`, no promo line. A deficiency or study stat goes in only with a source you can name
(NHANES, a named paper); otherwise use the soft wording in the bank.

**Passing the gate.** `pot-gate.mjs` wants one sentence per paragraph in the tweet just before each plug (the
heavy criterion is exempt), and every tweet at 280 or under with the link counted as 23. Its rhythm notes are
advisory.

**Point frame.** The heavy and light CTA points carry no list number in any style ("3.", "3)", "Step 3"),
even inside a numbered list. The list's own items keep their numbers and count past the CTAs (1, 2, CTA, 3,
4 ...). The title names the product unless the hook already does.

**Listicle placement.** In a numbered list of signs, habits or foods, the heavy CTA sits early (item 1-3).
After it, run at least three more real points with no plug, then put the light CTA on one of the last two
points. A list too short for that is made longer (8 items is the default), never padded.

**Product listicles: plug every product item.** When every item IS a supplement ("only 5 actually work"),
each shelf product carries its own plug: item 1 the heavy 3-beat, middle items a 2-beat (the point ends on
the trap "But most X is…", then an H3 "Which X?" plug), one of the last two the light L1/L2. An item not on
the shelf is swapped for a shelf product, never left unplugged.

**Heavy slot = highest payout per sale that honestly fits the hook.** Lower-payout products take the light
slot unless the hook is about them.

## Heavy CTA (3 tweets)

**H1 point**
```
I take {product}, {when}

{benefit sentence: "It {benefit A}, {benefit B} and {benefit C}."}
{source line, only if the donor quotes a real expert: "{expert} takes it {when}."}

{without a source: one mid-length mechanism sentence}

But only if it actually gets into your body…
```

**H2 criterion**
```
{setup: what the front says}.

But most {wrong form}, {agitate: what it does to you}, {second true failure}.

{cost / symptom line}. Here's the {thing} on the back to check: ↓
```
Example (omega-3, 238 chars):
```
The box shouts 1,000mg.

But most cheap capsules are ethyl ester, a form your body struggles to absorb, and many go rancid before you open them.

You pay to swallow spoiled oil and burp fish all day. Here's the number on the back to check: ↓
```
Keep the ending wording ("Here's the number / form / ingredient list on the back to check: ↓"); swap only
the thing to check. It hints, never answers: the plug's "Which X?" answers.

**H3 plug**
```
Which {noun}? {right form}, {credential}. Not {wrong form short}.

I take it {when}, every {day|night}, for {duration} now. It helps with {help X}, {help Y} and {help Z}.

{close}
<link>
```
The second sentence opens in the first person ("I take it with breakfast.", "I take one scoop each morning.") to show
personal use. It states the habit only: no
invented story, no felt result, no dose.

**It names how long.** Shape: "{I take it | Mine goes
down} {when}, every {day | night}, for {duration} now." Examples: "Mine goes down after dinner, every night, for two
years now." / "I take it with breakfast, every morning, for three years now." Rules for `{duration}`:
- Months or years only, written in words ("eight months", "two years", "over three years"). Never days or weeks
  (reads like a trial, not a habit), never longer than the page's persona could plausibly have used it.
- **One duration per page and product.** Before writing, look up that page's last `duration` for the same product
  in the CTA log and reuse it (move it forward only when real time has passed). A page must never say "two years"
  for magnesium on Monday and "six months" on Friday.
- It is usage, not a result: no "and I've never slept better" after it.
- Log it in the CTA log as `duration` ("2y", "8m"). The longer line still has to keep the plug under 280.
`{close}` carries weight. Match `{when}` to line 2.
- **Default:** "This is the {noun} I take every {night|morning|day}:" or "This is the {noun} I recommend to everyone:".
- Now and then: "This is my favorite {noun}:" / "If I could keep only one {noun}, it's this one:" /
  "This is the one {noun} I never let run out:".
- Who-for only when the thread already names the person: "The {noun} I buy my dad:".
`plug-lint.mjs` CLOSES holds the list ("The one I recommend:" and "This is my {noun}:" still pass). Log which one in
the CTA log as `close`.


**Personal touch lives in the title.** A named product point opens "I take {product}" (heavy) or
"I add {product}" (light), with no list number: "I take magnesium glycinate, an hour before bed", "I add ashwagandha KSM-66, with dinner".
Problem or sign titles ("Too little omega-3", "A jaw that won't unclench") stay as they are.

### Thread type first: taking the substance is the main path

A plug bolted onto a thread that is not about taking the substance reads as an ad. Fix the type of the thread, so the product sits in it natively. The main path always makes taking the substance itself the point.

**Decide the thread type before writing a word.** A thread is *native* when taking the substance can honestly be
one of its items:

| Native (plug as `I take X`) | Not native (change the type) |
|---|---|
| habits, routines, rules, "do this", "how to fix X", "what I'd do", foods + supplements for X, a protocol | "avoid these", "worst", rankings, signs or symptoms, causes, a story, a life or happiness list, an expert's own list that doesn't include the product |

**Main path:** the heavy point is the act of taking it: "I take {product}, {when}", no list number (the H1 template below).
**Alternative paths** (mistake / sign / cause / story variants below) are a fallback, used only when the type
cannot be changed without breaking the hook gate. They are no longer the default for non-native donors.

**How to change the type** (body first, hook only by its frame word):
- "Avoid / never / worst" -> "do / always / best": "A neurologist avoids these 5 things" -> "A neurologist does these 5
  things"; "10 worst combos that make you fat" -> "10 combos that make fat loss easier", and "I take omega-3 with
  breakfast" sits in it as a real combo.
- Signs or causes -> "signs, and what fixes each": keep the signs, make each item end on its fix. **The product
  item is a sign like the others, then the mechanism, then "That's why I take X, {when}."**:
  ```
  Waking up at 3 or 4 AM

  Cortisol is meant to fall overnight. When you run low on magnesium, it stays switched on and jolts your brain
  awake in the early hours.

  That's why I take magnesium glycinate an hour before bed.
  ```
  The title is the sign itself, a statement in the list's own voice (not a question, no list number, no "I take").
  The mechanism says why the sign happens in plain words (name and explain any term). The last line
  is "That's why I take {product}, {when}." (light: "That's why I add ..."), in place of the "But only if it actually
  gets into your body…" open loop, which signs points do not carry. No colon mid-sentence.
  **Hard rule:** on a signs / symptoms / avoid / worst / causes / "can't cope" hook, `plug-lint.mjs` holds a title
  that is a question or opens "I take/I add" (`title-frame`), a point that does not end on "That's why I take/add
  {product}" (`signs-close`), a second "I take" sentence (`signs-answer`), and a point with no mechanism
  (`signs-mechanism`). `plug-plan.mjs check` asks the plan for the sign `title`, the `mechanism` and the `close`.
- An expert's list -> only add the product if the expert really does it. Otherwise switch to the persona's own list
  ("Here's what I do instead") or pick a different product or donor.
- A life, happiness or relationship list with no health item: change the donor or the product, don't force it.

**The hand-off.** The tweet before the heavy point ends on the problem
the product solves, in the thread's own words, and names the product as the answer: "Modern life keeps cortisol
high all day, and it drains the mineral your body needs to switch off, magnesium." Then the point's first body
line pays it off ("…so cortisol can finally come down."). Naming the product earlier without the problem did
not lift clicks (0.93x, Aug-Oct); ending on the problem is the move. No colon mid-sentence ("switch off:
magnesium"): use a comma, or a question in a title ("Tired all the time? I take B12 every morning").

**The hook gate does not move.** Change only the frame word of the hook so it stays at or above `coverFloor`
(laws.json, 0.85). If the new type needs a new hook subject, it is a remix (`/remix-thread`), or pick another donor.
Log the change on the spec as `typeFlip: "{from} -> {to}"` so the read can compare flipped and native threads.

#### Plan it on the brief

Every choice above (type flip, fit, point title and position, hand-off, criterion risks, duration) is made per page
in `WORK/plug-plan.json` before the brief goes out, checked by `node plug-plan.mjs check WORK`, and shown on the brief
as the Plug plan block. Writing fills that plan; `hand-run.mjs check` holds a draft that drifts from it. Plugs are changed on the brief, not on drafts. Duration and type flip ride into the CTA log at ship (`duration`, `typeFlip`).

## Heavy point variants by host type

The frame comes from the host hook. Every variant keeps the same parts: title in the host's list style, the product or its exact job in tweet 1, the benefit sentence, the mechanism, and the open loop "But only if it actually gets into your body…". Under 280.

**Habits / steps / supplements (prescriptive, catalog) — `substance`** (254 chars)
```
2. I take magnesium glycinate, before bed

It calms your nervous system, relaxes your muscles and deepens your sleep.

Magnesium switches on GABA, the brake signal that tells your brain it's safe to power down.

But only if it actually gets into your body…
```

**Mistakes — `substance` as a mistake (the mistake is not taking it)** (252 chars)
```
3. Mistake #1: not taking magnesium

It's the mineral that calms your nerves, relaxes your muscles and deepens your sleep.

It switches on GABA, the brake signal that tells your brain it's safe to power down.

But only if it actually gets into your body…
```

**Signs / symptoms — `symptom` (a sign is never proof of a deficiency: "one common reason")** (247 chars)
```
4. You wake at 3am and can't switch off

One common reason: your nervous system never fully settles.

Magnesium is what switches on GABA, the brake signal that tells your brain it's safe to power down.

But only if it actually gets into your body…
```

**Reasons / causes — `cause`** (241 chars)
```
2. Low magnesium

Magnesium switches on GABA, your brain's brake signal. Run low and the brake never fully engages.

Getting enough calms your nerves, relaxes your muscles and deepens your sleep.

But only if it actually gets into your body…
```

**No list (narrative) — `substance`, no number** (247 chars)
```
The part most people miss is magnesium.

It calms your nervous system, relaxes your muscles and deepens your sleep.

It switches on GABA, the brake signal that tells your brain it's safe to power down.

But only if it actually gets into your body…
```

## Light CTA (2 tweets)

**L1 point**
```
I add {product}, {when}

{previous product} {does A}.

But it needs {this product}, from foods like {food 1} and {food 2}, to {job}, so {what the reader gets}.

Yet {deficiency stat}.
```

**L2 plug** (~250 characters). Line 1 is one outcome, one form, one credential and stops there:
no "and skip ...", no "not ...", no "; most of it ..." tail. About 100 characters.
```
If you're looking to {one outcome}, look for {right form}, {credential}.

{why this form works + one extra benefit}.

{close}
<link>
```

## Slot bank

| slot | Omega-3 (B07DX89ZHN) | Magnesium glycinate (B0CV2SXX5M) | Magtein L-threonate (B09QFSDLL5) | Creatine (B0DXR7MPNV) |
|---|---|---|---|---|
| noun | fish oil / omega-3 | magnesium | magnesium | creatine |
| when | with breakfast | an hour before bed | in the evening | every morning |
| benefits (H1) | supports your heart, sharpens focus and keeps joints moving | calms your nervous system, relaxes your muscles and deepens your sleep | supports memory, focus and deeper sleep | builds strength, protects muscle as you age and fuels your brain |
| mechanism (H1, no source) | EPA and DHA are built into every cell membrane and help keep inflammation in check. | Magnesium switches on GABA, the brake signal that tells your brain it's safe to power down. | Threonate is the form built to raise magnesium inside the brain, where memory is made. | Creatine recycles ATP, the fuel your muscles and brain burn in short bursts. |
| setup (H2) | Most fish oil bottles say 1,000mg on the front. | Most magnesium bottles look the same. | Most magnesium never gets near your brain. | Creatine is one of the most studied supplements there is. |
| wrong form + risks (H2) | cheap softgels are low-dose ethyl ester, and many are already oxidised. That's the fishy burps, the aftertaste, and omega-3 levels that never move | are magnesium oxide. Your body absorbs only about 4% of it, and the rest pulls water into your gut: bloating, loose stools, and still restless nights | are oxide or citrate. They can help your gut and muscles, but barely raise magnesium in the brain, so focus and memory don't change | tubs are flavoured blends: sugar, fillers, and less creatine per scoop than the studies used. You get the sugar and the bloat, not the strength |
| teaser (H2) | Here's the number on the back to check: ↓ | Here's the word on the back to check: ↓ | Here's the word on the back to check: ↓ | Here's the ingredient list on the back to check: ↓ |
| right form | triglyceride form, high EPA | glycinate, the form your body actually absorbs | magnesium L-threonate (Magtein) | plain monohydrate |
| credential | triglyceride form, third-party tested (IFOS 5-star on the listing) | third-party tested (check the listing) | Magtein (the patented form), third-party tested | third-party tested, micronized (NOT Creapure) |
| wrong form short | ethyl ester | oxide | oxide | flavoured blends |
| helps with | focus, mood and keeping your heart and joints healthy | falling asleep faster, fewer night wake-ups and muscle cramps | memory, focus and better sleep | strength, recovery and holding on to muscle as you age |
| foods (L1) | salmon, sardines | pumpkin seeds, spinach | pumpkin seeds, spinach | red meat, fish |
| job (L1) | build the membranes your brain cells fire through | calm the receptors in those membranes | reach the brain cells | refuel the muscle (and brain) between efforts |
| deficiency (L1) | most adults get far less than the 250mg of EPA and DHA a day experts recommend (NHANES, Papanikolaou 2014) | about half of adults don't get enough (NHANES, 51-55% below the EAR) | about half of adults don't get enough magnesium (NHANES) | your body makes only about a gram a day, and less with age |
| outcome (L2, one goal) | protect your heart | sleep through the night | sharpen your memory | keep your muscle as you age |
| why + benefit (L2) | Triglyceride is the form your body absorbs best, and high EPA is what supports mood. | Glycinate comes bound to glycine, an amino acid that also helps you fall asleep. | Threonate is the form shown to raise brain magnesium, and it supports sleep too. | Monohydrate is the form every major trial used, and it supports memory too. |

| slot | B12 methylcobalamin (B01IQB2UYS) | KSM-66 ashwagandha (B079K32QB6) | Beet root (B09SFFJP1P) | NAD+ (B0DVFD5Q65) |
|---|---|---|---|---|
| noun | B12 | ashwagandha | beet root | NAD+ |
| when | every morning | with dinner | before you train | every morning |
| benefits (H1) | supports your energy, your nerves and a clear head | lowers stress, calms your evenings and helps you sleep | supports blood flow, stamina and healthy blood pressure | supports cellular energy as you age |
| mechanism (H1, no source) | B12 builds the sheath around your nerves and helps make red blood cells. | KSM-66 has been shown in trials to lower cortisol, the stress hormone that keeps you wired. | Its nitrate turns into nitric oxide, which widens your blood vessels. | Every cell uses NAD+ to turn food into energy, and levels fall with age. |
| setup (H2) | Most B12 bottles look the same. | Most ashwagandha is just ground root in a capsule. | Most beet products look healthy on the label. | Most NAD+ products are blends. |
| wrong form + risks (H2) | is cyanocobalamin, a synthetic your body has to convert first. Past 50, on metformin or on acid blockers, that step fails: tiredness, pins and needles, fog | has no standard dose of withanolides, so one bottle does nothing and the next upsets your stomach | are flavoured blends with little nitrate left, so you get sugar and a red drink, not the blood flow | carry a dusting of NAD+ inside a blend, nowhere near a real amount |
| teaser (H2) | Here's the word on the back to check: ↓ | Here's the name on the back to check: ↓ | Here's the line on the back to check: ↓ | Here's the ingredient list on the back to check: ↓ |
| right form | methylcobalamin, the active form | KSM-66, full-spectrum root extract, standardised | organic beet root, nitrate listed | pure NAD+ |
| credential | third-party tested | organic KSM-66, standardised to 5% withanolides | CCOF certified (NOT USDA Organic: that is the powder) | third-party tested |
| wrong form short | cyanocobalamin | plain root powder | flavoured blends | blends |
| helps with | energy, focus and tingling hands and feet | stress, racing thoughts and falling asleep | stamina, recovery and blood flow | energy, recovery and focus |
| foods (L1) | meat, eggs | (no common food source: skip the food clause) | beets, arugula | (skip) |
| job (L1) | build the sheath your nerves send signals through | bring cortisol back down | open the vessels the blood has to travel | power every cell |
| deficiency (L1) | absorption falls with age, and many people over 50 run low (keep it soft: no %) | (use a stress line instead: "and most of us never switch it off") | most people eat almost no nitrate-rich vegetables (keep it soft: no %) | levels fall with age (keep it soft: no %) |
| outcome (L2, one goal) | get your energy back | calm your stress | boost your stamina | keep your energy as you age |
| why + benefit (L2) | Methylcobalamin is the form your body uses as it arrives, and it supports nerve health too. | KSM-66 is the most studied root extract, and it supports sleep too. | Listed nitrate is what turns into nitric oxide, and it supports blood pressure too. | Pure NAD+ is the molecule itself, not a precursor buried in a blend. |

## Light link lines (previous product -> this product)

| previous -> this | L1 lines |
|---|---|
| omega-3 -> magnesium | Omega-3 builds your nerve cell membranes. / But it needs magnesium, from foods like pumpkin seeds and spinach, to calm the receptors in those membranes, so your brain can actually switch off. |
| creatine -> omega-3 | Creatine gives your muscles and brain more fuel. / But it needs omega-3, from foods like salmon and sardines, to build the cell walls that fuel passes through. |
| B12 -> omega-3 | B12 builds the sheath around your nerves. / But it needs omega-3 to build it from, because the sheath is made of fat your body can't make. |
| omega-3 -> creatine | Omega-3 keeps the wiring in good shape. / But it needs creatine, from foods like red meat and fish, to refuel the muscle and brain that wiring runs. |
| magnesium -> ashwagandha | Magnesium calms your nervous system at night. / But it needs ashwagandha to bring cortisol down, so the stress doesn't wake you at 3am. |
| beet root -> creatine | Beet root opens your blood vessels so more oxygen reaches the muscle. / But it needs creatine, from foods like red meat and fish, to refuel that muscle between efforts. |
