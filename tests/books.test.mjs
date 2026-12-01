import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseExpenses, settle, commissionsFrom, pageOfSubid, weekRange, formatWeekly, formatStatement, inRange, viewsFrom } from '../lib/books.mjs';
import { validateEngine } from '../lib/config.mjs';

const row = (o) => JSON.stringify({ date: '2026-12-03', category: 'rt', amount: 10, paidBy: 'owner', approved: true, ...o });

test('expenses: good rows read, bad rows reported with their line', () => {
  const { rows, problems } = parseExpenses([row({}), '# comment', row({ amount: -1 }), 'nope', row({ category: 'coffee' }), ''].join('\n'));
  assert.equal(rows.length, 1);
  assert.equal(problems.length, 3);
  assert.match(problems[0], /^line 3: amount/);
});

test('settle: expenses reimbursed to whoever paid, then net split 50/50', () => {
  const r = settle({ commission: 1000, expenses: [
    { amount: 200, paidBy: 'owner', approved: true }, { amount: 100, paidBy: 'operator', approved: true },
    { amount: 999, paidBy: 'owner', approved: false },
  ], operatorPct: 50 });
  assert.deepEqual(r.reimburse, { owner: 200, operator: 100 });
  assert.equal(r.net, 700);
  assert.equal(r.operatorShare, 350);
  assert.equal(r.ownerShare, 350);
  assert.equal(r.ownerPaysOperator, 450);
  assert.deepEqual(r.carryOut, { owner: 0, operator: 0 });
});

test('settle: in a short period the owner is reimbursed first and the rest carries forward', () => {
  const r = settle({ commission: 250, expenses: [
    { amount: 200, paidBy: 'owner', approved: true }, { amount: 100, paidBy: 'operator', approved: true },
  ] });
  assert.deepEqual(r.reimburse, { owner: 200, operator: 50 });
  assert.equal(r.net, 0);
  assert.deepEqual(r.carryOut, { owner: 0, operator: 50 });
  const next = settle({ commission: 1000, expenses: [], carry: r.carryOut });
  assert.equal(next.reimburse.operator, 50);
  assert.equal(next.net, 950);
  assert.equal(next.operatorShare, 475);
});

test('settle: a loss month carries everything forward and nobody owes a share', () => {
  const r = settle({ commission: 0, expenses: [{ amount: 300, paidBy: 'owner', approved: true }] });
  assert.equal(r.net, 0);
  assert.equal(r.operatorShare, 0);
  assert.deepEqual(r.carryOut, { owner: 300, operator: 0 });
});

test('commissions: by page from subid prefix, clicks deduped per day and link, top threads', () => {
  const pages = [{ id: 'a', name: 'Page A', levantaSubidPrefix: 'x-thread-a' }, { id: 'ab', name: 'Page AB', levantaSubidPrefix: 'x-thread-ab' }];
  assert.equal(pageOfSubid('x-thread-ab-123', pages), 'Page AB');
  assert.equal(pageOfSubid('zzz', pages), 'other links');
  const reports = [
    { date: '2026-12-01T00:00:00Z', commissionEarned: 10, conversions: 1, clicks: 50, link: { id: 'l1', sourceId: 'x-thread-a-1' } },
    { date: '2026-12-01T00:00:00Z', commissionEarned: 5, conversions: 1, clicks: 50, link: { id: 'l1', sourceId: 'x-thread-a-1' } },
    { date: '2026-12-02T00:00:00Z', commissionEarned: 7, conversions: 1, clicks: 20, link: { id: 'l2', sourceId: 'x-thread-ab-2' } },
    { date: '2026-11-20T00:00:00Z', commissionEarned: 99, conversions: 9, clicks: 9, link: { id: 'l3', sourceId: 'x-thread-a-3' } },
  ];
  const c = commissionsFrom(reports, pages, { from: '2026-12-01', to: '2026-12-07' });
  assert.equal(c.commission, 22);
  assert.equal(c.clicks, 70);
  assert.equal(c.byPage['Page A'].commission, 15);
  assert.equal(c.top[0].id, 'l1');
});

test('week range: the Monday-Sunday before today, or a given Monday', () => {
  assert.deepEqual(weekRange('2026-12-07'), { from: '2026-11-30', to: '2026-12-06', monthStart: '2026-12-01' });
  assert.deepEqual(weekRange('2026-12-09'), { from: '2026-11-30', to: '2026-12-06', monthStart: '2026-12-01' });
  assert.equal(weekRange('x', '2026-12-14').to, '2026-12-20');
});

