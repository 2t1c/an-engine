// lib/batches.mjs — the three-a-week batch schedule and the brief's approval rule (pure).
// The agreement: each batch's brief goes to the owner, and a brief not answered by its reply time is
// approved. scripts/brief.mjs sends and reads; lib/config.mjs validates engine.json `batches` with this.

export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DEFAULT_BATCHES = Object.freeze({
  timezone: 'Asia/Saigon',
  list: [
    { brief: 'Sun 20:00', replyBy: 'Mon 08:00', days: ['Mon', 'Tue'] },
    { brief: 'Tue 20:00', replyBy: 'Wed 08:00', days: ['Wed', 'Thu'] },
    { brief: 'Thu 20:00', replyBy: 'Fri 08:00', days: ['Fri', 'Sat', 'Sun'] },
  ],
});
const SLOT = /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat) ([01]\d|2[0-3]):([0-5]\d)$/;

/** PURE. Problems in engine.json `batches` (absent = the default three a week). */
export function validateBatches(b) {
  if (b === undefined) return [];
  const e = [];
  if (!b || typeof b !== 'object' || !Array.isArray(b.list) || !b.list.length) return ['engine.batches: { timezone, list: [{ brief, replyBy, days }] }'];
  try { new Intl.DateTimeFormat('en-US', { timeZone: b.timezone }); } catch { e.push('engine.batches.timezone: an IANA time zone, e.g. Asia/Saigon'); }
  b.list.forEach((x, i) => {
    if (!SLOT.test(String(x?.brief))) e.push(`engine.batches.list[${i}].brief: "Day HH:MM", e.g. "Sun 20:00"`);
    if (!SLOT.test(String(x?.replyBy))) e.push(`engine.batches.list[${i}].replyBy: "Day HH:MM"`);
    if (!Array.isArray(x?.days) || !x.days.length || x.days.some((d) => !DAYS.includes(d))) e.push(`engine.batches.list[${i}].days: posting days, e.g. ["Mon","Tue"]`);
  });
  return e;
}

/** PURE. The UTC instant of weekday+HH:MM in `tz` on the first such day at or after `from` (a Date). */
export function nextAt(slot, tz, from) {
  const [, day, hh, mm] = String(slot).match(SLOT) || [];
  if (!day) return null;
  const parts = (d) => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((p) => [p.type, p.value]));
  for (let k = 0; k < 8; k++) {
    const probe = new Date(from.getTime() + k * 864e5);
    const p = parts(probe);
    if (p.weekday !== day) continue;
    // Wall time in tz -> UTC: start from the same wall clock read as UTC, then correct by the zone offset.
    const guess = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(hh), Number(mm));
    const q = parts(new Date(guess));
    const offset = Date.UTC(Number(q.year), Number(q.month) - 1, Number(q.day), Number(q.hour), Number(q.minute)) - guess;
    const at = new Date(guess - offset);
    if (at >= from) return at;
  }
  return null;
}

/** PURE. The next batch from `now`: { brief, replyBy, days, briefAt, replyAt } (Dates in UTC). */
export function nextBatch(batches = DEFAULT_BATCHES, now = new Date()) {
  const options = batches.list.map((b) => {
    const briefAt = nextAt(b.brief, batches.timezone, now);
    return { ...b, briefAt, replyAt: briefAt && nextAt(b.replyBy, batches.timezone, briefAt) };
  }).filter((b) => b.briefAt);
  return options.sort((a, b) => a.briefAt - b.briefAt)[0] || null;
}

/** PURE. The batch a brief sent at `now` belongs to: the one whose reply time comes next. A brief sent
 *  a little late (Sun 20:05) still belongs to its own batch, not the next one. */
export function batchFor(batches = DEFAULT_BATCHES, now = new Date()) {
  const options = batches.list.map((b) => ({ ...b, replyAt: nextAt(b.replyBy, batches.timezone, now) })).filter((b) => b.replyAt);
  return options.sort((a, b) => a.replyAt - b.replyAt)[0] || null;
}

const YES = /^\s*(ok(ay)?|yes|yep|approved?|go|good|👍|✅)\b/i;

/**
 * PURE. The decision from the group's updates for a sent brief.
 * @param {object[]} updates  Telegram getUpdates results
 * @param {{ chatId: string|number, messageId: number, replyAt: string }} sent
 * @param {{ ownerUserId?: number, now?: Date }} opts
 * @returns {{ status: 'approved'|'changes'|'waiting', by: 'owner'|'deadline'|null, replies: {from: string, text: string}[] }}
 */
export function decide(updates = [], sent, { ownerUserId = null, now = new Date() } = {}) {
  const replies = [];
  for (const u of updates) {
    const m = u.message || u.edited_message;
    if (!m || String(m.chat?.id) !== String(sent.chatId) || m.from?.is_bot) continue;
    if (m.reply_to_message?.message_id !== sent.messageId) continue;
    if (ownerUserId && m.from?.id !== ownerUserId) continue;
    replies.push({ from: m.from?.username || m.from?.first_name || String(m.from?.id), text: String(m.text || m.caption || '') });
  }
  const changes = replies.filter((r) => !YES.test(r.text));
  if (changes.length) return { status: 'changes', by: 'owner', replies };
  if (replies.length) return { status: 'approved', by: 'owner', replies };
  if (now >= new Date(sent.replyAt)) return { status: 'approved', by: 'deadline', replies };
  return { status: 'waiting', by: null, replies };
}

