#!/usr/bin/env node
// npm run swipe-copy [-- --dry] [-- --days 30]
// npm run swipe-copy -- --full --until 2026-12-01 [--dry]   one-time: the whole swipe as it stood that day
// npm run swipe-copy -- --from swipe-snapshot.json [--dry]   the same delivery from a file the operator hands over
//
// The daily swipe copy: the operator's swipe base -> this clone's swipe base (XDB_BASE_ID), health only.
// Copies the tracked health creators (Users) and their thread heads from the last `swipe.copyWindowDays`
// days (Threads and Competitor Threads), upserted by Handle and TweetID, so a second run changes nothing
// it already copied. The hot list and the donor picker read the result.
//
// Needs SWIPE_SOURCE_PAT (read-only token for the operator's base) and SWIPE_SOURCE_BASE_ID, plus this
// clone's AIRTABLE_PAT and XDB_BASE_ID. --full is the delivery snapshot: every creator and every thread
// head (all niches, any age) published up to --until, upserted the same way. --from FILE writes a snapshot
// file instead ({ asOf, users: [fields], threads: [fields], competitorThreads: [fields] }), so the
// delivery needs no reads of the operator's base; it needs only this clone's pair. Without the source pair it says so and exits 0: a clone the
// operator no longer feeds keeps working on its own trackers. Writes only to this clone's swipe base.
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from '../lib.mjs';
import { readConfigFile } from '../lib/config-file.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Cohorts that count as health sources, the same list the hot list reads. */
export const HEALTH_COHORTS = ['Direct Competitor', 'Same Niche', 'Competitor RT Bridge', 'Adjacent'];
export const USER_FIELDS = ['Handle', 'Name', 'Followers', 'Profile URL', 'Bio', 'RestID', 'Cohort', 'Health Source', 'Track User'];
export const HEAD_FIELDS = ['Text', 'Tweet URL', 'TweetID', 'Published Date', 'Impressions', 'Likes', 'Comments', 'Bookmarks',
  'Retweets', 'Quotes', 'Tweet Number', 'Niche', 'Media Type', 'Video URL', 'Full Thread Text', 'Thread Length', 'Body JSON', 'Handle', 'User RestID',
  'CTR', 'Tweet Retention', 'Thread Retention'];

/** PURE. Is this source Users row a health creator? */
export const isHealthUser = (f = {}) => Boolean(f['Health Source']) || HEALTH_COHORTS.includes(f.Cohort);

/**
 * PURE. The thread heads to copy: tweet 1, published inside the window, by a health creator (by the
 * User link, or by Handle on Competitor Threads rows that carry one).
 */
export function pickHeads(rows = [], { userIds = new Set(), handles = new Set(), sinceMs = 0, untilMs = Infinity, full = false } = {}) {
  return rows.filter((r) => {
    const f = r.fields || {};
    if (Number(f['Tweet Number']) !== 1 || !f.TweetID) return false;
    const t = Date.parse(f['Published Date'] || '');
    if (!Number.isFinite(t) || t < sinceMs || t > untilMs) return false;
    if (full) return true;
    const byLink = (f.User || []).some((id) => userIds.has(id));
    const byHandle = f.Handle && handles.has(String(f.Handle).replace(/^@/, '').toLowerCase());
    return byLink || byHandle;
  });
}

/**
 * PURE. The fields written to the clone: only the listed plain fields that the target table has, the
 * User link re-pointed at the clone's own Users row, attachments carried over by URL.
 */
export function copyFields(f = {}, { allowed = HEAD_FIELDS, has = () => true, userIdOf = () => null, handleOf = () => null } = {}) {
  const out = {};
  for (const k of allowed) if (f[k] !== undefined && f[k] !== null && f[k] !== '' && has(k)) out[k] = f[k];
  if (has('Media') && Array.isArray(f.Media) && f.Media.length) out.Media = f.Media.filter((a) => a?.url).map((a) => ({ url: a.url, filename: a.filename }));
  const handle = handleOf(f);
  const uid = handle ? userIdOf(handle) : null;
  if (uid && has('User')) out.User = [uid];
  return out;
}

