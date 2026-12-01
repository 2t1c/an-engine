# One clone per buyer, and the update bridge

## Making a buyer's clone

1. The buyer creates an empty private repo and adds the operator as a collaborator.
2. Push this engine into it and keep the engine as `upstream`:
   ```sh
   git clone --single-branch --branch main https://github.com/<engine-repo> <clone> && cd <clone>
   git remote rename origin upstream
   git remote add origin https://github.com/<buyer-repo>
   git push -u origin main
   ```
3. The buyer runs `/onboard` in Claude Code (or follows `docs/ONBOARDING.md`).
4. `npm run check` must pass, including the buyer config step.

Clone `main` only. Work branches on the engine can hold unscrubbed history and never go into a clone.

## The update bridge

While the operator and the buyer work together, engine releases reach the clone by themselves.

- **Weekly:** `.github/workflows/engine-update.yml` runs every Monday 01:00 UTC (and on demand). It
  runs `scripts/engine-sync.mjs`, opens a PR with a summary, and merges it when `npm run check` passes.
  A failed check leaves the PR open for the operator.
- **By hand:** `npm run engine:update` (add `-- --dry` to see the plan without changing anything).

### The buyer's changes always win

The buyer may change anything: his voice, style rules, experiments, or any engine file.

| Path | What an update does |
| --- | --- |
| `config/`, `voice/`, `experiments/`, `books/`, `.engine-keep`, `.engine-version.json`, `.env`, and every path listed in `.engine-keep` | Never touched |
| A file only the engine changed | Takes the engine's version |
| A file both sides changed | Git merges the parts that don't collide; **the buyer's side wins every collision** |
| A file one side deleted and the other changed | Keeps the buyer's state of the file |
| `config/*.example.json` | Always the engine's (they are templates, not the buyer's config) |

Each update records the engine version it took in `.engine-version.json`.

### Opening and closing the bridge

The workflow needs two settings in the buyer's GitHub repo:

- secret `ENGINE_READ_TOKEN`: a fine-grained token from the operator, **read-only** (Contents: read)
  on the engine repo only;
- variable `ENGINE_REPO`: the engine repo as `owner/name`.

When the partnership ends, the operator revokes the token. The workflow then does nothing, and the
buyer keeps the engine exactly as it stands that day.

### For the operator

A fix that every buyer needs goes into the engine, so every clone receives it. A buyer's own tuning
stays in his clone. If a buyer's change should become the default, port it into the engine by hand.
