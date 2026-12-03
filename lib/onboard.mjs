// Onboarding helpers: the pure parts of scripts/onboard.mjs. They turn what the buyer's own
// accounts report (Airtable bases, Typefully social sets, Telegram updates) into the config files,
// so nobody copies an id by hand.

/**
 * The table names in schema/airtable.json, by the key the engine reads (config/airtable.json
 * `tables`). `npm run onboard -- airtable-create` builds the bases with these names; a renamed
 * table is reported as missing and can be fixed in Airtable or in config/airtable.json by hand.
 */
export const AIRTABLE_TABLE_NAMES = Object.freeze({
  accounts: 'Accounts',
  config: 'Config',
  swipe: 'Threads',
  swipeUsers: 'Users',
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
    const topic = msg.is_topic_message || msg.forum_topic_created ? msg.message_thread_id : null;
    const row = seen.get(chat.id) || { id: chat.id, title: chat.title || '', type: chat.type, topics: [], topicNames: {}, people: [] };
    if (topic && !row.topics.includes(topic)) row.topics.push(topic);
    // A topic's name rides on its creation message, and on every reply inside it (reply_to_message).
    const name = msg.forum_topic_created?.name || msg.reply_to_message?.forum_topic_created?.name;
    if (topic && name) row.topicNames[topic] = name;
    const from = msg.from;
    if (from && !from.is_bot && !row.people.some((p) => p.id === from.id)) row.people.push({ id: from.id, name: [from.first_name, from.last_name].filter(Boolean).join(' '), username: from.username || '' });
    seen.set(chat.id, row);
  }
  return [...seen.values()];
}

/** The engine's Telegram topics, in engine.json telegram.topics. */
export const TOPIC_KEYS = Object.freeze(['brief', 'expenses', 'weekly', 'alerts', 'posted', 'fuel']);

/** PURE. Topic ids by engine key, from { threadId: name }: a topic named "Brief" or "📋 Brief" is brief. */
export function topicIdsFromNames(topicNames = {}) {
  const out = {};
  for (const [id, name] of Object.entries(topicNames)) {
    const n = String(name).toLowerCase();
    const key = TOPIC_KEYS.find((k) => n.replace(/[^a-z]/g, '') === k || n.split(/[^a-z]+/).includes(k));
    if (key && !out[key]) out[key] = Number(id);
  }
  return { topics: out, missing: TOPIC_KEYS.filter((k) => !out[k]) };
}

/** The Airtable token scopes the engine needs. */
export const AIRTABLE_SCOPES = Object.freeze(['data.records:read', 'data.records:write', 'schema.bases:read', 'schema.bases:write']);

/** PURE. Required scopes a token lacks, from Airtable's whoami answer; null when the answer lists none
 *  (personal access tokens don't, so their scopes are tested by use instead). */
export const missingScopes = (whoami = {}) => (Array.isArray(whoami.scopes) ? AIRTABLE_SCOPES.filter((s) => !whoami.scopes.includes(s)) : null);

/** The onboarding steps, in order, with the check that marks each one done. */
export const STEPS = Object.freeze([
  { id: 'github', title: 'GitHub: your private repo with the engine, operator added' },
  { id: 'x', title: 'X: 3 pages with Premium on your card' },
  { id: 'telegram', title: 'Telegram: your group, your bot, chat id found' },
  { id: 'typefully', title: 'Typefully: account, 3 pages connected, API key' },
  { id: 'airtable', title: 'Airtable: token made, bases built in your workspace, ids mapped' },
  { id: 'levanta', title: 'Levanta: API key, operator given read-only access' },
  { id: 'config', title: 'Config: engine.json, pages.json, products.json filled in' },
  { id: 'railway', title: 'Railway: project, cron service, every key in its variables' },
  { id: 'check', title: 'Final check: npm run check and npm run onboard passing' },
]);
