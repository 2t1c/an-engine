#!/usr/bin/env node
// npm run onboard                    where the setup stands: config, secrets, update bridge, next step
// npm run onboard -- airtable [--write]   map the Airtable bases' table ids into config/airtable.json
// npm run onboard -- typefully [--write]  fill each page's typefullySocialSetId in config/pages.json
// npm run onboard -- telegram             list the groups the bot has seen, with their chat ids
//
// Keys come from the environment (.env locally, read by `npm run onboard`). Nothing here prints a
// key's value. The guided version of these steps is the /onboard skill (.claude/skills/onboard).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { secretsStatus } from '../lib/secrets.mjs';
import { validateEngine, validatePages, validateProducts } from '../lib/config.mjs';
import { mapAirtable, matchSocialSets, chatsFromUpdates, STEPS } from '../lib/onboard.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const [cmd = 'status', ...rest] = process.argv.slice(2);
const write = rest.includes('--write');
const cfgPath = (n) => join(ROOT, 'config', `${n}.json`);
const readJson = (p) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; } };
const saveJson = (p, v) => writeFileSync(p, `${JSON.stringify(v, null, 2)}\n`);
const need = (name) => { if (!process.env[name]?.trim()) { console.error(`${name} is not set. Put it in .env (never in chat), then run this again.`); process.exit(1); } return process.env[name].trim(); };

async function getJson(url, headers = {}) {
  const r = await fetch(url, { headers });
  const text = await r.text();
  let body = null; try { body = JSON.parse(text); } catch { /* not json */ }
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}${body?.error?.type ? ` ${body.error.type}` : body?.description ? ` ${body.description}` : ''}`);
  return body;
}

async function airtable() {
  const pat = need('AIRTABLE_PAT');
  const flagged = rest.flatMap((a, i) => (a === '--base' && rest[i + 1] ? [rest[i + 1]] : []));
  const ids = [...new Set([...flagged, ...['XDB_BASE_ID', 'REGISTRY_BASE_ID', 'HEALTH_XDB_BASE_ID', 'CLIPS_BASE_ID', 'GROWTH_BASE_ID'].map((k) => process.env[k]?.trim())].filter(Boolean))];
  if (!ids.length) { console.error('No base ids. Set XDB_BASE_ID and REGISTRY_BASE_ID in .env, or pass --base appXXXX for each base.'); process.exit(1); }
  const auth = { Authorization: `Bearer ${pat}` };
  const bases = [];
  for (const id of ids) {
    const meta = await getJson(`https://api.airtable.com/v0/meta/bases/${id}/tables`, auth);
    bases.push({ id, tables: (meta.tables || []).map((t) => ({ id: t.id, name: t.name })) });
    console.log(`base ${id}: ${bases.at(-1).tables.length} tables`);
  }
  const previous = readJson(cfgPath('airtable')) || {};
  const { config, missing, duplicates } = mapAirtable(bases, previous);
  if (config.tables.config && !config.records.config) {
    const holder = bases.find((b) => b.tables.some((t) => t.id === config.tables.config));
    const rows = await getJson(`https://api.airtable.com/v0/${holder.id}/${config.tables.config}?maxRecords=1`, auth);
    if (rows.records?.[0]?.id) config.records.config = rows.records[0].id;
  }
  console.log(`mapped ${Object.keys(config.tables).length} tables`);
  for (const d of duplicates) console.log(`  note: ${d}`);
  for (const m of missing) console.log(`  MISSING ${m}`);
  if (write) { saveJson(cfgPath('airtable'), config); console.log('wrote config/airtable.json'); }
  else console.log('dry run: add --write to save config/airtable.json');
  process.exit(missing.length ? 1 : 0);
}

