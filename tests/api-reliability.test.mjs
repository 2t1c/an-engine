// collectCursorPages: the one cursor walk every provider list shares (api-reliability.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectCursorPages } from '../api-reliability.mjs';

// Five pages of two items each; the cursor is the next page number.
const pages = async (cursor) => { const p = Number(cursor || 1); return { items: [`p${p}a`, `p${p}b`], nextCursor: p < 5 ? String(p + 1) : null }; };

test('walks to exhaustion and returns every item in order', async () => {
  const items = await collectCursorPages({ provider: 'T', operation: 'list', maxPages: 10, fetchPage: pages });
  assert.equal(items.length, 10);
  assert.deepEqual(items.slice(0, 3), ['p1a', 'p1b', 'p2a']);
});

test('the page cap is a guard that throws with the count so far, never a silent partial', async () => {
  await assert.rejects(collectCursorPages({ provider: 'T', operation: 'list', maxPages: 3, fetchPage: pages }),
    (e) => e.code === 'pagination_cap' && e.partialCount === 6);
});

// browse-catalog --lookup: stop once every looked-up ASIN has been read (an account partnered with 20,808
// products hit the old 20,000 cap before the lookup printed anything, 2026-12-04).
test('stopWhen ends the walk early with what was read so far', async () => {
  let calls = 0;
  const counted = async (c) => { calls++; return pages(c); };
  const items = await collectCursorPages({ provider: 'T', operation: 'list', maxPages: 10, fetchPage: counted,
    stopWhen: (got) => got.includes('p2b') });
  assert.deepEqual(items, ['p1a', 'p1b', 'p2a', 'p2b']);
  assert.equal(calls, 2);
});

test('stopWhen that never fires changes nothing, and is not asked after the last page', async () => {
  const asked = [];
  const items = await collectCursorPages({ provider: 'T', operation: 'list', maxPages: 10, fetchPage: pages,
    stopWhen: (got) => { asked.push(got.length); return false; } });
  assert.equal(items.length, 10);
  assert.deepEqual(asked, [2, 4, 6, 8]);
});