test('weekly report: commissions, budget use, estimate, pending approvals', () => {
  const { rows } = parseExpenses([row({ amount: 100 }), row({ category: 'buffer', amount: 50, paidBy: 'operator' }), row({ amount: 40, approved: false })].join('\n'));
  const week = { commission: 500, orders: 20, clicks: 900, byPage: { 'Page A': { commission: 500, orders: 20 } }, top: [{ id: 'l1', sid: 'x-thread-a-1', page: 'Page A', commission: 300 }] };
  const text = formatWeekly({ range: { from: '2026-11-30', to: '2026-12-06' }, week, month: week, weekExpenses: inRange(rows, '2026-11-30', '2026-12-06'), monthExpenses: rows, budget: { rtMonthly: 1000, bufferMonthlyCap: 500 }, operatorPct: 50 });
  assert.match(text, /Commissions: \$500\.00/);
  assert.match(text, /RT budget, month to date: \$100\.00 of \$1,000\.00 \(10%\)/);
  assert.match(text, /Buffer, month to date: \$50\.00 of \$500\.00/);
  assert.match(text, /Estimated net this week: \$350\.00/);
  assert.match(text, /Waiting for approval: 1 expense/);
  assert.doesNotMatch(text, /views/i, 'no views line when views were not read');
});

test('views: per page, unread threads are unknown, never 0', () => {
  const v = viewsFrom([{ page: 'Page A', id: '1' }, { page: 'Page A', id: '2' }, { page: 'Page B', id: '3' }], new Map([['1', { views: 120000 }], ['3', { views: 2500000 }]]));
  assert.deepEqual(v.byPage['Page A'], { views: 120000, threads: 2, unread: 1 });
  assert.equal(v.total, 2620000);
  assert.equal(v.unread, 1);
  const week = { commission: 500, orders: 20, clicks: 900, byPage: { 'Page A': { commission: 500, orders: 20, clicks: 900 } }, top: [] };
  const text = formatWeekly({ range: { from: '2026-11-30', to: '2026-12-06' }, week, month: week, weekExpenses: [], monthExpenses: [], views: v });
  assert.match(text, /Views: 2\.6M<\/b> on 3 thread\(s\) posted this week \(1 not readable yet\)/);
  assert.match(text, /Page A: 120k views \(2 threads, 1 unread\) · 900 clicks · 20 orders · \$500\.00/);
  assert.match(text, /Page B: 2\.5M views \(1 thread\) · 0 clicks · 0 orders · \$0\.00/);
});

test('statement reads the settlement numbers', () => {
  const s = formatStatement({ from: '2026-12-01', to: '2026-12-31', result: settle({ commission: 1000, expenses: [{ amount: 100, paidBy: 'operator', approved: true }] }) });
  assert.match(s, /Owner pays operator: +\$550\.00/);
});

test('engine.budget is optional and validated', () => {
  const base = { buyer: { name: 'B', timezone: 'UTC' }, posting: { windowStart: '10:00', windowEnd: '22:00', heavyClusterStart: '15:00', heavyClusterEnd: '19:00', threadsPerPagePerDay: 1 }, profitShare: { operatorPct: 50, costs: [] }, features: { rtLadder: true, hookClips: true }, swipe: { copyDaily: true } };
  assert.deepEqual(validateEngine(base), []);
  assert.deepEqual(validateEngine({ ...base, budget: { rtMonthly: 1000, bufferMonthlyCap: 500 } }), []);
  assert.equal(validateEngine({ ...base, budget: { rtMonthly: -1 } }).length, 1);
});

test('weekly: RT count and cost per RT from rt rows that carry rts', () => {
  const { rows, problems } = parseExpenses([
    JSON.stringify({ date: '2026-12-02', category: 'rt', amount: 30, paidBy: 'owner', approved: true, rts: 20 }),
    JSON.stringify({ date: '2026-12-03', category: 'rt', amount: 15, paidBy: 'owner', approved: true, rts: 10 }),
    JSON.stringify({ date: '2026-12-03', category: 'rt', amount: 5, paidBy: 'owner', approved: true, rts: 0 }),
  ].join('\n'));
  assert.equal(rows.length, 2);
  assert.match(problems[0], /rts a whole number/);
  const week = { commission: 100, orders: 2, clicks: 50, byPage: {}, top: [] };
  const text = formatWeekly({ range: { from: '2026-12-01', to: '2026-12-07' }, week, month: week, weekExpenses: rows, monthExpenses: rows });
  assert.match(text, /RTs this week: 30, \$45\.00 \(\$1\.50 per RT/);
});
