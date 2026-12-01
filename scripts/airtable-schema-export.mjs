#!/usr/bin/env node
// OPERATOR TOOL. node scripts/airtable-schema-export.mjs [--xdb appX --registry appX --clips appX --growth appX --health appX]
//
// Writes schema/airtable.json from the operator's live bases: the tables the engine reads, their
// fields by name, no records, no descriptions, and select options emptied where they name the
// operator's own pages, people or tracked creators. Base ids default to the env (XDB_BASE_ID,
// REGISTRY_BASE_ID, CLIPS_BASE_ID, GROWTH_BASE_ID, HEALTH_XDB_BASE_ID). Run it when the engine's
// tables change, then commit the file; owners build it with `npm run onboard -- airtable-create`.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { schemaFromMeta } from '../lib/airtable-schema.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const pat = process.env.AIRTABLE_PAT?.trim();
if (!pat) { console.error('AIRTABLE_PAT is not set.'); process.exit(1); }

/** The engine's bases, in the order they are built, with the tables each one holds. */
export const LAYOUT = [
  { key: 'xdb', env: 'XDB_BASE_ID', flag: '--xdb', name: 'Engine · Swipe', include: ['Threads', 'Users', 'Config', 'Accounts', 'Competitor Threads', 'Articles'] },
  { key: 'registry', env: 'REGISTRY_BASE_ID', flag: '--registry', name: 'Engine · Registry', include: ['Published Content', 'Products', 'Fuel Log', 'Boost Events', 'Vendor Config History', 'Ops Log', 'Instructions', 'LLM Spend', 'Switches', 'Week Plan', 'Account Metrics', 'Weekly Metrics', 'Harvests', 'Seeds', 'Pots', 'RT Usage', 'Cells', 'Published Feed', 'Sister RTs', 'Follow Plan'] },
  { key: 'clips', env: 'CLIPS_BASE_ID', flag: '--clips', name: 'Engine · Clip Library', include: ['Podcasts', 'Clips', 'Swipe Media'] },
  { key: 'growth', env: 'GROWTH_BASE_ID', flag: '--growth', name: 'Engine · Growth', include: ['Growth Log'] },
  { key: 'health', env: 'HEALTH_XDB_BASE_ID', flag: '--health', name: 'Engine · Health Tweets', include: ['Health Tweets'] },
];
// Choices that are the operator's own pages, people, creators or dated decisions: emptied.
const SCRUB = ['Threads.Copy To', 'Users.Cohort', 'Published Content.Account', 'Clips.Speaker', 'Clips.Verdict', 'Health Tweets.User', 'Follow Plan.Category'];

const bases = [];
for (const b of LAYOUT) {
  const id = opt(b.flag) || process.env[b.env]?.trim();
  if (!id) { console.error(`${b.env} (or ${b.flag}) is needed`); process.exit(1); }
  const r = await fetch(`https://api.airtable.com/v0/meta/bases/${id}/tables`, { headers: { Authorization: `Bearer ${pat}` } });
  if (!r.ok) { console.error(`${b.name}: Airtable answered ${r.status}`); process.exit(1); }
  const { tables, skipped } = schemaFromMeta(await r.json(), { include: b.include, scrub: SCRUB });
  const missing = b.include.filter((n) => !tables.some((t) => t.name === n));
  if (missing.length) { console.error(`${b.name}: missing tables ${missing.join(', ')}`); process.exit(1); }
  bases.push({ key: b.key, env: b.env, name: b.name, tables });
  console.log(`${b.name}: ${tables.length} tables, ${tables.reduce((n, t) => n + t.fields.length, 0)} fields${skipped.length ? `; left out: ${skipped.join('; ')}` : ''}`);
}
mkdirSync(join(ROOT, 'schema'), { recursive: true });
writeFileSync(join(ROOT, 'schema', 'airtable.json'), `${JSON.stringify({ $doc: 'The engine\'s Airtable layout. Built into an owner\'s workspace by `npm run onboard -- airtable-create`; written by scripts/airtable-schema-export.mjs.', bases }, null, 1)}\n`);
console.log('wrote schema/airtable.json');
