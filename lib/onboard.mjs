// Onboarding helpers: the pure parts of scripts/onboard.mjs. They turn what the buyer's own
// accounts report (Airtable bases, Typefully social sets, Telegram updates) into the config files,
// so nobody copies an id by hand.

/**
 * The table names the template bases use, by the key the engine reads (config/airtable.json
 * `tables`). The buyer duplicates the operator's template bases, so the names match; a renamed
 * table is reported as missing and can be fixed in Airtable or in config/airtable.json by hand.
 */
export const AIRTABLE_TABLE_NAMES = Object.freeze({
  accounts: 'Accounts',
  config: 'Config',
  swipe: 'Swipe Threads',
  swipeUsers: 'Swipe Users',
  competitorThreads: 'Competitor Threads',
  healthTweets: 'Health Tweets',
  podcasts: 'Podcasts',
  clips: 'Clips',
  swipeMedia: 'Swipe Media',
  growth: 'Growth Log',
  fuelLog: 'Fuel Log',
  seeds: 'Seeds',
  harvests: 'Harvests',
  pots: 'Pots',
  publishedFeed: 'Published Feed',
  registryGrowthLog: 'Registry Growth Log',
  boostEvents: 'Boost Events',
  articles: 'Articles',
  vendorConfigHistory: 'Vendor Config History',
});

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * PURE. Build config/airtable.json from the buyer's bases.
 * @param {{ id: string, tables: { id: string, name: string }[] }[]} bases
 * @param {object} [previous] the current config/airtable.json, whose `records` are kept
 * @returns {{ config: object, missing: string[], duplicates: string[] }}
 */
export function mapAirtable(bases, previous = {}, names = AIRTABLE_TABLE_NAMES) {
  const found = new Map(); // norm(name) -> [{ baseId, tableId }]
  for (const b of bases || []) for (const t of b.tables || []) {
    const k = norm(t.name);
    if (!found.has(k)) found.set(k, []);
    found.get(k).push({ baseId: b.id, tableId: t.id });
  }
  const tables = {}, missing = [], duplicates = [];
  let clipsBase = previous?.bases?.clips || '', growthBase = previous?.bases?.growth || '';
  for (const [key, name] of Object.entries(names)) {
    const hits = found.get(norm(name)) || [];
    if (!hits.length) { missing.push(`${key} (table "${name}")`); continue; }
    if (hits.length > 1) duplicates.push(`${key} (table "${name}" is in ${hits.length} bases; using the first)`);
    tables[key] = hits[0].tableId;
    if (key === 'clips') clipsBase = hits[0].baseId;
    if (key === 'growth') growthBase = hits[0].baseId;
  }
  return {
    config: { bases: { clips: clipsBase, growth: growthBase }, tables, records: { ...(previous?.records || {}) } },
    missing,
    duplicates,
  };
}

/**
 * PURE. Fill typefullySocialSetId on each page from the buyer's Typefully social sets, matched by
 * X handle (case-insensitive, @ ignored). Pages already set are left alone unless `overwrite`.
 * @param {{ pages: object[] }} pagesConfig
 * @param {object[]} sets Typefully /v2/social-sets results
 */
export function matchSocialSets(pagesConfig, sets, { overwrite = false } = {}) {
  const handleOf = (s) => norm(s?.username || s?.x_username || s?.handle || s?.platforms?.x?.username || '');
  const byHandle = new Map((sets || []).map((s) => [handleOf(s), s]).filter(([h]) => h));
  const matched = [], unmatched = [];
  const pages = (pagesConfig?.pages || []).map((p) => {
    const s = byHandle.get(norm(p.handle));
    if (!s) { unmatched.push(p.handle); return p; }
    if (p.typefullySocialSetId && !overwrite) { matched.push(`${p.handle} (already ${p.typefullySocialSetId})`); return p; }
    matched.push(`${p.handle} -> ${s.id}`);
    return { ...p, typefullySocialSetId: Number(s.id) };
  });
  return { pagesConfig: { ...pagesConfig, pages }, matched, unmatched };
}

/** PURE. The group chats a Telegram bot has seen, from getUpdates results. */
export function chatsFromUpdates(updates) {
  const seen = new Map();
  for (const u of updates || []) {
    const msg = u.message || u.channel_post || u.my_chat_member || u.edited_message;
    const chat = msg?.chat;
    if (!chat || chat.type === 'private') continue;
    const topic = msg.is_topic_message ? msg.message_thread_id : null;
    const row = seen.get(chat.id) || { id: chat.id, title: chat.title || '', type: chat.type, topics: [] };
    if (topic && !row.topics.includes(topic)) row.topics.push(topic);
    seen.set(chat.id, row);
  }
  return [...seen.values()];
}

/** The onboarding steps, in order, with the check that marks each one done. */
export const STEPS = Object.freeze([
  { id: 'github', title: 'GitHub: your private repo with the engine, operator added' },
  { id: 'x', title: 'X: 3 pages with Premium on your card' },
  { id: 'telegram', title: 'Telegram: your group, your bot, chat id found' },
  { id: 'typefully', title: 'Typefully: account, 3 pages connected, API key' },
  { id: 'airtable', title: 'Airtable: template bases duplicated, token made, ids mapped' },
  { id: 'levanta', title: 'Levanta: API key, operator given read-only access' },
  { id: 'config', title: 'Config: engine.json, pages.json, products.json filled in' },
  { id: 'railway', title: 'Railway: project, cron service, every key in its variables' },
  { id: 'check', title: 'Final check: npm run check and npm run onboard passing' },
]);
