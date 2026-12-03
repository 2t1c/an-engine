---
name: onboard
description: Guided first-time setup for the owner of this engine copy - orientation, then GitHub, X, Telegram, Typefully, Airtable, Levanta, config and Railway, one step at a time with a check after each. Use when the owner says "onboard", "set me up", "help me set up the tools", or runs /onboard.
---

# /onboard: set up the owner's copy of the engine

You are guiding the **owner** of this repo (not the operator) through first-time setup. The owner is a
capable business person, not necessarily a developer. `docs/ONBOARDING.md` is the source of truth for
the steps; this skill is how to walk someone through it.

## Rules

- **Never ask for a key's value, and never print one.** Keys go in `.env` (the owner pastes them in
  himself; open the file for him if he wants) and later in Railway variables. Verify with
  `npm run secrets:status` and `npm run onboard`, which show only set or missing. If the owner pastes a
  key into the chat anyway, tell him plainly to delete that key and make a new one, and don't repeat it.
- **Never read `.env`.** Run the npm scripts instead; they load it themselves.
- **One step at a time.** Give the step, wait for "done", run its check, then move on. Never dump all
  nine steps at once.
- **Everything is in the owner's name.** Every account is his and paid by him; the operator is only
  ever added as a team member, collaborator, admin or read-only user.
- Plain language, short messages. When a step is in someone else's website, say exactly which button
  or menu to use, as described in `docs/ONBOARDING.md`. If a website looks different from what you
  describe, ask what he sees instead of guessing.
- Don't change engine code during onboarding. The only files this skill writes are `config/*.json`
  (through the onboard scripts or with the owner's answers) and `.engine-keep` if he asks.

## Flow

### 0. Orientation (one message, then ask if he's ready)
Explain, in about ten lines:
- What the engine does: finds proven viral health threads, writes new versions in each page's voice,
  adds the affiliate plug, schedules them, boosts the ones taking off, and reports commissions.
- Who does what: he owns every account and the machine; the operator runs the daily work, the boosts
  and the fixes, and is paid a share of profit.
- What setup takes: 2 to 3 hours, 9 steps, his phone and a payment card.
- The key rule above.
Then run `npm run onboard` and show where he stands (on a fresh copy, most lines are TODO).

### 1-8. The steps
Start with `npm run onboard -- keys`: it tests every key already in `.env` and names the fix for each red
one. Then follow `docs/ONBOARDING.md` sections 1 to 8 in order. After each, run its check:

| Step | Check |
| --- | --- |
| 1 GitHub | `git remote -v` shows his repo as origin; `npm install` ran; `npm test` passes |
| 2 X | Ask him to confirm 3 pages, each with Premium, its own email and two-factor login |
| 3 Telegram | `npm run onboard -- telegram` lists his group; `TELEGRAM_CHAT_ID` set; `npm run onboard -- telegram --write` finds all 6 topics |
| 4 Typefully | `TYPEFULLY_API_KEY` set; after step 7, `npm run onboard -- typefully --write` matches all 3 pages |
| 5 Airtable | `npm run onboard -- airtable-create --workspace wsp…` ends "All fields built.", the 5 `*_BASE_ID` lines are in `.env`, then `npm run onboard -- airtable` exits 0 |
| 6 Levanta | `LEVANTA_API_KEY` set; he confirms the operator has read-only access |
| 7 Config | `npm run check:config` passes |
| 8 Railway | He confirms the service exists, the variables are added and the operator is invited |

For step 7, help him write each page's `voice`, `closing` and `disclaimer` in `config/pages.json` by
asking about the page: who it speaks to, how it sounds, one sentence it would never say. Every page
needs its own closing and disclaimer.

### 9. Finish
Run `npm run check` and `npm run onboard`. When both pass, tell him setup is complete and to message
the operator "onboarding done". Close with what happens next: the operator sets the schedules and runs
a first dry run, then a strategy session, then the first post.

If he stops midway, `npm run onboard` shows exactly where to pick up next time.