async function typefully() {
  const key = need('TYPEFULLY_API_KEY');
  const body = await getJson('https://api.typefully.com/v2/social-sets?limit=50', { Authorization: `Bearer ${key}` });
  const sets = body?.results || [];
  console.log(`Typefully: ${sets.length} social set(s)`);
  for (const s of sets) console.log(`  ${String(s.id).padEnd(10)} @${s.username || s.name || '?'}`);
  const pages = readJson(cfgPath('pages'));
  if (!pages) { console.log('No config/pages.json yet: copy config/pages.example.json and add your pages, then run this again.'); process.exit(1); }
  const { pagesConfig, matched, unmatched } = matchSocialSets(pages, sets);
  for (const m of matched) console.log(`  matched ${m}`);
  for (const u of unmatched) console.log(`  NOT FOUND @${u}: connect this page in Typefully first`);
  if (write) { saveJson(cfgPath('pages'), pagesConfig); console.log('wrote config/pages.json'); }
  else console.log('dry run: add --write to save config/pages.json');
  process.exit(unmatched.length ? 1 : 0);
}

async function telegram() {
  const token = need('TELEGRAM_BOT_TOKEN');
  const body = await getJson(`https://api.telegram.org/bot${token}/getUpdates?allowed_updates=${encodeURIComponent('["message","my_chat_member","channel_post"]')}`);
  const chats = chatsFromUpdates(body?.result || []);
  if (!chats.length) { console.log('The bot has not seen a group yet. Add it to your group, send any message there, then run this again.'); process.exit(1); }
  for (const c of chats) console.log(`  ${String(c.id).padEnd(16)} ${c.type.padEnd(11)} ${c.title}${c.topics.length ? `  topics seen: ${c.topics.join(', ')}` : ''}`);
  console.log('Put the group\'s id in .env as TELEGRAM_CHAT_ID (it starts with -100).');
}

function status() {
  const rows = [];
  const files = { engine: validateEngine, pages: validatePages, products: validateProducts };
  for (const [name, validate] of Object.entries(files)) {
    const v = readJson(cfgPath(name));
    const problems = v ? validate(v) : [`config/${name}.json missing (copy config/${name}.example.json)`];
    rows.push([problems.length ? 'TODO' : 'ok', `config/${name}.json`, problems[0] || '']);
  }
  const at = readJson(cfgPath('airtable'));
  rows.push([at && Object.keys(at.tables || {}).length ? 'ok' : 'TODO', 'config/airtable.json', at ? '' : 'run: npm run onboard -- airtable --write']);
  const s = secretsStatus();
  for (const owner of ['buyer', 'operator']) {
    const miss = s.rows.filter((r) => r.owner === owner && r.required && !r.set).map((r) => r.name);
    rows.push([miss.length ? 'TODO' : 'ok', `${owner === 'buyer' ? 'your' : "operator's"} keys`, miss.length ? `missing: ${miss.join(', ')}` : 'all set (values never shown)']);
  }
  if (s.halfPairs.length) rows.push(['TODO', 'key pairs', s.halfPairs.map((p) => p.join(' + ')).join('; ')]);
  const remotes = spawnSync('git', ['remote'], { cwd: ROOT, encoding: 'utf8' }).stdout || '';
  rows.push([/\bupstream\b/.test(remotes) ? 'ok' : 'TODO', 'update bridge', /\bupstream\b/.test(remotes) ? 'engine remote set' : 'no `upstream` remote (see docs/UPSTREAM.md)']);
  const version = readJson(join(ROOT, '.engine-version.json'));
  rows.push(['info', 'engine version', version?.engine ? version.engine.slice(0, 7) : 'as delivered']);
  for (const [state, what, note] of rows) console.log(`${state.padEnd(5)} ${what.padEnd(22)} ${note}`);
  console.log(`\nSteps (docs/ONBOARDING.md):\n${STEPS.map((x, i) => `  ${i + 1}. ${x.title}`).join('\n')}`);
  const todo = rows.filter((r) => r[0] === 'TODO').length;
  console.log(todo ? `\n${todo} item(s) left.` : '\nSetup complete. Run npm run check, then tell the operator.');
  process.exit(todo ? 1 : 0);
}

const run = { status, airtable, typefully, telegram }[cmd];
if (!run) { console.error(`unknown command ${cmd}: status, airtable, typefully or telegram`); process.exit(1); }
Promise.resolve(run()).catch((err) => {
  console.error(`onboard ${cmd}: ${err.message}`);
  if (cmd === 'telegram' && /409/.test(err.message)) console.error('This bot already has a webhook (it is in use by a running service). Use a new bot from @BotFather for setup, or ask the operator.');
  process.exit(1);
});
