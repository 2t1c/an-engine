#!/usr/bin/env node
// expense.mjs — log a shared expense, and bill the month's extra spend (agreement 3.3A).
//
//   npm run expense -- add --category rt --amount 24 --paid-by operator [--rts 12] [--date YYYY-MM-DD] [--note "T2 on kim"] [--dry]
//   npm run expense -- month [--month YYYY-MM | --last] [--send]      (Railway runs `month --last --send` on the 1st)
//
// add appends one row to books/expenses.jsonl and posts it to the group's expense topic
// (engine.telegram.topics.expenses, else General), so every cost is logged when it is incurred. month
// totals the approved costs the operator paid that month: the owner pays that to the operator, then
// recovers it from commissions before the split. Without Telegram keys it logs to the file and says so.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readConfigFile } from '../lib/config-file.mjs';
import { parseExpenses, newExpense, expenseLine, monthBill } from '../lib/books.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = process.env.EXPENSES_FILE || path.join(ROOT, 'books', 'expenses.jsonl');

async function send(env, topic, text) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return 'not sent (TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not set)';
  const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, parse_mode: 'HTML', disable_web_page_preview: true, ...(topic ? { message_thread_id: topic } : {}) }),
  });
  const j = await r.json().catch(() => ({}));
  return j.ok ? 'sent to Telegram' : `Telegram refused it: ${j.description || r.status}`;
}

export async function main(argv = process.argv.slice(2), env = process.env) {
  const [cmd] = argv;
  const opt = (k) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : undefined; };
  const engine = readConfigFile('engine') || {};
  const topic = Number(engine.telegram?.topics?.expenses) || undefined;
  const today = new Date().toISOString().slice(0, 10);
  if (cmd === 'add') {
    const { row, problems } = newExpense({ date: opt('date') || today, category: opt('category'), amount: opt('amount'), paidBy: opt('paid-by'), rts: opt('rts'), note: opt('note') || '' });
    if (problems) { console.error(`expense not logged: ${problems.join('; ')}`); return 1; }
    const line = expenseLine(row);
    console.log(line.replace(/<[^>]+>/g, ''));
    if (argv.includes('--dry')) { console.log('(dry) not written, not sent'); return 0; }
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.appendFileSync(FILE, `${JSON.stringify(row)}\n`);
    console.log(`logged to ${path.relative(ROOT, FILE)} · ${await send(env, topic, line)}`);
    return 0;
  }
  if (cmd === 'month') {
    const last = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 2, 1)).toISOString().slice(0, 7);
    const month = opt('month') || (argv.includes('--last') ? last : today.slice(0, 7));
    if (!/^\d{4}-\d{2}$/.test(month)) { console.error('--month YYYY-MM'); return 1; }
    const { rows, problems } = parseExpenses(fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf8') : '');
    for (const p of problems) console.error(`books/expenses.jsonl ${p}`);
    const bill = monthBill(rows, month);
    console.log(bill.text.replace(/<[^>]+>/g, ''));
    if (argv.includes('--send')) console.log(await send(env, topic, bill.text));
    return problems.length ? 1 : 0;
  }
  console.error('usage: npm run expense -- add --category C --amount N --paid-by owner|operator [--rts N] [--date D] [--note T] [--dry] | month [--month YYYY-MM | --last] [--send]');
  return 1;
}

if (import.meta.url === `file://${process.argv[1]}`) main().then((c) => process.exit(c), (e) => { console.error(`expense: ${e.message}`); process.exit(1); });