async function at(method, base, path, pat, body) {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(`https://api.airtable.com/v0/${base}${path}`, { method, headers: { Authorization: `Bearer ${pat}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    if ((r.status === 429 || r.status >= 500) && attempt < 4) { await new Promise((ok) => setTimeout(ok, 1000 * (attempt + 1))); continue; }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`Airtable ${method} ${path.split('?')[0]}: ${r.status} ${j?.error?.type || ''}`);
    await new Promise((ok) => setTimeout(ok, 220));
    return j;
  }
}
async function listAll(base, table, pat, { formula, fields } = {}) {
  const out = [];
  let offset;
  do {
    const p = new URLSearchParams({ pageSize: '100' });
    if (formula) p.set('filterByFormula', formula);
    for (const f of fields || []) p.append('fields[]', f);
    if (offset) p.set('offset', offset);
    const j = await at('GET', base, `/${encodeURIComponent(table)}?${p}`, pat);
    out.push(...(j.records || []));
    offset = j.offset;
  } while (offset);
  return out;
}
async function upsert(base, table, pat, key, rows, dry) {
  if (dry) return rows.length;
  for (let i = 0; i < rows.length; i += 10) {
    await at('PATCH', base, `/${encodeURIComponent(table)}`, pat, { typecast: true, performUpsert: { fieldsToMergeOn: [key] }, records: rows.slice(i, i + 10).map((fields) => ({ fields })) });
  }
  return rows.length;
}

/** PURE. A snapshot file's rows, checked: { asOf, users, tables: { Threads, 'Competitor Threads' } } or problems. */
export function readSnapshot(j) {
  const problems = [];
  if (!j || typeof j !== 'object') return { problems: ['not a JSON object'] };
  const list = (k) => (Array.isArray(j[k]) ? j[k] : (problems.push(`${k} is not a list`), []));
  const users = list('users'), threads = list('threads'), comp = list('competitorThreads');
  const heads = (rows) => rows.filter((f) => f && f.TweetID && Number(f['Tweet Number'] ?? 1) === 1);
  return { asOf: j.asOf || null, users: users.filter((f) => f && f.Handle), tables: { Threads: heads(threads), 'Competitor Threads': heads(comp) }, problems: problems.length ? problems : null };
}

async function fromFile(file, dst, dry, has) {
  const fs = await import('node:fs');
  let snap;
  try { snap = readSnapshot(JSON.parse(fs.readFileSync(file, 'utf8'))); } catch (e) { console.error(`swipe-copy: ${file}: ${e.message}`); return 1; }
  if (snap.problems) { console.error(`swipe-copy: ${file}: ${snap.problems.join('; ')}`); return 1; }
  const report = [`users ${await upsert(dst.base, 'Users', dst.pat, 'Handle', snap.users.map((f) => copyFields(f, { allowed: USER_FIELDS, has: has('Users') })), dry)}`];
  const targetUsers = dry ? [] : await listAll(dst.base, 'Users', dst.pat, { fields: ['Handle'] });
  const idOf = new Map(targetUsers.map((u) => [String(u.fields.Handle || '').replace(/^@/, '').toLowerCase(), u.id]));
  const handleOf = (f) => (f.Handle ? String(f.Handle).replace(/^@/, '').toLowerCase() : null);
  for (const [table, rows] of Object.entries(snap.tables)) {
    const out = rows.map((f) => copyFields(f, { has: has(table), userIdOf: (h) => idOf.get(h) || null, handleOf }));
    report.push(`${table} ${await upsert(dst.base, table, dst.pat, 'TweetID', out, dry)}`);
  }
  console.log(`swipe-copy${dry ? ' (dry, nothing written)' : ''}: snapshot file${snap.asOf ? ` as of ${snap.asOf}` : ''}: ${report.join(' · ')}`);
  return 0;
}

export async function main(argv = process.argv.slice(2)) {
  const env = loadEnv();
  const dry = argv.includes('--dry');
  const engine = readConfigFile('engine') || {};
  if (engine.swipe && engine.swipe.copyDaily === false && !argv.includes('--force') && !argv.includes('--full')) { console.log('swipe-copy: engine.swipe.copyDaily is off (pass --force to run anyway)'); return 0; }
  const di = argv.indexOf('--days');
  const days = Number(di >= 0 ? argv[di + 1] : engine.swipe?.copyWindowDays) || 30;
  const src = { pat: env.SWIPE_SOURCE_PAT, base: env.SWIPE_SOURCE_BASE_ID };
  const dst = { pat: env.AIRTABLE_PAT, base: env.XDB_BASE_ID };
  const fi = argv.indexOf('--from');
  if (fi >= 0) {
    if (!argv[fi + 1]) { console.error('swipe-copy: --from needs a snapshot file'); return 1; }
    if (!dry && (!dst.pat || !dst.base)) { console.error('swipe-copy: AIRTABLE_PAT and XDB_BASE_ID (this clone\'s swipe base) are needed'); return 1; }
    const meta = dst.pat && dst.base ? await at('GET', '', `/meta/bases/${dst.base}/tables`, dst.pat).catch(() => null) : null;
    const fieldsOf = new Map((meta?.tables || []).map((t) => [t.name, new Set(t.fields.map((f) => f.name))]));
    return fromFile(argv[fi + 1], dst, dry, (table) => (k) => !fieldsOf.size || Boolean(fieldsOf.get(table)?.has(k)));
  }
  if (!src.pat || !src.base) { console.log('swipe-copy: SWIPE_SOURCE_PAT / SWIPE_SOURCE_BASE_ID not set, nothing to copy'); return 0; }
  if (!dst.pat || !dst.base) { console.error('swipe-copy: AIRTABLE_PAT and XDB_BASE_ID (this clone\'s swipe base) are needed'); return 1; }
  const full = argv.includes('--full');
  const ui = argv.indexOf('--until');
  const until = ui >= 0 ? argv[ui + 1] : null;
  if (full && !/^\d{4}-\d{2}-\d{2}$/.test(until || '')) { console.error('swipe-copy: --full needs --until YYYY-MM-DD (the day the snapshot stands at)'); return 1; }
  const sinceMs = full ? 0 : Date.now() - days * 864e5;
  const untilMs = full ? Date.parse(`${until}T23:59:59Z`) : Infinity;

  // The target's own field names, so a field this clone's base does not have is left out, not refused.
  const meta = await at('GET', '', `/meta/bases/${dst.base}/tables`, dst.pat).catch(() => null);
  const fieldsOf = new Map((meta?.tables || []).map((t) => [t.name, new Set(t.fields.map((f) => f.name))]));
  const has = (table) => (k) => !fieldsOf.size || Boolean(fieldsOf.get(table)?.has(k));

  // The source's field names too: a field the source table lacks is left out of the read, not refused.
  const srcMeta = await at('GET', '', `/meta/bases/${src.base}/tables`, src.pat).catch(() => null);
  const srcFields = new Map((srcMeta?.tables || []).map((t) => [t.name, new Set(t.fields.map((f) => f.name))]));
  const readable = (table, list) => (srcFields.has(table) ? list.filter((k) => srcFields.get(table).has(k)) : undefined);

  const cohorts = HEALTH_COHORTS.map((c) => `{Cohort}='${c}'`).join(',');
  const users = full
    ? await listAll(src.base, 'Users', src.pat, { fields: readable('Users', USER_FIELDS) })
    : (await listAll(src.base, 'Users', src.pat, { formula: `OR(${cohorts},{Health Source})`, fields: readable('Users', USER_FIELDS) })).filter((u) => isHealthUser(u.fields));
  const handleById = new Map(users.map((u) => [u.id, String(u.fields.Handle || '').replace(/^@/, '').toLowerCase()]).filter(([, h]) => h));
  const handles = new Set(handleById.values());
  const userRows = users.filter((u) => u.fields.Handle).map((u) => copyFields(u.fields, { allowed: USER_FIELDS, has: has('Users') }));
  const nUsers = await upsert(dst.base, 'Users', dst.pat, 'Handle', userRows, dry);

  const targetUsers = dry ? [] : await listAll(dst.base, 'Users', dst.pat, { fields: ['Handle'] });
  const targetIdOf = new Map(targetUsers.map((u) => [String(u.fields.Handle || '').replace(/^@/, '').toLowerCase(), u.id]));
  const userIdOf = (h) => targetIdOf.get(h) || null;
  const handleOf = (f) => (f.Handle ? String(f.Handle).replace(/^@/, '').toLowerCase() : handleById.get((f.User || [])[0]) || null);

  const formula = full
    ? `AND({Tweet Number}=1, IS_BEFORE({Published Date}, DATEADD('${until}', 1, 'days')))`
    : `AND({Tweet Number}=1, IS_AFTER({Published Date}, DATEADD(NOW(), -${days}, 'days')))`;
  const report = [`users ${nUsers}`];
  for (const table of ['Threads', 'Competitor Threads']) {
    const rows = await listAll(src.base, table, src.pat, { formula, fields: readable(table, [...HEAD_FIELDS, 'Media', 'User']) }).catch((e) => { report.push(`${table}: not read (${e.message})`); return null; });
    if (!rows) continue;
    const heads = pickHeads(rows, { userIds: new Set(handleById.keys()), handles, sinceMs, untilMs, full });
    const out = heads.map((r) => copyFields(r.fields, { has: has(table), userIdOf, handleOf }));
    report.push(`${table} ${await upsert(dst.base, table, dst.pat, 'TweetID', out, dry)} of ${rows.length} heads`);
  }
  const scope = full ? `full snapshot up to ${until}, all niches` : `last ${days} days, health only`;
  console.log(`swipe-copy${dry ? ' (dry, nothing written)' : ''}: ${scope}: ${report.join(' · ')}`);
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}`) main().then((c) => process.exit(c), (e) => { console.error(`swipe-copy: ${e.message}`); process.exit(1); });
