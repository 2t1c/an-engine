import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickHeads, copyFields, isHealthUser } from '../scripts/swipe-copy.mjs';

const now = Date.parse('2026-12-01T00:00:00Z');
const row = (id, f) => ({ id, fields: { 'Tweet Number': 1, TweetID: id, 'Published Date': '2026-11-28T10:00:00Z', ...f } });

test('swipe copy: health users by flag or cohort', () => {
  assert.equal(isHealthUser({ 'Health Source': true }), true);
  assert.equal(isHealthUser({ Cohort: 'Same Niche' }), true);
  assert.equal(isHealthUser({ Cohort: 'AI' }), false);
});

test('swipe copy: only recent tweet-1 heads by a health creator', () => {
  const rows = [
    row('a', { User: ['recU1'] }),
    row('b', { Handle: '@DocX' }),
    row('c', { User: ['recOther'] }),
    row('d', { User: ['recU1'], 'Tweet Number': 2 }),
    row('e', { User: ['recU1'], 'Published Date': '2026-10-01T00:00:00Z' }),
  ];
  const got = pickHeads(rows, { userIds: new Set(['recU1']), handles: new Set(['docx']), sinceMs: now - 30 * 864e5 });
  assert.deepEqual(got.map((r) => r.id), ['a', 'b']);
});

test('swipe copy: listed fields only, user re-pointed, media by url', () => {
  const f = { Text: 'hi', TweetID: '1', Secret: 'x', Media: [{ url: 'https://m/1.jpg', filename: '1.jpg', id: 'att1' }], User: ['recSrc'] };
  const out = copyFields(f, { has: (k) => k !== 'Niche', userIdOf: () => 'recDst', handleOf: () => 'docx' });
  assert.deepEqual(out, { Text: 'hi', TweetID: '1', Media: [{ url: 'https://m/1.jpg', filename: '1.jpg' }], User: ['recDst'] });
});

test('swipe copy --full: every head up to the snapshot day, any creator, any age', () => {
  const rows = [
    row('a', { User: ['recOther'], 'Published Date': '2025-01-01T00:00:00Z' }),
    row('b', { 'Published Date': '2026-12-01T20:00:00Z' }),
    row('c', { 'Published Date': '2026-12-02T01:00:00Z' }),
    row('d', { 'Tweet Number': 2 }),
  ];
  const got = pickHeads(rows, { full: true, untilMs: Date.parse('2026-12-01T23:59:59Z') });
  assert.deepEqual(got.map((r) => r.id), ['a', 'b']);
});
