#!/usr/bin/env node
// brief.mjs — the owner approves each batch's brief on Telegram; no answer by the reply time is a yes.
//
// The agreement: threads are prepared in batches (engine.json `batches`, three a week by default), each
// batch's brief goes to the owner, and a brief the owner has not answered by its reply time is approved.
// The owner may still pull any scheduled thread before it posts.
//
//   node scripts/brief.mjs next                         which batch is next: brief time, reply-by, posting days
//   node scripts/brief.mjs send   --batch DIR [--file DIR/brief.md] [--dry]
//   node scripts/brief.mjs status --batch DIR           approved | changes | waiting (exit 0 | 3 | 2)
//
// send posts the brief to the owner's Telegram group (topic engine.telegram.topics.brief, else General)
// with the reply time, and writes DIR/approval.json. status reads the group's replies to that message:
// "ok" / "yes" / "approve" (or 👍) from the owner approves; any other reply is a change request, printed
// in full for the operator; no reply by the reply time is approved by the agreement. Only replies from
// engine.telegram.ownerUserId count when it is set. Writes nothing but DIR/approval.json.
import fs from 'node:fs';
import path from 'node:path';
import { loadEnv } from '../lib.mjs';
import { readConfigFile } from '../lib/config-file.mjs';
import { DEFAULT_BATCHES, validateBatches, nextBatch, batchFor, decide } from '../lib/batches.mjs';

export { DEFAULT_BATCHES, validateBatches, nextBatch, batchFor, decide };

const fmt = (d, tz) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);

async function tg(token, method, body) {
  const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error(`Telegram ${method}: ${j.description || r.status}`);
  return j.result;
}

export async function main(argv = process.argv.slice(2)) {
  const [cmd] = argv;
  const opt = (k) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : null; };
  const engine = readConfigFile('engine') || {};
  const batches = engine.batches || DEFAULT_BATCHES;
  const bad = validateBatches(engine.batches);
  if (bad.length) { console.error(bad.join('\n')); return 1; }
  const tz = batches.timezone;
  if (cmd === 'next') {
    const b = nextBatch(batches);
    console.log(b ? `next brief ${fmt(b.briefAt, tz)} · reply by ${fmt(b.replyAt, tz)} · posts ${b.days.join(', ')} (${tz})` : 'no batch configured');
    return 0;
  }
  const dir = opt('batch');
  if (!['send', 'status'].includes(cmd) || !dir) { console.error('usage: node scripts/brief.mjs next | send --batch DIR [--file F] [--dry] | status --batch DIR'); return 1; }
  const env = loadEnv();
  const file = path.join(dir, 'approval.json');
  if (cmd === 'send') {
    const text = fs.readFileSync(opt('file') || path.join(dir, 'brief.md'), 'utf8').trim();
    const b = batchFor(batches);
    const replyAt = b.replyAt;
    const footer = `\n\nReply to this message with "ok" to approve, or with any changes. No reply by ${fmt(replyAt, tz)} (${tz}) counts as approved. You can pull any thread before it posts.`;
    const body = `${text}${footer}`.slice(0, 4096);
    if (argv.includes('--dry')) { console.log(body); console.log(`\n(dry) not sent; reply-by ${replyAt.toISOString()}`); return 0; }
    if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) { console.error('TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are needed'); return 1; }
    const topic = Number(engine.telegram?.topics?.brief) || undefined;
    const m = await tg(env.TELEGRAM_BOT_TOKEN, 'sendMessage', { chat_id: env.TELEGRAM_CHAT_ID, text: body, ...(topic ? { message_thread_id: topic } : {}) });
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ chatId: env.TELEGRAM_CHAT_ID, messageId: m.message_id, sentAt: new Date().toISOString(), replyAt: replyAt.toISOString(), days: b.days, status: 'waiting' }, null, 1));
    console.log(`brief sent (message ${m.message_id}); reply by ${fmt(replyAt, tz)} (${tz}); posting ${b.days.join(', ')}`);
    return 0;
  }
  if (!fs.existsSync(file)) { console.error(`no ${file}: send the brief first`); return 1; }
  const sent = JSON.parse(fs.readFileSync(file, 'utf8'));
  let updates = [];
  try { updates = await tg(env.TELEGRAM_BOT_TOKEN, 'getUpdates', { allowed_updates: ['message', 'edited_message'], limit: 100 }); }
  catch (e) { console.error(`replies not read (${e.message}): status unverified`); return 1; }
  const d = decide(updates, sent, { ownerUserId: Number(engine.telegram?.ownerUserId) || null });
  fs.writeFileSync(file, JSON.stringify({ ...sent, status: d.status, by: d.by, replies: d.replies, checkedAt: new Date().toISOString() }, null, 1));
  console.log(`brief: ${d.status}${d.by ? ` (${d.by === 'deadline' ? 'no reply by the reply time' : 'owner replied'})` : ''}`);
  for (const r of d.replies) console.log(`  ${r.from}: ${r.text}`);
  return d.status === 'approved' ? 0 : d.status === 'changes' ? 3 : 2;
}

if (import.meta.url === `file://${process.argv[1]}`) main().then((c) => process.exit(c), (e) => { console.error(`brief: ${e.message}`); process.exit(1); });
