import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_BATCHES, validateBatches, nextAt, nextBatch, batchFor, decide } from '../lib/batches.mjs';

// Saigon is UTC+7: Sun 20:00 Saigon = Sun 13:00Z. 2026-12-06 is a Sunday.
test('batches: default schedule is valid, bad entries are named', () => {
  assert.deepEqual(validateBatches(undefined), []);
  assert.deepEqual(validateBatches(DEFAULT_BATCHES), []);
  const bad = validateBatches({ timezone: 'Nowhere/Here', list: [{ brief: 'Sunday 8pm', replyBy: 'Mon 08:00', days: ['Monday'] }] });
  assert.equal(bad.length, 3);
});

test('batches: wall time in the zone -> UTC', () => {
  assert.equal(nextAt('Sun 20:00', 'Asia/Saigon', new Date('2026-12-02T00:00:00Z')).toISOString(), '2026-12-06T13:00:00.000Z');
  assert.equal(nextAt('Mon 08:00', 'Asia/Saigon', new Date('2026-12-06T13:00:00Z')).toISOString(), '2026-12-07T01:00:00.000Z');
});

test('batches: next brief, and a late brief keeps its own batch', () => {
  const wed = nextBatch(DEFAULT_BATCHES, new Date('2026-12-02T03:00:00Z')); // Wed 10:00 Saigon
  assert.deepEqual(wed.days, ['Fri', 'Sat', 'Sun']);
  assert.equal(wed.briefAt.toISOString(), '2026-12-03T13:00:00.000Z');
  const late = batchFor(DEFAULT_BATCHES, new Date('2026-12-06T13:10:00Z')); // Sun 20:10 Saigon
  assert.deepEqual(late.days, ['Mon', 'Tue']);
  assert.equal(late.replyAt.toISOString(), '2026-12-07T01:00:00.000Z');
});

const sent = { chatId: -100, messageId: 7, replyAt: '2026-12-07T01:00:00.000Z' };
const msg = (text, from = { id: 5, username: 'owner' }, reply = 7) => ({ message: { chat: { id: -100 }, from, text, reply_to_message: { message_id: reply } } });

test('brief: ok approves, anything else is a change, silence waits then approves', () => {
  assert.equal(decide([msg('ok')], sent).status, 'approved');
  assert.equal(decide([msg('👍')], sent).by, 'owner');
  const ch = decide([msg('ok'), msg('swap thread 3 for a magnesium one')], sent);
  assert.equal(ch.status, 'changes');
  assert.equal(ch.replies.length, 2);
  assert.equal(decide([], sent, { now: new Date('2026-12-07T00:59:00Z') }).status, 'waiting');
  const d = decide([], sent, { now: new Date('2026-12-07T01:00:00Z') });
  assert.deepEqual([d.status, d.by], ['approved', 'deadline']);
});

test('brief: other chats, other messages, bots and non-owners do not count', () => {
  const others = [
    { message: { ...msg('no').message, chat: { id: -999 } } },
    msg('no', { id: 5 }, 8),
    msg('no', { id: 9, is_bot: true }),
    msg('no', { id: 6, username: 'someone' }),
  ];
  assert.equal(decide(others, sent, { ownerUserId: 5, now: new Date('2026-12-06T14:00:00Z') }).status, 'waiting');
});

test('brief via the RT bot: buttons and replies, newest approval wins', async () => {
  const { decideAnswers, BRIEF_BUTTONS } = await import('../lib/batches.mjs');
  const before = new Date('2026-12-06T20:00:00Z'), after = new Date('2026-12-07T02:00:00Z');
  const a = (kind, text = '', user_id = 5) => ({ from: 'owner', user_id, kind, text });
  assert.deepEqual(BRIEF_BUTTONS.inline_keyboard[0].map((b) => b.callback_data), ['brief:ok', 'brief:chg']);
  assert.equal(decideAnswers([a('approve')], sent, { now: before }).status, 'approved');
  assert.equal(decideAnswers([a('changes')], sent, { now: before }).status, 'changes');
  assert.equal(decideAnswers([a('reply', 'swap donor 3')], sent, { now: after }).status, 'changes');
  assert.equal(decideAnswers([a('reply', 'ok')], sent, { now: before }).status, 'approved');
  // asked for a change, then approved once it was fixed
  assert.equal(decideAnswers([a('changes'), a('reply', 'swap donor 3'), a('approve')], sent, { now: before }).status, 'approved');
  // approved, then a change after it reopens the brief
  const d = decideAnswers([a('approve'), a('reply', 'actually drop Peak')], sent, { now: before });
  assert.equal(d.status, 'changes');
  assert.deepEqual(d.replies.map((r) => r.text), ['✅ tapped Approve', 'actually drop Peak']);
  // only the owner counts when set; silence waits, then the reply time approves
  assert.equal(decideAnswers([a('changes', '', 9)], sent, { ownerUserId: 5, now: before }).status, 'waiting');
  assert.deepEqual(decideAnswers([], sent, { now: after }), { status: 'approved', by: 'deadline', replies: [] });
});

test('brief via the RT bot: only when both bot variables are set', async () => {
  const { viaBot } = await import('../scripts/brief.mjs');
  assert.equal(viaBot({}), null);
  assert.equal(viaBot({ RT_BOT_URL: 'https://bot.example/' }), null);
  assert.deepEqual(viaBot({ RT_BOT_URL: 'https://bot.example/', RT_BOT_WEBHOOK_SECRET: 's' }), { base: 'https://bot.example', secret: 's' });
});

test('brief via the RT bot: buttons only when the bot runs on the same token', async () => {
  const http = await import('node:http');
  const { sameTokenBot } = await import('../scripts/brief.mjs');
  const srv = http.createServer((q, r) => {
    r.setHeader('content-type', 'application/json');
    if (q.headers.authorization !== 'Bearer s') { r.statusCode = 401; return r.end('{"error":"unauthorized"}'); }
    r.end(JSON.stringify({ ok: true, bot_id: 123, answers: [] }));
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const url = `http://127.0.0.1:${srv.address().port}/`;
  const quiet = console.error; console.error = () => {};
  try {
    assert.deepEqual(await sameTokenBot({ RT_BOT_URL: url, RT_BOT_WEBHOOK_SECRET: 's', TELEGRAM_BOT_TOKEN: '123:abc' }), { base: url.slice(0, -1), secret: 's' });
    assert.equal(await sameTokenBot({ RT_BOT_URL: url, RT_BOT_WEBHOOK_SECRET: 's', TELEGRAM_BOT_TOKEN: '999:abc' }), null);
    assert.equal(await sameTokenBot({ RT_BOT_URL: url, RT_BOT_WEBHOOK_SECRET: 'bad', TELEGRAM_BOT_TOKEN: '123:abc' }), null);
    assert.equal(await sameTokenBot({ TELEGRAM_BOT_TOKEN: '123:abc' }), null);
  } finally { console.error = quiet; srv.close(); }
});
