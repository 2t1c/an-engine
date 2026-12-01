#!/usr/bin/env node
// npm run onboard                    where the setup stands: config, secrets, update bridge, next step
// npm run onboard -- airtable-create --workspace wspXXXX   build the engine's 5 bases in your Airtable workspace
// npm run onboard -- seeds              load the starter seeds (seeds/*) into your Seeds table
// npm run onboard -- airtable [--write]   map the Airtable bases' table ids into config/airtable.json
// npm run onboard -- typefully [--write]  fill each page's typefullySocialSetId in config/pages.json
// npm run onboard -- telegram             list the groups the bot has seen, with their chat ids
//
// Keys come from the environment (.env locally, read by `npm run onboard`). Nothing here prints a
// key's value. The guided version of these steps is the /onboard skill (.claude/skills/onboard).
import { existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { secretsStatus } from '../lib/secrets.mjs';
import { validateEngine, validatePages, validateProducts } from '../lib/config.mjs';
import { mapAirtable, matchSocialSets, chatsFromUpdates, STEPS } from '../lib/onboard.mjs';
import { withTimeZone, baseRequest, linkSteps, computedOrder, computedRequest } from '../lib/airtable-schema.mjs';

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

async function atCall(method, path, pat, body) {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(`https://api.airtable.com/v0${path}`, { method, headers: { Authorization: `Bearer ${pat}`, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const j = await r.json().catch(() => ({}));
    if ((r.status === 429 || r.status >= 500) && attempt < 5) { await new Promise((res) => setTimeout(res, 1000 * (attempt + 1) * 2)); continue; }
    if (!r.ok) throw new Error(`${j?.error?.type || r.status}${j?.error?.message ? `: ${j.error.message}` : ''}`);
    await new Promise((res) => setTimeout(res, 220)); // stay under 5 requests a second
    return j;
  }
}

// Builds every base in schema/airtable.json in the owner's workspace: tables and plain fields, then
// links, then computed fields once what they read exists. A base whose *_BASE_ID is already set is
// skipped (pass --force to build it again). Writes config/airtable.json and prints the base ids.
async function airtableCreate() {
  const pat = need('AIRTABLE_PAT');
  const flagAt = (n) => { const i = rest.indexOf(n); return i >= 0 ? rest[i + 1] : undefined; };
  const workspaceId = flagAt('--workspace');
  if (!/^wsp[A-Za-z0-9]{14}$/.test(workspaceId || '')) { console.error('Pass --workspace wspXXXXXXXXXXXXXX (the id in your Airtable workspace URL).'); process.exit(1); }
  const schema = readJson(join(ROOT, 'schema', 'airtable.json'));
  if (!schema?.bases?.length) { console.error('schema/airtable.json is missing.'); process.exit(1); }
  const tz = readJson(cfgPath('engine'))?.buyer?.timezone || 'UTC';
  const only = flagAt('--base');
  const built = [], problems = [];
  for (const raw of schema.bases) {
    if (only && raw.key !== only) continue;
    if (process.env[raw.env]?.trim() && !rest.includes('--force')) { console.log(`${raw.name}: ${raw.env} is already set, skipped (--force builds it again)`); continue; }
    const base = withTimeZone(raw, tz);
    const made = await atCall('POST', '/meta/bases', pat, baseRequest(base, workspaceId));
    const tables = new Map(made.tables.map((t) => [t.name, { id: t.id, fields: new Map(t.fields.map((f) => [f.name, f.id])) }]));
    console.log(`${base.name}: created ${made.id} with ${made.tables.length} tables`);
    for (const l of linkSteps(base)) {
      const from = tables.get(l.table), to = tables.get(l.linkedTable);
      try {
        const f = await atCall('POST', `/meta/bases/${made.id}/tables/${from.id}/fields`, pat, { name: l.name, type: 'multipleRecordLinks', options: { linkedTableId: to.id, ...(l.single ? { prefersSingleRecordLink: true } : {}) } });
        from.fields.set(l.name, f.id);
        const inv = f.options?.inverseLinkFieldId;
        if (inv && l.inverse && l.table !== l.linkedTable) {
          await atCall('PATCH', `/meta/bases/${made.id}/tables/${to.id}/fields/${inv}`, pat, { name: l.inverse });
          to.fields.set(l.inverse, inv);
        }
      } catch (err) { problems.push(`${base.name} · ${l.table}.${l.name}: ${err.message}`); }
    }
    const { order, blocked } = computedOrder(base, (t) => [...(tables.get(t)?.fields.keys() || [])]);
    const linkTo = (table, link) => base.tables.find((t) => t.name === table)?.fields.find((f) => f.name === link)?.options?.linkedTable;
    const idOf = (table, name, via) => (via ? tables.get(linkTo(via.table, via.link))?.fields.get(name) : tables.get(table)?.fields.get(name));
    for (const step of order) {
      try {
        const f = await atCall('POST', `/meta/bases/${made.id}/tables/${tables.get(step.table).id}/fields`, pat, computedRequest(step, idOf));
        tables.get(step.table).fields.set(step.field.name, f.id);
      } catch (err) { problems.push(`${base.name} · ${step.table}.${step.field.name}: ${err.message}`); }
    }
    for (const b of blocked) problems.push(`${base.name} · ${b}: reads a field that was not created`);
    built.push({ env: raw.env, id: made.id, tables: [...tables].map(([name, t]) => ({ id: t.id, name })) });
  }
  if (!built.length) { console.log('Nothing built.'); return; }
  const previous = readJson(cfgPath('airtable')) || {};
  const all = [...built.map((b) => ({ id: b.id, tables: b.tables }))];
  const { config, missing } = mapAirtable(all, previous);
  const merged = { bases: { ...(previous.bases || {}), ...Object.fromEntries(Object.entries(config.bases).filter(([, v]) => v)) }, tables: { ...(previous.tables || {}), ...config.tables }, records: { ...(previous.records || {}) } };
  const xdb = built.find((b) => b.env === 'XDB_BASE_ID');
  if (xdb && merged.tables.config) {
    const row = await atCall('POST', `/${xdb.id}/${merged.tables.config}`, pat, { records: [{ fields: { Name: 'Config' } }] });
    merged.records.config = row.records?.[0]?.id || merged.records.config;
  }
  saveJson(cfgPath('airtable'), merged);
  console.log('\nwrote config/airtable.json');
  console.log('\nPut these in .env and in Railway variables:');
  for (const b of built) console.log(`  ${b.env}=${b.id}`);
  if (missing.length && built.length === schema.bases.length) for (const m of missing) console.log(`  MISSING ${m}`);
  if (problems.length) { console.log(`\n${problems.length} field(s) need a look:`); for (const p of problems) console.log(`  ${p}`); process.exit(1); }
  console.log('\nAll fields built.');
}

// Loads seeds/<name>/{seed.json, skeleton.md, mechanics.md} into the Seeds table, skipping names
// the table already has.
async function seeds() {
  const pat = need('AIRTABLE_PAT'), base = need('REGISTRY_BASE_ID');
  const table = readJson(cfgPath('airtable'))?.tables?.seeds;
  if (!table) { console.error('config/airtable.json has no seeds table yet: run npm run onboard -- airtable-create first.'); process.exit(1); }
  const dir = join(ROOT, 'seeds');
  const names = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  const have = new Set((await atCall('GET', `/${base}/${table}?fields%5B%5D=Name&pageSize=100`, pat)).records.map((r) => String(r.fields.Name || '').toLowerCase()));
  const rows = [];
  for (const n of names) {
    if (have.has(n)) { console.log(`  ${n}: already in your Seeds table`); continue; }
    const meta = readJson(join(dir, n, 'seed.json')) || {};
    rows.push({ fields: { Name: n, Emoji: meta.emoji || '', Status: 'Active', Version: meta.version || 1,
      Skeleton: readFileSync(join(dir, n, 'skeleton.md'), 'utf8'), Mechanics: readFileSync(join(dir, n, 'mechanics.md'), 'utf8'),
      ...(meta.homeCell ? { 'Home Cell': JSON.stringify(meta.homeCell, null, 1) } : {}) } });
  }
  for (let i = 0; i < rows.length; i += 10) await atCall('POST', `/${base}/${table}`, pat, { records: rows.slice(i, i + 10), typecast: true });
  console.log(`loaded ${rows.length} seed(s)${rows.length ? `: ${rows.map((r) => r.fields.Name).join(', ')}` : ''}`);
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

const run = { status, airtable, 'airtable-create': airtableCreate, seeds, typefully, telegram }[cmd];
if (!run) { console.error(`unknown command ${cmd}: status, airtable-create, airtable, seeds, typefully or telegram`); process.exit(1); }
Promise.resolve(run()).catch((err) => {
  console.error(`onboard ${cmd}: ${err.message}`);
  if (cmd === 'telegram' && /409/.test(err.message)) console.error('This bot already has a webhook (it is in use by a running service). Use a new bot from @BotFather for setup, or ask the operator.');
  process.exit(1);
});
