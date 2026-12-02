import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newExpense, expenseLine, monthBill } from '../lib/books.mjs';

test('expense: a valid row, and problems named', () => {
  const { row } = newExpense({ date: '2026-12-03', category: 'rt', amount: '24', paidBy: 'operator', rts: '12', note: 'T2 on a thread' });
  assert.deepEqual(row, { date: '2026-12-03', category: 'rt', amount: 24, paidBy: 'operator', approved: true, rts: 12, note: 'T2 on a thread' });
  assert.match(expenseLine(row), /12 RTs · <b>\$24\.00<\/b> · operator pays, billed at month end/);
  const bad = newExpense({ date: 'today', category: 'lunch', amount: '-1', paidBy: 'me' });
  assert.equal(bad.problems.length, 1);
  assert.match(bad.problems[0], /date.*category.*amount.*paidBy/);
});

test('expense: month-end bill counts approved operator-paid costs in that month only', () => {
  const rows = [
    { date: '2026-12-03', category: 'rt', amount: 24, paidBy: 'operator', approved: true, rts: 12 },
    { date: '2026-12-09', category: 'buffer', amount: 40, paidBy: 'operator', approved: true },
    { date: '2026-12-10', category: 'typefully', amount: 49, paidBy: 'owner', approved: true },
    { date: '2026-12-11', category: 'rt', amount: 99, paidBy: 'operator', approved: false },
    { date: '2027-01-01', category: 'rt', amount: 10, paidBy: 'operator', approved: true },
  ];
  const b = monthBill(rows, '2026-12');
  assert.equal(b.total, 64);
  assert.equal(b.rts, 12);
  assert.deepEqual(b.byCategory, { rt: 24, buffer: 40 });
  assert.match(b.text, /Owner pays the operator \$64\.00/);
});
